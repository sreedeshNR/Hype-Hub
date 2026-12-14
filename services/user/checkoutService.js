const Cart = require("../../models/Cart");
const Variant = require("../../models/Variant");
const Address = require("../../models/Address");
const Order = require("../../models/Order");
const couponService = require("./couponService");
const paymentService = require("./paymentService");
const walletService = require("./walletService");
const offerService = require("./offerService");

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const DEFAULT_TAX_RATE = 5;
const FREE_SHIPPING_THRESHOLD = 2000;
const SHIPPING_FEE = 99;

const calculateItemTax = (item) => {
  if (typeof item.taxAmount === "number" && !isNaN(item.taxAmount)) {
    return item.taxAmount;
  }
  const rate =
    typeof item.taxRate === "number" && !isNaN(item.taxRate)
      ? item.taxRate
      : DEFAULT_TAX_RATE;
  return Math.round((item.itemTotal * rate) / 100);
};

const calculateSummary = (items, couponDiscount = 0) => {
  const regularTotal = items.reduce(
    (sum, item) => sum + item.regularPrice * item.quantity,
    0
  );
  const subtotal = items.reduce((sum, item) => sum + item.itemTotal, 0);
  const discount = Math.max(0, regularTotal - subtotal);
  const safeCouponDiscount = Math.max(0, Math.min(Math.round(couponDiscount || 0), subtotal));
  const tax = items.reduce((sum, item) => sum + calculateItemTax(item), 0);
  const shippingCharge =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const finalAmount = Math.max(
    0,
    subtotal - safeCouponDiscount + tax + shippingCharge
  );

  return {
    regularTotal,
    discount,
    subtotal,
    couponDiscount: safeCouponDiscount,
    tax,
    shippingCharge,
    finalAmount,
  };
};

const getCheckoutData = async (userId, couponCode = "") => {
  const cart = await Cart.findOne({ userId })
    .populate({
      path: "items.productId",
      select: "productName slug isListed isDeleted taxRate categoryId",
    })
    .lean();

  if (!cart || !cart.items || cart.items.length === 0) {
    return {
      items: [],
      summary: calculateSummary([]),
      isEmpty: true,
      hasUnavailable: false,
      appliedCoupon: null,
      couponError: null,
    };
  }

  const offersMap = await offerService.getActiveOffersMap();
  const checkoutItems = [];
  let hasUnavailable = false;
  let unavailableReason = "";

  for (const item of cart.items) {
    const product = item.productId;
    if (!product || !product.isListed || product.isDeleted) {
      hasUnavailable = true;
      unavailableReason =
        "One or more products in your cart are currently unavailable.";
      continue;
    }

    const variant = await Variant.findById(item.variantId).lean();
    if (!variant) {
      hasUnavailable = true;
      unavailableReason =
        "One or more product variants in your cart are unavailable.";
      continue;
    }

    const sizeData = variant.sizes
      ? variant.sizes.find((s) => s.size === item.size)
      : null;
    if (!sizeData || sizeData.quantity < 1) {
      hasUnavailable = true;
      unavailableReason = `${product.productName} (UK ${item.size}) is out of stock.`;
      continue;
    }

    if (sizeData.quantity < item.quantity) {
      hasUnavailable = true;
      unavailableReason = `Only ${sizeData.quantity} unit(s) left for ${product.productName} (UK ${item.size}).`;
      continue;
    }

    const pricing = offerService.calculateBestOfferPricing({
      regularPrice: variant.regularPrice,
      salePrice: variant.salePrice,
      productId: product._id,
      categoryId: product.categoryId,
      offersMap,
    });
    const regularPrice = pricing.regularPrice;
    const activePrice = pricing.price;
    const unitDiscount = Math.max(0, regularPrice - activePrice);
    const itemTotal = activePrice * item.quantity;
    const taxRate =
      typeof product.taxRate === "number" && !isNaN(product.taxRate)
        ? product.taxRate
        : DEFAULT_TAX_RATE;
    const taxAmount = Math.round((itemTotal * taxRate) / 100);

    checkoutItems.push({
      productId: product._id,
      variantId: variant._id,
      productName: product.productName,
      slug: product.slug,
      color: variant.color || "",
      image:
        variant.images && variant.images.length > 0
          ? variant.images[0]
          : "/images/placeholder.jpg",
      size: item.size,
      quantity: item.quantity,
      regularPrice,
      price: activePrice,
      discount: unitDiscount * item.quantity,
      itemTotal,
      taxRate,
      taxAmount,
    });
  }

  let appliedCoupon = null;
  let couponError = null;
  const baseSummary = calculateSummary(checkoutItems, 0);

  if (couponCode && typeof couponCode === "string" && couponCode.trim() !== "") {
    try {
      const { coupon, discount } = await couponService.validateCouponForUser(
        couponCode,
        userId,
        baseSummary.subtotal
      );
      appliedCoupon = {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discount,
      };
    } catch (err) {
      couponError = err.message || "Coupon is no longer valid.";
    }
  }

  const summary = calculateSummary(
    checkoutItems,
    appliedCoupon ? appliedCoupon.discount : 0
  );

  return {
    items: checkoutItems,
    summary,
    isEmpty: false,
    hasUnavailable,
    unavailableReason,
    appliedCoupon,
    couponError,
  };
};

