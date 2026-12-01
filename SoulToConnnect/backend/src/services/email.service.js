require('dotenv').config({ quiet: true });
const nodemailer = require('nodemailer');

const gmailCredentials = {
  user: String(process.env.EMAIL_USER || '').trim(),
  clientId: String(process.env.GMAIL_CLIENT_ID || process.env.CLIENT_ID || '').trim(),
  clientSecret: String(process.env.GMAIL_CLIENT_SECRET || process.env.CLIENT_SECRET || '').trim(),
  refreshToken: String(process.env.GMAIL_REFRESH_TOKEN || process.env.REFRESH_TOKEN || '').trim(),
};
const missingGmailFields = Object.entries(gmailCredentials)
  .filter(([, value]) => !value)
  .map(([key]) => key);
const gmailConfigured = missingGmailFields.length === 0;
const requestedMode = String(process.env.EMAIL_DELIVERY_MODE || '').trim().toLowerCase();
const emailDeliveryMode = ['gmail', 'console', 'auto'].includes(requestedMode)
  ? requestedMode
  : (gmailConfigured ? 'gmail' : (process.env.NODE_ENV === 'production' ? 'gmail' : 'console'));
const fallbackSetting = String(process.env.EMAIL_FALLBACK_ON_ERROR || '').trim().toLowerCase();
const fallbackOnError = fallbackSetting
  ? fallbackSetting === 'true'
  : process.env.NODE_ENV !== 'production';

const transporter = emailDeliveryMode === 'console' || !gmailConfigured
  ? null
  : nodemailer.createTransport({
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user: gmailCredentials.user,
        clientId: gmailCredentials.clientId,
        clientSecret: gmailCredentials.clientSecret,
        refreshToken: gmailCredentials.refreshToken,
      },
    });

const useConsoleFallback = ({ to, subject, reason }) => {
  console.warn(`[Email fallback] ${reason}; simulated email to ${to} (${subject})`);
  return {
    accepted: [to],
    rejected: [],
    messageId: `console-${Date.now()}`,
    fallback: true,
    deliveryMode: 'console',
  };
};

const verifyEmailTransport = async () => {
  if (emailDeliveryMode === 'console') {
    console.warn('[Email] Console delivery mode is active; messages will be simulated');
    return { ready: false, fallback: true, deliveryMode: 'console' };
  }

  if (!transporter) {
    const reason = `Gmail credentials are incomplete: ${missingGmailFields.join(', ')}`;
    if (emailDeliveryMode === 'auto' && fallbackOnError) {
      console.warn(`[Email] ${reason}; console fallback is active`);
      return { ready: false, fallback: true, deliveryMode: 'console' };
    }
    throw new Error(reason);
  }

  try {
    await transporter.verify();
    console.log(`[Email] Gmail transport is ready for ${gmailCredentials.user}`);
    return { ready: true, fallback: false, deliveryMode: 'gmail' };
  } catch (error) {
    const message = error?.message || 'unknown Gmail authentication error';
    if (emailDeliveryMode === 'auto' && fallbackOnError) {
      console.warn(`[Email] Gmail unavailable (${message}); console fallback is active`);
      return { ready: false, fallback: true, deliveryMode: 'console' };
    }
    throw new Error(`Gmail transport verification failed: ${message}`, { cause: error });
  }
};

