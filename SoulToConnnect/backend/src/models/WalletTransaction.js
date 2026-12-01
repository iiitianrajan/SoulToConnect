const mongoose = require('mongoose');

const walletTransactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR', uppercase: true, match: /^[A-Z]{3}$/ },
  type: { type: String, enum: ['credit', 'debit'], required: true },
  description: { type: String, required: true }, // e.g., 'Added to wallet', 'Consultation deduction'
  referenceId: { type: String }, // e.g., Razorpay payment ID or Consultation ID
  status: { type: String, enum: ['pending', 'success', 'failed'], default: 'success' }
}, { timestamps: true });

walletTransactionSchema.index({ userId: 1, createdAt: -1 });
walletTransactionSchema.index(
  { referenceId: 1, type: 1 },
  { unique: true, partialFilterExpression: { referenceId: { $type: 'string' } } },
);

module.exports = mongoose.model('WalletTransaction', walletTransactionSchema);
