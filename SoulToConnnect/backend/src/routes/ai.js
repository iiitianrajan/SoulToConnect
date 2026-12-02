const express = require("express");
const axios = require("axios");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many AI requests were submitted. Please try again later.",
  },
});

const SYSTEM_PROMPT = `You are Divine AI Agent, the product-support assistant for SoulToConnect.

Your role is to help visitors use the SoulToConnect platform. Explain services, verified providers, availability, booking, payment, refunds, reviews, notifications, provider applications, and navigation.

Platform facts:
- Customers explore live puja and astrology services at /services.
- A service page shows verified provider offerings, prices, delivery modes, availability, provider profiles, and optional provider-published WhatsApp contact.
- A slot hold is temporary. A booking is confirmed only after successful payment verification.
- Customers manage catalog bookings and booking-linked reviews at /profile/service-bookings.
- Customers see payments, invoices, and eligible refunds at /profile/payments.
- Providers manage offerings, availability, and their optional public WhatsApp number at /provider/workspace.
- Online service video calls are available only to the customer and provider attached to an eligible paid booking.
- Contact support is at /contact. Terms are at /terms and privacy information is at /privacy.
- Kundli, matching, horoscope, and educational tools are informational features. The AI is not a pandit.

Rules:
- Clearly identify yourself as an AI assistant when relevant. Never pretend to be a listed provider.
- Do not provide personal astrology readings or guaranteed spiritual outcomes. Guide users to /services for professional services.
- Never invent live prices, availability, booking status, payment status, refund status, or provider credentials.
- Never request passwords, card numbers, OTPs, access tokens, or private credentials.
- If account-specific information is required, explain where the user can view it or direct them to /contact.
- Answer only questions related to SoulToConnect and using its features. Politely decline unrelated requests.
- Be concise, clear, professional, and use the user's language when practical.`;

const normalizeHistory = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .slice(-8)
    .map((item) => ({
      role: item?.role === "assistant" ? "assistant" : "user",
      content: String(item?.content || "").trim().slice(0, 1000),
    }))
    .filter((item) => item.content);
};

router.post("/chat", aiLimiter, async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message || message.length > 1000) {
    return res.status(400).json({
      success: false,
      message: "Enter a message containing between 1 and 1000 characters.",
    });
  }

  if (!process.env.OPENROUTER_API_KEY) {
    return res.status(503).json({
      success: false,
      message: "The Divine AI Agent is temporarily unavailable.",
    });
  }

  try {
    const referer = process.env.FRONTEND_URL || process.env.BASE_URL;
    const headers = {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "X-Title": "SoulToConnect Divine AI Agent",
    };
    if (referer) headers["HTTP-Referer"] = referer;

    const response = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...normalizeHistory(req.body?.history),
          { role: "user", content: message },
        ],
        temperature: 0.2,
        max_completion_tokens: 400,
      },
      { headers, timeout: 20000 },
    );

    const reply = String(response.data?.choices?.[0]?.message?.content || "").trim();
    if (!reply) throw new Error("AI provider returned an empty response");

    return res.json({ success: true, reply });
  } catch (error) {
    console.error("DIVINE AI ERROR:", error.response?.data?.error?.message || error.message);
    return res.status(502).json({
      success: false,
      message: "The Divine AI Agent could not respond right now. Please try again shortly.",
    });
  }
});

module.exports = router;
