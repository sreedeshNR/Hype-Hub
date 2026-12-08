const Cart = require("../../models/Cart");
const Variant = require("../../models/Variant");
const Address = require("../../models/Address");
const Order = require("../../models/Order");

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const TAX_RATE = 0.05; // 5% GST
const FREE_SHIPPING_THRESHOLD = 2000;
const SHIPPING_FEE = 99;

const calculateSummary = (items) => {
  const regularTotal = items.reduce((sum, item) => sum + item.regularPrice * item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.itemTotal, 0);
  const discount = Math.max(0, regularTotal - subtotal);
  const tax = Math.round(subtotal * TAX_RATE);
  const shippingCharge = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const finalAmount = subtotal + tax + shippingCharge;

  return {
    regularTotal,
    discount,
    subtotal,
    tax,
    shippingCharge,
    finalAmount,
  };
};

const getCheckoutData = async (userId) => {
  const cart = await Cart.findOne({ userId })
    .populate({
      path: "items.productId",
      select: "productName slug isListed isDeleted",
    })
    .lean();

  if (!cart || !cart.items || cart.items.length === 0) {
    return { items: [], summary: calculateSummary([]), isEmpty: true, hasUnavailable: false };
  }

  const checkoutItems = [];
  let hasUnavailable = false;
  let unavailableReason = "";

  for (const item of cart.items) {
    const product = item.productId;
    if (!product || !product.isListed || product.isDeleted) {
      hasUnavailable = true;
      unavailableReason = "One or more products in your cart are currently unavailable.";
      continue;
    }

    const variant = await Variant.findById(item.variantId).lean();
    if (!variant) {
      hasUnavailable = true;
      unavailableReason = "One or more product variants in your cart are unavailable.";
      continue;
    }

    const sizeData = variant.sizes ? variant.sizes.find((s) => s.size === item.size) : null;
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

    const regularPrice = variant.regularPrice;
    const activePrice = variant.salePrice > 0 ? variant.salePrice : variant.regularPrice;
    const unitDiscount = Math.max(0, regularPrice - activePrice);
    const itemTotal = activePrice * item.quantity;

    checkoutItems.push({
      productId: product._id,
      variantId: variant._id,
      productName: product.productName,
      slug: product.slug,
      color: variant.color || "",
      image: variant.images && variant.images.length > 0 ? variant.images[0] : "/images/placeholder.jpg",
      size: item.size,
      quantity: item.quantity,
      regularPrice,
      price: activePrice,
      discount: unitDiscount * item.quantity,
      itemTotal,
    });
  }

  const summary = calculateSummary(checkoutItems);

  return {
    items: checkoutItems,
    summary,
    isEmpty: false,
    hasUnavailable,
    unavailableReason,
  };
};

const generateOrderId = () => {
  const timePart = Date.now().toString().slice(-6);
  const randPart = Math.floor(100 + Math.random() * 900);
  return `HYP-${timePart}${randPart}`;
};

const placeOrder = async (userId, { addressId, paymentMethod }) => {
  if (!addressId || !isValidId(String(addressId))) {
    throw { status: 400, message: "Please select a valid delivery address." };
  }

  if (paymentMethod !== "COD") {
    throw { status: 400, message: "Currently only Cash on Delivery (COD) is available." };
  }

  const address = await Address.findOne({ _id: addressId, userId }).lean();
  if (!address) {
    throw { status: 404, message: "Selected delivery address was not found." };
  }

  const checkoutData = await getCheckoutData(userId);
  if (checkoutData.isEmpty || checkoutData.items.length === 0) {
    throw { status: 400, message: "Your cart is empty." };
  }

  if (checkoutData.hasUnavailable) {
    throw {
      status: 400,
      message: checkoutData.unavailableReason || "Some items in your cart are unavailable or out of stock.",
    };
  }

  // Atomically decrement stock for each item, rolling back if any item fails
  const decremented = [];
  try {
    for (const item of checkoutData.items) {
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

    const order = await Order.create({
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
        status: "Placed",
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
      paymentMethod: "COD",
      paymentStatus: "Pending",
      orderStatus: "Placed",
      regularTotal: checkoutData.summary.regularTotal,
      discount: checkoutData.summary.discount,
      subtotal: checkoutData.summary.subtotal,
      tax: checkoutData.summary.tax,
      shippingCharge: checkoutData.summary.shippingCharge,
      finalAmount: checkoutData.summary.finalAmount,
    });

    await Cart.updateOne({ userId }, { $set: { items: [] } });

    return order;
  } catch (error) {
    for (const item of decremented) {
      await Variant.updateOne(
        {
          _id: item.variantId,
          "sizes.size": item.size,
        },
        {
          $inc: { "sizes.$.quantity": item.quantity },
        }
      );
    }
    throw error;
  }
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
  getOrderById,
  getUserOrders,
};