// Function to send email
const sendEmail = async (to, subject, text, html) => {
  if (!transporter) {
    if (emailDeliveryMode === 'console' || (emailDeliveryMode === 'auto' && fallbackOnError)) {
      return useConsoleFallback({
        to,
        subject,
        reason: emailDeliveryMode === 'console' ? 'console mode is enabled' : 'Gmail is not configured',
      });
    }
    throw new Error(`Gmail delivery is unavailable; missing configuration: ${missingGmailFields.join(', ')}`);
  }

  try {
    const info = await transporter.sendMail({
      from: `"SoulToConnect" <${gmailCredentials.user}>`, // sender address
      to, // list of receivers
      subject, // Subject line
      text, // plain text body
      html, // html body
    });

    console.log('Message sent: %s', info.messageId);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log('Preview URL: %s', previewUrl);
    return { ...info, fallback: false, deliveryMode: 'gmail' };
  } catch (error) {
    if (emailDeliveryMode === 'auto' && fallbackOnError) {
      return useConsoleFallback({
        to,
        subject,
        reason: `Gmail send failed: ${error?.message || 'unknown error'}`,
      });
    }
    console.error('Error sending email:', error);
    throw error;
  }
};


/**
 * Send a professional welcome email after user registration.
 * @param {string} userEmail - Registered user's email address.
 */
