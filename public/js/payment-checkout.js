/**
 * Shared client helper for Razorpay, PayPal, and Test Sandbox checkout flows.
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
      script.onerror = () => reject(new Error("Failed to load payment gateway script."));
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
    const data = await res.json();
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

  function openDemoGatewayDialog({ orderId, finalAmount, gatewayData, onAbort }) {
    let dialog = document.getElementById("demoPaymentDialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "demoPaymentDialog";
      dialog.style.cssText =
        "background:#16161b;color:#fff;border:1px solid #2e2e3a;border-radius:14px;padding:28px;max-width:440px;width:92%;box-shadow:0 24px 60px rgba(0,0,0,0.75);";
      document.body.appendChild(dialog);
    }

    const gatewayLabel = gatewayData.gateway === "PAYPAL" ? "PayPal Sandbox" : "Razorpay Test Mode";

    dialog.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#ff6b35;background:rgba(255,107,53,0.14);border:1px solid rgba(255,107,53,0.35);padding:4px 10px;border-radius:20px;">${gatewayLabel.toUpperCase()}</span>
        <button type="button" id="demoCloseBtn" style="background:none;border:none;color:#888;font-size:18px;cursor:pointer;" aria-label="Close payment window">&times;</button>
      </div>
      <h3 style="margin:0 0 8px 0;font-size:20px;font-weight:900;">Complete Online Payment</h3>
      <p style="margin:0 0 18px 0;font-size:13px;color:#aaa;line-height:1.5;">
        Test gateway is active (add live/sandbox API keys in <code>.env</code> to switch to live ${gatewayLabel}). Choose an outcome below to test the full payment flow:
      </p>
      <div style="background:#101014;border:1px solid #262630;border-radius:10px;padding:14px 16px;margin-bottom:20px;font-size:13px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
          <span style="color:#888;">Order ID</span>
          <strong>${orderId}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span style="color:#888;">Amount Payable</span>
          <strong style="color:#ff6b35;font-size:16px;">₹${finalAmount}</strong>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button type="button" id="demoSuccessBtn" style="padding:13px;background:#2e7d32;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;">
          ✓ Simulate Payment Success
        </button>
        <button type="button" id="demoFailBtn" style="padding:13px;background:transparent;color:#ff5555;border:1px solid #ff5555;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;">
          ✕ Simulate Payment Failure
        </button>
      </div>
    `;

    const closeAndFail = async (reason) => {
      if (dialog.open) dialog.close();
      if (onAbort) onAbort();
      await reportFailureAndRedirect(orderId, reason);
    };

    dialog.querySelector("#demoCloseBtn").onclick = () =>
      closeAndFail("Payment window closed by customer.");

    dialog.querySelector("#demoFailBtn").onclick = () =>
      closeAndFail(`${gatewayLabel} transaction declined in test mode.`);

    dialog.querySelector("#demoSuccessBtn").onclick = async () => {
      const btn = dialog.querySelector("#demoSuccessBtn");
      btn.disabled = true;
      btn.textContent = "Verifying payment...";
      const prefix = gatewayData.gateway === "PAYPAL" ? "pp_pay_demo_" : "pay_demo_";
      await verifyAndRedirect({
        orderId,
        gatewayOrderId: gatewayData.gatewayOrderId,
        gatewayPaymentId: prefix + Date.now(),
        signature: "demo_signature",
      });
    };

    dialog.oncancel = (e) => {
      e.preventDefault();
      closeAndFail("Payment cancelled by customer.");
    };

    dialog.showModal();
  }

  async function openPayPalDialog({ orderId, finalAmount, gatewayData, onError }) {
    await loadExternalScript(
      `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(gatewayData.clientId)}&currency=${encodeURIComponent(gatewayData.currency || "USD")}`,
      "paypal-sdk-script"
    );

    let dialog = document.getElementById("paypalPaymentDialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "paypalPaymentDialog";
      dialog.style.cssText =
        "background:#16161b;color:#fff;border:1px solid #2e2e3a;border-radius:14px;padding:24px;max-width:440px;width:92%;";
      document.body.appendChild(dialog);
    }

    dialog.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <h3 style="margin:0;font-size:18px;font-weight:800;">Pay with PayPal</h3>
        <button type="button" id="ppCloseBtn" style="background:none;border:none;color:#888;font-size:20px;cursor:pointer;">&times;</button>
      </div>
      <p style="font-size:13px;color:#aaa;margin:0 0 16px 0;">Order ${orderId} &middot; Total ₹${finalAmount}</p>
      <div id="paypal-button-container"></div>
    `;

    dialog.querySelector("#ppCloseBtn").onclick = async () => {
      dialog.close();
      await reportFailureAndRedirect(orderId, "PayPal payment was cancelled.");
    };

    dialog.showModal();

    if (!global.paypal) {
      if (onError) onError("PayPal SDK failed to initialize.");
      return;
    }

    global.paypal
      .Buttons({
        createOrder: () => gatewayData.gatewayOrderId,
        onApprove: async (data) => {
          await verifyAndRedirect({
            orderId,
            gatewayOrderId: data.orderID,
            gatewayPaymentId: data.paymentID || data.orderID,
            signature: "paypal",
          });
        },
        onCancel: async () => {
          dialog.close();
          await reportFailureAndRedirect(orderId, "PayPal checkout cancelled by user.");
        },
        onError: async () => {
          dialog.close();
          await reportFailureAndRedirect(orderId, "PayPal encountered an error.");
        },
      })
      .render("#paypal-button-container");
  }

  async function launchGatewayCheckout({ orderId, finalAmount, gatewayData, userDetails, onError }) {
    if (!gatewayData) {
      if (onError) onError("Missing payment gateway details.");
      return;
    }

    if (gatewayData.mode === "demo") {
      openDemoGatewayDialog({ orderId, finalAmount, gatewayData });
      return;
    }

    if (gatewayData.gateway === "PAYPAL") {
      await openPayPalDialog({ orderId, finalAmount, gatewayData, onError });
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
