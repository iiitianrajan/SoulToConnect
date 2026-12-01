
const mongoose = require("mongoose");
const serviceModel = require("../models/service.model");

/**
 * @desc    Create a new service
 * @route   POST /api/services
 * @access  Admin
 */
const createServiceController = async (req, res) => {
  try {
    const { name, category, description, image } = req.body;

    if (!name || !category || !description) {
      return res.status(400).json({
        success: false,
        message: "Name, category and description are required",
      });
    }

    const service = await serviceModel.create({
      name,
      category,
      description,
      ...(image !== undefined && { image })
    });

    return res.status(201).json({
      success: true,
      message: "Service created successfully",
      service,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A service with this slug already exists",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("CREATE SERVICE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Get all active services
 * @route   GET /api/services
 * @access  Public
 */
const getAllServicesController = async (req, res) => {
  try {
    const services = await serviceModel.find({ isActive: true })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: services.length,
      services,
    });
  } catch (error) {
    console.error("GET SERVICES ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Get all services, including inactive entries
 * @route   GET /api/services/admin/all
 * @access  Admin
 */
const getAdminServicesController = async (req, res) => {
  try {
    const services = await serviceModel.find().sort({ updatedAt: -1 }).lean();
    return res.status(200).json({ success: true, count: services.length, services });
  } catch (error) {
    console.error("GET ADMIN SERVICES ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

/**
 * @desc    Get service details by ID
 * @route   GET /api/services/:id
 * @access  Public
 */
const getServiceByIdController = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID",
      });
    }

    const service = await serviceModel.findOne({
      _id: id,
      isActive: true,
    }).lean();

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    return res.status(200).json({
      success: true,
      service,
    });
  } catch (error) {
    console.error("GET SERVICE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Update service details
 * @route   PATCH /api/services/:id
 * @access  Admin
 */
const updateServiceController = async (req, res) => {
  try {
    const { id } = req.params;
    const allowedFields = [
      "name",
      "category",
      "description",
      "image",
      
    ];

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID",
      });
    }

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

    const service = await serviceModel.findById(id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    Object.assign(service, updates);
    await service.save();

    return res.status(200).json({
      success: true,
      message: "Service updated successfully",
      service,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A service with this slug already exists",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("UPDATE SERVICE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc    Activate or deactivate a service
 * @route   PATCH /api/services/:id/status
 * @access  Admin
 */
const updateServiceStatusController = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID",
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean",
      });
    }

    const service = await serviceModel.findByIdAndUpdate(
      id,
      { $set: { isActive } },
      { new: true, runValidators: true }
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Service ${isActive ? "activated" : "deactivated"} successfully`,
      service,
    });
  } catch (error) {
    console.error("UPDATE SERVICE STATUS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

module.exports = {
  createServiceController,
  getAllServicesController,
  getAdminServicesController,
  getServiceByIdController,
  updateServiceController,
  updateServiceStatusController,
};
