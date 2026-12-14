const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");
const Order = require("../../models/Order");

const resolveDateRange = ({ filter = "daily", startDate = "", endDate = "" } = {}) => {
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);
  let activeFilter = filter;
  let error = null;

  if (filter === "weekly") {
    start = new Date(now);
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end = new Date(now);
    end.setHours(23, 59, 59, 999);
  } else if (filter === "monthly") {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    end = new Date(now);
    end.setHours(23, 59, 59, 999);
  } else if (filter === "yearly") {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    end = new Date(now);
    end.setHours(23, 59, 59, 999);
  } else if (filter === "custom") {
    if (!startDate || !endDate) {
      error = "Please select both start and end dates for custom filter.";
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(now);
      end.setHours(23, 59, 59, 999);
      activeFilter = "monthly";
    } else {
      const s = new Date(startDate + "T00:00:00");
      const e = new Date(endDate + "T23:59:59.999");
      if (isNaN(s.getTime()) || isNaN(e.getTime())) {
        error = "Invalid date range selected.";
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        activeFilter = "daily";
      } else if (s > e) {
        error = "Start date cannot be after end date.";
        start = new Date(e);
        start.setHours(0, 0, 0, 0);
        end = e;
      } else {
        start = s;
        end = e;
      }
    }
  } else {
    activeFilter = "daily";
    start = new Date(now);
    start.setHours(0, 0, 0, 0);
    end = new Date(now);
    end.setHours(23, 59, 59, 999);
  }

  return {
    activeFilter,
    start,
    end,
    startDateInput: startDate || start.toISOString().slice(0, 10),
    endDateInput: endDate || end.toISOString().slice(0, 10),
    error,
  };
};

const getSalesReportData = async (params = {}) => {
  const range = resolveDateRange(params);

  const query = {
    createdAt: { $gte: range.start, $lte: range.end },
    orderStatus: { $nin: ["Cancelled", "Returned", "Failed", "Pending"] },
  };

  const orders = await Order.find(query)
    .populate("userId", "fullName email")
    .sort({ createdAt: -1 })
    .lean();

  let overallSalesCount = orders.length;
  let grossOrderAmount = 0;
  let productDiscountTotal = 0;
  let couponDeductionTotal = 0;
  let subtotalTotal = 0;
  let taxTotal = 0;
  let shippingTotal = 0;
  let netRevenue = 0;

  for (const order of orders) {
    grossOrderAmount += order.regularTotal || 0;
    productDiscountTotal += order.discount || 0;
    couponDeductionTotal += order.couponDiscount || 0;
    subtotalTotal += order.subtotal || 0;
    taxTotal += order.tax || 0;
    shippingTotal += order.shippingCharge || 0;
    netRevenue += order.finalAmount || 0;
  }

  return {
    filter: range.activeFilter,
    startDate: range.startDateInput,
    endDate: range.endDateInput,
    startObj: range.start,
    endObj: range.end,
    rangeError: range.error,
    summary: {
      overallSalesCount,
      grossOrderAmount,
      productDiscountTotal,
      couponDeductionTotal,
      totalDiscount: productDiscountTotal + couponDeductionTotal,
      subtotalTotal,
      taxTotal,
      shippingTotal,
      netRevenue,
    },
    orders,
  };
};

