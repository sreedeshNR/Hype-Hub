const checkoutService = require("../../services/user/checkoutService");
const addressService = require("../../services/user/addressService");
const couponService = require("../../services/user/couponService");
const walletService = require("../../services/user/walletService");

const getCheckoutPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const sessionCouponCode = req.session.appliedCouponCode || "";
    const checkoutData = await checkoutService.getCheckoutData(userId, sessionCouponCode);

    if (checkoutData.isEmpty || checkoutData.items.length === 0) {
      req.session.appliedCouponCode = null;
      req.flash("error", "Your cart is empty. Add items before checking out.");
      return req.session.save(() => res.redirect("/cart"));
    }

    if (checkoutData.hasUnavailable) {
      req.session.appliedCouponCode = null;
      req.flash(
        "error",
        checkoutData.unavailableReason ||
          "Please remove or update unavailable items before checkout."
      );
      return req.session.save(() => res.redirect("/cart"));
    }

    if (sessionCouponCode && checkoutData.couponError) {
      req.session.appliedCouponCode = null;
    }

    const [addresses, availableCoupons, walletData] = await Promise.all([
      addressService.getAllAddresses(userId),
      couponService.getAvailableCouponsForUser(userId, checkoutData.summary.subtotal),
      walletService.getWalletDetails(userId),
    ]);

    const defaultAddress =
      addresses.find((addr) => addr.isDefault) ||
      (addresses.length > 0 ? addresses[0] : null);

    const success = req.session.success || null;
    req.session.success = null;

    req.session.save((saveErr) => {
      if (saveErr) return next(saveErr);
      res.status(200).render("user/checkout", {
        title: "Checkout - HypeHub",
        user: req.session.user,
        items: checkoutData.items,
        summary: checkoutData.summary,
        appliedCoupon: checkoutData.appliedCoupon,
        couponError: checkoutData.couponError,
        availableCoupons,
        walletBalance: walletData.balance,
        addresses,
        defaultAddressId: defaultAddress ? defaultAddress._id.toString() : "",
        success,
      });
    });
  } catch (error) {
    next(error);
  }
};

const applyCoupon = async (req, res) => {
  try {
    const userId = req.session.user._id;

    if (req.session.appliedCouponCode) {
      const existingCheck = await checkoutService.getCheckoutData(
        userId,
        req.session.appliedCouponCode
      );
      if (!existingCheck.couponError && existingCheck.appliedCoupon) {
        return res.status(400).json({
          success: false,
          message: `Coupon "${req.session.appliedCouponCode}" is already applied. Remove it before applying another coupon.`,
        });
      }
      // Clear stale/invalid session coupon automatically so it never gets stuck
      req.session.appliedCouponCode = null;
    }

    const rawCode = req.body.couponCode;
    const checkoutData = await checkoutService.getCheckoutData(userId, rawCode);

    if (checkoutData.isEmpty) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    if (checkoutData.couponError || !checkoutData.appliedCoupon) {
      return res.status(400).json({
        success: false,
        message: checkoutData.couponError || "Invalid coupon code.",
      });
    }

    req.session.appliedCouponCode = checkoutData.appliedCoupon.code;
    req.session.save((err) => {
      if (err) {
        return res.status(500).json({
          success: false,
          message: "Could not save coupon to session.",
        });
      }
      return res.status(200).json({
        success: true,
        message: `Coupon ${checkoutData.appliedCoupon.code} applied! You saved ₹${checkoutData.appliedCoupon.discount}.`,
        appliedCoupon: checkoutData.appliedCoupon,
        summary: checkoutData.summary,
      });
    });
  } catch (error) {
    return res.status(error.status || 400).json({
      success: false,
      message: error.message || "Could not apply coupon.",
    });
  }
};

const removeCoupon = async (req, res) => {
  try {
    const userId = req.session.user._id;
    req.session.appliedCouponCode = null;
    const checkoutData = await checkoutService.getCheckoutData(userId, "");

    req.session.save((err) => {
      if (err) {
        return res.status(500).json({
          success: false,
          message: "Could not remove coupon.",
        });
      }
      return res.status(200).json({
        success: true,
        message: "Coupon removed.",
        summary: checkoutData.summary,
      });
    });
  } catch (error) {
    req.session.appliedCouponCode = null;
    return req.session.save(() =>
      res.status(error.status || 400).json({
        success: false,
        message: error.message || "Could not remove coupon.",
      })
    );
  }
};

