const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const WalletTransaction = require('../models/WalletTransaction');
const { createOrder, verifyPayment } = require('../controllers/paymentController');

const router = express.Router();
router.use(authMiddleware.authMiddleware);

router.get('/balance', async (req, res) => {
  try {
    const rows = await WalletTransaction.aggregate([
      { $match: { userId: req.user._id, status: 'success' } },
      {
        $group: {
          _id: '$currency',
          credits: { $sum: { $cond: [{ $eq: ['$type', 'credit'] }, '$amount', 0] } },
          debits: { $sum: { $cond: [{ $eq: ['$type', 'debit'] }, '$amount', 0] } },
        },
      },
    ]);
    const balances = Object.fromEntries(rows.map((row) => [row._id || 'INR', row.credits - row.debits]));
    const currency = String(req.query.currency || process.env.DEFAULT_CURRENCY || 'INR').toUpperCase();
    return res.json({ success: true, balance: balances[currency] || 0, currency, balances });
  } catch (error) {
    console.error('WALLET BALANCE ERROR:', error);
    return res.status(500).json({ success: false, message: 'Unable to load wallet balance' });
  }
});

router.get('/transactions', async (req, res) => {
  try {
    const transactions = await WalletTransaction.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ success: true, transactions });
  } catch {
    return res.status(500).json({ success: false, message: 'Unable to load wallet transactions' });
  }
});

router.post('/add', (req, res, next) => {
  req.body.walletTopupAmount = req.body.amount;
  return createOrder(req, res, next);
});

router.post('/verify', verifyPayment);

module.exports = router;