const streamSalesReportPdf = (report, res) => {
  const doc = new PDFDocument({ margin: 40, size: "A4" });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="HypeHub-Sales-Report-${report.startDate}-to-${report.endDate}.pdf"`
  );

  doc.pipe(res);

  doc.fillColor("#ff6b35").fontSize(20).font("Helvetica-Bold").text("HYPEHUB SALES REPORT", 40, 40);
  doc
    .fillColor("#444444")
    .fontSize(10)
    .font("Helvetica")
    .text(
      `Period: ${report.startDate} to ${report.endDate} (${report.filter.toUpperCase()})`,
      40,
      66
    )
    .text(`Generated: ${new Date().toLocaleString("en-IN")}`, 40, 80);

  doc.moveTo(40, 102).lineTo(555, 102).strokeColor("#dddddd").stroke();

  // Summary Block
  let y = 114;
  doc.rect(40, y, 515, 76).fill("#f8f8fa").stroke("#dddddd");
  doc.fillColor("#111111").fontSize(10).font("Helvetica-Bold");
  doc.text(`Total Sales Count: ${report.summary.overallSalesCount}`, 54, y + 12);
  doc.text(`Gross Order Amount: Rs. ${report.summary.grossOrderAmount}`, 300, y + 12);
  doc.text(`Product Discounts: Rs. ${report.summary.productDiscountTotal}`, 54, y + 32);
  doc.text(`Coupon Deductions: Rs. ${report.summary.couponDeductionTotal}`, 300, y + 32);
  doc.text(`Total Discounts: Rs. ${report.summary.totalDiscount}`, 54, y + 52);
  doc
    .fillColor("#ff6b35")
    .text(`Net Sales Revenue: Rs. ${report.summary.netRevenue}`, 300, y + 52);

  y += 96;

  const drawTableHeader = (topY) => {
    doc.rect(40, topY, 515, 22).fill("#1a1a1a");
    doc
      .fillColor("#ffffff")
      .fontSize(8.5)
      .font("Helvetica-Bold")
      .text("ORDER ID", 46, topY + 7)
      .text("DATE", 122, topY + 7)
      .text("CUSTOMER", 185, topY + 7)
      .text("METHOD", 285, topY + 7)
      .text("DISCOUNT", 350, topY + 7, { width: 55, align: "right" })
      .text("COUPON", 412, topY + 7, { width: 55, align: "right" })
      .text("FINAL", 475, topY + 7, { width: 72, align: "right" });
    return topY + 28;
  };

  y = drawTableHeader(y);

  if (report.orders.length === 0) {
    doc.fillColor("#666666").fontSize(10).font("Helvetica").text("No sales orders in selected period.", 46, y + 10);
  } else {
    for (const order of report.orders) {
      if (y > 750) {
        doc.addPage();
        y = drawTableHeader(40);
      }

      const customer = order.userId?.fullName || order.shippingAddress?.fullName || "Customer";
      const dateStr = new Date(order.createdAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

      doc
        .fillColor("#111111")
        .fontSize(8.5)
        .font("Helvetica")
        .text(order.orderId, 46, y, { width: 72 })
        .text(dateStr, 122, y, { width: 60 })
        .text(customer, 185, y, { width: 96, ellipsis: true })
        .text(order.paymentMethod, 285, y, { width: 60 })
        .text(`Rs. ${order.discount || 0}`, 350, y, { width: 55, align: "right" })
        .text(`Rs. ${order.couponDiscount || 0}`, 412, y, { width: 55, align: "right" })
        .font("Helvetica-Bold")
        .text(`Rs. ${order.finalAmount || 0}`, 475, y, { width: 72, align: "right" });

      y += 20;
      doc.moveTo(40, y - 4).lineTo(555, y - 4).strokeColor("#eeeeee").stroke();
    }
  }

  doc.end();
};

const streamSalesReportExcel = async (report, res) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "HypeHub Admin";
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet("Summary");
  summarySheet.columns = [
    { header: "Metric", key: "metric", width: 30 },
    { header: "Value", key: "value", width: 25 },
  ];
  summarySheet.getRow(1).font = { bold: true };
  summarySheet.addRows([
    { metric: "Report Filter", value: report.filter.toUpperCase() },
    { metric: "Start Date", value: report.startDate },
    { metric: "End Date", value: report.endDate },
    { metric: "Overall Sales Count", value: report.summary.overallSalesCount },
    { metric: "Gross Order Amount (INR)", value: report.summary.grossOrderAmount },
    { metric: "Product Discounts (INR)", value: report.summary.productDiscountTotal },
    { metric: "Coupon Deductions (INR)", value: report.summary.couponDeductionTotal },
    { metric: "Total Discounts (INR)", value: report.summary.totalDiscount },
    { metric: "Total Tax (INR)", value: report.summary.taxTotal },
    { metric: "Shipping Charges (INR)", value: report.summary.shippingTotal },
    { metric: "Net Sales Revenue (INR)", value: report.summary.netRevenue },
  ]);

  const ordersSheet = workbook.addWorksheet("Orders");
  ordersSheet.columns = [
    { header: "Order ID", key: "orderId", width: 18 },
    { header: "Order Date", key: "date", width: 16 },
    { header: "Customer", key: "customer", width: 22 },
    { header: "Payment Method", key: "paymentMethod", width: 16 },
    { header: "Payment Status", key: "paymentStatus", width: 15 },
    { header: "Order Status", key: "orderStatus", width: 16 },
    { header: "Gross Amount (INR)", key: "regularTotal", width: 18 },
    { header: "Product Discount (INR)", key: "discount", width: 20 },
    { header: "Coupon Code", key: "couponCode", width: 14 },
    { header: "Coupon Deduction (INR)", key: "couponDiscount", width: 20 },
    { header: "Tax (INR)", key: "tax", width: 12 },
    { header: "Shipping (INR)", key: "shippingCharge", width: 14 },
    { header: "Final Amount (INR)", key: "finalAmount", width: 18 },
  ];
  ordersSheet.getRow(1).font = { bold: true };

  for (const o of report.orders) {
    ordersSheet.addRow({
      orderId: o.orderId,
      date: new Date(o.createdAt).toISOString().slice(0, 10),
      customer: o.userId?.fullName || o.shippingAddress?.fullName || "Customer",
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      orderStatus: o.orderStatus,
      regularTotal: o.regularTotal || 0,
      discount: o.discount || 0,
      couponCode: o.couponCode || "-",
      couponDiscount: o.couponDiscount || 0,
      tax: o.tax || 0,
      shippingCharge: o.shippingCharge || 0,
      finalAmount: o.finalAmount || 0,
    });
  }

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="HypeHub-Sales-Report-${report.startDate}-to-${report.endDate}.xlsx"`
  );

  await workbook.xlsx.write(res);
  res.end();
};

