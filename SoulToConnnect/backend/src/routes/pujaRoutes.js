// routes/pujaRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const { storage } = require('../config/cloudConfig');

const upload = multer({ storage });

const {
   getAllPujas,
   getPujaById,
   createPuja,
   updatePuja,
   deletePuja,
} = require('../controllers/PujaController');

const authMiddleware  = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');


/* ─── PUBLIC ─── */
router.get('/', getAllPujas);
router.get('/:id', getPujaById);

/* ─── PANDIT / ADMIN PROTECTED ─── */
const canManagePujas = authorizeRoles('pandit', 'provider', 'admin');

router.post('/', authMiddleware.authMiddleware, canManagePujas, upload.single('image'), createPuja);
router.put('/:id', authMiddleware.authMiddleware, canManagePujas, upload.single('image'), updatePuja);
router.delete('/:id', authMiddleware.authMiddleware, canManagePujas, deletePuja);

module.exports = router;
