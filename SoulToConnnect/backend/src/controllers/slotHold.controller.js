const mongoose = require("mongoose");
const providerModel = require("../models/provider.model");
const providerServiceModel = require("../models/providerService.model");
const providerAvailabilityModel = require("../models/providerAvailability.model");

const getHoldDurationMinutes = () => {
  const configured = Number(process.env.SLOT_HOLD_MINUTES || 10);
  if (!Number.isFinite(configured)) return 10;
  return Math.min(30, Math.max(2, Math.floor(configured)));
};

const releaseExpiredHolds = async (extraFilter = {}) =>
  providerAvailabilityModel.updateMany(
    {
      ...extraFilter,
      status: "held",
      "hold.expiresAt": { $lte: new Date() },
    },
    {
      $set: { status: "available", hold: null },
    },
  );

const documentId = (value) => value?._id || value;

const serializeHold = (availability) => ({
  holdId: availability.hold.holdId,
  availabilityId: availability._id,
  offeringId: documentId(availability.hold.offeringId),
  deliveryMode: availability.hold.deliveryMode,
  providerId: documentId(availability.providerId),
  startAt: availability.startAt,
  endAt: availability.endAt,
  timezone: availability.timezone,
  deliveryModes: availability.deliveryModes,
  expiresAt: availability.hold.expiresAt,
});

/**
 * Atomically reserve an availability slot for a short checkout window.
 * POST /api/bookings/holds
 */
const createSlotHoldController = async (req, res) => {
  try {
    const { offeringId, availabilityId, deliveryMode } = req.body;

    if (!mongoose.isValidObjectId(offeringId) || !mongoose.isValidObjectId(availabilityId)) {
      return res.status(400).json({
        success: false,
        message: "Valid offeringId and availabilityId are required",
      });
    }

    if (!["online", "in_person"].includes(deliveryMode)) {
      return res.status(400).json({
        success: false,
        message: "Delivery mode must be online or in_person",
      });
    }

    await releaseExpiredHolds();

    const offering = await providerServiceModel
      .findOne({ _id: offeringId, isActive: true })
      .populate("serviceId", "name isActive");

    if (!offering || !offering.serviceId?.isActive) {
      return res.status(404).json({ success: false, message: "Active service offering not found" });
    }

    if (!offering.deliveryModes.includes(deliveryMode)) {
      return res.status(400).json({ success: false, message: "Offering does not support this delivery mode" });
    }

    const verifiedProvider = await providerModel.exists({
      _id: offering.providerId,
      "verification.status": "verified",
    });

    if (!verifiedProvider) {
      return res.status(409).json({ success: false, message: "Provider is no longer verified" });
    }

    const existingHold = await providerAvailabilityModel.findOne({
      _id: availabilityId,
      providerId: offering.providerId,
      status: "held",
      "hold.userId": req.user.id,
      "hold.offeringId": offering._id,
      "hold.deliveryMode": deliveryMode,
      "hold.expiresAt": { $gt: new Date() },
    });

    if (existingHold) {
      return res.status(200).json({
        success: true,
        message: "Existing slot hold returned",
        hold: serializeHold(existingHold),
      });
    }

    const activeHoldCount = await providerAvailabilityModel.countDocuments({
      status: "held",
      "hold.userId": req.user.id,
      "hold.expiresAt": { $gt: new Date() },
    });

    if (activeHoldCount >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many active holds. Release one before reserving another slot",
      });
    }

    const holdId = new mongoose.Types.ObjectId();
    const expiresAt = new Date(Date.now() + getHoldDurationMinutes() * 60 * 1000);

    const availability = await providerAvailabilityModel.findOneAndUpdate(
      {
        _id: availabilityId,
        providerId: offering.providerId,
        startAt: { $gt: new Date() },
        deliveryModes: deliveryMode,
        status: "available",
      },
      {
        $set: {
          status: "held",
          hold: {
            holdId,
            userId: req.user.id,
            offeringId: offering._id,
            deliveryMode,
            expiresAt,
          },
        },
      },
      { new: true, runValidators: true },
    );

    if (!availability) {
      return res.status(409).json({
        success: false,
        message: "Slot is no longer available or does not support this offering",
      });
    }

    return res.status(201).json({
      success: true,
      message: `Slot held for ${getHoldDurationMinutes()} minutes`,
      hold: serializeHold(availability),
    });
  } catch (error) {
    console.error("CREATE SLOT HOLD ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

/** GET /api/bookings/holds */
const getMySlotHoldsController = async (req, res) => {
  try {
    await releaseExpiredHolds({ "hold.userId": req.user.id });

    const holds = await providerAvailabilityModel
      .find({
        status: "held",
        "hold.userId": req.user.id,
        "hold.expiresAt": { $gt: new Date() },
      })
      .populate("providerId", "fullName profileImage type")
      .populate({
        path: "hold.offeringId",
        select: "serviceId priceMinor currency durationMinutes deliveryModes",
        populate: { path: "serviceId", select: "name slug category image" },
      })
      .sort({ "hold.expiresAt": 1 });

    return res.json({
      success: true,
      holds: holds.map((availability) => ({
        ...serializeHold(availability),
        provider: availability.providerId,
        offering: availability.hold.offeringId,
      })),
    });
  } catch (error) {
    console.error("GET SLOT HOLDS ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

/** DELETE /api/bookings/holds/:holdId */
const releaseSlotHoldController = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.holdId)) {
      return res.status(400).json({ success: false, message: "Invalid hold ID" });
    }

    const availability = await providerAvailabilityModel.findOneAndUpdate(
      {
        status: "held",
        "hold.holdId": req.params.holdId,
        "hold.userId": req.user.id,
      },
      { $set: { status: "available", hold: null } },
      { new: true },
    );

    if (!availability) {
      return res.status(404).json({ success: false, message: "Active slot hold not found" });
    }

    return res.json({ success: true, message: "Slot hold released" });
  } catch (error) {
    console.error("RELEASE SLOT HOLD ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = {
  createSlotHoldController,
  getMySlotHoldsController,
  releaseSlotHoldController,
  releaseExpiredHolds,
};
