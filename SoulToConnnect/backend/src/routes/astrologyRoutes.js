const express = require('express');
const router = express.Router();
const Astrologer = require('../models/Astrologer');
const Provider = require('../models/provider.model');
const authMiddleware = require('../middleware/authMiddleware');
const multer = require("multer");
const { storage } = require("../config/cloudConfig");
const { sanitizeProfileImage } = require('../utils/profileImage');

const upload = multer({ storage });

// ✅ CREATE ASTROLOGER (Protected)
router.post('/', authMiddleware.authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const {
      fullName,
      headline,
      bio,
      experienceYears,
      pricePerMinute,
      availability,
      specialties,
      languages,
    } = req.body;
    

    const userId = req.user.id;
    // console.log('userId:', userId);

    

    if (!pricePerMinute) {
      return res.status(400).json({ error: 'pricePerMinute is required' });
    }

    // ← use cloudinary URL from uploaded file, fallback to default avatar
    const profileImage = req.file?.path || '';

    // ← FormData sends arrays as comma-separated strings, so parse them back
    const parsedSpecialties = typeof specialties === 'string'
      ? specialties.split(',').map(s => s.trim()).filter(Boolean)
      : Array.isArray(specialties) ? specialties : [];

    const parsedLanguages = typeof languages === 'string'
      ? languages.split(',').map(l => l.trim()).filter(Boolean)
      : Array.isArray(languages) ? languages : [];

    const verifiedProvider = await Provider.exists({
      userId,
      "verification.status": "verified",
      type: { $in: ["astrologer", "both"] },
    });

    const astrologer = new Astrologer({
      fullName,
      userId,
      bio,
      profileImage,
      experienceYears,
      pricePerMinute,
      specialties: parsedSpecialties,
      languages:   parsedLanguages,
      kycStatus: verifiedProvider ? 'verified' : 'pending',
     
    });

    await astrologer.save();

    res.status(201).json({
      message: 'Astrologer created successfully',
      astrologer,
    });

  } catch (error) {
    console.error('❌ CREATE ERROR:', error);
    res.status(500).json({ error: 'Server error' });
  }
});


// ✅ GET ALL ASTROLOGERS (Public)
router.get('/', async (req, res) => {
  try {
    const astrologers = await Astrologer.find({ kycStatus: 'verified' })
      .populate('userId', 'name email')
      .sort({ isOnline: -1, rating: -1 })
      .lean();

    res.json(astrologers.map((astrologer) => ({ ...astrologer, profileImage: sanitizeProfileImage(astrologer.profileImage) })));

  } catch (error) {
    console.error('❌ FETCH ERROR:', error);
    res.status(500).json({ error: 'Server error' });
  }
});


// ✅ GET SINGLE ASTROLOGER (Public)
router.get('/:id', async (req, res) => {
  try {
    const astrologer = await Astrologer.findOne({
      _id: req.params.id,
      kycStatus: 'verified',
    })
      .populate('userId', 'name email')
      .lean();

    if (!astrologer) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.json({ ...astrologer, profileImage: sanitizeProfileImage(astrologer.profileImage) });

  } catch (error) {
    console.error('❌ GET ONE ERROR:', error);
    res.status(500).json({ error: 'Server error' });
  }
});


// ✅ UPDATE ASTROLOGER (Protected) — supports image re-upload too
router.put('/:id', authMiddleware.authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const astrologer = await Astrologer.findById(req.params.id);

    if (!astrologer) {
      return res.status(404).json({ error: 'Not found' });
    }

    // 🔒 only owner can update
    if (astrologer.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // if a new image was uploaded, use its cloudinary URL
    if (req.file?.path) {
      req.body.profileImage = req.file.path;
    }

    // parse arrays if they come as comma-separated strings
    if (typeof req.body.specialties === 'string') {
      req.body.specialties = req.body.specialties.split(',').map(s => s.trim()).filter(Boolean);
    }
    if (typeof req.body.languages === 'string') {
      req.body.languages = req.body.languages.split(',').map(l => l.trim()).filter(Boolean);
    }

    // Any legacy profile edit must be reviewed again before public listing.
    req.body.kycStatus = 'pending';

    const updated = await Astrologer.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    res.json(updated);

  } catch (error) {
    console.error('❌ UPDATE ERROR:', error);
    res.status(500).json({ error: 'Server error' });
  }
});


// ✅ DELETE ASTROLOGER (Protected)
router.delete('/:id', authMiddleware.authMiddleware, async (req, res) => {
  try {
    const astrologer = await Astrologer.findById(req.params.id);

    if (!astrologer) {
      return res.status(404).json({ error: 'Not found' });
    }

    // 🔒 only owner can delete
    if (astrologer.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await Astrologer.findByIdAndDelete(req.params.id);

    res.json({ message: 'Deleted successfully' });

  } catch (error) {
    console.error('❌ DELETE ERROR:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
