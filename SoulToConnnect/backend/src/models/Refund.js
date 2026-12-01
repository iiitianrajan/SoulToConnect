const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema({
  paymentOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentOrder', required: true, index: true },
  serviceBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceBooking', default: null, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  gateway: { type: String, enum: ['razorpay'], default: 'razorpay' },
  gatewayPaymentId: { type: String, required: true, index: true },
  gatewayRefundId: { type: String, default: undefined, sparse: true, unique: true, index: true },
  amountMinor: { type: Number, required: true, min: 1 },
  currency: { type: String, required: true, uppercase: true, match: /^[A-Z]{3}$/ },
  reason: { type: String, trim: true, maxlength: 500, default: '' },
  status: { type: String, enum: ['REQUESTED', 'PENDING', 'PROCESSED', 'FAILED'], default: 'REQUESTED', index: true },
  requestedAt: { type: Date, default: Date.now },
  processedAt: { type: Date, default: null },
  failureReason: { type: String, trim: true, maxlength: 500, default: '' },
  accounting: {
    status: { type: String, enum: ['PENDING', 'POSTED', 'FAILED'], default: 'PENDING', index: true },
    ledgerTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerTransaction', default: null },
    postedAt: { type: Date, default: null },
    failureReason: { type: String, trim: true, maxlength: 500, default: '' },
  },
}, { timestamps: true, versionKey: false });

refundSchema.index(
  { paymentOrderId: 1, serviceBookingId: 1 },
  { unique: true, name: 'one_full_refund_per_booking' },
);

module.exports = mongoose.model('Refund', refundSchema);
