const Notification = require('../models/Notification');
const User = require('../models/user.model');

const compact = (value) => String(value || '').replace(/\s+/g, ' ').trim();

const buildAdminContactNotification = (contact, adminId) => {
  const subject = compact(contact.subject).slice(0, 100) || 'General inquiry';
  const sender = compact(contact.name).slice(0, 120) || 'A visitor';
  const email = compact(contact.email).slice(0, 254);
  const preview = compact(contact.message).slice(0, 520);
  const reference = String(contact._id);

  return {
    userId: adminId,
    contactId: contact._id,
    type: 'CONTACT_MESSAGE',
    title: `New contact request: ${subject}`,
    message: `${sender}${email ? ` (${email})` : ''} submitted a ${subject.toLowerCase()} request. ${preview} · Ref: ${reference}`.slice(0, 1000),
  };
};

const notifyAdminsOfContact = async (contact) => {
  const admins = await User.find({ role: 'admin', accountStatus: 'active' })
    .select('_id')
    .lean();

  if (!admins.length) return { status: 'no_admin', count: 0 };

  const notifications = admins.map((admin) => buildAdminContactNotification(contact, admin._id));
  const created = await Notification.insertMany(notifications, { ordered: false });
  return { status: 'created', count: created.length };
};

module.exports = { buildAdminContactNotification, notifyAdminsOfContact };

