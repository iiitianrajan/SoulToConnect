/* eslint-disable no-console */
require('dotenv').config();
const mongoose = require('mongoose');

const CONFIRM_FLAG = '--confirm';

const collectionNames = async (db) => new Set(
  (await db.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name),
);

const inspectLegacyData = async (db, names) => {
  const count = async (name, filter = {}) => (
    names.has(name) ? db.collection(name).countDocuments(filter) : 0
  );

  const paymentOrders = names.has('paymentorders')
    ? await db.collection('paymentorders')
      .find({ contextType: 'puja_booking' })
      .project({ _id: 1, 'accounting.ledgerTransactionId': 1 })
      .toArray()
    : [];
  const paymentOrderIds = paymentOrders.map(({ _id }) => _id);

  const refunds = paymentOrderIds.length && names.has('refunds')
    ? await db.collection('refunds')
      .find({ paymentOrderId: { $in: paymentOrderIds } })
      .project({ _id: 1, 'accounting.ledgerTransactionId': 1 })
      .toArray()
    : [];

  const referenceIds = [
    ...paymentOrderIds.map(String),
    ...refunds.map(({ _id }) => String(_id)),
  ];
  const recordedLedgerIds = [...paymentOrders, ...refunds]
    .map((document) => document.accounting?.ledgerTransactionId)
    .filter(Boolean);

  const ledgerTransactions = names.has('ledgertransactions')
    ? await db.collection('ledgertransactions')
      .find({
        $or: [
          { _id: { $in: recordedLedgerIds } },
          {
            referenceType: { $in: ['PaymentOrder', 'Refund'] },
            referenceId: { $in: referenceIds },
          },
        ],
      })
      .project({ _id: 1 })
      .toArray()
    : [];
  const ledgerTransactionIds = ledgerTransactions.map(({ _id }) => _id);

  return {
    ids: {
      paymentOrderIds,
      refundIds: refunds.map(({ _id }) => _id),
      ledgerTransactionIds,
    },
    summary: {
      database: db.databaseName,
      legacy: {
        pujas: await count('pujas'),
        bookings: await count('bookings'),
        paymentOrders: paymentOrderIds.length,
        refunds: refunds.length,
        ledgerTransactions: ledgerTransactionIds.length,
        ledgerEntries: ledgerTransactionIds.length
          ? await count('ledgerentries', { transactionId: { $in: ledgerTransactionIds } })
          : 0,
      },
      preserved: {
        services: await count('services'),
        providerServices: await count('providerservices'),
        providerAvailabilities: await count('provideravailabilities'),
        serviceBookings: await count('servicebookings'),
        nonLegacyPaymentOrders: await count('paymentorders', { contextType: { $ne: 'puja_booking' } }),
      },
    },
  };
};

const deleteMatching = async (db, names, collectionName, filter) => {
  if (!names.has(collectionName)) return 0;
  const result = await db.collection(collectionName).deleteMany(filter);
  return result.deletedCount;
};

const run = async () => {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGO_URI is not configured');
  const confirmed = process.argv.includes(CONFIRM_FLAG);

  await mongoose.connect(mongoUri, { autoCreate: false, autoIndex: false });
  const db = mongoose.connection.db;
  const names = await collectionNames(db);
  const inspection = await inspectLegacyData(db, names);

  console.log(JSON.stringify({ mode: confirmed ? 'delete' : 'dry-run', ...inspection.summary }, null, 2));
  if (!confirmed) {
    console.log(`No data changed. Re-run with ${CONFIRM_FLAG} to remove only the reported legacy records.`);
    return;
  }

  const { paymentOrderIds, refundIds, ledgerTransactionIds } = inspection.ids;
  const deleted = {
    ledgerEntries: ledgerTransactionIds.length
      ? await deleteMatching(db, names, 'ledgerentries', { transactionId: { $in: ledgerTransactionIds } })
      : 0,
    ledgerTransactions: ledgerTransactionIds.length
      ? await deleteMatching(db, names, 'ledgertransactions', { _id: { $in: ledgerTransactionIds } })
      : 0,
    refunds: refundIds.length
      ? await deleteMatching(db, names, 'refunds', { _id: { $in: refundIds } })
      : 0,
    paymentOrders: paymentOrderIds.length
      ? await deleteMatching(db, names, 'paymentorders', { _id: { $in: paymentOrderIds } })
      : 0,
    bookings: names.has('bookings') ? (await db.collection('bookings').drop(), inspection.summary.legacy.bookings) : 0,
    pujas: names.has('pujas') ? (await db.collection('pujas').drop(), inspection.summary.legacy.pujas) : 0,
  };

  if (names.has('paymentorders')) {
    const indexes = await db.collection('paymentorders').indexes();
    if (indexes.some(({ name }) => name === 'bookingId_1')) {
      await db.collection('paymentorders').dropIndex('bookingId_1');
    }
  }

  const afterNames = await collectionNames(db);
  const after = await inspectLegacyData(db, afterNames);
  console.log(JSON.stringify({ deleted, remainingLegacy: after.summary.legacy, preserved: after.summary.preserved }, null, 2));
};

run()
  .catch((error) => {
    console.error(`Legacy workflow cleanup failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