async function sendRegistrationEmail(userEmail, name) {
  const subject = "Welcome to SoulToConnect";

  const safeName = String(name || "there")
    .replace(/[\r\n]/g, " ")
    .trim();

  const year = new Date().getFullYear();

  // Configure FRONTEND_URL in your environment.
  const appUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");

  // Escape user-provided data before inserting it into HTML.
  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const htmlName = escapeHtml(safeName);
  const htmlAppUrl = appUrl ? escapeHtml(appUrl) : "";

  const text = `Namaste ${safeName},

Welcome to SoulToConnect!

We're delighted to welcome you to our community.

SoulToConnect brings together people seeking spiritual guidance and religious services with pandits and astrologers, helping you explore services and arrange consultations from wherever you are.

Here's what you can explore:
- Discover pandits and astrologers.
- Explore astrology consultations.
- Find pooja and religious services.
- Arrange appointments at a convenient time.

${
  appUrl
    ? `Explore SoulToConnect: ${appUrl}\n\n`
    : ""
}We're glad you're here and look forward to being part of your spiritual journey.

With warm regards,
The SoulToConnect Team

This is a welcome email sent following registration. If you didn't create this account, you can ignore this message.

© ${year} SoulToConnect. All rights reserved.`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Welcome to SoulToConnect</title>
</head>

<body style="margin:0;padding:0;background-color:#f5f2ed;font-family:Arial,Helvetica,sans-serif;color:#292524;">

  <!-- Hidden preview text shown in many email inboxes -->
  <div style="display:none;font-size:1px;color:#f5f2ed;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">
    Your journey with SoulToConnect starts here. Discover spiritual services and connect with pandits and astrologers.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
    style="width:100%;background-color:#f5f2ed;">
    <tr>
      <td align="center" style="padding:32px 12px;">

        <!-- Main email container -->
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"
          style="width:100%;max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;">

          <!-- Brand header -->
          <tr>
            <td align="center"
              style="padding:34px 24px 32px;background-color:#713f24;">

              <p style="margin:0 0 12px;font-size:12px;line-height:18px;letter-spacing:3px;color:#fed7aa;">
                NAMASTE
              </p>

              <h1 style="margin:0;font-size:31px;line-height:39px;font-weight:700;letter-spacing:-0.7px;color:#ffffff;">
                SoulToConnect
              </h1>

              <p style="margin:12px 0 0;font-size:12px;line-height:20px;letter-spacing:1.5px;color:#f5dfcb;">
                CONNECTING SOULS, PRESERVING TRADITIONS
              </p>

              <table role="presentation" width="46" cellspacing="0" cellpadding="0" border="0"
                style="width:46px;margin-top:22px;">
                <tr>
                  <td style="height:3px;background-color:#f59e0b;font-size:0;line-height:0;">
                    &nbsp;
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Welcome content -->
          <tr>
            <td style="padding:36px 32px 18px;">

              <p style="margin:0 0 12px;font-size:13px;line-height:20px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#b45309;">
                A warm welcome
              </p>

              <h2 style="margin:0 0 20px;font-size:29px;line-height:37px;font-weight:700;letter-spacing:-0.5px;color:#292524;">
                Your spiritual journey starts here.
              </h2>

              <p style="margin:0 0 16px;font-size:16px;line-height:27px;color:#44403c;">
                Namaste <strong>${htmlName}</strong>,
              </p>

              <p style="margin:0 0 16px;font-size:15px;line-height:26px;color:#57534e;">
                Welcome to SoulToConnect! We're happy to have you with us.
              </p>

              <p style="margin:0 0 26px;font-size:15px;line-height:26px;color:#57534e;">
                Finding the right spiritual service shouldn't feel complicated.
                SoulToConnect brings pandits and astrologers closer to people
                seeking spiritual guidance, religious rituals and online
                consultations, wherever they may be.
              </p>

            </td>
          </tr>

          <!-- Feature panel -->
          <tr>
            <td style="padding:0 32px 28px;">

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
                style="width:100%;background-color:#fff8ef;border:1px solid #f3dfc7;border-radius:12px;">

                <tr>
                  <td style="padding:24px;">

                    <h3 style="margin:0 0 18px;font-size:17px;line-height:25px;color:#713f24;">
                      A little closer to what matters.
                    </h3>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">

                      <tr>
                        <td width="34" valign="top" style="width:34px;padding:0 0 17px;">
                          <table role="presentation" width="26" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                              <td align="center" style="width:26px;height:26px;background-color:#fce7c5;border-radius:50%;font-size:14px;color:#92400e;">
                                &#10003;
                              </td>
                            </tr>
                          </table>
                        </td>

                        <td valign="top" style="padding:2px 0 17px;">
                          <p style="margin:0 0 4px;font-size:14px;font-weight:700;line-height:21px;color:#292524;">
                            Discover trusted professionals
                          </p>
                          <p style="margin:0;font-size:13px;line-height:21px;color:#78716c;">
                            Explore pandit and astrologer profiles and their services.
                          </p>
                        </td>
                      </tr>

                      <tr>
                        <td width="34" valign="top" style="width:34px;padding:0 0 17px;">
                          <table role="presentation" width="26" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                              <td align="center" style="width:26px;height:26px;background-color:#fce7c5;border-radius:50%;font-size:14px;color:#92400e;">
                                &#10003;
                              </td>
                            </tr>
                          </table>
                        </td>

                        <td valign="top" style="padding:2px 0 17px;">
                          <p style="margin:0 0 4px;font-size:14px;font-weight:700;line-height:21px;color:#292524;">
                            Explore astrology consultations
                          </p>
                          <p style="margin:0;font-size:13px;line-height:21px;color:#78716c;">
                            Find consultation options that suit your needs.
                          </p>
                        </td>
                      </tr>

                      <tr>
                        <td width="34" valign="top" style="width:34px;">
                          <table role="presentation" width="26" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                              <td align="center" style="width:26px;height:26px;background-color:#fce7c5;border-radius:50%;font-size:14px;color:#92400e;">
                                &#10003;
                              </td>
                            </tr>
                          </table>
                        </td>

                        <td valign="top" style="padding:2px 0 0;">
                          <p style="margin:0 0 4px;font-size:14px;font-weight:700;line-height:21px;color:#292524;">
                            Arrange pooja and religious services
                          </p>
                          <p style="margin:0;font-size:13px;line-height:21px;color:#78716c;">
                            Explore available services and plan your booking.
                          </p>
                        </td>
                      </tr>

                    </table>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Call to action -->
          ${
            appUrl
              ? `
          <tr>
            <td align="center" style="padding:0 32px 32px;">

              <p style="margin:0 0 20px;font-size:15px;line-height:25px;color:#57534e;">
                Ready to explore? Your next step starts with a visit.
              </p>

              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" bgcolor="#b45309" style="border-radius:8px;">
                    <a href="${htmlAppUrl}" target="_blank"
                      style="display:inline-block;padding:15px 30px;font-size:15px;line-height:20px;font-weight:700;text-decoration:none;color:#ffffff;border-radius:8px;">
                      Explore SoulToConnect &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:18px 0 0;font-size:12px;line-height:20px;color:#a8a29e;">
                A more connected spiritual experience awaits.
              </p>

            </td>
          </tr>
          `
              : ""
          }

          <!-- Sign-off -->
          <tr>
            <td style="padding:0 32px 32px;">

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="border-top:1px solid #eee7df;padding-top:24px;">

                    <p style="margin:0 0 8px;font-size:14px;line-height:23px;color:#57534e;">
                      We're glad you're here. Thank you for letting SoulToConnect
                      be part of your spiritual journey.
                    </p>

                    <p style="margin:18px 0 0;font-size:14px;line-height:24px;color:#57534e;">
                      With warm regards,<br>
                      <strong style="color:#713f24;">The SoulToConnect Team</strong>
                    </p>

                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center"
              style="padding:24px 28px;background-color:#faf8f5;border-top:1px solid #eee7df;">

              <p style="margin:0 0 8px;font-size:12px;line-height:19px;color:#78716c;">
                This message was sent because an account was registered with SoulToConnect.
              </p>

              <p style="margin:0 0 12px;font-size:12px;line-height:19px;color:#78716c;">
                If you didn't create this account, you can safely ignore this email.
              </p>

              <p style="margin:0;font-size:11px;line-height:18px;color:#a8a29e;">
                &copy; ${year} SoulToConnect. All rights reserved.
              </p>

            </td>
          </tr>

        </table>

        <!-- Space below the email card -->
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"
          style="width:100%;max-width:600px;">
          <tr>
            <td align="center" style="padding:18px 12px 0;">
              <p style="margin:0;font-size:11px;line-height:18px;color:#a8a29e;">
                Connecting people with spiritual services, wherever life takes them.
              </p>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;

  return sendEmail(userEmail, subject, text, html);
}