const generateOrderId = () => {
  const timePart = Date.now().toString().slice(-6);
  const randPart = Math.floor(100 + Math.random() * 900);
  return `HYP-${timePart}${randPart}`;
};

const decrementStockAtomically = async (items) => {
  const decremented = [];
  try {
    for (const item of items) {
      const updated = await Variant.findOneAndUpdate(
        {
          _id: item.variantId,
          sizes: {
            $elemMatch: {
              size: item.size,
              quantity: { $gte: item.quantity },
            },
          },
        },
        {
          $inc: { "sizes.$.quantity": -item.quantity },
        },
        { new: true }
      );

      if (!updated) {
        throw {
          status: 400,
          message: `Insufficient stock for ${item.productName} (UK ${item.size}).`,
        };
      }

      decremented.push(item);
    }
  } catch (error) {
    for (const item of decremented) {
      await Variant.updateOne(
        { _id: item.variantId, "sizes.size": item.size },
        { $inc: { "sizes.$.quantity": item.quantity } }
      );
    }
    throw error;
  }
};

const verifyStockAvailability = async (items) => {
  for (const item of items) {
    const variant = await Variant.findById(item.variantId).lean();
    if (!variant) {
      throw { status: 400, message: `${item.productName} is no longer available.` };
    }
    const sizeObj = (variant.sizes || []).find((s) => s.size === item.size);
    if (!sizeObj || sizeObj.quantity < item.quantity) {
      throw {
        status: 400,
        message: `Insufficient stock for ${item.productName} (UK ${item.size}).`,
      };
    }
  }
};

const buildOrderDocumentPayload = ({ userId, address, checkoutData, paymentMethod }) => {
  const isImmediateConfirmed = paymentMethod === "COD" || paymentMethod === "WALLET";
  const isWalletPaid = paymentMethod === "WALLET";

  return {
    userId,
    orderId: generateOrderId(),
    items: checkoutData.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      image: item.image,
      color: item.color,
      size: item.size,
      quantity: item.quantity,
      regularPrice: item.regularPrice,
      price: item.price,
      discount: item.discount,
      itemTotal: item.itemTotal,
      taxRate: item.taxRate,
      taxAmount: item.taxAmount,
      status: isImmediateConfirmed ? "Placed" : "Pending",
    })),
    shippingAddress: {
      fullName: address.fullName,
      phone: address.phone,
      addressLine: address.addressLine,
      landmark: address.landmark || "",
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      addressType: address.addressType || "HOME",
    },
    paymentMethod,
    paymentGateway: paymentMethod === "COD" ? "" : paymentMethod,
    paymentStatus: isWalletPaid ? "Paid" : "Pending",
    paidAt: isWalletPaid ? new Date() : null,
    orderStatus: isImmediateConfirmed ? "Placed" : "Pending",
    regularTotal: checkoutData.summary.regularTotal,
    discount: checkoutData.summary.discount,
    couponCode: checkoutData.appliedCoupon ? checkoutData.appliedCoupon.code : "",
    couponDiscount: checkoutData.summary.couponDiscount || 0,
    subtotal: checkoutData.summary.subtotal,
    tax: checkoutData.summary.tax,
    shippingCharge: checkoutData.summary.shippingCharge,
    finalAmount: checkoutData.summary.finalAmount,
  };
};

