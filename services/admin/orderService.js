const Order = require("../../models/Order");
const User = require("../../models/User");
const Variant = require("../../models/Variant");
const { calculateSummary } = require("../user/checkoutService");
const walletService = require("../user/walletService");

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const VALID_TRANSITIONS = {
  Placed: ["Pending", "Confirmed", "Shipped", "Out for Delivery", "Delivered", "Cancelled"],
  Pending: ["Shipped", "Out for Delivery", "Delivered", "Cancelled"],
  Confirmed: ["Shipped", "Out for Delivery", "Delivered", "Cancelled"],
  Shipped: ["Out for Delivery", "Delivered", "Cancelled"],
  "Out for Delivery": ["Delivered", "Cancelled"],
  Delivered: [],
  "Return Requested": ["Returned"],
  Cancelled: [],
  Returned: [],
};

const getAllOrders = async ({
  search = "",
  status = "",
  sort = "newest",
  page = 1,
  limit = 5,
} = {}) => {
  const query = {};

  if (status && status.trim()) {
    const cleanStatus = status.trim();
    if (cleanStatus === "Pending") {
      query.orderStatus = { $in: ["Pending", "Placed"] };
    } else {
      query.orderStatus = cleanStatus;
    }
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = { $regex: escaped, $options: "i" };

    const matchingUsers = await User.find({
      $or: [{ fullName: regex }, { email: regex }, { phone: regex }],
    })
      .select("_id")
      .lean();

    const userIds = matchingUsers.map((u) => u._id);

    query.$or = [
      { orderId: regex },
      { "shippingAddress.fullName": regex },
      { "shippingAddress.phone": regex },
      { "items.productName": regex },
    ];

    if (userIds.length > 0) {
      query.$or.push({ userId: { $in: userIds } });
    }
  }

  let sortOption = { createdAt: -1 };
  if (sort === "oldest") {
    sortOption = { createdAt: 1 };
  } else if (sort === "amount-high") {
    sortOption = { finalAmount: -1, createdAt: -1 };
  } else if (sort === "amount-low") {
    sortOption = { finalAmount: 1, createdAt: -1 };
  }

  const currentPage = Math.max(1, Number(page) || 1);
  const skip = (currentPage - 1) * limit;

  const [totalOrders, returnRequestCount] = await Promise.all([
    Order.countDocuments(query),
    Order.countDocuments({
      $or: [
        { orderStatus: "Return Requested" },
        { "items.status": "Return Requested" },
      ],
    }),
  ]);
  const totalPages = Math.ceil(totalOrders / limit);

  const orders = await Order.find(query)
    .populate("userId", "fullName email phone")
    .sort(sortOption)
    .skip(skip)
    .limit(limit)
    .lean();

  return {
    orders,
    totalOrders,
    totalPages,
    currentPage,
    limit,
    returnRequestCount,
  };
};

const getOrderById = async (orderId) => {
  if (!orderId || typeof orderId !== "string") {
    return null;
  }

  return await Order.findOne({ orderId: orderId.trim() })
    .populate("userId", "fullName email phone")
    .lean();
};

const updateOrderStatus = async (orderId, newStatus) => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }

  if (!newStatus || !Object.prototype.hasOwnProperty.call(VALID_TRANSITIONS, newStatus)) {
    throw { status: 400, message: "Invalid order status selected." };
  }

  const order = await Order.findOne({ orderId: orderId.trim() });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  if (order.orderStatus === newStatus) {
    return order;
  }

  if (
    ["RAZORPAY", "ONLINE"].includes(order.paymentMethod) &&
    order.paymentStatus !== "Paid" &&
    !["Cancelled"].includes(newStatus)
  ) {
    throw {
      status: 400,
      message: "Online payment has not been completed for this order.",
    };
  }

  const allowedNext = VALID_TRANSITIONS[order.orderStatus] || [];
  if (!allowedNext.includes(newStatus)) {
    throw {
      status: 400,
      message: `Cannot change status from ${order.orderStatus} to ${newStatus}.`,
    };
  }

  const now = new Date();
  const previousFinalAmount = order.finalAmount || 0;
  const wasPaid = order.paymentStatus === "Paid";
  let walletRefundAmount = 0;

  if (newStatus === "Cancelled" || newStatus === "Returned") {
    for (const item of order.items) {
      if (!["Cancelled", "Returned"].includes(item.status)) {
        await Variant.updateOne(
          { _id: item.variantId, "sizes.size": item.size },
          { $inc: { "sizes.$.quantity": item.quantity } }
        );
        item.status = newStatus;
        if (newStatus === "Cancelled") {
          item.cancelledAt = now;
        }
      }
    }

    if (newStatus === "Cancelled") {
      order.cancelledAt = now;
      order.regularTotal = 0;
      order.discount = 0;
      order.couponDiscount = 0;
      order.subtotal = 0;
      order.tax = 0;
      order.shippingCharge = 0;
      order.finalAmount = 0;
    }

    if (wasPaid) {
      order.paymentStatus = "Refunded";
      walletRefundAmount = previousFinalAmount;
    }
  } else {
    for (const item of order.items) {
      if (!["Cancelled", "Return Requested", "Returned"].includes(item.status)) {
        item.status = newStatus;
      }
    }

    if (newStatus === "Delivered") {
      order.deliveredAt = now;
      if (order.paymentMethod === "COD") {
        order.paymentStatus = "Paid";
      }
    }
  }

  order.orderStatus = newStatus;
  await order.save();

  if (walletRefundAmount > 0) {
    await walletService.creditWallet({
      userId: order.userId,
      amount: walletRefundAmount,
      reason:
        newStatus === "Cancelled"
          ? `Refund for cancelled order ${order.orderId}`
          : `Refund for returned order ${order.orderId}`,
      orderId: order.orderId,
    });
  }

  return order;
};