const placeOrder = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const { addressId, paymentMethod } = req.body;
    const couponCode = req.session.appliedCouponCode || "";

    const order = await checkoutService.placeOrder(userId, {
      addressId,
      paymentMethod,
      couponCode,
    });

    req.session.appliedCouponCode = null;

    const redirectUrl =
      order.paymentMethod === "WALLET"
        ? `/payment-success/${order.orderId}`
        : `/order-success/${order.orderId}`;

    const isAjax =
      req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    req.session.save((err) => {
      if (err) return next(err);
      if (isAjax) {
        return res.status(201).json({
          success: true,
          message: "Order placed successfully!",
          orderId: order.orderId,
          redirectUrl,
        });
      }
      return res.redirect(redirectUrl);
    });
  } catch (error) {
    const isAjax =
      req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(error.status || 400).json({
        success: false,
        message: error.message || "Could not place order.",
      });
    }

    req.flash("error", error.message || "Could not place order.");
    return res.redirect("/checkout");
  }
};

const createPaymentOrder = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { addressId, paymentMethod } = req.body;
    const couponCode = req.session.appliedCouponCode || "";

    const { order, gatewayData } = await checkoutService.createOnlineOrder(userId, {
      addressId,
      paymentMethod,
      couponCode,
    });

    return res.status(201).json({
      success: true,
      orderId: order.orderId,
      finalAmount: order.finalAmount,
      gatewayData,
      userDetails: {
        name: req.session.user.fullName || "",
        email: req.session.user.email || "",
        phone: order.shippingAddress?.phone || "",
      },
    });
  } catch (error) {
    return res.status(error.status || 400).json({
      success: false,
      message: error.message || "Unable to initiate online payment.",
    });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { orderId, gatewayOrderId, gatewayPaymentId, signature } = req.body;

    const order = await checkoutService.verifyOnlinePayment(userId, {
      orderId,
      gatewayOrderId,
      gatewayPaymentId,
      signature,
    });

    req.session.appliedCouponCode = null;
    req.session.save(() => {
      return res.status(200).json({
        success: true,
        message: "Payment verified successfully!",
        orderId: order.orderId,
        redirectUrl: `/payment-success/${order.orderId}`,
      });
    });
  } catch (error) {
    return res.status(error.status || 400).json({
      success: false,
      message: error.message || "Payment verification failed.",
      redirectUrl: req.body.orderId ? `/payment-failure/${req.body.orderId}` : "/checkout",
    });
  }
};

const recordPaymentFailure = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { orderId, reason } = req.body;
    await checkoutService.recordPaymentFailure(userId, { orderId, reason });

    return res.status(200).json({
      success: true,
      redirectUrl: orderId ? `/payment-failure/${orderId}` : "/checkout",
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || "Could not record payment failure.",
      redirectUrl: "/orders",
    });
  }
};

const retryPayment = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { id } = req.params;
    const { paymentMethod } = req.body || {};

    const { order, gatewayData } = await checkoutService.retryOnlinePayment(
      userId,
      id,
      paymentMethod
    );

    return res.status(200).json({
      success: true,
      orderId: order.orderId,
      finalAmount: order.finalAmount,
      gatewayData,
      userDetails: {
        name: req.session.user.fullName || "",
        email: req.session.user.email || "",
        phone: order.shippingAddress?.phone || "",
      },
    });
  } catch (error) {
    return res.status(error.status || 400).json({
      success: false,
      message: error.message || "Unable to retry payment.",
    });
  }
};

const getOrderSuccessPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const order = await checkoutService.getOrderById(req.params.id, userId);

    if (!order) {
      return res.redirect("/orders");
    }

    res.status(200).render("user/order-success", {
      title: "Order Confirmed - HypeHub",
      user: req.session.user,
      order,
    });
  } catch (error) {
    next(error);
  }
};

const getPaymentSuccessPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const order = await checkoutService.getOrderById(req.params.id, userId);

    if (!order) {
      return res.redirect("/orders");
    }

    res.status(200).render("user/payment-success", {
      title: "Payment Successful - HypeHub",
      user: req.session.user,
      order,
    });
  } catch (error) {
    next(error);
  }
};

const getPaymentFailurePage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const order = await checkoutService.getOrderById(req.params.id, userId);

    if (!order) {
      return res.redirect("/orders");
    }

    if (order.paymentStatus === "Paid") {
      return res.redirect(`/payment-success/${order.orderId}`);
    }

    res.status(200).render("user/payment-failure", {
      title: "Payment Failed - HypeHub",
      user: req.session.user,
      order,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCheckoutPage,
  applyCoupon,
  removeCoupon,
  placeOrder,
  createPaymentOrder,
  verifyPayment,
  recordPaymentFailure,
  retryPayment,
  getOrderSuccessPage,
  getPaymentSuccessPage,
  getPaymentFailurePage,
};
