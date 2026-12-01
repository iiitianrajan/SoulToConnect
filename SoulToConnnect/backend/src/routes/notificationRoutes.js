const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { getMyNotificationsController, markNotificationReadController, markAllNotificationsReadController } = require("../controllers/notification.controller");

const router = express.Router();
router.use(authMiddleware.authMiddleware);
router.get("/", getMyNotificationsController);
router.patch("/read-all", markAllNotificationsReadController);
router.patch("/:id/read", markNotificationReadController);

module.exports = router;
