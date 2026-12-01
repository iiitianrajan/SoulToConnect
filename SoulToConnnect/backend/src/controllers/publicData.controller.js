const User = require('../models/user.model');
const Provider = require('../models/provider.model');
const Astrologer = require('../models/Astrologer');
const ServiceBooking = require('../models/ServiceBooking');
const Booking = require('../models/Booking');
const ServiceReview = require('../models/ServiceReview');
const Review = require('../models/Review');
const { sanitizeProfileImage } = require('../utils/profileImage');

const normalizeReview = (review, source) => ({
  id: review._id,
  rating: review.rating,
  text: review.reviewText || '',
  createdAt: review.createdAt,
  customer: {
    name: review.userId?.name || 'Customer',
    profilePicture: sanitizeProfileImage(review.userId?.profilePicture),
  },
  serviceName: source === 'service' ? review.serviceId?.name || '' : 'Astrology consultation',
});

const getPublicSummaryController = async (_req, res) => {
  try {
    const [
      customerCount, verifiedProviderCount, verifiedAstrologerCount,
      completedServiceBookings, completedLegacyBookings,
      serviceRatingStats, legacyRatingStats, providers, astrologers,
      serviceReviews, legacyReviews,
    ] = await Promise.all([
      User.countDocuments({ role: 'user', accountStatus: 'active' }),
      Provider.countDocuments({ 'verification.status': 'verified' }),
      Astrologer.countDocuments({ kycStatus: 'verified' }),
      ServiceBooking.countDocuments({ status: 'COMPLETED' }),
      Booking.countDocuments({ status: 'COMPLETED' }),
      ServiceReview.aggregate([{ $group: { _id: null, sum: { $sum: '$rating' }, count: { $sum: 1 } } }]),
      Review.aggregate([{ $group: { _id: null, sum: { $sum: '$rating' }, count: { $sum: 1 } } }]),
      Provider.find({ 'verification.status': 'verified' }).select('specialties').lean(),
      Astrologer.find({ kycStatus: 'verified' }).select('specialties').lean(),
      ServiceReview.find().populate('userId', 'name profilePicture').populate('serviceId', 'name').sort({ createdAt: -1 }).limit(8).lean(),
      Review.find().populate('userId', 'name profilePicture').sort({ createdAt: -1 }).limit(8).lean(),
    ]);

    const categoryCounts = {};
    for (const profile of [...providers, ...astrologers]) {
      for (const specialty of profile.specialties || []) {
        categoryCounts[specialty] = (categoryCounts[specialty] || 0) + 1;
      }
    }

    const ratingSum = (serviceRatingStats[0]?.sum || 0) + (legacyRatingStats[0]?.sum || 0);
    const reviewCount = (serviceRatingStats[0]?.count || 0) + (legacyRatingStats[0]?.count || 0);
    const recentReviews = [
      ...serviceReviews.map((review) => normalizeReview(review, 'service')),
      ...legacyReviews.map((review) => normalizeReview(review, 'legacy')),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);

    return res.json({
      success: true,
      stats: {
        customers: customerCount,
        verifiedExperts: verifiedProviderCount + verifiedAstrologerCount,
        completedConsultations: completedServiceBookings + completedLegacyBookings,
        averageRating: reviewCount ? Number((ratingSum / reviewCount).toFixed(1)) : 0,
        reviewCount,
      },
      categoryCounts,
      recentReviews,
    });
  } catch (error) {
    console.error('GET PUBLIC SUMMARY ERROR:', error);
    return res.status(500).json({ success: false, message: 'Unable to load platform data' });
  }
};

module.exports = { getPublicSummaryController };
