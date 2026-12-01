const ACTIVE_SERVICE_STATUSES = new Set(["CONFIRMED", "IN_PROGRESS"]);

const getCancellationCutoffHours = () => {
  const configured = Number(process.env.SERVICE_CANCELLATION_CUTOFF_HOURS ?? 2);
  return Number.isFinite(configured) && configured >= 0 ? configured : 2;
};

const canCancelServiceBooking = (booking, actor, now = new Date()) => {
  if (!booking) return { allowed: false, message: "Booking not found" };
  if (!["customer", "provider"].includes(actor)) {
    return { allowed: false, message: "Only booking participants can cancel" };
  }
  if (["CANCELLED", "COMPLETED"].includes(booking.status)) {
    return { allowed: false, message: `A ${booking.status.toLowerCase()} booking cannot be cancelled` };
  }
  if (booking.status === "IN_PROGRESS") {
    return { allowed: false, message: "An in-progress service cannot be cancelled" };
  }
  const startAt = new Date(booking.slot?.startAt);
  if (Number.isNaN(startAt.getTime()) || startAt <= now) {
    return { allowed: false, message: "A service cannot be cancelled after its start time" };
  }
  if (actor === "customer") {
    const cutoffMs = getCancellationCutoffHours() * 60 * 60 * 1000;
    if (startAt.getTime() - now.getTime() < cutoffMs) {
      return {
        allowed: false,
        message: `Customer cancellation closes ${getCancellationCutoffHours()} hours before the service`,
      };
    }
  }
  return { allowed: true };
};

const canRescheduleServiceBooking = (booking, actor, now = new Date()) => {
  if (!booking) return { allowed: false, message: "Booking not found" };
  if (!["customer", "provider"].includes(actor)) {
    return { allowed: false, message: "Only booking participants can reschedule" };
  }
  if (booking.status !== "CONFIRMED" || booking.payment?.status !== "PAID") {
    return { allowed: false, message: "Only a paid, confirmed booking can be rescheduled" };
  }
  const startAt = new Date(booking.slot?.startAt);
  if (Number.isNaN(startAt.getTime()) || startAt <= now) {
    return { allowed: false, message: "A service cannot be rescheduled after its start time" };
  }
  return { allowed: true };
};

const isCallJoinable = (booking) =>
  Boolean(
    booking &&
    booking.deliveryMode === "online" &&
    booking.payment?.status === "PAID" &&
    ACTIVE_SERVICE_STATUSES.has(booking.status),
  );

module.exports = {
  canCancelServiceBooking,
  canRescheduleServiceBooking,
  getCancellationCutoffHours,
  isCallJoinable,
};
