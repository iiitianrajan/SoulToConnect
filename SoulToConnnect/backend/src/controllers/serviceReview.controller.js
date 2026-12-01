const mongoose = require("mongoose");
const ServiceReview = require("../models/ServiceReview");
const ServiceBooking = require("../models/ServiceBooking");
const Provider = require("../models/provider.model");
const User = require("../models/user.model");
const { queueServiceBookingNotification } = require("../services/serviceBookingNotification.service");
const { sanitizeProfileImage } = require('../utils/profileImage');

const refreshProviderRating = async (providerId) => {
  const [stats] = await ServiceReview.aggregate([
    { $match: { providerId: new mongoose.Types.ObjectId(providerId) } },
    { $group: { _id: "$providerId", ratingAverage: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
  ]);
  await Provider.updateOne({ _id: providerId }, { $set: { ratingAverage: stats?.ratingAverage || 0, reviewCount: stats?.reviewCount || 0 } });
};

const createServiceReviewController = async (req, res) => {
  try {
    const { bookingId, rating, reviewText = "" } = req.body;
    const numericRating = Number(rating);
    if (!mongoose.isValidObjectId(bookingId) || !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ success: false, message: "A valid booking and rating from 1 to 5 are required" });
    }

    const booking = await ServiceBooking.findOne({ _id: bookingId, userId: req.user.id }).populate("serviceId", "name");
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found" });
    if (booking.status !== "COMPLETED" || booking.payment.status !== "PAID") {
      return res.status(409).json({ success: false, message: "Only a completed, paid service can be reviewed" });
    }

    const review = await ServiceReview.create({ bookingId, userId: req.user.id, providerId: booking.providerId, serviceId: booking.serviceId._id, rating: numericRating, reviewText: String(reviewText).trim() });
    await refreshProviderRating(booking.providerId);

    const provider = await Provider.findById(booking.providerId).select("userId").lean();
    const providerUser = provider && await User.findById(provider.userId).select("name email phone").lean();
    queueServiceBookingNotification({ user: providerUser, bookingId, type: "REVIEW_RECEIVED", serviceName: booking.serviceId.name });
    return res.status(201).json({ success: true, message: "Review submitted", review });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "This booking has already been reviewed" });
    console.error("CREATE SERVICE REVIEW ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to submit review" });
  }
};

const getProviderServiceReviewsController = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.providerId)) return res.status(400).json({ success: false, message: "Invalid provider ID" });
    const reviews = await ServiceReview.find({ providerId: req.params.providerId }).populate("userId", "name profilePicture").populate("serviceId", "name").sort({ createdAt: -1 }).lean();
    return res.json({
      success: true,
      reviews: reviews.map((review) => ({
        ...review,
        userId: review.userId ? { ...review.userId, profilePicture: sanitizeProfileImage(review.userId.profilePicture) } : review.userId,
      })),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to load reviews" });
  }
};

module.exports = { createServiceReviewController, getProviderServiceReviewsController };
