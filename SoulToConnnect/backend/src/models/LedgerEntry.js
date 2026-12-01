const mongoose = require('mongoose');

const ledgerEntrySchema = new mongoose.Schema({
  transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerTransaction', required: true, index: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerAccount', required: true, index: true },
  direction: { type: String, enum: ['debit', 'credit'], required: true },
  amountMinor: { type: Number, required: true, min: 1 },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  description: { type: String, trim: true, maxlength: 300, default: '' },
}, { timestamps: true, versionKey: false });

ledgerEntrySchema.index({ transactionId: 1, accountId: 1, direction: 1 }, { unique: true });
ledgerEntrySchema.index({ accountId: 1, createdAt: -1 });

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);

