
const mongoose = require("mongoose");
const providerModel = require("../models/provider.model");
const userModel = require("../models/user.model");
const Astrologer = require("../models/Astrologer");
const providerServiceModel = require("../models/providerService.model");
const { sanitizeProfileImage } = require('../utils/profileImage');

const isValidId = (id) => mongoose.isValidObjectId(id);

const roleForProviderType = (type) => {
  if (type === "pandit") return "pandit";
  if (type === "astrologer") return "astrologer";
  return "provider";
};

const parseStringList = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }

  return [];
};

const parseCredentials = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/**
 * @desc    Apply to become a service provider
 * @route   POST /api/providers/apply
 * @access  Authenticated user
 */
const applyProviderController = async (req, res) => {
  try {
    const {
      fullName,
      headline,
      bio,
      specialties,
      pricePerMinute,
      availability,
    } = req.body;
    const type = req.body.type || "astrologer";
    const experience = Number(req.body.experience ?? req.body.experienceYears);
    const languages = parseStringList(req.body.languages);
    const credentials = parseCredentials(req.body.credentials);
    const userId = req.user.id;

    if (!Number.isFinite(experience) || experience < 0 || languages.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Type, experience and at least one language are required",
      });
    }

    if (!["pandit", "astrologer", "both"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid provider type",
      });
    }

    const existingProfile = await providerModel.findOne({ userId });

    if (existingProfile) {
      return res.status(409).json({
        success: false,
        message: "Provider profile already exists",
      });
    }

    const provider = await providerModel.create({
      userId,
      type,
      experience,
      languages,
      credentials,
      fullName: fullName?.trim() || req.user.name,
      headline: headline?.trim() || "",
      bio: bio?.trim() || "",
      profileImage: req.file?.path || req.user.profilePicture || "",
      specialties: parseStringList(specialties),
      pricePerMinute: pricePerMinute ? Number(pricePerMinute) : undefined,
      availability: availability || "part-time",
      verification: { status: "pending" },
    });

    await userModel.findByIdAndUpdate(userId, {
      $set: { providerVerificationStatus: "pending" },
    });

    return res.status(201).json({
      success: true,
      message: "Provider application submitted successfully",
      provider,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("APPLY PROVIDER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    List provider applications and status totals
 * @route   GET /api/providers/admin/applications
 * @access  Admin
 */
const getProviderApplicationsController = async (req, res) => {
  try {
    const { status = "pending", type } = req.query;
    const validStatuses = ["pending", "verified", "rejected", "all"];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be pending, verified, rejected or all",
      });
    }

    if (type && !["pandit", "astrologer", "both"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid provider type",
      });
    }

    const filter = {};
    if (status !== "all") filter["verification.status"] = status;
    if (type) filter.type = type;

    const [applications, pending, verified, rejected] = await Promise.all([
      providerModel
        .find(filter)
        .populate(
          "userId",
          "name email phone profilePicture accountStatus providerVerificationStatus",
        )
        .populate("verification.reviewedBy", "name email")
        .sort({ updatedAt: -1 })
        .lean(),
      providerModel.countDocuments({ "verification.status": "pending" }),
      providerModel.countDocuments({ "verification.status": "verified" }),
      providerModel.countDocuments({ "verification.status": "rejected" }),
    ]);

    return res.status(200).json({
      success: true,
      applications: applications.map((application) => ({
        ...application,
        profileImage: sanitizeProfileImage(application.profileImage),
        userId: application.userId ? { ...application.userId, profilePicture: sanitizeProfileImage(application.userId.profilePicture) } : application.userId,
      })),
      counts: {
        all: pending + verified + rejected,
        pending,
        verified,
        rejected,
      },
    });
  } catch (error) {
    console.error("GET PROVIDER APPLICATIONS ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Get all verified providers
 * @route   GET /api/providers
 * @access  Public
 */
const getAllProvidersController = async (req, res) => {
  try {
    const providers = await providerModel
      .find({ "verification.status": "verified" })
      .select("-credentials")
      .populate("userId", "name profilePicture")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: providers.length,
      providers: providers.map((provider) => ({
        ...provider,
        profileImage: sanitizeProfileImage(provider.profileImage),
        userId: provider.userId ? { ...provider.userId, profilePicture: sanitizeProfileImage(provider.userId.profilePicture) } : provider.userId,
      })),
    });
  } catch (error) {
    console.error("GET PROVIDERS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Get verified provider details
 * @route   GET /api/providers/:id
 * @access  Public
 */
const getProviderByIdController = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid provider ID",
      });
    }

    const provider = await providerModel
      .findOne({
        _id: id,
        "verification.status": "verified",
      })
      .select("-credentials")
      .populate("userId", "name profilePicture")
      .lean();

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: "Verified provider not found",
      });
    }

    const offerings = await providerServiceModel
      .find({ providerId: provider._id, isActive: true })
      .populate("serviceId", "name slug category description image isActive")
      .sort({ priceMinor: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      provider: {
        ...provider,
        profileImage: sanitizeProfileImage(provider.profileImage),
        userId: provider.userId ? { ...provider.userId, profilePicture: sanitizeProfileImage(provider.userId.profilePicture) } : provider.userId,
        offerings,
      },
    });
  } catch (error) {
    console.error("GET PROVIDER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Update own provider profile
 * @route   PATCH /api/providers/me
 * @access  Authenticated provider
 */
const updateMyProviderController = async (req, res) => {
  try {
    const allowedFields = [
      "type",
      "experience",
      "languages",
      "credentials",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    const provider = await providerModel.findOne({ userId: req.user.id });

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: "Provider profile not found. Apply first.",
      });
    }

    Object.assign(provider, updates);

    // Changes to credentials or profile details require re-verification.
    provider.verification.status = "pending";
    provider.verification.verifiedAt = null;
    provider.verification.rejectionReason = null;
    provider.verification.reviewedBy = null;
    provider.verification.reviewedAt = null;

    await provider.save();

    await userModel.findByIdAndUpdate(req.user.id, {
      $set: { providerVerificationStatus: "pending" },
    });

    return res.status(200).json({
      success: true,
      message: "Provider profile updated and submitted for verification",
      provider,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("UPDATE MY PROVIDER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Get own provider profile
 * @route   GET /api/providers/me
 * @access  Authenticated provider
 */
const getMyProviderController = async (req, res) => {
  try {
    const provider = await providerModel
      .findOne({ userId: req.user.id })
      .populate("userId", "name email phone profilePicture")
      .lean();

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: "Provider profile not found",
      });
    }

    return res.status(200).json({
      success: true,
      provider: {
        ...provider,
        profileImage: sanitizeProfileImage(provider.profileImage),
        userId: provider.userId ? { ...provider.userId, profilePicture: sanitizeProfileImage(provider.userId.profilePicture) } : provider.userId,
      },
    });
  } catch (error) {
    console.error("GET MY PROVIDER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Approve or reject a provider application
 * @route   PATCH /api/providers/:id/verification
 * @access  Admin
 */
const updateProviderVerificationController = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid provider ID",
      });
    }

    if (!["verified", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be verified or rejected",
      });
    }

    if (status === "rejected" && !rejectionReason?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required",
      });
    }

    const provider = await providerModel.findById(id);

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: "Provider profile not found",
      });
    }

    const user = await userModel.findById(provider.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User associated with provider profile not found",
      });
    }

    provider.verification.status = status;
    provider.verification.verifiedAt =
      status === "verified" ? new Date() : null;
    provider.verification.rejectionReason =
      status === "rejected" ? rejectionReason.trim() : null;
    provider.verification.reviewedBy = req.user.id;
    provider.verification.reviewedAt = new Date();

    // Preserve administrators while synchronizing ordinary provider accounts.
    if (user.role !== "admin") {
      user.role = status === "verified" ? roleForProviderType(provider.type) : "user";
    }
    user.providerVerificationStatus =
      status === "verified" ? "approved" : "rejected";

    await provider.save();
    await user.save();

    // Keep the existing astrologer pages working: approval publishes the
    // verified application into their current read model.
    if (status === "verified" && ["astrologer", "both"].includes(provider.type)) {
      await Astrologer.findOneAndUpdate(
        { userId: provider.userId },
        {
          $set: {
            fullName: provider.fullName || user.name,
            bio: provider.bio || "",
             profileImage: sanitizeProfileImage(provider.profileImage || user.profilePicture),
            experienceYears: provider.experience,
            pricePerMinute: provider.pricePerMinute || 15,
            specialties: provider.specialties || [],
            languages: provider.languages || [],
            kycStatus: "verified",
          },
        },
        { upsert: true, new: true, runValidators: true },
      );
    } else if (status === "rejected") {
      await Astrologer.updateMany(
        { userId: provider.userId },
        { $set: { kycStatus: "rejected", isOnline: false } },
      );
    }

    return res.status(200).json({
      success: true,
      message: `Provider application ${status} successfully`,
      provider,
    });
  } catch (error) {
    console.error("PROVIDER VERIFICATION ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};




module.exports = {
  applyProviderController,
  getAllProvidersController,
  getProviderByIdController,
  updateMyProviderController,
  getMyProviderController,
  getProviderApplicationsController,
  updateProviderVerificationController
};