const getReturnRequests = async () => {
  return await Order.find({
    $or: [
      { orderStatus: "Return Requested" },
      { "items.status": "Return Requested" },
    ],
  })
    .populate("userId", "fullName email phone")
    .sort({ returnRequestedAt: -1, updatedAt: -1 })
    .lean();
};

const handleReturnRequest = async (orderId, itemId, action) => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }

  if (!["approve", "reject"].includes(action)) {
    throw { status: 400, message: "Invalid return action." };
  }

  const order = await Order.findOne({ orderId: orderId.trim() });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  const targetItems = [];
  if (itemId && itemId !== "all") {
    if (!isValidId(String(itemId))) {
      throw { status: 400, message: "Invalid item ID." };
    }
    const item = order.items.id(itemId);
    if (!item) {
      throw { status: 404, message: "Order item not found." };
    }
    if (item.status !== "Return Requested") {
      throw { status: 400, message: "This item does not have a pending return request." };
    }
    targetItems.push(item);
  } else {
    for (const item of order.items) {
      if (item.status === "Return Requested") {
        targetItems.push(item);
      }
    }
    if (targetItems.length === 0) {
      throw { status: 400, message: "No pending return items in this order." };
    }
  }

  for (const item of targetItems) {
    if (action === "approve") {
      await Variant.updateOne(
        { _id: item.variantId, "sizes.size": item.size },
        { $inc: { "sizes.$.quantity": item.quantity } }
      );
      item.status = "Returned";
    } else {
      item.status = "Delivered";
    }
  }

  const previousFinalAmount = order.finalAmount || 0;
  const wasPaid = order.paymentStatus === "Paid";

  const hasPendingReturn = order.items.some((i) => i.status === "Return Requested");
  const activeItems = order.items.filter((i) => !["Cancelled", "Returned"].includes(i.status));

  if (hasPendingReturn) {
    order.orderStatus = "Return Requested";
  } else if (activeItems.length === 0 && order.items.some((i) => i.status === "Returned")) {
    order.orderStatus = "Returned";
    if (wasPaid) {
      order.paymentStatus = "Refunded";
    }
  } else {
    order.orderStatus = "Delivered";
  }

  const couponDiscount = activeItems.length > 0 ? order.couponDiscount || 0 : 0;
  const summary = calculateSummary(activeItems, couponDiscount);
  order.regularTotal = summary.regularTotal;
  order.discount = summary.discount;
  order.couponDiscount = summary.couponDiscount;
  order.subtotal = summary.subtotal;
  order.tax = summary.tax;
  order.shippingCharge = summary.shippingCharge;
  order.finalAmount = summary.finalAmount;

  const refundAmount =
    action === "approve" && wasPaid
      ? Math.max(0, previousFinalAmount - order.finalAmount)
      : 0;

  await order.save();

  if (refundAmount > 0) {
    await walletService.creditWallet({
      userId: order.userId,
      amount: refundAmount,
      reason: `Refund for approved return in order ${order.orderId}`,
      orderId: order.orderId,
    });
  }

  return order;
};

module.exports = {
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  getReturnRequests,
  handleReturnRequest,
};
