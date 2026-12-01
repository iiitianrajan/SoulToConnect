const express = require("express");
const router = express.Router();
const { createOrder, verifyPayment } = require("../controllers/paymentController");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/create-order", authMiddleware.authMiddleware, createOrder);
router.post("/verify-payment", authMiddleware.authMiddleware, verifyPayment);

module.exports = router;
