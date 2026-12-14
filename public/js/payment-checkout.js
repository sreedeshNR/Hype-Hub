/**
 * Shared client helper for official Razorpay Standard Checkout flows.
 * Reused across /checkout and /payment-failure/:id retry flows.
 */
(function (global) {
  function loadExternalScript(src, id) {
    return new Promise((resolve, reject) => {
      if (id && document.getElementById(id)) {
        resolve();
        return;
      }
      const script = document.createElement("script");
      if (id) script.id = id;
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Failed to load Razorpay checkout script."));
      document.head.appendChild(script);
    });
  }

  async function postJson(url, payload) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || data.redirect) {
      window.location.href = data.redirect || "/login";
      return null;
    }
    return { ok: res.ok, status: res.status, data };
  }

  async function reportFailureAndRedirect(orderId, reason) {
    const result = await postJson("/checkout/payment-failure", { orderId, reason });
    if (result && result.data && result.data.redirectUrl) {
      window.location.href = result.data.redirectUrl;
    } else {
      window.location.href = `/payment-failure/${orderId}`;
    }
  }

  async function verifyAndRedirect({ orderId, gatewayOrderId, gatewayPaymentId, signature }) {
    const result = await postJson("/checkout/verify-payment", {
      orderId,
      gatewayOrderId,
      gatewayPaymentId,
      signature,
    });

    if (!result) return;
    if (result.ok && result.data.success && result.data.redirectUrl) {
      window.location.href = result.data.redirectUrl;
      return;
    }

    await reportFailureAndRedirect(
      orderId,
      result.data?.message || "Payment verification failed."
    );
  }

  async function launchGatewayCheckout({ orderId, gatewayData, userDetails, onError }) {
    if (!gatewayData || !gatewayData.keyId || !gatewayData.gatewayOrderId) {
      if (onError) onError("Missing Razorpay order details.");
      return;
    }

    await loadExternalScript("https://checkout.razorpay.com/v1/checkout.js", "razorpay-sdk-script");

    if (typeof global.Razorpay !== "function") {
      if (onError) onError("Razorpay checkout failed to load.");
      return;
    }

    const rzp = new global.Razorpay({
      key: gatewayData.keyId,
      amount: gatewayData.amount,
      currency: gatewayData.currency || "INR",
      name: "HypeHub",
      description: `Order ${orderId}`,
      order_id: gatewayData.gatewayOrderId,
      prefill: {
        name: userDetails?.name || "",
        email: userDetails?.email || "",
        contact: userDetails?.phone || "",
      },
      theme: { color: "#ff6b35" },
      handler: async function (response) {
        await verifyAndRedirect({
          orderId,
          gatewayOrderId: response.razorpay_order_id,
          gatewayPaymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss: async function () {
          await reportFailureAndRedirect(orderId, "Payment was cancelled before completion.");
        },
      },
    });

    rzp.on("payment.failed", async function (response) {
      const reason =
        response?.error?.description ||
        response?.error?.reason ||
        "Razorpay payment failed.";
      await reportFailureAndRedirect(orderId, reason);
    });

    rzp.open();
  }

  global.HypeHubPayments = {
    postJson,
    launchGatewayCheckout,
    reportFailureAndRedirect,
  };
})(window);
