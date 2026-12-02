
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/roleMiddleware");
const multer = require("multer");
const { storage } = require("../config/cloudConfig");

const providerController = require("../controllers/provider.controller");
const providerCatalogController = require("../controllers/providerCatalog.controller");
const upload = multer({ storage });

// Apply to become a provider — Authenticated user
router.post("/apply",authMiddleware.authMiddleware,upload.single("image"),providerController.applyProviderController
);

// Get all verified providers — Public
router.get("/",providerController.getAllProvidersController);

// Get own provider profile — Authenticated user
router.get("/me",authMiddleware.authMiddleware,providerController.getMyProviderController);

// Update own provider profile — Authenticated user
router.patch("/me",authMiddleware.authMiddleware,providerController.updateMyProviderController);
router.patch("/me/contact",authMiddleware.authMiddleware,providerController.updateMyPublicContactController);

// Provider-owned service offerings
router.get(
  "/me/services",
  authMiddleware.authMiddleware,
  providerCatalogController.getMyOfferingsController,
);
router.put(
  "/me/services/:serviceId",
  authMiddleware.authMiddleware,
  providerCatalogController.upsertMyOfferingController,
);
router.patch(
  "/me/services/:serviceId/status",
  authMiddleware.authMiddleware,
  providerCatalogController.updateMyOfferingStatusController,
);

// Provider-owned availability calendar
router.get(
  "/me/availability",
  authMiddleware.authMiddleware,
  providerCatalogController.getMyAvailabilityController,
);
router.post(
  "/me/availability",
  authMiddleware.authMiddleware,
  providerCatalogController.createMyAvailabilityController,
);
router.delete(
  "/me/availability/:slotId",
  authMiddleware.authMiddleware,
  providerCatalogController.deleteMyAvailabilityController,
);

// Review queue and totals — Admin only
router.get(
  "/admin/applications",
  authMiddleware.authMiddleware,
  adminMiddleware,
  providerController.getProviderApplicationsController,
);

router.patch(
  "/admin/applications/:id/verification",
  authMiddleware.authMiddleware,
  adminMiddleware,
  providerController.updateProviderVerificationController,
);

// Approve or reject provider applications — Admin only
router.patch(
  "/:id/verification",
  authMiddleware.authMiddleware,
  adminMiddleware,
  providerController.updateProviderVerificationController,
);

router.get(
  "/:id/availability",
  providerCatalogController.getPublicAvailabilityController,
);

// Get provider details — Public
router.get("/:id",providerController.getProviderByIdController);

module.exports = router;
