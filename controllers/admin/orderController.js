const adminOrderService = require("../../services/admin/orderService");

const getOrders = async (req, res, next) => {
  try {
    const search = req.query.search || "";
    const status = req.query.status || "";
    const sort = req.query.sort || "newest";
    const page = Number(req.query.page) || 1;
    const limit = 5;

    const { orders, totalOrders, totalPages, currentPage, returnRequestCount } =
      await adminOrderService.getAllOrders({
        search,
        status,
        sort,
        page,
        limit,
      });

    const success = req.session.adminSuccess || null;
    req.session.adminSuccess = null;

    const error = req.session.adminError || null;
    req.session.adminError = null;

    res.status(200).render("admin/orders", {
      title: "Order Management",
      admin: req.session.admin,
      orders,
      totalOrders,
      totalPages,
      currentPage,
      limit,
      returnRequestCount,
      search,
      status,
      sort,
      success,
      error,
      layout: false,
    });
  } catch (error) {
    next(error);
  }
};

const getOrderDetails = async (req, res, next) => {
  try {
    const order = await adminOrderService.getOrderById(req.params.id);

    if (!order) {
      req.session.adminError = "Order not found.";
      return res.redirect("/admin/orders");
    }

    const success = req.session.adminSuccess || null;
    req.session.adminSuccess = null;

    const error = req.session.adminError || null;
    req.session.adminError = null;

    res.status(200).render("admin/order-details", {
      title: "Order Management",
      admin: req.session.admin,
      order,
      success,
      error,
      layout: false,
    });
  } catch (error) {
    next(error);
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const order = await adminOrderService.updateOrderStatus(req.params.id, status);

    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(200).json({
        success: true,
        message: `Order ${order.orderId} updated to ${order.orderStatus}.`,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
      });
    }

    req.session.adminSuccess = `Order ${order.orderId} status updated to ${order.orderStatus}.`;
    const redirectBack = req.body.redirectTo === "list" ? "/admin/orders" : `/admin/orders/${req.params.id}`;
    return res.redirect(redirectBack);
  } catch (error) {
    const isAjax = req.xhr || req.headers.accept?.includes("application/json") || req.is("json");
    if (isAjax) {
      return res.status(error.status || 400).json({
        success: false,
        message: error.message || "Could not update order status.",
      });
    }

    req.session.adminError = error.message || "Could not update order status.";
    const redirectBack = req.body.redirectTo === "list" ? "/admin/orders" : `/admin/orders/${req.params.id}`;
    return res.redirect(redirectBack);
  }
};

const getReturnRequests = async (req, res, next) => {
  try {
    const orders = await adminOrderService.getReturnRequests();

    const success = req.session.adminSuccess || null;
    req.session.adminSuccess = null;

    const error = req.session.adminError || null;
    req.session.adminError = null;

    res.status(200).render("admin/return-requests", {
      title: "Order Management",
      admin: req.session.admin,
      orders,
      success,
      error,
      layout: false,
    });
  } catch (error) {
    next(error);
  }
};

const handleReturnRequest = async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const { action } = req.body;

    const order = await adminOrderService.handleReturnRequest(id, itemId, action);
    req.session.adminSuccess =
      action === "approve"
        ? `Return approved for ${order.orderId}, stock restored, and refund credited to customer wallet.`
        : `Return request rejected for ${order.orderId}.`;

    req.session.save(() => res.redirect("/admin/orders/returns"));
  } catch (error) {
    req.session.adminError = error.message || "Could not process return request.";
    req.session.save(() => res.redirect("/admin/orders/returns"));
  }
};

module.exports = {
  getOrders,
  getOrderDetails,
  updateOrderStatus,
  getReturnRequests,
  handleReturnRequest,
};
