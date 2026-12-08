const orderService = require("../../services/user/orderService");

const getOrdersPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const search = req.query.search || "";
    const orders = await orderService.getUserOrders(userId, search);

    const success = req.session.success || null;
    req.session.success = null;

    res.status(200).render("user/orders", {
      title: "My Orders",
      user: req.session.user,
      orders,
      search,
      success,
    });
  } catch (error) {
    next(error);
  }
};

const getOrderDetailsPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const order = await orderService.getOrderById(req.params.id, userId);

    if (!order) {
      req.flash("error", "Order not found.");
      return res.redirect("/orders");
    }

    const success = req.session.success || null;
    req.session.success = null;

    res.status(200).render("user/order-details", {
      title: "My Orders",
      user: req.session.user,
      order,
      success,
    });
  } catch (error) {
    next(error);
  }
};

const cancelOrder = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { reason } = req.body;

    const order = await orderService.cancelOrder(userId, req.params.id, reason);

    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(200).json({
        success: true,
        message: "Order cancelled and stock restored.",
        orderStatus: order.orderStatus,
      });
    }

    req.session.success = "Order cancelled successfully.";
    return res.redirect(`/orders/${req.params.id}`);
  } catch (error) {
    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(error.status || 400).json({
        success: false,
        message: error.message || "Could not cancel order.",
      });
    }

    req.flash("error", error.message || "Could not cancel order.");
    return res.redirect(`/orders/${req.params.id}`);
  }
};

const cancelOrderItem = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { id, itemId } = req.params;
    const { reason } = req.body;

    await orderService.cancelOrderItem(userId, id, itemId, reason);

    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(200).json({
        success: true,
        message: "Product cancelled and stock restored.",
      });
    }

    req.session.success = "Product cancelled successfully.";
    return res.redirect(`/orders/${id}`);
  } catch (error) {
    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(error.status || 400).json({
        success: false,
        message: error.message || "Could not cancel product.",
      });
    }

    req.flash("error", error.message || "Could not cancel product.");
    return res.redirect(`/orders/${req.params.id}`);
  }
};

const returnOrder = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { reason } = req.body;

    await orderService.returnOrder(userId, req.params.id, reason);

    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(200).json({
        success: true,
        message: "Return request submitted successfully.",
      });
    }

    req.session.success = "Return request submitted successfully.";
    return res.redirect(`/orders/${req.params.id}`);
  } catch (error) {
    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(error.status || 400).json({
        success: false,
        message: error.message || "Could not submit return request.",
      });
    }

    req.flash("error", error.message || "Could not submit return request.");
    return res.redirect(`/orders/${req.params.id}`);
  }
};

const returnOrderItem = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const { id, itemId } = req.params;
    const { reason } = req.body;

    await orderService.returnOrderItem(userId, id, itemId, reason);

    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(200).json({
        success: true,
        message: "Return request submitted for the item.",
      });
    }

    req.session.success = "Return request submitted for the item.";
    return res.redirect(`/orders/${id}`);
  } catch (error) {
    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(error.status || 400).json({
        success: false,
        message: error.message || "Could not submit return request.",
      });
    }

    req.flash("error", error.message || "Could not submit return request.");
    return res.redirect(`/orders/${req.params.id}`);
  }
};

const downloadInvoice = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const order = await orderService.getOrderById(req.params.id, userId);

    if (!order) {
      req.flash("error", "Order not found.");
      return res.redirect("/orders");
    }

    orderService.streamInvoicePdf(order, res);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOrdersPage,
  getOrderDetailsPage,
  cancelOrder,
  cancelOrderItem,
  returnOrder,
  returnOrderItem,
  downloadInvoice,
};
