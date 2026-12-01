const mongoose = require('mongoose');

const ledgerAccountSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true, trim: true, maxlength: 220 },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, enum: ['asset', 'liability', 'revenue', 'expense', 'equity'], required: true },
  ownerType: { type: String, enum: ['platform', 'customer', 'provider'], required: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  status: { type: String, enum: ['active', 'closed'], default: 'active' },
}, { timestamps: true, versionKey: false });

ledgerAccountSchema.index({ ownerType: 1, ownerId: 1, currency: 1 });

module.exports = mongoose.model('LedgerAccount', ledgerAccountSchema);

