const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const validator = require('validator');
const Contact = require('../models/contact');
const authMiddleware = require('../middleware/authMiddleware');
const { sendEmail } = require('../services/email.service');
const { notifyAdminsOfContact } = require('../services/contactNotification.service');

const router = express.Router();
const SUBJECTS = new Set([
  'Booking support',
  'Payment issue',
  'Provider verification',
  'Technical issue',
  'General inquiry',
]);

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many messages were submitted. Please try again later.' },
});

const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator access is required' });
  }
  return next();
};

router.post('/', contactLimiter, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const subject = String(req.body.subject || '').trim();
    const message = String(req.body.message || '').trim();

    if (name.length < 2 || name.length > 120) {
      return res.status(400).json({ success: false, message: 'Enter a valid name' });
    }
    if (!validator.isEmail(email) || email.length > 254) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address' });
    }
    if (!SUBJECTS.has(subject)) {
      return res.status(400).json({ success: false, message: 'Select a valid contact subject' });
    }
    if (message.length < 10 || message.length > 3000) {
      return res.status(400).json({ success: false, message: 'Message must contain between 10 and 3000 characters' });
    }

    const contact = await Contact.create({ name, email, subject, message });
    try {
      const inAppDelivery = await notifyAdminsOfContact(contact);
      contact.notification.inApp = inAppDelivery.status;
    } catch (error) {
      console.error('CONTACT ADMIN NOTIFICATION ERROR:', error.message);
      contact.notification.inApp = 'failed';
    }

    const supportEmail = String(process.env.SUPPORT_EMAIL || process.env.EMAIL_USER || '').trim();
    if (supportEmail) {
      try {
        const delivery = await sendEmail(
          supportEmail,
          `[SoulToConnect Contact] ${subject}`,
          `Reference: ${contact._id}\nName: ${name}\nEmail: ${email}\nSubject: ${subject}\n\n${message}`,
        );
        contact.notification.email = delivery?.fallback ? 'simulated' : 'sent';
      } catch (error) {
        console.error('CONTACT EMAIL ERROR:', error.message);
        contact.notification.email = 'failed';
      }
      contact.notification.attemptedAt = new Date();
    }
    await contact.save();

    return res.status(201).json({
      success: true,
      message: 'Your message was saved successfully',
      referenceId: contact._id,
    });
  } catch (error) {
    console.error('CONTACT CREATE ERROR:', error);
    if (error?.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'The submitted contact details are invalid' });
    }
    return res.status(500).json({ success: false, message: 'Unable to save your message' });
  }
});

router.get('/', authMiddleware.authMiddleware, requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = ['new', 'in_progress', 'resolved'].includes(req.query.status)
      ? { status: req.query.status }
      : {};
    const [items, total] = await Promise.all([
      Contact.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Contact.countDocuments(filter),
    ]);
    return res.json({ success: true, contacts: items, page, limit, total });
  } catch (error) {
    console.error('CONTACT LIST ERROR:', error);
    return res.status(500).json({ success: false, message: 'Unable to load contact messages' });
  }
});

router.patch('/:id/status', authMiddleware.authMiddleware, requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid contact reference' });
  }
  if (!['new', 'in_progress', 'resolved'].includes(req.body.status)) {
    return res.status(400).json({ success: false, message: 'Invalid contact status' });
  }
  try {
    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { new: true, runValidators: true },
    );
    if (!contact) return res.status(404).json({ success: false, message: 'Contact message not found' });
    return res.json({ success: true, contact });
  } catch (error) {
    console.error('CONTACT STATUS ERROR:', error);
    return res.status(500).json({ success: false, message: 'Unable to update contact status' });
  }
});

module.exports = router;
