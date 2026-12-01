const mongoose = require('mongoose');

const payoutSchema = new mongoose.Schema({
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
  providerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  earningIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ProviderEarning', required: true }],
  amountMinor: { type: Number, required: true, min: 1 },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  status: {
    type: String,
    enum: ['REQUESTED', 'APPROVED', 'PROCESSING', 'PAID', 'REJECTED', 'FAILED'],
    default: 'REQUESTED',
    index: true,
  },
  isOpen: { type: Boolean, default: true, index: true },
  requestedAt: { type: Date, default: Date.now },
  reviewedAt: { type: Date, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  paidAt: { type: Date, default: null },
  settlementReference: { type: String, trim: true, maxlength: 200, default: '' },
  settlementReferenceKey: {
    type: String,
    trim: true,
    uppercase: true,
    default: undefined,
    sparse: true,
    unique: true,
    select: false,
  },
  failureReason: { type: String, trim: true, maxlength: 500, default: '' },
  settlementLock: { type: String, default: '', select: false },
}, { timestamps: true, versionKey: false });

payoutSchema.index({ providerId: 1, createdAt: -1 });
payoutSchema.index(
  { providerId: 1, currency: 1, isOpen: 1 },
  { unique: true, partialFilterExpression: { isOpen: true }, name: 'one_open_payout_per_currency' },
);

module.exports = mongoose.model('Payout', payoutSchema);

