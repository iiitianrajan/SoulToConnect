const mongoose = require("mongoose");
const PaymentOrder = require("../models/PaymentOrder");
const ServiceBooking = require("../models/ServiceBooking");
const Booking = require("../models/Booking");
const ProviderEarning = require("../models/ProviderEarning");
const Payout = require("../models/Payout");
const Refund = require("../models/Refund");
const LedgerTransaction = require("../models/LedgerTransaction");
const LedgerEntry = require("../models/LedgerEntry");
const { getMinimumPayoutMinor, getVerifiedProvider, requestProviderPayout, updatePayoutStatus } = require("../services/payout.service");
const { recordCapturedPayment, recordProcessedRefund, settleCompletedServiceBooking } = require("../services/financial.service");

const pageOptions = (req, maximum = 100) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(maximum, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  return { page, limit, skip: (page - 1) * limit };
};

const getMyPaymentsController = async (req, res) => {
  try {
    const { page, limit, skip } = pageOptions(req, 50);
    const filter = { userId: req.user._id };
    const [orders, total, paymentSummaryRows, refundSummaryRows] = await Promise.all([
      PaymentOrder.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      PaymentOrder.countDocuments(filter),
      PaymentOrder.aggregate([
        { $match: { userId: req.user._id, status: { $in: ["paid", "paid_needs_review"] } } },
        {
          $group: {
            _id: "$currency",
            debitMinor: { $sum: "$amountMinor" },
            paymentCount: { $sum: 1 },
          },
        },
      ]),
      Refund.aggregate([
        { $match: { userId: req.user._id, status: "PROCESSED" } },
        {
          $group: {
            _id: "$currency",
            refundMinor: { $sum: "$amountMinor" },
            refundCount: { $sum: 1 },
          },
        },
      ]),
    ]);
    const paymentOrderIds = orders.map((order) => order._id);
    const legacyBookingIds = orders.map((order) => order.bookingId).filter(Boolean);
    const [serviceBookings, legacyBookings, refundRecords] = await Promise.all([
      ServiceBooking.find({ paymentOrderId: { $in: paymentOrderIds } })
        .select("paymentOrderId status slot deliveryMode payment settlement serviceId providerId")
        .populate("serviceId", "name image category")
        .populate("providerId", "fullName profileImage")
        .lean(),
      Booking.find({ _id: { $in: legacyBookingIds } }).select("puja status slot").populate("puja", "name image").lean(),
      Refund.find({ userId: req.user._id, paymentOrderId: { $in: paymentOrderIds } }).lean(),
    ]);
    const serviceByPayment = new Map(serviceBookings.map((booking) => [String(booking.paymentOrderId), booking]));
    const legacyById = new Map(legacyBookings.map((booking) => [String(booking._id), booking]));
    const refundByPayment = new Map(refundRecords.map((refund) => [String(refund.paymentOrderId), refund]));

    const payments = orders.map((order) => ({
      ...order,
      serviceBooking: serviceByPayment.get(String(order._id)) || null,
      pujaBooking: order.bookingId ? legacyById.get(String(order.bookingId)) || null : null,
    }));
    const paymentTitle = (payment) => payment.serviceBooking?.serviceId?.name
      || payment.pujaBooking?.puja?.name
      || (payment.contextType === "wallet_topup"
        ? "Historic wallet top-up"
        : "SoulToConnect payment");

    const activity = [];
    for (const payment of payments) {
      if (["paid", "paid_needs_review"].includes(payment.status)) {
        activity.push({
          id: `payment:${payment._id}`,
          type: "PAYMENT_DEBIT",
          direction: "DEBIT",
          paymentOrderId: payment._id,
          title: paymentTitle(payment),
          contextType: payment.contextType,
          amountMinor: payment.amountMinor,
          currency: payment.currency,
          status: payment.status === "paid" ? "PAID" : "REVIEW",
          gatewayReference: payment.gatewayPaymentId || payment.gatewayOrderId,
          occurredAt: payment.paidAt || payment.createdAt,
          receiptAvailable: true,
        });
      }

      const refundRecord = refundByPayment.get(String(payment._id));
      const refundStatus = refundRecord?.status || payment.refund?.status;
      if (refundStatus && refundStatus !== "NOT_REQUIRED") {
        const amountMinor = refundRecord?.amountMinor || payment.refund?.amountMinor || 0;
        activity.push({
          id: `refund:${refundRecord?._id || payment.refund?.refundId || payment._id}`,
          type: "REFUND_CREDIT",
          direction: refundStatus === "PROCESSED" ? "CREDIT" : "PENDING",
          paymentOrderId: payment._id,
          title: `Refund - ${paymentTitle(payment)}`,
          contextType: payment.contextType,
          amountMinor,
          currency: payment.currency,
          status: refundStatus,
          gatewayReference: refundRecord?.gatewayRefundId || payment.refund?.refundId || "",
          occurredAt: refundRecord?.processedAt
            || payment.refund?.processedAt
            || refundRecord?.requestedAt
            || payment.refund?.requestedAt
            || payment.updatedAt,
          receiptAvailable: true,
        });
      }
    }
    activity.sort((left, right) => new Date(right.occurredAt) - new Date(left.occurredAt));

    const summary = {};
    for (const row of paymentSummaryRows) {
      summary[row._id] = {
        debitMinor: row.debitMinor,
        refundMinor: 0,
        netPaidMinor: row.debitMinor,
        paymentCount: row.paymentCount,
        refundCount: 0,
      };
    }
    for (const row of refundSummaryRows) {
      const current = summary[row._id] || {
        debitMinor: 0,
        refundMinor: 0,
        netPaidMinor: 0,
        paymentCount: 0,
        refundCount: 0,
      };
      current.refundMinor = row.refundMinor;
      current.refundCount = row.refundCount;
      current.netPaidMinor = current.debitMinor - row.refundMinor;
      summary[row._id] = current;
    }

    return res.json({
      success: true,
      payments,
      activity,
      summary,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("GET PAYMENT HISTORY ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to load payment history" });
  }
};

const getPaymentInvoiceController = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid payment ID" });
    }
    const payment = await PaymentOrder.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!payment) return res.status(404).json({ success: false, message: "Payment not found" });

    const [serviceBooking, pujaBooking] = await Promise.all([
      ServiceBooking.findOne({ paymentOrderId: payment._id })
        .populate("serviceId", "name category")
        .populate("providerId", "fullName")
        .lean(),
      payment.bookingId
        ? Booking.findById(payment.bookingId).populate("puja", "name").lean()
        : null,
    ]);
    return res.json({
      success: true,
      invoice: {
        number: `STC-${String(payment._id).slice(-10).toUpperCase()}`,
        issuedAt: payment.paidAt || payment.createdAt,
        customer: { name: req.user.name, email: req.user.email, phone: req.user.phone },
        payment: {
          id: payment._id,
          gateway: payment.gateway,
          gatewayOrderId: payment.gatewayOrderId,
          gatewayPaymentId: payment.gatewayPaymentId,
          contextType: payment.contextType,
          amountMinor: payment.amountMinor,
          currency: payment.currency,
          status: payment.status,
          refund: payment.refund,
        },
        serviceBooking,
        pujaBooking,
      },
    });
  } catch (error) {
    console.error("GET PAYMENT INVOICE ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to load invoice" });
  }
};