async function sendTransactionEmail(userEmail, name, amount, toAccount) {
    const subject = 'Transaction Successful | LedgerCore';

const text = `
Hello ${name},

Great news! Your transaction has been completed successfully.

TRANSACTION DETAILS
------------------------------
Amount: $${Number(amount).toFixed(2)}
Recipient Account: ${toAccount}
Status: Successful

If you did not authorize this transaction, please contact our support team immediately.

Thank you for choosing LedgerCore.

Best regards,
The LedgerCore Team
`;

const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Transaction Successful</title>
</head>

<body style="margin:0; padding:0; background-color:#f4f7fb; font-family:Arial,Helvetica,sans-serif; color:#1f2937;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
    style="background-color:#f4f7fb; padding:32px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
          style="max-width:560px; background-color:#ffffff; border-radius:12px; overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="background-color:#0f172a; padding:26px 32px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:24px; letter-spacing:0.3px;">
                LedgerCore
              </h1>
              <p style="margin:8px 0 0; color:#cbd5e1; font-size:13px;">
                Secure. Reliable. Transparent.
              </p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:32px;">

              <div style="text-align:center; margin-bottom:24px;">
                <div style="display:inline-block; background-color:#dcfce7; color:#166534;
                  padding:8px 16px; border-radius:20px; font-size:13px; font-weight:bold;">
                  &#10003; TRANSACTION SUCCESSFUL
                </div>

                <h2 style="margin:20px 0 8px; color:#111827; font-size:22px;">
                  Payment completed!
                </h2>

                <p style="margin:0; color:#6b7280; font-size:14px; line-height:1.6;">
                  Hello ${name}, your transaction has been processed successfully.
                </p>
              </div>

              <!-- Transaction Amount -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                style="background-color:#f8fafc; border:1px solid #e5e7eb; border-radius:10px;">
                <tr>
                  <td style="padding:24px; text-align:center;">
                    <p style="margin:0 0 8px; color:#6b7280; font-size:13px;">
                      Transaction Amount
                    </p>
                    <p style="margin:0; color:#0f172a; font-size:32px; font-weight:bold;">
                      $${Number(amount).toFixed(2)}
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Transaction Details -->
              <h3 style="margin:28px 0 14px; font-size:16px; color:#111827;">
                Transaction details
              </h3>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                style="font-size:14px;">

                <tr>
                  <td style="padding:12px 0; color:#6b7280; border-bottom:1px solid #e5e7eb;">
                    Recipient account
                  </td>
                  <td align="right" style="padding:12px 0; color:#111827; font-weight:bold;
                    border-bottom:1px solid #e5e7eb; overflow-wrap:anywhere;">
                    ${toAccount}
                  </td>
                </tr>

                <tr>
                  <td style="padding:12px 0; color:#6b7280; border-bottom:1px solid #e5e7eb;">
                    Status
                  </td>
                  <td align="right" style="padding:12px 0; color:#15803d; font-weight:bold;
                    border-bottom:1px solid #e5e7eb;">
                    Successful
                  </td>
                </tr>

              </table>

              <!-- Security Notice -->
              <p style="margin:24px 0 0; padding:14px 16px; background-color:#fff7ed;
                border-left:4px solid #f59e0b; color:#9a3412; font-size:13px; line-height:1.6;">
                <strong>Security notice:</strong> If you did not authorize this transaction,
                please contact our support team immediately.
              </p>

              <p style="margin:28px 0 0; color:#374151; font-size:14px; line-height:1.7;">
                Thank you for choosing <strong>LedgerCore</strong>. We appreciate your trust.
              </p>

              <p style="margin:20px 0 0; color:#374151; font-size:14px; line-height:1.7;">
                Best regards,<br />
                <strong>The LedgerCore Team</strong>
              </p>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px; background-color:#f8fafc; text-align:center;
              border-top:1px solid #e5e7eb;">
              <p style="margin:0; color:#6b7280; font-size:12px; line-height:1.6;">
                This is an automated notification. Please do not reply to this email.
              </p>
              <p style="margin:8px 0 0; color:#9ca3af; font-size:11px;">
                &copy; ${new Date().getFullYear()} LedgerCore. All rights reserved.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;

    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionFailureEmail(userEmail, name, amount, toAccount) {
const subject = 'Transaction Failed | LedgerCore';

const text = `
Hello ${name},

Unfortunately, your transaction could not be completed.

TRANSACTION DETAILS
------------------------------
Amount: $${Number(amount).toFixed(2)}
Recipient Account: ${toAccount}
Status: Failed

Please check your account balance and transaction details before trying again. If the amount has been debited from your account, please contact our support team.

If you did not initiate this transaction, please contact us immediately.

Best regards,
The LedgerCore Team
`;

const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Transaction Failed</title>
</head>

<body style="margin:0; padding:0; background-color:#f4f7fb; font-family:Arial,Helvetica,sans-serif; color:#1f2937;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
    style="background-color:#f4f7fb; padding:32px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
          style="max-width:560px; background-color:#ffffff; border-radius:12px; overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="background-color:#0f172a; padding:26px 32px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:24px; letter-spacing:0.3px;">
                LedgerCore
              </h1>
              <p style="margin:8px 0 0; color:#cbd5e1; font-size:13px;">
                Secure. Reliable. Transparent.
              </p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:32px;">

              <div style="text-align:center; margin-bottom:24px;">
                <div style="display:inline-block; background-color:#fee2e2; color:#991b1b;
                  padding:8px 16px; border-radius:20px; font-size:13px; font-weight:bold;">
                  &#10007; TRANSACTION FAILED
                </div>

                <h2 style="margin:20px 0 8px; color:#111827; font-size:22px;">
                  We couldn't complete your payment
                </h2>

                <p style="margin:0; color:#6b7280; font-size:14px; line-height:1.6;">
                  Hello ${name}, your transaction was unsuccessful. Please review the details below.
                </p>
              </div>

              <!-- Transaction Amount -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                style="background-color:#fff7f7; border:1px solid #fecaca; border-radius:10px;">
                <tr>
                  <td style="padding:24px; text-align:center;">
                    <p style="margin:0 0 8px; color:#6b7280; font-size:13px;">
                      Transaction Amount
                    </p>
                    <p style="margin:0; color:#b91c1c; font-size:32px; font-weight:bold;">
                      $${Number(amount).toFixed(2)}
                    </p>
                    <p style="margin:8px 0 0; color:#991b1b; font-size:13px;">
                      Transaction unsuccessful
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Transaction Details -->
              <h3 style="margin:28px 0 14px; font-size:16px; color:#111827;">
                Transaction details
              </h3>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                style="font-size:14px;">

                <tr>
                  <td style="padding:12px 0; color:#6b7280; border-bottom:1px solid #e5e7eb;">
                    Recipient account
                  </td>
                  <td align="right" style="padding:12px 0; color:#111827; font-weight:bold;
                    border-bottom:1px solid #e5e7eb; overflow-wrap:anywhere;">
                    ${toAccount}
                  </td>
                </tr>

                <tr>
                  <td style="padding:12px 0; color:#6b7280; border-bottom:1px solid #e5e7eb;">
                    Status
                  </td>
                  <td align="right" style="padding:12px 0; color:#b91c1c; font-weight:bold;
                    border-bottom:1px solid #e5e7eb;">
                    Failed
                  </td>
                </tr>

              </table>

              <!-- Troubleshooting Notice -->
              <div style="margin:24px 0 0; padding:16px; background-color:#fff7ed;
                border-left:4px solid #f59e0b; color:#9a3412; font-size:13px; line-height:1.7;">
                <strong>What should you do?</strong><br />
                Check your account balance and transaction details before retrying.
                If the amount was debited despite the failure, contact our support team
                before attempting the payment again.
              </div>

              <!-- Security Notice -->
              <p style="margin:20px 0 0; color:#374151; font-size:13px; line-height:1.7;">
                If you did not initiate this transaction, please contact our support team immediately.
              </p>

              <p style="margin:28px 0 0; color:#374151; font-size:14px; line-height:1.7;">
                We apologize for the inconvenience and appreciate your understanding.
              </p>

              <p style="margin:20px 0 0; color:#374151; font-size:14px; line-height:1.7;">
                Best regards,<br />
                <strong>The LedgerCore Team</strong>
              </p>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px; background-color:#f8fafc; text-align:center;
              border-top:1px solid #e5e7eb;">
              <p style="margin:0; color:#6b7280; font-size:12px; line-height:1.6;">
                This is an automated notification. Please do not reply to this email.
              </p>
              <p style="margin:8px 0 0; color:#9ca3af; font-size:11px;">
                &copy; ${new Date().getFullYear()} LedgerCore. All rights reserved.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>
`;

    await sendEmail(userEmail, subject, text, html);
}

const escapePaymentHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatPaymentAmount = (amountMinor, currency) => {
  const amount = Number(amountMinor) / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: String(currency || "INR").toUpperCase(),
    }).format(amount);
  } catch {
    return `${String(currency || "INR").toUpperCase()} ${amount.toFixed(2)}`;
  }
};

async function sendPaymentSuccessEmail({
  email,
  name,
  amountMinor,
  currency = "INR",
  paymentId,
  bookingId,
  serviceName,
  bookingConfirmed = true,
}) {
  const safeName = String(name || "there").replace(/[\r\n]/g, " ").trim();
  const amount = formatPaymentAmount(amountMinor, currency);
  const statusMessage = bookingConfirmed
    ? "Your payment was successful and your booking is confirmed."
    : "Your payment was successful. Our support team is reviewing the booking confirmation.";
  const subject = bookingConfirmed
    ? "Payment successful — booking confirmed"
    : "Payment successful — confirmation under review";
  const appUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");

  const text = `Namaste ${safeName},\n\n${statusMessage}\n\nService: ${serviceName || "SoulToConnect service"}\nAmount: ${amount}\nPayment ID: ${paymentId || "Not available"}\nBooking ID: ${bookingId || "Not available"}\n${appUrl ? `\nView your bookings: ${appUrl}/profile/service-bookings\n` : ""}\nThank you for choosing SoulToConnect.`;

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;background:#f7f3ee;font-family:Arial,sans-serif;color:#292524">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 12px">
    <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border-radius:14px;overflow:hidden">
      <tr><td style="padding:28px 32px;background:#713f24;color:#fff"><h1 style="margin:0;font-size:25px">SoulToConnect</h1><p style="margin:8px 0 0;color:#fed7aa">Payment confirmation</p></td></tr>
      <tr><td style="padding:32px"><p>Namaste <strong>${escapePaymentHtml(safeName)}</strong>,</p><h2 style="color:#15803d">Payment successful</h2><p>${escapePaymentHtml(statusMessage)}</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#fff8ef;border-radius:10px">
          <tr><td><strong>Service</strong></td><td>${escapePaymentHtml(serviceName || "SoulToConnect service")}</td></tr>
          <tr><td><strong>Amount</strong></td><td>${escapePaymentHtml(amount)}</td></tr>
          <tr><td><strong>Payment ID</strong></td><td>${escapePaymentHtml(paymentId || "Not available")}</td></tr>
          <tr><td><strong>Booking ID</strong></td><td>${escapePaymentHtml(bookingId || "Not available")}</td></tr>
        </table>
        ${appUrl ? `<p style="margin-top:24px"><a href="${escapePaymentHtml(appUrl)}/profile/service-bookings" style="background:#a53d00;color:#fff;text-decoration:none;padding:11px 18px;border-radius:999px;display:inline-block">View booking</a></p>` : ""}
        <p style="margin-top:28px">Thank you for choosing SoulToConnect.</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;

  return sendEmail(email, subject, text, html);
}

async function sendServiceEventEmail({ email, name, title, message, bookingId }) {
  const safeName = String(name || "there").replace(/[\r\n]/g, " ").trim();
  const safeTitle = String(title || "SoulToConnect update").replace(/[\r\n]/g, " ").trim();
  const safeMessage = String(message || "").trim();
  const appUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
  const bookingUrl = appUrl && bookingId ? `${appUrl}/profile/service-bookings` : "";
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#292524">
    <div style="background:#713f24;color:white;padding:24px;border-radius:12px 12px 0 0"><h1 style="margin:0">SoulToConnect</h1></div>
    <div style="padding:28px;border:1px solid #eee7df;border-top:0;border-radius:0 0 12px 12px">
      <p>Namaste ${escapePaymentHtml(safeName)},</p>
      <h2>${escapePaymentHtml(safeTitle)}</h2>
      <p style="line-height:1.7">${escapePaymentHtml(safeMessage)}</p>
      ${bookingUrl ? `<p><a href="${escapePaymentHtml(bookingUrl)}" style="background:#a53d00;color:#fff;padding:11px 18px;border-radius:999px;text-decoration:none;display:inline-block">View booking</a></p>` : ""}
    </div>
  </div>`;
  return sendEmail(
    email,
    safeTitle,
    `Namaste ${safeName},\n\n${safeMessage}${bookingUrl ? `\n\nView booking: ${bookingUrl}` : ""}`,
    html,
  );
}

module.exports = {
    verifyEmailTransport,
    sendEmail,
    sendRegistrationEmail,
    sendPaymentSuccessEmail,
    sendServiceEventEmail,
    sendTransactionEmail,
    sendTransactionFailureEmail
};
