const mongoose = require('mongoose');

const providerEarningSchema = new mongoose.Schema({
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
  providerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceBooking', required: true, unique: true, index: true },
  paymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentOrder', required: true, index: true },
  grossMinor: { type: Number, required: true, min: 1 },
  commissionBps: { type: Number, required: true, min: 0, max: 10000 },
  commissionMinor: { type: Number, required: true, min: 0 },
  netMinor: { type: Number, required: true, min: 0 },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  status: { type: String, enum: ['AVAILABLE', 'PAYOUT_PENDING', 'PAID', 'REVERSED'], default: 'AVAILABLE', index: true },
  payoutId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payout', default: null, index: true },
  availableAt: { type: Date, default: Date.now },
  paidAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

providerEarningSchema.index({ providerId: 1, currency: 1, status: 1, availableAt: 1 });

module.exports = mongoose.model('ProviderEarning', providerEarningSchema);

