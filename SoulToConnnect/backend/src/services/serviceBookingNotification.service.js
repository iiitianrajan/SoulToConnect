const Notification = require("../models/Notification");
const { enqueueNotificationEmail } = require("./notificationQueue.service");
const { sendSMS } = require("../utils/notificationService");
const templates = {
  BOOKING_CONFIRMED: (name) => ({ title: "Service booking confirmed", message: `${name} is confirmed. Track delivery and proof from My Service Bookings.` }),
  BOOKING_CANCELLED: (name) => ({ title: "Service booking cancelled", message: `${name} was cancelled. Check the booking for refund status and details.` }),
  BOOKING_RESCHEDULED: (name) => ({ title: "Service booking rescheduled", message: `${name} has a new date and time. Open the booking to review the updated schedule.` }),
  SERVICE_STARTED: (name) => ({ title: "Your service has started", message: `${name} is now in progress. Your provider will add delivery proof before completion.` }),
  PROOF_ADDED: (name) => ({ title: "New delivery proof added", message: `Your provider added proof for ${name}. Open the booking to view it.` }),
  SERVICE_COMPLETED: (name) => ({ title: "Service completed", message: `${name} has been completed. You can now leave a verified review.` }),
  REVIEW_RECEIVED: (name) => ({ title: "New verified review", message: `A customer reviewed the completed service ${name}.` }),
};

const deliver = async ({ user, bookingId, type, serviceName }) => {
  if (!user?._id || !templates[type]) return;
  const content = templates[type](serviceName || "Your service");
  const notification = await Notification.create({ userId: user._id, bookingId, type, ...content });

  if (user.email) {
    const queued = await enqueueNotificationEmail(
      "SERVICE_EVENT",
      {
        email: user.email,
        name: user.name,
        title: content.title,
        message: content.message,
        bookingId,
        notificationId: notification._id,
      },
      { jobId: `service-${notification._id}` },
    );
    notification.delivery.email = queued.queued ? "queued" : "failed";
  }

  if (user.phone) {
    try {
      const sms = await sendSMS({ phone: user.phone, message: `${content.title}\n${content.message}` });
      notification.delivery.sms = sms?.skipped ? "skipped" : "sent";
    } catch {
      notification.delivery.sms = "failed";
    }
  }
  await notification.save();
  return notification;
};

// Notification failures never roll back a successful booking transition.
const queueServiceBookingNotification = async (payload) => {
  try {
    return await deliver(payload);
  } catch (error) {
    console.error("SERVICE NOTIFICATION ERROR:", error.message);
    return null;
  }
};

module.exports = { queueServiceBookingNotification };
