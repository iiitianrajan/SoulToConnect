require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const { handleRazorpayWebhook } = require("./controllers/paymentController");
const { publicResponseCache, invalidatePublicCacheAfterMutation } = require("./middleware/cacheMiddleware");

const app = express();

// Render and similar production hosts forward the client address through one proxy.
// This keeps IP-based rate limiting accurate without changing local development.
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);


// CORS FIX
const allowedOrigins = [
  "https://minorproject-frontend.onrender.com",
  "http://localhost:5173",
  process.env.FRONTEND_URL,
].filter(Boolean).map((origin) => origin.replace(/\/+$/, ""));

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
        callback(null, true);
      } else {
        console.log("CORS blocked:", origin);
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);

app.use(publicResponseCache);
app.use(invalidatePublicCacheAfterMutation);

// Razorpay requires the untouched request bytes for webhook verification.
// Register this before the global JSON parser.
app.post(
  "/api/payment/webhook",
  express.raw({ type: "application/json" }),
  handleRazorpayWebhook,
);

app.use(express.json());
app.use(cookieParser());


// Routes


const authRoutes = require("./routes/auth.route.js");
const serviceRoutes = require("./routes/service.route");
const providerRoutes = require("./routes/provider.route.js");

const walletRoutes = require("./routes/walletRoutes.js");
const contactRoutes = require("./routes/contactRoutes.js");
const astrologyRoutes = require("./routes/astrologyRoutes.js");
const aiRoutes = require("./routes/ai.js");
const reviewRoutes = require("./routes/reviewRoutes.js");
const pujaRoutes = require("./routes/pujaRoutes.js");
const paymentRoutes = require("./routes/paymentRoutes.js");
// const bookingRoutes = require("./routes");
const bookingRoutes = require("./routes/bookingRoutes.js");
const notificationRoutes = require("./routes/notificationRoutes.js");
const publicDataRoutes = require("./routes/publicDataRoutes.js");
const horoscopeRoutes = require("./routes/horoscopeRoutes.js");
const kundliRoutes = require("./routes/kundliRoutes.js");
const financeRoutes = require("./routes/financeRoutes.js");
const blogRoutes = require("./routes/blogRoutes.js");

app.use("/api/auth", authRoutes);
app.use("/api/services", serviceRoutes); 
app.use("/api/providers", providerRoutes); 

app.use("/api/wallet", walletRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/astrologer", astrologyRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/review", reviewRoutes);
app.use("/api/puja", pujaRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/public", publicDataRoutes);
app.use("/api/horoscope", horoscopeRoutes);
app.use("/api/kundli", kundliRoutes);
app.use("/api/finance", financeRoutes);
app.use("/api/blog", blogRoutes);

app.get("/", (req, res) => {
  res.send(" Backend is running successfully");
});

module.exports = app;
