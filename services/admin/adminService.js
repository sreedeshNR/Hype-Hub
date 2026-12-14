const User = require("../../models/User");
const Product = require("../../models/Product");
const Category = require("../../models/Category");
const Brand = require("../../models/Brand");
const Order = require("../../models/Order");
const inventoryService = require("./inventoryService");

const isRealizedOrder = (order) =>
  !["Cancelled", "Returned", "Failed"].includes(order.orderStatus) &&
  (order.paymentStatus === "Paid" || order.orderStatus === "Delivered");

const getSalesChartData = async (filter = "monthly") => {
  const validFilter = ["yearly", "monthly", "weekly", "daily"].includes(filter)
    ? filter
    : "monthly";

  const orders = await Order.find({
    orderStatus: { $nin: ["Cancelled", "Returned", "Failed"] },
  })
    .select("createdAt finalAmount orderStatus paymentStatus")
    .lean();

  const realizedOrders = orders.filter(
    (o) => o.paymentStatus === "Paid" || o.orderStatus === "Delivered"
  );

  const now = new Date();
  const labels = [];
  const revenueData = [];
  const ordersData = [];

  if (validFilter === "yearly") {
    const currentYear = now.getFullYear();
    for (let y = currentYear - 4; y <= currentYear; y++) {
      labels.push(String(y));
      const matching = realizedOrders.filter(
        (o) => new Date(o.createdAt).getFullYear() === y
      );
      revenueData.push(matching.reduce((s, o) => s + (o.finalAmount || 0), 0));
      ordersData.push(matching.length);
    }
  } else if (validFilter === "monthly") {
    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    const currentYear = now.getFullYear();
    for (let m = 0; m < 12; m++) {
      labels.push(monthNames[m]);
      const matching = realizedOrders.filter((o) => {
        const d = new Date(o.createdAt);
        return d.getFullYear() === currentYear && d.getMonth() === m;
      });
      revenueData.push(matching.reduce((s, o) => s + (o.finalAmount || 0), 0));
      ordersData.push(matching.length);
    }
  } else if (validFilter === "weekly") {
    for (let w = 7; w >= 0; w--) {
      const end = new Date(now);
      end.setDate(now.getDate() - w * 7);
      end.setHours(23, 59, 59, 999);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      start.setHours(0, 0, 0, 0);

      labels.push(
        start.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
      );
      const matching = realizedOrders.filter((o) => {
        const d = new Date(o.createdAt);
        return d >= start && d <= end;
      });
      revenueData.push(matching.reduce((s, o) => s + (o.finalAmount || 0), 0));
      ordersData.push(matching.length);
    }
  } else {
    // daily: last 14 days
    for (let dOffset = 13; dOffset >= 0; dOffset--) {
      const dayStart = new Date(now);
      dayStart.setDate(now.getDate() - dOffset);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);

      labels.push(
        dayStart.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
      );
      const matching = realizedOrders.filter((o) => {
        const d = new Date(o.createdAt);
        return d >= dayStart && d <= dayEnd;
      });
      revenueData.push(matching.reduce((s, o) => s + (o.finalAmount || 0), 0));
      ordersData.push(matching.length);
    }
  }

  return {
    filter: validFilter,
    labels,
    revenueData,
    ordersData,
  };
};

