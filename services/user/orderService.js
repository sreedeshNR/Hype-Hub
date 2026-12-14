const PDFDocument = require("pdfkit");
const Order = require("../../models/Order");
const Variant = require("../../models/Variant");
const { calculateSummary } = require("./checkoutService");
const walletService = require("./walletService");
const { validateReturnReason, validateCancelReason } = require("../../utils/validate");

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const CANCELLABLE_STATUSES = ["Placed", "Confirmed"];

const recalculateOrderTotals = (order) => {
  const activeItems = order.items.filter((item) => item.status !== "Cancelled");
  const couponDiscount = activeItems.length > 0 ? order.couponDiscount || 0 : 0;
  const summary = calculateSummary(activeItems, couponDiscount);

  order.regularTotal = summary.regularTotal;
  order.discount = summary.discount;
  order.couponDiscount = summary.couponDiscount;
  order.subtotal = summary.subtotal;
  order.tax = summary.tax;
  order.shippingCharge = summary.shippingCharge;
  order.finalAmount = summary.finalAmount;
};

const getUserOrders = async (userId, search = "") => {
  const query = { userId };

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [
      { orderId: { $regex: escaped, $options: "i" } },
      { orderStatus: { $regex: escaped, $options: "i" } },
      { "items.productName": { $regex: escaped, $options: "i" } },
    ];
  }

  const orders = await Order.find(query).sort({ createdAt: -1 }).lean();

  const missingVariantIds = [];
  for (const order of orders) {
    for (const item of order.items || []) {
      if ((!item.image || item.image === "/images/placeholder.jpg") && item.variantId) {
        missingVariantIds.push(item.variantId);
      }
    }
  }

  if (missingVariantIds.length > 0) {
    const variants = await Variant.find({ _id: { $in: missingVariantIds } })
      .select("_id images")
      .lean();
    const variantImageMap = new Map(
      variants.map((v) => [
        String(v._id),
        v.images && v.images.length > 0 ? v.images[0] : "/images/placeholder.jpg",
      ])
    );

    for (const order of orders) {
      for (const item of order.items || []) {
        if ((!item.image || item.image === "/images/placeholder.jpg") && item.variantId) {
          const fallback = variantImageMap.get(String(item.variantId));
          if (fallback) item.image = fallback;
        }
      }
    }
  }

  return orders;
};

const getOrderById = async (orderId, userId) => {
  if (!orderId || typeof orderId !== "string") {
    return null;
  }
  return await Order.findOne({ orderId: orderId.trim(), userId }).lean();
};

const cancelOrder = async (userId, orderId, reason = "") => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }

  const { valid, cleanReason, message } = validateCancelReason(reason);
  if (!valid) {
    throw { status: 400, message };
  }

  const order = await Order.findOne({ orderId: orderId.trim(), userId });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  if (!CANCELLABLE_STATUSES.includes(order.orderStatus)) {
    throw { status: 400, message: "This order can no longer be cancelled." };
  }

  const now = new Date();
  let cancelledCount = 0;

  for (const item of order.items) {
    if (CANCELLABLE_STATUSES.includes(item.status)) {
      await Variant.updateOne(
        { _id: item.variantId, "sizes.size": item.size },
        { $inc: { "sizes.$.quantity": item.quantity } }
      );
      item.status = "Cancelled";
      item.cancellationReason = cleanReason;
      item.cancelledAt = now;
      cancelledCount++;
    }
  }

  if (cancelledCount === 0) {
    throw { status: 400, message: "No cancellable items remaining in this order." };
  }

  const previousFinalAmount = order.finalAmount || 0;
  const wasPaid = order.paymentStatus === "Paid";

  order.orderStatus = "Cancelled";
  order.cancellationReason = cleanReason;
  order.cancelledAt = now;
  recalculateOrderTotals(order);

  const refundAmount = wasPaid ? Math.max(0, previousFinalAmount - order.finalAmount) : 0;
  if (wasPaid) {
    order.paymentStatus = "Refunded";
  }

  await order.save();

  if (refundAmount > 0) {
    await walletService.creditWallet({
      userId,
      amount: refundAmount,
      reason: `Refund for cancelled order ${order.orderId}`,
      orderId: order.orderId,
    });
  }

  return order;
};

