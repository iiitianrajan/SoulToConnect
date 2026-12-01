const crypto = require("crypto");

const verifySignature = (order_id, payment_id, signature) => {
  if (!order_id || !payment_id || !signature || !process.env.RAZORPAY_KEY_SECRET) {
    return false;
  }

  const generatedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${order_id}|${payment_id}`)
    .digest("hex");

  if (generatedSignature.length !== signature.length || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(generatedSignature, "hex"),
    Buffer.from(signature, "hex"),
  );
};

module.exports = verifySignature;
