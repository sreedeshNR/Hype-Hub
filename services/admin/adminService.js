const User = require("../../models/User")
const Product = require("../../models/Product");
const Category = require("../../models/Category");
const Brand = require("../../models/Brand");
const Order = require("../../models/Order");
const inventoryService = require("./inventoryService");

const getDashboardStats = async () => {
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
    ] = await Promise.all([
        User.countDocuments({ role: "USER", isVerified: true }),
        User.countDocuments({ role: "USER", isBlocked: true }),
        Product.countDocuments({ isDeleted: false }),
        Product.countDocuments({ isDeleted: false, isListed: true }),
        Product.countDocuments({ isDeleted: false, isListed: false }),
        Category.countDocuments({ isDeleted: false, isActive: true }),
        Brand.countDocuments({ isDeleted: false, isActive: true }),
        inventoryService.getInventoryData({ sort: "stock-low", page: 1, limit: 1000 }),
        Order.find({}).select("orderStatus paymentMethod paymentStatus finalAmount items").lean(),
        Order.find({})
            .populate("userId", "fullName email")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean(),
    ]);

    let totalRevenue = 0;
    let pendingRevenue = 0;
    let pendingOrders = 0;
    let shippedOrders = 0;
    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let returnOrders = 0;

    const productSalesMap = new Map();

    for (const order of allOrders) {
        const isRealized =
            !["Cancelled", "Returned"].includes(order.orderStatus) &&
            (order.paymentStatus === "Paid" || order.orderStatus === "Delivered");

        const isPendingPayment =
            ["Placed", "Pending", "Confirmed", "Shipped", "Out for Delivery"].includes(order.orderStatus) &&
            order.paymentStatus === "Pending";

        if (isRealized) {
            totalRevenue += order.finalAmount || 0;
        } else if (isPendingPayment) {
            pendingRevenue += order.finalAmount || 0;
        }

        if (["Placed", "Pending", "Confirmed"].includes(order.orderStatus)) pendingOrders++;
        else if (["Shipped", "Out for Delivery"].includes(order.orderStatus)) shippedOrders++;
        else if (order.orderStatus === "Delivered") deliveredOrders++;
        else if (order.orderStatus === "Cancelled") cancelledOrders++;
        else if (["Return Requested", "Returned"].includes(order.orderStatus)) returnOrders++;

        if (!isRealized) continue;

        for (const item of order.items || []) {
            if (["Cancelled", "Returned"].includes(item.status)) continue;
            const key = String(item.productId);
            const existing = productSalesMap.get(key) || {
                productId: item.productId,
                productName: item.productName,
                image: item.image,
                unitsSold: 0,
                revenue: 0,
            };
            existing.unitsSold += item.quantity || 0;
            existing.revenue += item.itemTotal || 0;
            productSalesMap.set(key, existing);
        }
    }

    const topProducts = [...productSalesMap.values()]
        .sort((a, b) => b.unitsSold - a.unitsSold)
        .slice(0, 5);

    const stockAlertItems = (inventoryData.items || [])
        .filter((item) => item.stockStatus === "out-of-stock" || item.stockStatus === "low-stock")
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
    };
};

const getAllUsers = async({ search, page, limit})=>{
    const skip = (page - 1) * limit;

    const filter = {
        role: "USER",
        isVerified:true,
        ...(search && {
            $or: [
                {fullName: { $regex: search, $options:"i"}},
                {email: { $regex: search, $options:"i"}},
            ],
        }),
    };

    const totalUsers = await User.countDocuments(filter)
    const totalPages = Math.ceil(totalUsers / limit);
    const users = await User.find(filter)
    .sort({ createdAt: -1})
    .skip(skip)
    .limit(limit)

    return { users, totalUsers, totalPages};
}

const blockUser = async(id)=>{
    const user = await User.findByIdAndUpdate(
        id,
        { isBlocked: true},
        { new: true}
    )

    return user;
};

const unblockUser = async(id)=>{
    const user = await User.findByIdAndUpdate(
        id,
        { isBlocked: false},
        { new: true}
    )

    return user;
};

module.exports = { getDashboardStats, getAllUsers, blockUser, unblockUser }