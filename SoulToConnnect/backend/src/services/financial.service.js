const PaymentOrder = require("../models/PaymentOrder");
const ServiceBooking = require("../models/ServiceBooking");
const Provider = require("../models/provider.model");
const ProviderEarning = require("../models/ProviderEarning");
const Refund = require("../models/Refund");
const WalletTransaction = require("../models/WalletTransaction");
const { accountDescriptors, postLedgerTransaction } = require("./ledger.service");

const failureText = (error) => String(error?.message || error || "Financial posting failed").slice(0, 500);

const getCommissionBps = () => {
  const value = Number(process.env.PLATFORM_COMMISSION_BPS ?? 1500);
  return Number.isSafeInteger(value) && value >= 0 && value <= 10000 ? value : 1500;
};

const calculateSettlement = (grossMinor, commissionBps = getCommissionBps()) => {
  if (!Number.isSafeInteger(grossMinor) || grossMinor < 1) {
    throw new Error("Settlement amount must be a positive integer in minor units");
  }
  if (!Number.isSafeInteger(commissionBps) || commissionBps < 0 || commissionBps > 10000) {
    throw new Error("Commission must be between 0 and 10000 basis points");
  }
  const commissionMinor = Math.round((grossMinor * commissionBps) / 10000);
  return {
    grossMinor,
    commissionBps,
    commissionMinor,
    providerNetMinor: grossMinor - commissionMinor,
  };
};

const captureCreditAccount = (paymentOrder) => {
  if (paymentOrder.contextType === "catalog_hold") {
    return accountDescriptors.serviceEscrow(paymentOrder.currency);
  }
  if (paymentOrder.contextType === "wallet_topup") {
    return accountDescriptors.customerWallet(paymentOrder.userId, paymentOrder.currency);
  }
  return accountDescriptors.platformRevenue(paymentOrder.currency);
};

const recordCapturedPayment = async (paymentOrderOrId) => {
  const paymentOrder = typeof paymentOrderOrId === "object" && paymentOrderOrId?._id
    ? paymentOrderOrId
    : await PaymentOrder.findById(paymentOrderOrId);
  if (!paymentOrder) throw new Error("Payment order was not found for accounting");
  if (!["paid", "paid_needs_review"].includes(paymentOrder.status) || !paymentOrder.gatewayPaymentId) {
    throw new Error("Only captured payments can be posted to the ledger");
  }
  if (paymentOrder.accounting?.status === "REVIEW") {
    throw new Error("Payment amount or currency requires manual review before accounting");
  }

  try {
    const transaction = await postLedgerTransaction({
      idempotencyKey: `payment-captured:${paymentOrder._id}`,
      eventType: "PAYMENT_CAPTURED",
      referenceType: "PaymentOrder",
      referenceId: paymentOrder._id,
      currency: paymentOrder.currency,
      description: `Captured ${paymentOrder.contextType.replaceAll("_", " ")} payment`,
      metadata: {
        gateway: paymentOrder.gateway,
        gatewayOrderId: paymentOrder.gatewayOrderId,
        gatewayPaymentId: paymentOrder.gatewayPaymentId,
        contextType: paymentOrder.contextType,
      },
      lines: [
        {
          account: accountDescriptors.gatewayClearing(paymentOrder.currency),
          direction: "debit",
          amountMinor: paymentOrder.amountMinor,
          description: "Funds captured by payment gateway",
        },
        {
          account: captureCreditAccount(paymentOrder),
          direction: "credit",
          amountMinor: paymentOrder.amountMinor,
          description: paymentOrder.contextType === "catalog_hold"
            ? "Customer funds held until service completion"
            : "Payment proceeds recognized",
        },
      ],
    });

    await PaymentOrder.updateOne(
      { _id: paymentOrder._id },
      {
        $set: {
          "accounting.status": "POSTED",
          "accounting.ledgerTransactionId": transaction._id,
          "accounting.postedAt": transaction.postedAt,
          "accounting.failureReason": "",
        },
      },
    );
    return transaction;
  } catch (error) {
    await PaymentOrder.updateOne(
      { _id: paymentOrder._id },
      { $set: { "accounting.status": "FAILED", "accounting.failureReason": failureText(error) } },
    ).catch(() => undefined);
    throw error;
  }
};

