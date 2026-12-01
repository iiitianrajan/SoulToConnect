const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/roleMiddleware");
const controller = require("../controllers/finance.controller");

const router = express.Router();
router.use(authMiddleware.authMiddleware);

router.get("/payments", controller.getMyPaymentsController);
router.get("/payments/:id/invoice", controller.getPaymentInvoiceController);
router.get("/provider", controller.getProviderFinanceController);
router.post("/provider/payouts", controller.requestProviderPayoutController);

router.get("/admin/overview", adminMiddleware, controller.getAdminFinanceOverviewController);
router.get("/admin/ledger", adminMiddleware, controller.getAdminLedgerController);
router.get("/admin/payouts", adminMiddleware, controller.getAdminPayoutsController);
router.get("/admin/refunds", adminMiddleware, controller.getAdminRefundsController);
router.patch("/admin/payouts/:id", adminMiddleware, controller.updateAdminPayoutController);
router.post("/admin/reconcile", adminMiddleware, controller.reconcileFinanceController);

module.exports = router;