const cancelOrderItem = async (userId, orderId, itemId, reason = "") => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }
  if (!itemId || !isValidId(String(itemId))) {
    throw { status: 400, message: "Invalid item ID." };
  }

  const { valid, cleanReason, message } = validateCancelReason(reason);
  if (!valid) {
    throw { status: 400, message };
  }

  const order = await Order.findOne({ orderId: orderId.trim(), userId });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  if (!CANCELLABLE_STATUSES.includes(order.orderStatus)) {
    throw { status: 400, message: "Items in this order can no longer be cancelled." };
  }

  const item = order.items.id(itemId);
  if (!item) {
    throw { status: 404, message: "Order item not found." };
  }

  if (!CANCELLABLE_STATUSES.includes(item.status)) {
    throw { status: 400, message: "This item has already been processed or cancelled." };
  }

  const now = new Date();

  await Variant.updateOne(
    { _id: item.variantId, "sizes.size": item.size },
    { $inc: { "sizes.$.quantity": item.quantity } }
  );

  item.status = "Cancelled";
  item.cancellationReason = cleanReason;
  item.cancelledAt = now;

  const previousFinalAmount = order.finalAmount || 0;
  const wasPaid = order.paymentStatus === "Paid";

  const allCancelled = order.items.every((i) => i.status === "Cancelled");
  if (allCancelled) {
    order.orderStatus = "Cancelled";
    order.cancellationReason = cleanReason;
    order.cancelledAt = now;
    if (wasPaid) {
      order.paymentStatus = "Refunded";
    }
  }

  recalculateOrderTotals(order);

  const refundAmount = wasPaid ? Math.max(0, previousFinalAmount - order.finalAmount) : 0;
  await order.save();

  if (refundAmount > 0) {
    await walletService.creditWallet({
      userId,
      amount: refundAmount,
      reason: `Refund for cancelled item (${item.productName}) in ${order.orderId}`,
      orderId: order.orderId,
    });
  }

  return order;
};

const returnOrder = async (userId, orderId, reason = "") => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }

  const { valid, cleanReason, message } = validateReturnReason(reason);
  if (!valid) {
    throw { status: 400, message };
  }

  const order = await Order.findOne({ orderId: orderId.trim(), userId });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  if (order.orderStatus !== "Delivered") {
    throw { status: 400, message: "Only delivered orders can be returned." };
  }

  const now = new Date();
  let returnableCount = 0;

  for (const item of order.items) {
    if (
      item.status === "Delivered" ||
      (order.orderStatus === "Delivered" &&
        !["Cancelled", "Return Requested", "Returned"].includes(item.status))
    ) {
      item.status = "Return Requested";
      item.returnReason = cleanReason.slice(0, 300);
      item.returnRequestedAt = now;
      returnableCount++;
    }
  }

  if (returnableCount === 0) {
    throw { status: 400, message: "No returnable items in this order." };
  }

  order.orderStatus = "Return Requested";
  order.returnReason = cleanReason.slice(0, 300);
  order.returnRequestedAt = now;

  await order.save();
  return order;
};

