const mongoose = require('mongoose');

const ledgerTransactionSchema = new mongoose.Schema({
  idempotencyKey: { type: String, required: true, unique: true, index: true, trim: true, maxlength: 220 },
  eventType: {
    type: String,
    enum: ['PAYMENT_CAPTURED', 'SERVICE_SETTLED', 'REFUND_PROCESSED', 'PAYOUT_PAID', 'MANUAL_ADJUSTMENT'],
    required: true,
    index: true,
  },
  referenceType: { type: String, required: true, trim: true, maxlength: 80 },
  referenceId: { type: String, required: true, trim: true, maxlength: 120, index: true },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  totalDebitMinor: { type: Number, required: true, min: 1 },
  totalCreditMinor: { type: Number, required: true, min: 1 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  postedAt: { type: Date, default: Date.now, index: true },
}, { timestamps: true, versionKey: false });

ledgerTransactionSchema.index({ referenceType: 1, referenceId: 1 });

module.exports = mongoose.model('LedgerTransaction', ledgerTransactionSchema);

