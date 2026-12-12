const crypto = require("crypto");

const isRazorpayConfigured = () =>
  Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const isPayPalConfigured = () =>
  Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);

const getPayPalBaseUrl = () =>
  process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

const createRazorpayOrder = async ({ amountInRupees, receiptOrderId }) => {
  const amountPaise = Math.max(100, Math.round(Number(amountInRupees) * 100));

  if (!isRazorpayConfigured()) {
    return {
      gateway: "RAZORPAY",
      mode: "demo",
      keyId: "rzp_test_demo",
      gatewayOrderId: `order_demo_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      amount: amountPaise,
      currency: "INR",
    };
  }

  const keyId = process.env.RAZORPAY_KEY_ID.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET.trim();
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: receiptOrderId,
    }),
  });

  const data = await response.json();
  if (!response.ok || !data.id) {
    throw {
      status: 502,
      message: data?.error?.description || "Unable to initiate Razorpay payment.",
    };
  }

  return {
    gateway: "RAZORPAY",
    mode: "live",
    keyId,
    gatewayOrderId: data.id,
    amount: data.amount,
    currency: data.currency || "INR",
  };
};

const verifyRazorpayPayment = ({ gatewayOrderId, gatewayPaymentId, signature }) => {
  if (!gatewayOrderId || !gatewayPaymentId) {
    return false;
  }

  if (!isRazorpayConfigured()) {
    return (
      String(gatewayOrderId).startsWith("order_demo_") &&
      String(gatewayPaymentId).startsWith("pay_demo_")
    );
  }

  if (!signature) return false;

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET.trim())
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const sigBuf = Buffer.from(String(signature), "utf8");
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
};

const getPayPalAccessToken = async () => {
  const clientId = process.env.PAYPAL_CLIENT_ID.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET.trim();
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const response = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw { status: 502, message: "Unable to authenticate with PayPal." };
  }
  return data.access_token;
};

const createPayPalOrder = async ({ amountInRupees, receiptOrderId }) => {
  if (!isPayPalConfigured()) {
    return {
      gateway: "PAYPAL",
      mode: "demo",
      clientId: "sb_demo_client",
      gatewayOrderId: `pp_demo_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      amount: Number(amountInRupees),
      currency: "INR",
    };
  }

  const accessToken = await getPayPalAccessToken();
  const currency = process.env.PAYPAL_CURRENCY || "USD";
  const usdAmount =
    currency === "INR"
      ? Number(amountInRupees).toFixed(2)
      : Math.max(1, Number(amountInRupees) / 83).toFixed(2);

  const response = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: receiptOrderId,
          amount: {
            currency_code: currency,
            value: usdAmount,
          },
        },
      ],
    }),
  });

  const data = await response.json();
  if (!response.ok || !data.id) {
    throw {
      status: 502,
      message: data?.message || "Unable to initiate PayPal payment.",
    };
  }

  return {
    gateway: "PAYPAL",
    mode: "live",
    clientId: process.env.PAYPAL_CLIENT_ID.trim(),
    gatewayOrderId: data.id,
    amount: usdAmount,
    currency,
  };
};

const verifyPayPalPayment = async ({ gatewayOrderId, gatewayPaymentId }) => {
  if (!gatewayOrderId) return { verified: false };

  if (!isPayPalConfigured()) {
    const ok =
      String(gatewayOrderId).startsWith("pp_demo_") &&
      String(gatewayPaymentId || "").startsWith("pp_pay_demo_");
    return { verified: ok, captureId: gatewayPaymentId };
  }

  const accessToken = await getPayPalAccessToken();
  const response = await fetch(
    `${getPayPalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(gatewayOrderId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    }
  );

  const data = await response.json();
  if (!response.ok || data.status !== "COMPLETED") {
    return { verified: false };
  }

  const captureId =
    data?.purchase_units?.[0]?.payments?.captures?.[0]?.id || gatewayOrderId;
  return { verified: true, captureId };
};

module.exports = {
  isRazorpayConfigured,
  isPayPalConfigured,
  createRazorpayOrder,
  verifyRazorpayPayment,
  createPayPalOrder,
  verifyPayPalPayment,
};