const returnOrderItem = async (userId, orderId, itemId, reason = "") => {
  if (!orderId || typeof orderId !== "string") {
    throw { status: 400, message: "Invalid order ID." };
  }
  if (!itemId || !isValidId(String(itemId))) {
    throw { status: 400, message: "Invalid item ID." };
  }

  const { valid, cleanReason, message } = validateReturnReason(reason);
  if (!valid) {
    throw { status: 400, message };
  }

  const order = await Order.findOne({ orderId: orderId.trim(), userId });
  if (!order) {
    throw { status: 404, message: "Order not found." };
  }

  const item = order.items.id(itemId);
  if (!item) {
    throw { status: 404, message: "Order item not found." };
  }

  const isItemDelivered =
    item.status === "Delivered" ||
    (order.orderStatus === "Delivered" &&
      !["Cancelled", "Return Requested", "Returned"].includes(item.status));

  if (!isItemDelivered) {
    throw { status: 400, message: "Only delivered items can be returned." };
  }

  const now = new Date();
  item.status = "Return Requested";
  item.returnReason = cleanReason.slice(0, 300);
  item.returnRequestedAt = now;

  const activeItems = order.items.filter((i) => i.status !== "Cancelled");
  const allReturned =
    activeItems.length > 0 &&
    activeItems.every((i) => i.status === "Return Requested" || i.status === "Returned");

  if (allReturned) {
    order.orderStatus = "Return Requested";
    order.returnReason = cleanReason.slice(0, 300);
    order.returnRequestedAt = now;
  }

  await order.save();
  return order;
};

