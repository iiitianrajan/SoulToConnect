const mongoose = require("mongoose");
const LedgerAccount = require("../models/LedgerAccount");
const LedgerTransaction = require("../models/LedgerTransaction");
const LedgerEntry = require("../models/LedgerEntry");

const normalizeCurrency = (currency) => {
  const normalized = String(currency || "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalized)) throw new Error("A valid three-letter currency is required");
  return normalized;
};

const platformAccount = (suffix, name, category, currency) => {
  const normalizedCurrency = normalizeCurrency(currency);
  return {
    key: `platform:${suffix}:${normalizedCurrency}`,
    name: `${name} (${normalizedCurrency})`,
    category,
    ownerType: "platform",
    ownerId: null,
    currency: normalizedCurrency,
  };
};

const accountDescriptors = {
  gatewayClearing: (currency) => platformAccount("gateway-clearing", "Razorpay clearing", "asset", currency),
  serviceEscrow: (currency) => platformAccount("service-escrow", "Customer service funds held", "liability", currency),
  platformRevenue: (currency) => platformAccount("service-revenue", "SoulToConnect revenue", "revenue", currency),
  customerWallet: (userId, currency) => {
    const normalizedCurrency = normalizeCurrency(currency);
    return {
      key: `customer:${String(userId)}:wallet:${normalizedCurrency}`,
      name: `Customer wallet ${String(userId).slice(-6)} (${normalizedCurrency})`,
      category: "liability",
      ownerType: "customer",
      ownerId: userId,
      currency: normalizedCurrency,
    };
  },
  providerPayable: (providerId, currency) => {
    const normalizedCurrency = normalizeCurrency(currency);
    return {
      key: `provider:${String(providerId)}:payable:${normalizedCurrency}`,
      name: `Provider payable ${String(providerId).slice(-6)} (${normalizedCurrency})`,
      category: "liability",
      ownerType: "provider",
      ownerId: providerId,
      currency: normalizedCurrency,
    };
  },
};

const assertMinorAmount = (amount, label = "Amount") => {
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new Error(`${label} must be a positive integer in minor units`);
  }
};

const mergeLedgerLines = (lines, currency) => {
  const normalizedCurrency = normalizeCurrency(currency);
  const merged = new Map();

  for (const line of lines || []) {
    if (!line || line.amountMinor === 0) continue;
    assertMinorAmount(line.amountMinor, "Ledger line amount");
    if (!line.account?.key || !line.account?.name || !line.account?.category || !line.account?.ownerType) {
      throw new Error("Every ledger line requires a complete account descriptor");
    }
    if (!["debit", "credit"].includes(line.direction)) throw new Error("Ledger direction must be debit or credit");
    if (normalizeCurrency(line.account.currency) !== normalizedCurrency) {
      throw new Error("All ledger accounts must use the transaction currency");
    }

    const key = `${line.account.key}|${line.direction}`;
    const previous = merged.get(key);
    if (previous) previous.amountMinor += line.amountMinor;
    else merged.set(key, { ...line, description: String(line.description || "").slice(0, 300) });
  }

  return [...merged.values()];
};

const validateBalancedLines = (lines, currency) => {
  const merged = mergeLedgerLines(lines, currency);
  const totalDebitMinor = merged
    .filter((line) => line.direction === "debit")
    .reduce((total, line) => total + line.amountMinor, 0);
  const totalCreditMinor = merged
    .filter((line) => line.direction === "credit")
    .reduce((total, line) => total + line.amountMinor, 0);

  assertMinorAmount(totalDebitMinor, "Total debit");
  assertMinorAmount(totalCreditMinor, "Total credit");
  if (totalDebitMinor !== totalCreditMinor) {
    throw new Error(`Unbalanced ledger transaction: debit ${totalDebitMinor}, credit ${totalCreditMinor}`);
  }

  return { lines: merged, totalDebitMinor, totalCreditMinor };
};

const resolveAccount = (descriptor, session) => LedgerAccount.findOneAndUpdate(
  { key: descriptor.key },
  {
    $setOnInsert: {
      name: descriptor.name,
      category: descriptor.category,
      ownerType: descriptor.ownerType,
      ownerId: descriptor.ownerId || null,
      currency: descriptor.currency,
      status: "active",
    },
  },
  { upsert: true, new: true, runValidators: true, session },
);

const postLedgerTransaction = async ({
  idempotencyKey,
  eventType,
  referenceType,
  referenceId,
  currency,
  description,
  metadata = {},
  lines,
}) => {
  const normalizedKey = String(idempotencyKey || "").trim();
  if (!normalizedKey) throw new Error("Ledger idempotency key is required");

  // Ensure uniqueness constraints exist before the first webhook can race
  // another verification request on a fresh deployment.
  await Promise.all([LedgerAccount.init(), LedgerTransaction.init(), LedgerEntry.init()]);

  const existing = await LedgerTransaction.findOne({ idempotencyKey: normalizedKey });
  if (existing) return existing;

  const normalizedCurrency = normalizeCurrency(currency);
  const balanced = validateBalancedLines(lines, normalizedCurrency);
  const session = await mongoose.startSession();
  let postedTransaction = null;

  try {
    await session.withTransaction(async () => {
      const duplicate = await LedgerTransaction.findOne({ idempotencyKey: normalizedKey }).session(session);
      if (duplicate) {
        postedTransaction = duplicate;
        return;
      }

      const accountByKey = new Map();
      for (const line of balanced.lines) {
        if (!accountByKey.has(line.account.key)) {
          const account = await resolveAccount(line.account, session);
          accountByKey.set(line.account.key, account);
        }
      }

      [postedTransaction] = await LedgerTransaction.create([{
        idempotencyKey: normalizedKey,
        eventType,
        referenceType: String(referenceType),
        referenceId: String(referenceId),
        currency: normalizedCurrency,
        description: String(description || "Financial transaction").trim().slice(0, 500),
        totalDebitMinor: balanced.totalDebitMinor,
        totalCreditMinor: balanced.totalCreditMinor,
        metadata,
        postedAt: new Date(),
      }], { session });

      await LedgerEntry.insertMany(
        balanced.lines.map((line) => ({
          transactionId: postedTransaction._id,
          accountId: accountByKey.get(line.account.key)._id,
          direction: line.direction,
          amountMinor: line.amountMinor,
          currency: normalizedCurrency,
          description: line.description,
        })),
        { session },
      );
    });
    return postedTransaction;
  } catch (error) {
    if (error?.code === 11000) {
      const duplicate = await LedgerTransaction.findOne({ idempotencyKey: normalizedKey });
      if (duplicate) return duplicate;
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

module.exports = {
  accountDescriptors,
  mergeLedgerLines,
  normalizeCurrency,
  postLedgerTransaction,
  validateBalancedLines,
};
