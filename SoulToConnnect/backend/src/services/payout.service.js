const mongoose = require("mongoose");
const crypto = require("crypto");
const Provider = require("../models/provider.model");
const ProviderEarning = require("../models/ProviderEarning");
const Payout = require("../models/Payout");
const ServiceBooking = require("../models/ServiceBooking");
const { accountDescriptors, normalizeCurrency, postLedgerTransaction } = require("./ledger.service");

const getMinimumPayoutMinor = () => {
  const configured = Number(process.env.MIN_PAYOUT_MINOR ?? 10000);
  return Number.isSafeInteger(configured) && configured > 0 ? configured : 10000;
};

const getVerifiedProvider = async (userId) => {
  const provider = await Provider.findOne({
    userId,
    "verification.status": "verified",
  });
  if (!provider) {
    const error = new Error("A verified provider profile is required");
    error.status = 403;
    throw error;
  }
  return provider;
};

const requestProviderPayout = async (userId, requestedCurrency) => {
  await Promise.all([Payout.init(), ProviderEarning.init()]);
  const provider = await getVerifiedProvider(userId);
  const currency = normalizeCurrency(requestedCurrency || process.env.DEFAULT_CURRENCY || "INR");
  const existing = await Payout.findOne({ providerId: provider._id, currency, isOpen: true });
  if (existing) {
    const error = new Error("An open payout request already exists for this currency");
    error.status = 409;
    error.payout = existing;
    throw error;
  }

  const earnings = await ProviderEarning.find({
    providerId: provider._id,
    currency,
    status: "AVAILABLE",
    netMinor: { $gt: 0 },
  }).sort({ availableAt: 1 });
  const amountMinor = earnings.reduce((total, earning) => total + earning.netMinor, 0);
  const minimumMinor = getMinimumPayoutMinor();
  if (!earnings.length || amountMinor < minimumMinor) {
    const error = new Error(
      `At least ${minimumMinor} minor units of available earnings are required for payout`,
    );
    error.status = 409;
    error.availableMinor = amountMinor;
    error.minimumMinor = minimumMinor;
    throw error;
  }

  const session = await mongoose.startSession();
  let payout;
  try {
    await session.withTransaction(async () => {
      const earningIds = earnings.map((earning) => earning._id);
      [payout] = await Payout.create([{
        providerId: provider._id,
        providerUserId: provider.userId,
        earningIds,
        amountMinor,
        currency,
        status: "REQUESTED",
        isOpen: true,
        requestedAt: new Date(),
      }], { session });

      const reserved = await ProviderEarning.updateMany(
        { _id: { $in: earningIds }, providerId: provider._id, status: "AVAILABLE" },
        { $set: { status: "PAYOUT_PENDING", payoutId: payout._id } },
        { session },
      );
      if (reserved.modifiedCount !== earningIds.length) {
        throw new Error("Available earnings changed while the payout was being requested");
      }
      await ServiceBooking.updateMany(
        { "settlement.earningId": { $in: earningIds } },
        { $set: { "settlement.status": "PAYOUT_PENDING" } },
        { session },
      );
    });
    return payout;
  } catch (error) {
    if (error?.code === 11000) {
      const duplicate = await Payout.findOne({ providerId: provider._id, currency, isOpen: true });
      if (duplicate) {
        const conflict = new Error("An open payout request already exists for this currency");
        conflict.status = 409;
        conflict.payout = duplicate;
        throw conflict;
      }
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

const releaseReservedEarnings = async (payout, nextStatus, adminUserId, failureReason = "") => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updated = await Payout.findOneAndUpdate(
        {
          _id: payout._id,
          isOpen: true,
          status: payout.status,
          settlementLock: { $in: ["", null] },
        },
        {
          $set: {
            status: nextStatus,
            isOpen: false,
            reviewedAt: new Date(),
            reviewedBy: adminUserId,
            failureReason: String(failureReason || "").slice(0, 500),
          },
        },
        { new: true, session },
      );
      if (!updated) throw new Error("Payout is no longer open");
      const released = await ProviderEarning.updateMany(
        { _id: { $in: payout.earningIds }, payoutId: payout._id, status: "PAYOUT_PENDING" },
        { $set: { status: "AVAILABLE", payoutId: null } },
        { session },
      );
      if (released.modifiedCount !== payout.earningIds.length) {
        throw new Error("One or more payout earnings are no longer reserved");
      }
      await ServiceBooking.updateMany(
        { "settlement.earningId": { $in: payout.earningIds } },
        { $set: { "settlement.status": "AVAILABLE" } },
        { session },
      );
      payout = updated;
    });
    return payout;
  } finally {
    await session.endSession();
  }
};

