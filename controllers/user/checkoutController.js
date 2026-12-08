const checkoutService = require("../../services/user/checkoutService");
const addressService = require("../../services/user/addressService");

const getCheckoutPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const checkoutData = await checkoutService.getCheckoutData(userId);

    if (checkoutData.isEmpty || checkoutData.items.length === 0) {
      req.flash("error", "Your cart is empty. Add items before checking out.");
      return res.redirect("/cart");
    }

    if (checkoutData.hasUnavailable) {
      req.flash(
        "error",
        checkoutData.unavailableReason || "Please remove or update unavailable items before checkout."
      );
      return res.redirect("/cart");
    }

    const addresses = await addressService.getAllAddresses(userId);
    const defaultAddress =
      addresses.find((addr) => addr.isDefault) || (addresses.length > 0 ? addresses[0] : null);

    const success = req.session.success || null;
    req.session.success = null;

    res.status(200).render("user/checkout", {
      title: "Checkout - HypeHub",
      user: req.session.user,
      items: checkoutData.items,
      summary: checkoutData.summary,
      addresses,
      defaultAddressId: defaultAddress ? defaultAddress._id.toString() : "",
      success,
    });
  } catch (error) {
    next(error);
  }
};

const placeOrder = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const { addressId, paymentMethod } = req.body;

    const order = await checkoutService.placeOrder(userId, { addressId, paymentMethod });

    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(201).json({
        success: true,
        message: "Order placed successfully!",
        orderId: order.orderId,
        redirectUrl: `/order-success/${order.orderId}`,
      });
    }

    return res.redirect(`/order-success/${order.orderId}`);
  } catch (error) {
    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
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

module.exports = {
  getCheckoutPage,
  placeOrder,
  getOrderSuccessPage,
};