const settleCompletedServiceBooking = async (bookingOrId) => {
  const booking = typeof bookingOrId === "object" && bookingOrId?._id
    ? bookingOrId
    : await ServiceBooking.findById(bookingOrId);
  if (!booking) throw new Error("Service booking was not found for settlement");
  if (booking.status !== "COMPLETED" || booking.payment?.status !== "PAID") {
    throw new Error("Only a paid, completed service can release provider earnings");
  }

  try {
    await ProviderEarning.init();
    const [provider, paymentOrder] = await Promise.all([
      Provider.findById(booking.providerId).select("userId verification.status").lean(),
      PaymentOrder.findById(booking.paymentOrderId),
    ]);
    if (!provider?.userId || provider.verification?.status !== "verified") {
      throw new Error("A verified provider is required for settlement");
    }
    if (!paymentOrder || !["paid", "paid_needs_review"].includes(paymentOrder.status)) {
      throw new Error("The captured payment order is unavailable for settlement");
    }

    await recordCapturedPayment(paymentOrder);
    const amounts = calculateSettlement(booking.payment.amountMinor);
    const lines = [
      {
        account: accountDescriptors.serviceEscrow(booking.payment.currency),
        direction: "debit",
        amountMinor: amounts.grossMinor,
        description: "Release completed service funds from escrow",
      },
    ];
    if (amounts.providerNetMinor > 0) {
      lines.push({
        account: accountDescriptors.providerPayable(provider._id, booking.payment.currency),
        direction: "credit",
        amountMinor: amounts.providerNetMinor,
        description: "Provider earnings available for payout",
      });
    }
    if (amounts.commissionMinor > 0) {
      lines.push({
        account: accountDescriptors.platformRevenue(booking.payment.currency),
        direction: "credit",
        amountMinor: amounts.commissionMinor,
        description: "SoulToConnect service commission",
      });
    }

    const transaction = await postLedgerTransaction({
      idempotencyKey: `service-settled:${booking._id}`,
      eventType: "SERVICE_SETTLED",
      referenceType: "ServiceBooking",
      referenceId: booking._id,
      currency: booking.payment.currency,
      description: "Completed service settlement",
      metadata: { providerId: provider._id, paymentOrderId: paymentOrder._id, ...amounts },
      lines,
    });

    const earning = await ProviderEarning.findOneAndUpdate(
      { bookingId: booking._id },
      {
        $setOnInsert: {
          providerId: provider._id,
          providerUserId: provider.userId,
          paymentOrderId: paymentOrder._id,
          ...amounts,
          netMinor: amounts.providerNetMinor,
          currency: booking.payment.currency,
          status: "AVAILABLE",
          availableAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );

    if (
      earning.grossMinor !== amounts.grossMinor
      || earning.commissionBps !== amounts.commissionBps
      || earning.netMinor !== amounts.providerNetMinor
    ) {
      throw new Error("Existing provider earning does not match the booking settlement");
    }

    await ServiceBooking.updateOne(
      { _id: booking._id },
      {
        $set: {
          settlement: {
            status: earning.status,
            grossMinor: amounts.grossMinor,
            commissionBps: amounts.commissionBps,
            commissionMinor: amounts.commissionMinor,
            providerNetMinor: amounts.providerNetMinor,
            earningId: earning._id,
            settledAt: transaction.postedAt,
            failureReason: "",
          },
        },
      },
    );

    return { earning, transaction, amounts };
  } catch (error) {
    await ServiceBooking.updateOne(
      { _id: booking._id },
      { $set: { "settlement.status": "FAILED", "settlement.failureReason": failureText(error) } },
    ).catch(() => undefined);
    throw error;
  }
};

const upsertRefundRecord = async ({
  paymentOrder,
  serviceBooking = null,
  gatewayRefundId,
  amountMinor,
  reason = "",
  status,
  failureReason = "",
}) => {
  await Refund.init();
  return Refund.findOneAndUpdate(
    { paymentOrderId: paymentOrder._id, serviceBookingId: serviceBooking?._id || null },
    {
      $set: {
        gatewayRefundId: gatewayRefundId || undefined,
        amountMinor,
        reason: String(reason || "").slice(0, 500),
        status,
        processedAt: status === "PROCESSED" ? new Date() : null,
        failureReason: String(failureReason || "").slice(0, 500),
      },
      $setOnInsert: {
        userId: paymentOrder.userId,
        gateway: paymentOrder.gateway,
        gatewayPaymentId: paymentOrder.gatewayPaymentId,
        currency: paymentOrder.currency,
        requestedAt: new Date(),
      },
    },
    { upsert: true, new: true, runValidators: true },
  );
};

const recordProcessedRefund = async ({
  paymentOrder: paymentOrderInput,
  serviceBooking: serviceBookingInput = null,
  gatewayRefundId,
  amountMinor,
  reason = "",
}) => {
  const paymentOrder = typeof paymentOrderInput === "object" && paymentOrderInput?._id
    ? paymentOrderInput
    : await PaymentOrder.findById(paymentOrderInput);
  if (!paymentOrder?.gatewayPaymentId) throw new Error("Captured payment order is required for refund accounting");
  const serviceBooking = serviceBookingInput
    || (paymentOrder.contextType === "catalog_hold"
      ? await ServiceBooking.findOne({ paymentOrderId: paymentOrder._id })
      : null);
  const normalizedAmount = Number(amountMinor || paymentOrder.amountMinor);
  if (!Number.isSafeInteger(normalizedAmount) || normalizedAmount < 1) {
    throw new Error("Refund amount must be a positive integer in minor units");
  }

  const refundRecord = await upsertRefundRecord({
    paymentOrder,
    serviceBooking,
    gatewayRefundId,
    amountMinor: normalizedAmount,
    reason,
    status: "PROCESSED",
  });

  try {
    // A refund must reverse a recorded capture. If the original ledger write
    // was interrupted, repair it first under the same idempotency key.
    await recordCapturedPayment(paymentOrder);
    const lines = [];
    let earning = serviceBooking
      ? await ProviderEarning.findOne({ bookingId: serviceBooking._id })
      : null;

    if (earning && earning.status !== "REVERSED") {
      if (earning.status !== "AVAILABLE") {
        throw new Error("Refund was processed after provider earnings entered payout; admin reconciliation is required");
      }
      if (normalizedAmount !== earning.grossMinor) {
        throw new Error("A partial refund after service settlement requires manual accounting review");
      }
      if (earning.commissionMinor > 0) lines.push({
        account: accountDescriptors.platformRevenue(paymentOrder.currency),
        direction: "debit",
        amountMinor: earning.commissionMinor,
        description: "Reverse platform commission",
      });
      if (earning.netMinor > 0) lines.push({
        account: accountDescriptors.providerPayable(earning.providerId, paymentOrder.currency),
        direction: "debit",
        amountMinor: earning.netMinor,
        description: "Reverse unpaid provider earnings",
      });
    } else if (!earning) {
      const debitAccount = paymentOrder.contextType === "catalog_hold"
        ? accountDescriptors.serviceEscrow(paymentOrder.currency)
        : paymentOrder.contextType === "wallet_topup"
          ? accountDescriptors.customerWallet(paymentOrder.userId, paymentOrder.currency)
          : accountDescriptors.platformRevenue(paymentOrder.currency);
      lines.push({
        account: debitAccount,
        direction: "debit",
        amountMinor: normalizedAmount,
        description: "Reverse customer payment",
      });
    } else {
      // A retry after the earning was already reversed is safe because the
      // ledger idempotency key returns the original transaction.
      lines.push({
        account: accountDescriptors.serviceEscrow(paymentOrder.currency),
        direction: "debit",
        amountMinor: normalizedAmount,
        description: "Refund retry placeholder",
      });
    }

    lines.push({
      account: accountDescriptors.gatewayClearing(paymentOrder.currency),
      direction: "credit",
      amountMinor: normalizedAmount,
      description: "Refund returned through payment gateway",
    });

    const transaction = await postLedgerTransaction({
      idempotencyKey: `refund-processed:${gatewayRefundId || refundRecord._id}`,
      eventType: "REFUND_PROCESSED",
      referenceType: "Refund",
      referenceId: refundRecord._id,
      currency: paymentOrder.currency,
      description: "Customer refund processed",
      metadata: {
        paymentOrderId: paymentOrder._id,
        serviceBookingId: serviceBooking?._id || null,
        gatewayRefundId,
      },
      lines,
    });

    if (earning && earning.status === "AVAILABLE") {
      earning.status = "REVERSED";
      await earning.save();
      await ServiceBooking.updateOne(
        { _id: serviceBooking._id },
        { $set: { "settlement.status": "REVERSED" } },
      );
    }
    if (paymentOrder.contextType === "wallet_topup") {
      await WalletTransaction.findOneAndUpdate(
        { referenceId: `refund:${gatewayRefundId || refundRecord._id}`, type: "debit" },
        {
          $setOnInsert: {
            userId: paymentOrder.userId,
            amount: normalizedAmount / 100,
            currency: paymentOrder.currency,
            type: "debit",
            description: "Wallet top-up refund",
            status: "success",
          },
        },
        { upsert: true, new: true, runValidators: true },
      );
    }

    refundRecord.accounting = {
      status: "POSTED",
      ledgerTransactionId: transaction._id,
      postedAt: transaction.postedAt,
      failureReason: "",
    };
    await refundRecord.save();
    return { refund: refundRecord, transaction };
  } catch (error) {
    await Refund.updateOne(
      { _id: refundRecord._id },
      { $set: { "accounting.status": "FAILED", "accounting.failureReason": failureText(error) } },
    ).catch(() => undefined);
    throw error;
  }
};

module.exports = {
  calculateSettlement,
  getCommissionBps,
  recordCapturedPayment,
  recordProcessedRefund,
  settleCompletedServiceBooking,
  upsertRefundRecord,
};
