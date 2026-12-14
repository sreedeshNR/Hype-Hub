const crypto = require("crypto");
const Razorpay = require("razorpay");

const getRazorpayKeys = () => {
  const keyId = process.env.RAZORPAY_KEY_ID ? process.env.RAZORPAY_KEY_ID.trim() : "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET ? process.env.RAZORPAY_KEY_SECRET.trim() : "";
  return { keyId, keySecret };
};

const isRazorpayConfigured = () => {
  const { keyId, keySecret } = getRazorpayKeys();
  return Boolean(keyId && keySecret);
};

const getRazorpayClient = () => {
  const { keyId, keySecret } = getRazorpayKeys();
  if (!keyId || !keySecret) {
    throw {
      status: 500,
      message: "Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured in .env.",
    };
  }
  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
  };
};

const createRazorpayOrder = async ({ amountInRupees, receiptOrderId }) => {
  const amountPaise = Math.max(100, Math.round(Number(amountInRupees) * 100));
  const { client, keyId } = getRazorpayClient();

  try {
    const order = await client.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: receiptOrderId,
    });

    return {
      gateway: "RAZORPAY",
      keyId,
      gatewayOrderId: order.id,
      amount: order.amount,
      currency: order.currency || "INR",
    };
  } catch (err) {
    throw {
      status: 502,
      message:
        err?.error?.description ||
        err?.message ||
        "Unable to initiate Razorpay order. Check your Razorpay API keys.",
    };
  }
};

const verifyRazorpayPayment = ({ gatewayOrderId, gatewayPaymentId, signature }) => {
  const { keySecret } = getRazorpayKeys();
  if (!keySecret || !gatewayOrderId || !gatewayPaymentId || !signature) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const sigBuf = Buffer.from(String(signature), "utf8");
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
};

module.exports = {
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyRazorpayPayment,
};
