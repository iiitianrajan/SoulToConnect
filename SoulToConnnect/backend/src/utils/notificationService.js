// Optional SMS delivery for modern service-booking notifications.
// When Twilio is not configured, callers receive a safe skipped result.
const getTwilioClient = () => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) return null;

  try {
    // Lazy loading keeps SMS optional in local development.
    // eslint-disable-next-line global-require
    const twilio = require('twilio');
    return twilio(sid, token);
  } catch {
    console.warn('[SMS skipped] Install the twilio package to enable SMS delivery');
    return null;
  }
};

const sendSMS = async ({ phone, message }) => {
  const client = getTwilioClient();
  const from = process.env.TWILIO_FROM_NUMBER;

  if (!client || !from) {
    console.warn('[SMS skipped] Twilio SMS credentials or package are not configured');
    return { skipped: true, reason: 'not_configured' };
  }

  const result = await client.messages.create({
    body: message,
    from,
    to: phone.startsWith('+') ? phone : `+91${phone}`,
  });

  console.log(`[SMS] Sent message ${result.sid}`);
  return result;
};

module.exports = { sendSMS };
