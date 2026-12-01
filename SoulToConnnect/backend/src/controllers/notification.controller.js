const mongoose = require("mongoose");
const Notification = require("../models/Notification");

const getMyNotificationsController = async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(50).lean();
    return res.json({ success: true, unreadCount: notifications.filter((item) => !item.readAt).length, notifications });
  } catch {
    return res.status(500).json({ success: false, message: "Unable to load notifications" });
  }
};

const markNotificationReadController = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid notification ID" });
  const notification = await Notification.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { $set: { readAt: new Date() } }, { new: true });
  if (!notification) return res.status(404).json({ success: false, message: "Notification not found" });
  return res.json({ success: true, notification });
};

const markAllNotificationsReadController = async (req, res) => {
  await Notification.updateMany({ userId: req.user.id, readAt: null }, { $set: { readAt: new Date() } });
  return res.json({ success: true });
};

module.exports = { getMyNotificationsController, markNotificationReadController, markAllNotificationsReadController };