const markPayoutPaid = async (payout, adminUserId, settlementReference) => {
  const reference = String(settlementReference || "").trim().slice(0, 200);
  if (!reference) {
    const error = new Error("A bank or payout-partner settlement reference is required");
    error.status = 400;
    throw error;
  }
  const referenceKey = reference.toUpperCase();
  const duplicateReference = await Payout.findOne({
    _id: { $ne: payout._id },
    settlementReferenceKey: referenceKey,
  }).select("_id").lean();
  if (duplicateReference) {
    const error = new Error("This settlement reference is already assigned to another payout");
    error.status = 409;
    throw error;
  }

  const settlementLock = crypto.randomUUID();
  const claimedPayout = await Payout.findOneAndUpdate(
    {
      _id: payout._id,
      isOpen: true,
      status: { $in: ["APPROVED", "PROCESSING"] },
      settlementLock: { $in: ["", null] },
    },
    { $set: { status: "PROCESSING", settlementLock } },
    { new: true },
  );
  if (!claimedPayout) {
    const error = new Error("Payout is being updated by another finance administrator");
    error.status = 409;
    throw error;
  }
  payout = claimedPayout;

  let transaction;
  try {
    transaction = await postLedgerTransaction({
      idempotencyKey: `payout-paid:${payout._id}`,
      eventType: "PAYOUT_PAID",
      referenceType: "Payout",
      referenceId: payout._id,
      currency: payout.currency,
      description: "Provider payout settled",
      metadata: {
        providerId: payout.providerId,
        settlementReference: reference,
      },
      lines: [
        {
          account: accountDescriptors.providerPayable(payout.providerId, payout.currency),
          direction: "debit",
          amountMinor: payout.amountMinor,
          description: "Reduce provider payable balance",
        },
        {
          account: accountDescriptors.gatewayClearing(payout.currency),
          direction: "credit",
          amountMinor: payout.amountMinor,
          description: "Funds transferred to provider",
        },
      ],
    });
  } catch (error) {
    await Payout.updateOne(
      { _id: payout._id, settlementLock },
      { $set: { settlementLock: "" } },
    ).catch(() => undefined);
    throw error;
  }

  const session = await mongoose.startSession();
  let updatedPayout;
  try {
    await session.withTransaction(async () => {
      updatedPayout = await Payout.findOneAndUpdate(
        { _id: payout._id, isOpen: true, status: "PROCESSING", settlementLock },
        {
          $set: {
            status: "PAID",
            isOpen: false,
            paidAt: new Date(),
            reviewedAt: payout.reviewedAt || new Date(),
            reviewedBy: payout.reviewedBy || adminUserId,
            settlementReference: reference,
            settlementReferenceKey: referenceKey,
            failureReason: "",
            settlementLock: "",
          },
        },
        { new: true, session },
      );
      if (!updatedPayout) throw new Error("Only an approved or processing payout can be marked paid");

      const paidEarnings = await ProviderEarning.updateMany(
        { _id: { $in: payout.earningIds }, payoutId: payout._id, status: "PAYOUT_PENDING" },
        { $set: { status: "PAID", paidAt: new Date() } },
        { session },
      );
      if (paidEarnings.modifiedCount !== payout.earningIds.length) {
        throw new Error("One or more payout earnings are no longer reserved");
      }
      await ServiceBooking.updateMany(
        { "settlement.earningId": { $in: payout.earningIds } },
        { $set: { "settlement.status": "PAID" } },
        { session },
      );
    });
    return { payout: updatedPayout, transaction };
  } catch (error) {
    await Payout.updateOne(
      { _id: payout._id, settlementLock },
      { $set: { settlementLock: "" } },
    ).catch(() => undefined);
    throw error;
  } finally {
    await session.endSession();
  }
};

const updatePayoutStatus = async ({ payoutId, status, adminUserId, settlementReference, failureReason }) => {
  if (!mongoose.isValidObjectId(payoutId)) {
    const error = new Error("Invalid payout ID");
    error.status = 400;
    throw error;
  }
  const nextStatus = String(status || "").toUpperCase();
  const payout = await Payout.findById(payoutId);
  if (!payout) {
    const error = new Error("Payout request not found");
    error.status = 404;
    throw error;
  }
  if (!payout.isOpen) {
    const error = new Error(`Payout is already ${payout.status.toLowerCase()}`);
    error.status = 409;
    throw error;
  }

  const allowed = {
    REQUESTED: ["APPROVED", "REJECTED"],
    APPROVED: ["PROCESSING", "PAID", "REJECTED", "FAILED"],
    PROCESSING: ["PAID", "FAILED"],
  };
  if (!allowed[payout.status]?.includes(nextStatus)) {
    const error = new Error(`Cannot change payout from ${payout.status} to ${nextStatus || "an empty status"}`);
    error.status = 409;
    throw error;
  }

  if (["REJECTED", "FAILED"].includes(nextStatus)) {
    if (!String(failureReason || "").trim()) {
      const error = new Error(`${nextStatus === "REJECTED" ? "Rejection" : "Failure"} reason is required`);
      error.status = 400;
      throw error;
    }
    return { payout: await releaseReservedEarnings(payout, nextStatus, adminUserId, failureReason) };
  }
  if (nextStatus === "PAID") {
    return markPayoutPaid(payout, adminUserId, settlementReference);
  }

  const updatedPayout = await Payout.findOneAndUpdate(
    { _id: payout._id, isOpen: true, status: payout.status, settlementLock: { $in: ["", null] } },
    {
      $set: {
        status: nextStatus,
        reviewedAt: new Date(),
        reviewedBy: adminUserId,
        failureReason: "",
      },
    },
    { new: true },
  );
  if (!updatedPayout) {
    const error = new Error("Payout status changed; refresh and try again");
    error.status = 409;
    throw error;
  }
  return { payout: updatedPayout };
};

module.exports = {
  getMinimumPayoutMinor,
  getVerifiedProvider,
  requestProviderPayout,
  updatePayoutStatus,
};
