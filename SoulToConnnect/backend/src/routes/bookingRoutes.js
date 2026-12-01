// routes/bookingRoutes.js
const express = require('express');
const router  = express.Router();
const multer = require('multer');
const { proofStorage } = require('../config/cloudConfig');
const proofUpload = multer({ storage: proofStorage, limits: { fileSize: 25 * 1024 * 1024, files: 5 } });

const {
  createBooking,
  getUserBookings,
  getBookingById,
  cancelBooking,
  getPanditBookings,
} = require('../controllers/Bookingcontroller');

// const { protect, panditOrAdmin } = require('../middleware/authMiddleware');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createSlotHoldController,
  getMySlotHoldsController,
  releaseSlotHoldController,
} = require('../controllers/slotHold.controller');
const {
  getMyServiceBookingsController,
  getProviderServiceBookingsController,
  getServiceBookingController,
  startServiceBookingController,
  addServiceProofController,
  completeServiceBookingController,
  cancelServiceBookingController,
  rescheduleServiceBookingController,
  authorizeProviderServiceBooking,
} = require('../controllers/serviceBooking.controller');

/* ─── All routes require auth ─── */
router.use(authMiddleware.authMiddleware);

// Catalog-service checkout holds. Keep these before /:id routes.
router.get('/holds',              getMySlotHoldsController);
router.post('/holds',             createSlotHoldController);
router.delete('/holds/:holdId',   releaseSlotHoldController);

router.get('/service/my',         getMyServiceBookingsController);
router.get('/service/provider',   getProviderServiceBookingsController);
router.patch('/service/:id/start', startServiceBookingController);
router.post('/service/:id/proofs', authorizeProviderServiceBooking, proofUpload.array('proofs', 5), addServiceProofController);
router.patch('/service/:id/complete', completeServiceBookingController);
router.patch('/service/:id/cancel', cancelServiceBookingController);
router.patch('/service/:id/reschedule', rescheduleServiceBookingController);
router.get('/service/:id',        getServiceBookingController);

router.post('/',              createBooking);     // user books a puja
router.get( '/my',            getUserBookings);   // user's own bookings
router.get( '/pandit',         getPanditBookings); // pandit dashboard
router.get( '/:id',           getBookingById);
router.patch('/:id/cancel',   cancelBooking);

module.exports = router;
