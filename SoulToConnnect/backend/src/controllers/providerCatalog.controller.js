const mongoose = require("mongoose");
const providerModel = require("../models/provider.model");
const serviceModel = require("../models/service.model");
const providerServiceModel = require("../models/providerService.model");
const providerAvailabilityModel = require("../models/providerAvailability.model");

const DELIVERY_MODES = ["online", "in_person"];

const isValidId = (value) => mongoose.isValidObjectId(value);

const parseDeliveryModes = (value) => {
  const modes = Array.isArray(value) ? value : [];
  return [...new Set(modes.filter((mode) => DELIVERY_MODES.includes(mode)))];
};

const isValidTimezone = (timezone) => {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
};

const getVerifiedProviderForUser = async (userId) =>
  providerModel.findOne({
    userId,
    "verification.status": "verified",
  });

const providerRequired = (res) =>
  res.status(403).json({
    success: false,
    message: "A verified provider profile is required",
  });

const getMyOfferingsController = async (req, res) => {
  try {
    const provider = await getVerifiedProviderForUser(req.user.id);
    if (!provider) return providerRequired(res);

    const offerings = await providerServiceModel
      .find({ providerId: provider._id })
      .populate("serviceId", "name slug category description image isActive")
      .sort({ updatedAt: -1 })
      .lean();

    return res.json({ success: true, provider, offerings });
  } catch (error) {
    console.error("GET PROVIDER OFFERINGS ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const upsertMyOfferingController = async (req, res) => {
  try {
    const { serviceId } = req.params;
    const priceMinor = Number(req.body.priceMinor);
    const durationMinutes = Number(req.body.durationMinutes);
    const deliveryModes = parseDeliveryModes(req.body.deliveryModes);
    const currency = String(req.body.currency || process.env.DEFAULT_CURRENCY || "INR").toUpperCase();

    if (!isValidId(serviceId)) {
      return res.status(400).json({ success: false, message: "Invalid service ID" });
    }

    if (!Number.isSafeInteger(priceMinor) || priceMinor < 0) {
      return res.status(400).json({ success: false, message: "Price must be a non-negative integer in minor units" });
    }

    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 1440) {
      return res.status(400).json({ success: false, message: "Duration must be between 5 and 1440 minutes" });
    }

    if (deliveryModes.length === 0) {
      return res.status(400).json({ success: false, message: "Select at least one delivery mode" });
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      return res.status(400).json({ success: false, message: "Currency must be a three-letter ISO code" });
    }

    const [provider, service] = await Promise.all([
      getVerifiedProviderForUser(req.user.id),
      serviceModel.findOne({ _id: serviceId, isActive: true }),
    ]);

    if (!provider) return providerRequired(res);
    if (!service) return res.status(404).json({ success: false, message: "Active service not found" });

    const offering = await providerServiceModel.findOneAndUpdate(
      { providerId: provider._id, serviceId },
      {
        $set: {
          priceMinor,
          durationMinutes,
          deliveryModes,
          currency,
          isActive: req.body.isActive !== false,
        },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    ).populate("serviceId", "name slug category description image isActive");

    return res.status(200).json({
      success: true,
      message: "Provider offering saved successfully",
      offering,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "This service offering already exists" });
    }
    if (error?.name === "ValidationError") {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("SAVE PROVIDER OFFERING ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const updateMyOfferingStatusController = async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { isActive } = req.body;

    if (!isValidId(serviceId) || typeof isActive !== "boolean") {
      return res.status(400).json({ success: false, message: "Valid service ID and boolean isActive are required" });
    }

    const provider = await getVerifiedProviderForUser(req.user.id);
    if (!provider) return providerRequired(res);

    const offering = await providerServiceModel.findOneAndUpdate(
      { providerId: provider._id, serviceId },
      { $set: { isActive } },
      { new: true, runValidators: true },
    );

    if (!offering) return res.status(404).json({ success: false, message: "Offering not found" });
    return res.json({ success: true, message: "Offering status updated", offering });
  } catch (error) {
    console.error("UPDATE OFFERING STATUS ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getServiceProvidersController = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ success: false, message: "Invalid service ID" });

    const service = await serviceModel.findOne({ _id: id, isActive: true }).lean();
    if (!service) return res.status(404).json({ success: false, message: "Service not found" });

    const offerings = await providerServiceModel
      .find({ serviceId: id, isActive: true })
      .populate({
        path: "providerId",
        match: { "verification.status": "verified" },
        select: "userId type fullName headline bio profileImage experience languages specialties verification publicContact",
        populate: { path: "userId", select: "name profilePicture" },
      })
      .sort({ priceMinor: 1 })
      .lean();

    const publicOfferings = offerings
      .filter((offering) => offering.providerId)
      .map((offering) => {
        const { publicContact, ...provider } = offering.providerId;
        const whatsappIsPublic = Boolean(
          publicContact?.whatsappEnabled && publicContact?.whatsappNumber,
        );

        return {
          ...offering,
          providerId: {
            ...provider,
            publicContact: whatsappIsPublic
              ? {
                  whatsappEnabled: true,
                  whatsappNumber: publicContact.whatsappNumber,
                }
              : { whatsappEnabled: false },
          },
        };
      });

    return res.json({
      success: true,
      service,
      offerings: publicOfferings,
    });
  } catch (error) {
    console.error("GET SERVICE PROVIDERS ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const resolveRange = (query) => {
  const now = new Date();
  const defaultEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const from = query.from ? new Date(query.from) : now;
  const to = query.to ? new Date(query.to) : defaultEnd;

  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) return null;
  if (to.getTime() - from.getTime() > 93 * 24 * 60 * 60 * 1000) return null;
  return { from, to };
};

const getAvailability = async (providerId, query, includeNonAvailable = false) => {
  const range = resolveRange(query);
  if (!range) return null;

  // MongoDB TTL indexes cannot reset embedded slot state, so expired holds are
  // released lazily whenever availability is read.
  await providerAvailabilityModel.updateMany(
    {
      providerId,
      status: "held",
      "hold.expiresAt": { $lte: new Date() },
    },
    { $set: { status: "available", hold: null } },
  );

  const filter = {
    providerId,
    startAt: { $gte: range.from, $lt: range.to },
  };
  if (!includeNonAvailable) filter.status = "available";

  return providerAvailabilityModel.find(filter).sort({ startAt: 1 }).lean();
};

const getPublicAvailabilityController = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid provider ID" });
    }

    const provider = await providerModel.findOne({
      _id: req.params.id,
      "verification.status": "verified",
    }).select("fullName type profileImage").lean();

    if (!provider) return res.status(404).json({ success: false, message: "Verified provider not found" });

    const availability = await getAvailability(provider._id, req.query);
    if (!availability) {
      return res.status(400).json({ success: false, message: "Use a valid date range of at most 93 days" });
    }

    return res.json({ success: true, provider, availability });
  } catch (error) {
    console.error("GET PUBLIC AVAILABILITY ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getMyAvailabilityController = async (req, res) => {
  try {
    const provider = await getVerifiedProviderForUser(req.user.id);
    if (!provider) return providerRequired(res);

    const availability = await getAvailability(provider._id, req.query, true);
    if (!availability) {
      return res.status(400).json({ success: false, message: "Use a valid date range of at most 93 days" });
    }

    return res.json({ success: true, availability });
  } catch (error) {
    console.error("GET MY AVAILABILITY ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const createMyAvailabilityController = async (req, res) => {
  try {
    const provider = await getVerifiedProviderForUser(req.user.id);
    if (!provider) return providerRequired(res);

    const inputSlots = Array.isArray(req.body.slots) ? req.body.slots : [req.body];
    if (inputSlots.length === 0 || inputSlots.length > 100) {
      return res.status(400).json({ success: false, message: "Submit between 1 and 100 availability slots" });
    }

    const now = Date.now();
    const slots = inputSlots.map((slot) => ({
      providerId: provider._id,
      startAt: new Date(slot.startAt),
      endAt: new Date(slot.endAt),
      timezone: slot.timezone || "UTC",
      deliveryModes: parseDeliveryModes(slot.deliveryModes),
      status: "available",
    })).sort((a, b) => a.startAt - b.startAt);

    const invalid = slots.some((slot) =>
      Number.isNaN(slot.startAt.getTime()) ||
      Number.isNaN(slot.endAt.getTime()) ||
      slot.startAt.getTime() <= now ||
      slot.endAt <= slot.startAt ||
      slot.endAt - slot.startAt > 24 * 60 * 60 * 1000 ||
      !isValidTimezone(slot.timezone) ||
      slot.deliveryModes.length === 0
    );

    if (invalid) {
      return res.status(400).json({
        success: false,
        message: "Each slot needs future start/end times, a valid timezone, delivery mode and maximum 24-hour duration",
      });
    }

    for (let index = 1; index < slots.length; index += 1) {
      if (slots[index].startAt < slots[index - 1].endAt) {
        return res.status(409).json({ success: false, message: "Submitted availability slots overlap" });
      }
    }

    const existingOverlap = await providerAvailabilityModel.exists({
      providerId: provider._id,
      $or: slots.map((slot) => ({
        startAt: { $lt: slot.endAt },
        endAt: { $gt: slot.startAt },
      })),
    });

    if (existingOverlap) {
      return res.status(409).json({ success: false, message: "Availability overlaps an existing slot" });
    }

    const availability = await providerAvailabilityModel.insertMany(slots);
    return res.status(201).json({ success: true, message: "Availability added", availability });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "This availability slot already exists" });
    }
    if (error?.name === "ValidationError") {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error("CREATE AVAILABILITY ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const deleteMyAvailabilityController = async (req, res) => {
  try {
    if (!isValidId(req.params.slotId)) {
      return res.status(400).json({ success: false, message: "Invalid availability ID" });
    }

    const provider = await getVerifiedProviderForUser(req.user.id);
    if (!provider) return providerRequired(res);

    const availability = await providerAvailabilityModel.findOneAndDelete({
      _id: req.params.slotId,
      providerId: provider._id,
      status: { $in: ["available", "blocked"] },
    });

    if (!availability) {
      return res.status(404).json({ success: false, message: "Removable availability slot not found" });
    }

    return res.json({ success: true, message: "Availability removed" });
  } catch (error) {
    console.error("DELETE AVAILABILITY ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = {
  getMyOfferingsController,
  upsertMyOfferingController,
  updateMyOfferingStatusController,
  getServiceProvidersController,
  getPublicAvailabilityController,
  getMyAvailabilityController,
  createMyAvailabilityController,
  deleteMyAvailabilityController,
};
