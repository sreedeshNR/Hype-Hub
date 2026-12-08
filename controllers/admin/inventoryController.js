const inventoryService = require("../../services/admin/inventoryService");

const getInventory = async (req, res, next) => {
  try {
    const search = req.query.search || "";
    const category = req.query.category || "";
    const brand = req.query.brand || "";
    const stockStatus = req.query.stockStatus || "";
    const sort = req.query.sort || "newest";
    const page = Number(req.query.page) || 1;
    const limit = 5;

    const data = await inventoryService.getInventoryData({
      search,
      category,
      brand,
      stockStatus,
      sort,
      page,
      limit,
    });

    const success = req.session.adminSuccess || null;
    req.session.adminSuccess = null;

    const error = req.session.adminError || null;
    req.session.adminError = null;

    res.status(200).render("admin/inventory", {
      title: "Inventory Management",
      admin: req.session.admin,
      items: data.items,
      categories: data.categories,
      brands: data.brands,
      stats: data.stats,
      totalItems: data.totalItems,
      totalPages: data.totalPages,
      currentPage: data.currentPage,
      limit: data.limit,
      search,
      category,
      brand,
      stockStatus,
      sort,
      success,
      error,
      layout: false,
    });
  } catch (error) {
    next(error);
  }
};

const updateStock = async (req, res) => {
  try {
    const { variantId, sizes } = req.body;
    const result = await inventoryService.updateVariantStock(variantId, sizes);

    return res.status(200).json({
      success: true,
      message: "Stock updated successfully.",
      ...result,
    });
  } catch (error) {
    return res.status(error.status || 400).json({
      success: false,
      message: error.message || "Could not update stock.",
    });
  }
};

module.exports = {
  getInventory,
  updateStock,
};