const getProviderFinanceController = async (req, res) => {
  try {
    const provider = await getVerifiedProvider(req.user._id);
    const [earnings, payouts, balanceRows] = await Promise.all([
      ProviderEarning.find({ providerId: provider._id })
        .populate({ path: "bookingId", select: "slot execution.completedAt serviceId", populate: { path: "serviceId", select: "name" } })
        .sort({ availableAt: -1 })
        .limit(200)
        .lean(),
      Payout.find({ providerId: provider._id }).sort({ createdAt: -1 }).limit(100).lean(),
      ProviderEarning.aggregate([
        { $match: { providerId: provider._id } },
        { $group: {
          _id: "$currency",
          availableMinor: { $sum: { $cond: [{ $eq: ["$status", "AVAILABLE"] }, "$netMinor", 0] } },
          pendingMinor: { $sum: { $cond: [{ $eq: ["$status", "PAYOUT_PENDING"] }, "$netMinor", 0] } },
          paidMinor: { $sum: { $cond: [{ $eq: ["$status", "PAID"] }, "$netMinor", 0] } },
          reversedMinor: { $sum: { $cond: [{ $eq: ["$status", "REVERSED"] }, "$netMinor", 0] } },
          grossMinor: { $sum: { $cond: [{ $ne: ["$status", "REVERSED"] }, "$grossMinor", 0] } },
          commissionMinor: { $sum: { $cond: [{ $ne: ["$status", "REVERSED"] }, "$commissionMinor", 0] } },
          netEarnedMinor: { $sum: { $cond: [{ $ne: ["$status", "REVERSED"] }, "$netMinor", 0] } },
        } },
      ]),
    ]);
    const balances = Object.fromEntries(balanceRows.map((row) => [row._id, {
      availableMinor: row.availableMinor,
      pendingMinor: row.pendingMinor,
      paidMinor: row.paidMinor,
      reversedMinor: row.reversedMinor,
      grossMinor: row.grossMinor,
      commissionMinor: row.commissionMinor,
      netEarnedMinor: row.netEarnedMinor,
    }]));
    return res.json({
      success: true,
      provider: { id: provider._id, fullName: provider.fullName },
      balances,
      minimumPayoutMinor: getMinimumPayoutMinor(),
      earnings,
      payouts,
    });
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, message: error.message || "Unable to load provider finance" });
  }
};