const placeOrder = async (userId, { addressId, paymentMethod, couponCode = "" }) => {
  if (!addressId || !isValidId(String(addressId))) {
    throw { status: 400, message: "Please select a valid delivery address." };
  }

  if (!["COD", "WALLET"].includes(paymentMethod)) {
    throw { status: 400, message: "Use online payment checkout for non-COD/Wallet methods." };
  }

  const address = await Address.findOne({ _id: addressId, userId }).lean();
  if (!address) {
    throw { status: 404, message: "Selected delivery address was not found." };
  }

  const checkoutData = await getCheckoutData(userId, couponCode);
  if (checkoutData.isEmpty || checkoutData.items.length === 0) {
    throw { status: 400, message: "Your cart is empty." };
  }

  if (checkoutData.hasUnavailable) {
    throw {
      status: 400,
      message:
        checkoutData.unavailableReason ||
        "Some items in your cart are unavailable or out of stock.",
    };
  }

  if (couponCode && checkoutData.couponError) {
    throw { status: 400, message: checkoutData.couponError };
  }

  if (paymentMethod === "WALLET") {
    const wallet = await walletService.getWalletDetails(userId);
    if (wallet.balance < checkoutData.summary.finalAmount) {
      throw {
        status: 400,
        message: `Insufficient wallet balance (Available: ₹${wallet.balance}, Required: ₹${checkoutData.summary.finalAmount}).`,
      };
    }
  }

  await decrementStockAtomically(checkoutData.items);

  const payload = buildOrderDocumentPayload({
    userId,
    address,
    checkoutData,
    paymentMethod,
  });

  let walletDebited = false;
  try {
    if (paymentMethod === "WALLET") {
      await walletService.debitWallet({
        userId,
        amount: payload.finalAmount,
        reason: `Order payment for ${payload.orderId}`,
        orderId: payload.orderId,
      });
      walletDebited = true;
    }

    const order = await Order.create(payload);

    if (checkoutData.appliedCoupon) {
      await couponService.markCouponUsed(checkoutData.appliedCoupon.code, userId);
    }

    await Cart.updateOne({ userId }, { $set: { items: [] } });
    return order;
  } catch (error) {
    if (walletDebited) {
      await walletService.creditWallet({
        userId,
        amount: payload.finalAmount,
        reason: `Reversal for failed order ${payload.orderId}`,
        orderId: payload.orderId,
      });
    }
    for (const item of checkoutData.items) {
      await Variant.updateOne(
        { _id: item.variantId, "sizes.size": item.size },
        { $inc: { "sizes.$.quantity": item.quantity } }
      );
    }
    throw error;
  }
};

const createOnlineOrder = async (userId, { addressId, paymentMethod, couponCode = "" }) => {
  if (!addressId || !isValidId(String(addressId))) {
    throw { status: 400, message: "Please select a valid delivery address." };
  }

  if (paymentMethod !== "RAZORPAY") {
    throw { status: 400, message: "Only Razorpay is supported for online payment." };
  }

  const address = await Address.findOne({ _id: addressId, userId }).lean();
  if (!address) {
    throw { status: 404, message: "Selected delivery address was not found." };
  }

  const checkoutData = await getCheckoutData(userId, couponCode);
  if (checkoutData.isEmpty || checkoutData.items.length === 0) {
    throw { status: 400, message: "Your cart is empty." };
  }

  if (checkoutData.hasUnavailable) {
    throw {
      status: 400,
      message:
        checkoutData.unavailableReason ||
        "Some items in your cart are unavailable or out of stock.",
    };
  }

  if (couponCode && checkoutData.couponError) {
    throw { status: 400, message: checkoutData.couponError };
  }

  const payload = buildOrderDocumentPayload({
    userId,
    address,
    checkoutData,
    paymentMethod,
  });

  const gatewayData = await paymentService.createRazorpayOrder({
    amountInRupees: payload.finalAmount,
    receiptOrderId: payload.orderId,
  });

  payload.gatewayOrderId = gatewayData.gatewayOrderId;
  const order = await Order.create(payload);

  return {
    order,
    gatewayData,
  };
};