const streamInvoicePdf = (order, res) => {
  const doc = new PDFDocument({ margin: 50, size: "A4" });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="HypeHub-Invoice-${order.orderId}.pdf"`
  );

  doc.pipe(res);

  // Header
  doc
    .fillColor("#ff6b35")
    .fontSize(24)
    .font("Helvetica-Bold")
    .text("HYPEHUB", 50, 45);

  doc
    .fillColor("#555555")
    .fontSize(10)
    .font("Helvetica")
    .text("Sneaker & Streetwear Marketplace", 50, 74);

  doc
    .fillColor("#111111")
    .fontSize(18)
    .font("Helvetica-Bold")
    .text("TAX INVOICE", 350, 48, { align: "right" });

  doc
    .fontSize(10)
    .font("Helvetica")
    .fillColor("#444444")
    .text(`Order ID: ${order.orderId}`, 350, 72, { align: "right" })
    .text(
      `Order Date: ${new Date(order.createdAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}`,
      350,
      86,
      { align: "right" }
    )
    .text(`Status: ${order.orderStatus}`, 350, 100, { align: "right" });

  doc.moveTo(50, 125).lineTo(545, 125).strokeColor("#dddddd").stroke();

  // Shipping & Payment Info
  const addr = order.shippingAddress || {};
  doc
    .fillColor("#111111")
    .fontSize(11)
    .font("Helvetica-Bold")
    .text("BILL TO / SHIP TO", 50, 142);

  doc
    .fontSize(10)
    .font("Helvetica")
    .fillColor("#333333")
    .text(`${addr.fullName || ""} (${addr.addressType || "HOME"})`, 50, 160)
    .text(`Phone: ${addr.phone || ""}`, 50, 174)
    .text(
      `${addr.addressLine || ""}${addr.landmark ? ", " + addr.landmark : ""}`,
      50,
      188,
      { width: 260 }
    )
    .text(`${addr.city || ""}, ${addr.state || ""} - ${addr.pincode || ""}`, 50, 214);

  doc
    .fillColor("#111111")
    .fontSize(11)
    .font("Helvetica-Bold")
    .text("PAYMENT DETAILS", 340, 142);

  doc
    .fontSize(10)
    .font("Helvetica")
    .fillColor("#333333")
    .text(
      `Method: ${order.paymentMethod === "COD" ? "Cash on Delivery" : order.paymentMethod}`,
      340,
      160
    )
    .text(`Payment Status: ${order.paymentStatus}`, 340, 174);

  // Items Table Header
  let y = 250;
  doc.rect(50, y, 495, 24).fill("#1a1a1a");
  doc
    .fillColor("#ffffff")
    .fontSize(9)
    .font("Helvetica-Bold")
    .text("ITEM", 60, y + 8)
    .text("SIZE", 230, y + 8, { width: 40, align: "center" })
    .text("QTY", 272, y + 8, { width: 30, align: "center" })
    .text("PRICE", 306, y + 8, { width: 65, align: "right" })
    .text("TAX", 375, y + 8, { width: 75, align: "right" })
    .text("TOTAL", 455, y + 8, { width: 80, align: "right" });

  y += 32;

  // Items Rows
  for (const item of order.items) {
    if (y > 680) {
      doc.addPage();
      y = 50;
    }

    const statusTag = item.status !== "Placed" ? ` [${item.status}]` : "";
    const itemTaxRate = typeof item.taxRate === "number" ? item.taxRate : 0;
    const itemTaxAmount =
      typeof item.taxAmount === "number"
        ? item.taxAmount
        : Math.round(((item.itemTotal || 0) * itemTaxRate) / 100);
    const taxLabel = item.status === "Cancelled" ? "Rs. 0" : `Rs. ${itemTaxAmount} (${itemTaxRate}%)`;

    doc
      .fillColor(item.status === "Cancelled" ? "#888888" : "#111111")
      .fontSize(10)
      .font("Helvetica-Bold")
      .text(`${item.productName}${statusTag}`, 60, y, { width: 165 });

    const nameHeight = doc.heightOfString(`${item.productName}${statusTag}`, { width: 165 });

    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#444444")
      .text(`UK ${item.size}`, 230, y, { width: 40, align: "center" })
      .text(`${item.quantity}`, 272, y, { width: 30, align: "center" })
      .text(`Rs. ${item.price}`, 306, y, { width: 65, align: "right" })
      .text(taxLabel, 375, y, { width: 75, align: "right" })
      .text(
        item.status === "Cancelled" ? "Rs. 0" : `Rs. ${item.itemTotal}`,
        455,
        y,
        { width: 80, align: "right" }
      );

    y += Math.max(nameHeight, 16) + 10;
    doc.moveTo(50, y - 4).lineTo(545, y - 4).strokeColor("#eeeeee").stroke();
  }

  // Totals Summary
  y += 12;
  if (y > 660) {
    doc.addPage();
    y = 50;
  }

  const drawSummaryRow = (label, value, isBold = false, color = "#333333") => {
    doc
      .font(isBold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(isBold ? 12 : 10)
      .fillColor(color)
      .text(label, 330, y, { width: 115, align: "left" })
      .text(value, 445, y, { width: 90, align: "right" });
    y += isBold ? 22 : 16;
  };

  drawSummaryRow("Original Price (MRP)", `Rs. ${order.regularTotal}`);
  drawSummaryRow(
    "Discount",
    order.discount > 0 ? `-Rs. ${order.discount}` : "Rs. 0",
    false,
    order.discount > 0 ? "#2e7d32" : "#333333"
  );
  drawSummaryRow("Subtotal", `Rs. ${order.subtotal}`);
  if (order.couponDiscount > 0) {
    drawSummaryRow(
      `Coupon (${order.couponCode || "APPLIED"})`,
      `-Rs. ${order.couponDiscount}`,
      false,
      "#2e7d32"
    );
  }
  drawSummaryRow("Total Tax", `Rs. ${order.tax}`);
  drawSummaryRow(
    "Shipping",
    order.shippingCharge === 0 ? "Free" : `Rs. ${order.shippingCharge}`
  );

  doc.moveTo(330, y).lineTo(545, y).strokeColor("#cccccc").stroke();
  y += 8;
  drawSummaryRow("Final Total", `Rs. ${order.finalAmount}`, true, "#ff6b35");

  // Footer
  doc
    .fontSize(9)
    .font("Helvetica")
    .fillColor("#888888")
    .text("Thank you for shopping with HypeHub!", 50, 760, {
      align: "center",
      width: 495,
    });

  doc.end();
};

module.exports = {
  getUserOrders,
  getOrderById,
  cancelOrder,
  cancelOrderItem,
  returnOrder,
  returnOrderItem,
  streamInvoicePdf,
};