const getDashboardStats = async (chartFilter = "monthly") => {
  const [
    totalUsers,
    blockedUsers,
    totalProducts,
    listedProducts,
    unlistedProducts,
    totalCategories,
    totalBrands,
    inventoryData,
    allOrders,
    recentOrders,
    allProductsMeta,
    chartData,
  ] = await Promise.all([
    User.countDocuments({ role: "USER", isVerified: true }),
    User.countDocuments({ role: "USER", isBlocked: true }),
    Product.countDocuments({ isDeleted: false }),
    Product.countDocuments({ isDeleted: false, isListed: true }),
    Product.countDocuments({ isDeleted: false, isListed: false }),
    Category.countDocuments({ isDeleted: false, isActive: true }),
    Brand.countDocuments({ isDeleted: false, isActive: true }),
    inventoryService.getInventoryData({ sort: "stock-low", page: 1, limit: 1000 }),
    Order.find({})
      .select("orderStatus paymentMethod paymentStatus finalAmount items")
      .lean(),
    Order.find({})
      .populate("userId", "fullName email")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Product.find({})
      .select("_id categoryId brandId")
      .populate("categoryId", "name")
      .populate("brandId", "name")
      .lean(),
    getSalesChartData(chartFilter),
  ]);

  const productMetaMap = new Map(
    allProductsMeta.map((p) => [
      String(p._id),
      {
        categoryId: p.categoryId ? String(p.categoryId._id) : null,
        categoryName: p.categoryId ? p.categoryId.name : "Uncategorized",
        brandId: p.brandId ? String(p.brandId._id) : null,
        brandName: p.brandId ? p.brandId.name : "Unknown Brand",
      },
    ])
  );

  let totalRevenue = 0;
  let pendingRevenue = 0;
  let pendingOrders = 0;
  let shippedOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let returnOrders = 0;

  const productSalesMap = new Map();
  const categorySalesMap = new Map();
  const brandSalesMap = new Map();

  for (const order of allOrders) {
    const realized = isRealizedOrder(order);

    const isPendingPayment =
      ["Placed", "Confirmed", "Shipped", "Out for Delivery"].includes(
        order.orderStatus
      ) && order.paymentStatus === "Pending";

    if (realized) {
      totalRevenue += order.finalAmount || 0;
    } else if (isPendingPayment) {
      pendingRevenue += order.finalAmount || 0;
    }

    if (["Placed", "Pending", "Confirmed"].includes(order.orderStatus))
      pendingOrders++;
    else if (["Shipped", "Out for Delivery"].includes(order.orderStatus))
      shippedOrders++;
    else if (order.orderStatus === "Delivered") deliveredOrders++;
    else if (order.orderStatus === "Cancelled") cancelledOrders++;
    else if (["Return Requested", "Returned"].includes(order.orderStatus))
      returnOrders++;

    if (!realized) continue;

    for (const item of order.items || []) {
      if (["Cancelled", "Returned"].includes(item.status)) continue;
      const units = item.quantity || 0;
      const rev = item.itemTotal || 0;
      const prodKey = String(item.productId);

      // Top Product
      const existingProd = productSalesMap.get(prodKey) || {
        productId: item.productId,
        productName: item.productName,
        image: item.image,
        unitsSold: 0,
        revenue: 0,
      };
      existingProd.unitsSold += units;
      existingProd.revenue += rev;
      productSalesMap.set(prodKey, existingProd);

      const meta = productMetaMap.get(prodKey);
      if (meta) {
        if (meta.categoryId) {
          const existingCat = categorySalesMap.get(meta.categoryId) || {
            categoryId: meta.categoryId,
            name: meta.categoryName,
            unitsSold: 0,
            revenue: 0,
          };
          existingCat.unitsSold += units;
          existingCat.revenue += rev;
          categorySalesMap.set(meta.categoryId, existingCat);
        }

        if (meta.brandId) {
          const existingBrand = brandSalesMap.get(meta.brandId) || {
            brandId: meta.brandId,
            name: meta.brandName,
            unitsSold: 0,
            revenue: 0,
          };
          existingBrand.unitsSold += units;
          existingBrand.revenue += rev;
          brandSalesMap.set(meta.brandId, existingBrand);
        }
      }
    }
  }

  const topProducts = [...productSalesMap.values()]
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
    .slice(0, 10);

  const topCategories = [...categorySalesMap.values()]
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
    .slice(0, 10);

  const topBrands = [...brandSalesMap.values()]
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
    .slice(0, 10);

  const stockAlertItems = (inventoryData.items || [])
    .filter(
      (item) =>
        item.stockStatus === "out-of-stock" || item.stockStatus === "low-stock"
    )
    .slice(0, 5);

  return {
    totalUsers,
    blockedUsers,
    totalProducts,
    listedProducts,
    unlistedProducts,
    totalCategories,
    totalBrands,
    totalUnits: inventoryData.stats.totalUnits,
    lowStockCount: inventoryData.stats.lowStockCount,
    outOfStockCount: inventoryData.stats.outOfStockCount,
    totalOrders: allOrders.length,
    totalRevenue,
    pendingRevenue,
    pendingOrders,
    shippedOrders,
    deliveredOrders,
    cancelledOrders,
    returnOrders,
    recentOrders,
    stockAlertItems,
    topProducts,
    topCategories,
    topBrands,
    chartData,
  };
};

const getAllUsers = async ({ search, page, limit }) => {
  const skip = (page - 1) * limit;

  const filter = {
    role: "USER",
    isVerified: true,
    ...(search && {
      $or: [
        { fullName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ],
    }),
  };

  const totalUsers = await User.countDocuments(filter);
  const totalPages = Math.ceil(totalUsers / limit);
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  return { users, totalUsers, totalPages };
};

const blockUser = async (id) => {
  return await User.findByIdAndUpdate(id, { isBlocked: true }, { new: true });
};

const unblockUser = async (id) => {
  return await User.findByIdAndUpdate(id, { isBlocked: false }, { new: true });
};

module.exports = {
  getDashboardStats,
  getSalesChartData,
  getAllUsers,
  blockUser,
  unblockUser,
};