const retryOnlinePayment = async (userId, orderId) => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }

  const order = await Order.findOne({ orderId: orderId.trim(), userId });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  if (order.paymentStatus === "Paid") {
    throw { status: 400, message: "This order has already been paid." };
  }

  if (order.orderStatus === "Cancelled") {
    throw { status: 400, message: "Cancelled orders cannot be paid." };
  }

  await verifyStockAvailability(order.items);

  if (order.couponCode) {
    await couponService.validateCouponForUser(order.couponCode, userId, order.subtotal);
  }

  const gateway = "RAZORPAY";

  const gatewayData = await paymentService.createRazorpayOrder({
    amountInRupees: order.finalAmount,
    receiptOrderId: order.orderId,
  });

  order.paymentMethod = gateway;
  order.paymentGateway = gateway;
  order.gatewayOrderId = gatewayData.gatewayOrderId;
  order.paymentStatus = "Pending";
  order.orderStatus = "Pending";
  order.paymentFailureReason = "";
  await order.save();

  return { order, gatewayData };
};

const verifyOnlinePayment = async (
  userId,
  { orderId, gatewayOrderId, gatewayPaymentId, signature }
) => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }

  const order = await Order.findOne({ orderId: orderId.trim(), userId });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  if (order.paymentStatus === "Paid") {
    return order;
  }

  const verified = paymentService.verifyRazorpayPayment({
    gatewayOrderId: gatewayOrderId || order.gatewayOrderId,
    gatewayPaymentId,
    signature,
  });
  const finalPaymentId = gatewayPaymentId || "";

  if (!verified) {
    order.paymentStatus = "Failed";
    order.orderStatus = "Failed";
    order.paymentFailureReason = "Payment signature verification failed.";
    await order.save();
    throw { status: 400, message: "Payment verification failed." };
  }

  await decrementStockAtomically(order.items);

  try {
    order.paymentStatus = "Paid";
    order.orderStatus = "Placed";
    order.gatewayOrderId = gatewayOrderId || order.gatewayOrderId;
    order.gatewayPaymentId = finalPaymentId;
    order.paymentFailureReason = "";
    order.paidAt = new Date();
    for (const item of order.items) {
      if (item.status === "Pending") {
        item.status = "Placed";
      }
    }
    await order.save();

    if (order.couponCode) {
      await couponService.markCouponUsed(order.couponCode, userId);
    }

    await Cart.updateOne({ userId }, { $set: { items: [] } });
    return order;
  } catch (error) {
    for (const item of order.items) {
      await Variant.updateOne(
        { _id: item.variantId, "sizes.size": item.size },
        { $inc: { "sizes.$.quantity": item.quantity } }
      );
    }
    throw error;
  }
};

const recordPaymentFailure = async (userId, { orderId, reason }) => {
  if (!orderId || typeof orderId !== "string") {
    return null;
  }
  const order = await Order.findOne({ orderId: orderId.trim(), userId });
  if (!order || order.paymentStatus === "Paid") {
    return order;
  }

  order.paymentStatus = "Failed";
  order.orderStatus = "Failed";
  order.paymentFailureReason =
    typeof reason === "string" && reason.trim()
      ? reason.trim().slice(0, 240)
      : "Payment was cancelled or declined.";
  await order.save();
  return order;
};

const getOrderById = async (orderId, userId) => {
  if (!orderId || typeof orderId !== "string") {
    return null;
  }
  return await Order.findOne({ orderId: orderId.trim(), userId }).lean();
};

const getUserOrders = async (userId) => {
  return await Order.find({ userId }).sort({ createdAt: -1 }).lean();
};

module.exports = {
  calculateSummary,
  getCheckoutData,
  placeOrder,
  createOnlineOrder,
  retryOnlinePayment,
  verifyOnlinePayment,
  recordPaymentFailure,
  getOrderById,
  getUserOrders,
};
