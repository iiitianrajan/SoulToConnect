const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createServiceReviewController,
  getProviderServiceReviewsController,
} = require('../controllers/serviceReview.controller');

const router = express.Router();

// Reviews are tied to completed, paid service bookings.
router.post('/service', authMiddleware.authMiddleware, createServiceReviewController);
router.get('/service/provider/:providerId', getProviderServiceReviewsController);

module.exports = router;
