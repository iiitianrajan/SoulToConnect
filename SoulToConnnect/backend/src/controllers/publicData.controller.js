const User = require('../models/user.model');
const Provider = require('../models/provider.model');
const ServiceBooking = require('../models/ServiceBooking');
const ServiceReview = require('../models/ServiceReview');
const { sanitizeProfileImage } = require('../utils/profileImage');

const normalizeReview = (review) => ({
  id: review._id,
  rating: review.rating,
  text: review.reviewText || '',
  createdAt: review.createdAt,
  customer: {
    name: review.userId?.name || 'Customer',
    profilePicture: sanitizeProfileImage(review.userId?.profilePicture),
  },
  serviceName: review.serviceId?.name || '',
});

const getPublicSummaryController = async (_req, res) => {
  try {
    const [
      customerCount,
      verifiedPanditCount,
      completedServiceBookings,
      serviceRatingStats,
      providers,
      serviceReviews,
    ] = await Promise.all([
      User.countDocuments({ role: 'user', accountStatus: 'active' }),
      Provider.countDocuments({ 'verification.status': 'verified' }),
      ServiceBooking.countDocuments({ status: 'COMPLETED' }),
      ServiceReview.aggregate([{ $group: { _id: null, sum: { $sum: '$rating' }, count: { $sum: 1 } } }]),
      Provider.find({ 'verification.status': 'verified' }).select('specialties').lean(),
      ServiceReview.find()
        .populate('userId', 'name profilePicture')
        .populate('serviceId', 'name')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const categoryCounts = {};
    for (const profile of providers) {
      for (const specialty of profile.specialties || []) {
        categoryCounts[specialty] = (categoryCounts[specialty] || 0) + 1;
      }
    }

    const ratingSum = serviceRatingStats[0]?.sum || 0;
    const reviewCount = serviceRatingStats[0]?.count || 0;

    return res.json({
      success: true,
      stats: {
        customers: customerCount,
        verifiedExperts: verifiedPanditCount,
        completedConsultations: completedServiceBookings,
        averageRating: reviewCount ? Number((ratingSum / reviewCount).toFixed(1)) : 0,
        reviewCount,
      },
      categoryCounts,
      recentReviews: serviceReviews.map(normalizeReview),
    });
  } catch (error) {
    console.error('GET PUBLIC SUMMARY ERROR:', error);
    return res.status(500).json({ success: false, message: 'Unable to load platform data' });
  }
};

module.exports = { getPublicSummaryController };