const streamLedgerBookPdf = async (res) => {
  const orders = await Order.find({
    $or: [
      { paymentStatus: { $in: ["Paid", "Refunded"] } },
      { orderStatus: { $in: ["Delivered", "Cancelled", "Returned"] } },
    ],
  })
    .populate("userId", "fullName")
    .sort({ createdAt: 1 })
    .lean();

  const entries = [];
  for (const order of orders) {
    const customer = order.userId?.fullName || order.shippingAddress?.fullName || "Customer";
    if (order.paymentStatus === "Paid" || order.orderStatus === "Delivered") {
      entries.push({
        date: order.paidAt || order.deliveredAt || order.createdAt,
        ref: order.orderId,
        particulars: `Order Sale (${order.paymentMethod}) - ${customer}`,
        credit: order.finalAmount || 0,
        debit: 0,
      });
    } else if (order.paymentStatus === "Refunded") {
      const refundedTotal =
        order.items.reduce((s, i) => s + (i.itemTotal || 0) + (i.taxAmount || 0), 0) ||
        order.finalAmount ||
        0;
      entries.push({
        date: order.cancelledAt || order.updatedAt || order.createdAt,
        ref: order.orderId,
        particulars: `Order Refund (${order.orderStatus}) - ${customer}`,
        credit: 0,
        debit: refundedTotal,
      });
    }
  }

  entries.sort((a, b) => new Date(a.date) - new Date(b.date));

  const doc = new PDFDocument({ margin: 40, size: "A4" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'attachment; filename="HypeHub-Ledger-Book.pdf"');
  doc.pipe(res);

  doc.fillColor("#ff6b35").fontSize(20).font("Helvetica-Bold").text("HYPEHUB GENERAL LEDGER BOOK", 40, 40);
  doc
    .fillColor("#555555")
    .fontSize(10)
    .font("Helvetica")
    .text(`Generated on: ${new Date().toLocaleString("en-IN")}`, 40, 66);

  doc.moveTo(40, 88).lineTo(555, 88).strokeColor("#dddddd").stroke();

  const drawHeader = (topY) => {
    doc.rect(40, topY, 515, 22).fill("#1a1a1a");
    doc
      .fillColor("#ffffff")
      .fontSize(8.5)
      .font("Helvetica-Bold")
      .text("DATE", 46, topY + 7)
      .text("REF ID", 112, topY + 7)
      .text("PARTICULARS", 185, topY + 7)
      .text("CREDIT (+)", 365, topY + 7, { width: 60, align: "right" })
      .text("DEBIT (-)", 430, topY + 7, { width: 55, align: "right" })
      .text("BALANCE", 490, topY + 7, { width: 60, align: "right" });
    return topY + 28;
  };

  let y = drawHeader(100);
  let balance = 0;

  if (entries.length === 0) {
    doc.fillColor("#666666").fontSize(10).text("No ledger transactions recorded yet.", 46, y + 10);
  } else {
    for (const entry of entries) {
      if (y > 750) {
        doc.addPage();
        y = drawHeader(40);
      }
      balance += entry.credit - entry.debit;
      const dateStr = new Date(entry.date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

      doc
        .fillColor("#111111")
        .fontSize(8.5)
        .font("Helvetica")
        .text(dateStr, 46, y, { width: 62 })
        .text(entry.ref, 112, y, { width: 68 })
        .text(entry.particulars, 185, y, { width: 175, ellipsis: true })
        .fillColor(entry.credit > 0 ? "#2e7d32" : "#888888")
        .text(entry.credit > 0 ? `Rs. ${entry.credit}` : "-", 365, y, { width: 60, align: "right" })
        .fillColor(entry.debit > 0 ? "#c62828" : "#888888")
        .text(entry.debit > 0 ? `Rs. ${entry.debit}` : "-", 430, y, { width: 55, align: "right" })
        .fillColor("#111111")
        .font("Helvetica-Bold")
        .text(`Rs. ${balance}`, 490, y, { width: 60, align: "right" });

      y += 20;
      doc.moveTo(40, y - 4).lineTo(555, y - 4).strokeColor("#eeeeee").stroke();
    }
  }

  doc.end();
};

module.exports = {
  getSalesReportData,
  streamSalesReportPdf,
  streamSalesReportExcel,
  streamLedgerBookPdf,
};