const requestProviderPayoutController = async (req, res) => {
  try {
    const payout = await requestProviderPayout(req.user._id, req.body.currency);
    return res.status(201).json({
      success: true,
      message: "Payout requested. An administrator will record the bank settlement after review.",
      payout,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || "Unable to request payout",
      availableMinor: error.availableMinor,
      minimumMinor: error.minimumMinor,
      payout: error.payout,
    });
  }
};

const getAdminFinanceOverviewController = async (_req, res) => {
  try {
    const [payments, earnings, payouts, refunds, reconciliation, manualReviews, manualReviewCount] = await Promise.all([
      PaymentOrder.aggregate([
        { $match: { status: { $in: ["paid", "paid_needs_review"] } } },
        { $group: { _id: { currency: "$currency", contextType: "$contextType" }, amountMinor: { $sum: "$amountMinor" }, count: { $sum: 1 } } },
        { $sort: { "_id.currency": 1, "_id.contextType": 1 } },
      ]),
      ProviderEarning.aggregate([
        { $group: {
          _id: "$currency",
          grossMinor: { $sum: { $cond: [{ $ne: ["$status", "REVERSED"] }, "$grossMinor", 0] } },
          commissionMinor: { $sum: { $cond: [{ $ne: ["$status", "REVERSED"] }, "$commissionMinor", 0] } },
          providerNetMinor: { $sum: { $cond: [{ $ne: ["$status", "REVERSED"] }, "$netMinor", 0] } },
          availableMinor: { $sum: { $cond: [{ $eq: ["$status", "AVAILABLE"] }, "$netMinor", 0] } },
          pendingMinor: { $sum: { $cond: [{ $eq: ["$status", "PAYOUT_PENDING"] }, "$netMinor", 0] } },
          paidMinor: { $sum: { $cond: [{ $eq: ["$status", "PAID"] }, "$netMinor", 0] } },
        } },
      ]),
      Payout.aggregate([
        { $group: { _id: { currency: "$currency", status: "$status" }, amountMinor: { $sum: "$amountMinor" }, count: { $sum: 1 } } },
      ]),
      Refund.aggregate([
        { $group: { _id: { currency: "$currency", status: "$status" }, amountMinor: { $sum: "$amountMinor" }, count: { $sum: 1 } } },
      ]),
      Promise.all([
        PaymentOrder.countDocuments({
          status: { $in: ["paid", "paid_needs_review"] },
          $or: [
            { "accounting.status": { $exists: false } },
            { "accounting.status": { $in: ["PENDING", "FAILED"] } },
          ],
        }),
        ServiceBooking.countDocuments({
          status: "COMPLETED",
          $or: [
            { "settlement.status": { $exists: false } },
            { "settlement.status": { $in: ["PENDING", "FAILED"] } },
          ],
        }),
        Refund.countDocuments({ status: "PROCESSED", "accounting.status": { $ne: "POSTED" } }),
      ]),
      PaymentOrder.find({
        $or: [{ status: "paid_needs_review" }, { "accounting.status": "REVIEW" }],
      })
        .select("userId gatewayOrderId gatewayPaymentId amountMinor currency contextType status failureReason accounting paidAt")
        .populate("userId", "name email phone")
        .sort({ paidAt: -1 })
        .limit(20)
        .lean(),
      PaymentOrder.countDocuments({
        $or: [{ status: "paid_needs_review" }, { "accounting.status": "REVIEW" }],
      }),
    ]);
    return res.json({
      success: true,
      payments,
      earnings,
      payouts,
      refunds,
      reconciliation: {
        paymentCaptures: reconciliation[0],
        serviceSettlements: reconciliation[1],
        refunds: reconciliation[2],
        total: reconciliation.reduce((sum, value) => sum + value, 0),
      },
      manualReviews,
      manualReviewCount,
    });
  } catch (error) {
    console.error("ADMIN FINANCE OVERVIEW ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to load finance overview" });
  }
};

