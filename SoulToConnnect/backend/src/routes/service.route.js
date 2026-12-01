const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/roleMiddleware");

const serviceController = require("../controllers/service.controller");
const providerCatalogController = require("../controllers/providerCatalog.controller");


router.post("/",authMiddleware.authMiddleware,adminMiddleware,serviceController.createServiceController,
);

router.get("/", serviceController.getAllServicesController);

router.get(
  "/admin/all",
  authMiddleware.authMiddleware,
  adminMiddleware,
  serviceController.getAdminServicesController,
);

router.get("/:id/providers", providerCatalogController.getServiceProvidersController);

router.get("/:id", serviceController.getServiceByIdController);


router.patch("/:id",authMiddleware.authMiddleware,adminMiddleware,serviceController.updateServiceController,
);


router.patch("/:id/status",authMiddleware.authMiddleware,adminMiddleware,
    serviceController.updateServiceStatusController,
);

module.exports = router;