const getAdminLedgerController = async (req, res) => {
  try {
    const { page, limit, skip } = pageOptions(req, 100);
    const filter = {};
    if (req.query.currency) filter.currency = String(req.query.currency).toUpperCase();
    if (req.query.eventType) filter.eventType = String(req.query.eventType).toUpperCase();
    const [transactions, total] = await Promise.all([
      LedgerTransaction.find(filter).sort({ postedAt: -1 }).skip(skip).limit(limit).lean(),
      LedgerTransaction.countDocuments(filter),
    ]);
    const entries = await LedgerEntry.find({ transactionId: { $in: transactions.map((transaction) => transaction._id) } })
      .populate("accountId", "key name category ownerType ownerId")
      .sort({ createdAt: 1 })
      .lean();
    const entriesByTransaction = new Map();
    for (const entry of entries) {
      const key = String(entry.transactionId);
      if (!entriesByTransaction.has(key)) entriesByTransaction.set(key, []);
      entriesByTransaction.get(key).push(entry);
    }
    return res.json({
      success: true,
      transactions: transactions.map((transaction) => ({
        ...transaction,
        entries: entriesByTransaction.get(String(transaction._id)) || [],
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("ADMIN LEDGER ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to load the financial ledger" });
  }
};

const getAdminPayoutsController = async (req, res) => {
  try {
    const { page, limit, skip } = pageOptions(req, 100);
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status).toUpperCase();
    const [payouts, total] = await Promise.all([
      Payout.find(filter)
        .populate("providerId", "fullName profileImage")
        .populate("providerUserId", "name email phone")
        .populate("reviewedBy", "name email")
        .sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Payout.countDocuments(filter),
    ]);
    return res.json({ success: true, payouts, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to load payouts" });
  }
};

const getAdminRefundsController = async (req, res) => {
  try {
    const { page, limit, skip } = pageOptions(req, 100);
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status).toUpperCase();
    const [refunds, total] = await Promise.all([
      Refund.find(filter)
        .populate("userId", "name email phone")
        .populate("serviceBookingId", "status slot")
        .sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Refund.countDocuments(filter),
    ]);
    return res.json({ success: true, refunds, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to load refunds" });
  }
};

const updateAdminPayoutController = async (req, res) => {
  try {
    const result = await updatePayoutStatus({
      payoutId: req.params.id,
      status: req.body.status,
      adminUserId: req.user._id,
      settlementReference: req.body.settlementReference,
      failureReason: req.body.failureReason,
    });
    return res.json({ success: true, message: `Payout marked ${result.payout.status.toLowerCase()}`, ...result });
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, message: error.message || "Unable to update payout" });
  }
};

const reconcileFinanceController = async (_req, res) => {
  const result = { paymentCaptures: { repaired: 0, failed: 0 }, serviceSettlements: { repaired: 0, failed: 0 }, refunds: { repaired: 0, failed: 0 } };
  try {
    const paymentOrders = await PaymentOrder.find({
      status: { $in: ["paid", "paid_needs_review"] },
      $or: [
        { "accounting.status": { $exists: false } },
        { "accounting.status": { $in: ["PENDING", "FAILED"] } },
      ],
    }).limit(50);
    for (const paymentOrder of paymentOrders) {
      try { await recordCapturedPayment(paymentOrder); result.paymentCaptures.repaired += 1; }
      catch { result.paymentCaptures.failed += 1; }
    }

    const serviceBookings = await ServiceBooking.find({
      status: "COMPLETED",
      $or: [
        { "settlement.status": { $exists: false } },
        { "settlement.status": { $in: ["PENDING", "FAILED"] } },
      ],
    }).limit(50);
    for (const booking of serviceBookings) {
      try { await settleCompletedServiceBooking(booking); result.serviceSettlements.repaired += 1; }
      catch { result.serviceSettlements.failed += 1; }
    }

    const refunds = await Refund.find({ status: "PROCESSED", "accounting.status": { $ne: "POSTED" } }).limit(50);
    for (const refund of refunds) {
      try {
        await recordProcessedRefund({
          paymentOrder: refund.paymentOrderId,
          serviceBooking: refund.serviceBookingId
            ? await ServiceBooking.findById(refund.serviceBookingId)
            : null,
          gatewayRefundId: refund.gatewayRefundId,
          amountMinor: refund.amountMinor,
          reason: refund.reason,
        });
        result.refunds.repaired += 1;
      } catch { result.refunds.failed += 1; }
    }
    return res.json({ success: true, message: "Financial reconciliation finished", result });
  } catch (error) {
    console.error("FINANCE RECONCILIATION ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to complete financial reconciliation", result });
  }
};

module.exports = {
  getAdminFinanceOverviewController,
  getAdminLedgerController,
  getAdminPayoutsController,
  getAdminRefundsController,
  getMyPaymentsController,
  getPaymentInvoiceController,
  getProviderFinanceController,
  reconcileFinanceController,
  requestProviderPayoutController,
  updateAdminPayoutController,
};
