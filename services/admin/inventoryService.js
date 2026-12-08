const Product = require("../../models/Product");
const Variant = require("../../models/Variant");
const Category = require("../../models/Category");
const Brand = require("../../models/Brand");

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const LOW_STOCK_TOTAL_THRESHOLD = 10;
const LOW_STOCK_SIZE_THRESHOLD = 3;

const getStockStatus = (sizes = []) => {
  const totalStock = sizes.reduce((sum, s) => sum + (s.quantity || 0), 0);
  if (totalStock === 0) return { totalStock, stockStatus: "out-of-stock" };

  const hasLowSize = sizes.some((s) => (s.quantity || 0) <= LOW_STOCK_SIZE_THRESHOLD);
  if (totalStock <= LOW_STOCK_TOTAL_THRESHOLD || hasLowSize) {
    return { totalStock, stockStatus: "low-stock" };
  }

  return { totalStock, stockStatus: "in-stock" };
};

const getInventoryData = async ({
  search = "",
  category = "",
  brand = "",
  stockStatus = "",
  sort = "newest",
  page = 1,
  limit = 5,
} = {}) => {
  const productQuery = { isDeleted: false };

  if (category && isValidId(String(category))) {
    productQuery.categoryId = category;
  }

  if (brand && isValidId(String(brand))) {
    productQuery.brandId = brand;
  }

  const [products, categories, brands] = await Promise.all([
    Product.find(productQuery)
      .populate("categoryId", "name")
      .populate("brandId", "name")
      .sort({ createdAt: -1 })
      .lean(),
    Category.find({ isDeleted: false }).sort({ name: 1 }).lean(),
    Brand.find({ isDeleted: false }).sort({ name: 1 }).lean(),
  ]);

  const variantList = await Variant.find({
    productId: { $in: products.map((p) => p._id) },
  }).lean();

  const variantByProductId = new Map();
  for (const v of variantList) {
    if (!variantByProductId.has(String(v.productId))) {
      variantByProductId.set(String(v.productId), v);
    }
  }

  const allInventoryItems = [];
  let totalUnits = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const prod of products) {
    const variant = variantByProductId.get(String(prod._id)) || null;
    const sizes = variant && Array.isArray(variant.sizes)
      ? [...variant.sizes].sort((a, b) => a.size - b.size)
      : [];

    const { totalStock, stockStatus: computedStatus } = getStockStatus(sizes);

    totalUnits += totalStock;
    if (computedStatus === "out-of-stock") outOfStockCount++;
    else if (computedStatus === "low-stock") lowStockCount++;

    allInventoryItems.push({
      _id: prod._id,
      productName: prod.productName,
      isListed: prod.isListed,
      createdAt: prod.createdAt,
      categoryName: prod.categoryId ? prod.categoryId.name : "N/A",
      brandName: prod.brandId ? prod.brandId.name : "N/A",
      variantId: variant ? variant._id : null,
      color: variant ? variant.color : "N/A",
      regularPrice: variant ? variant.regularPrice : 0,
      salePrice: variant ? variant.salePrice : 0,
      image: variant && variant.images && variant.images.length > 0 ? variant.images[0] : null,
      sizes,
      totalStock,
      stockStatus: computedStatus,
    });
  }

  let filteredItems = allInventoryItems;

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filteredItems = filteredItems.filter(
      (item) =>
        item.productName.toLowerCase().includes(q) ||
        item.color.toLowerCase().includes(q) ||
        item.brandName.toLowerCase().includes(q)
    );
  }

  if (stockStatus && stockStatus.trim()) {
    filteredItems = filteredItems.filter((item) => item.stockStatus === stockStatus.trim());
  }

  if (sort === "stock-low") {
    filteredItems.sort((a, b) => a.totalStock - b.totalStock);
  } else if (sort === "stock-high") {
    filteredItems.sort((a, b) => b.totalStock - a.totalStock);
  } else if (sort === "name-az") {
    filteredItems.sort((a, b) => a.productName.localeCompare(b.productName));
  }

  const currentPage = Math.max(1, Number(page) || 1);
  const totalItems = filteredItems.length;
  const totalPages = Math.ceil(totalItems / limit);
  const startIndex = (currentPage - 1) * limit;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + limit);

  return {
    items: paginatedItems,
    categories,
    brands,
    stats: {
      totalProducts: allInventoryItems.length,
      totalUnits,
      lowStockCount,
      outOfStockCount,
    },
    totalItems,
    totalPages,
    currentPage,
    limit,
  };
};

const updateVariantStock = async (variantId, sizesPayload) => {
  if (!variantId || !isValidId(String(variantId))) {
    throw { status: 400, message: "Invalid variant ID." };
  }

  if (!Array.isArray(sizesPayload) || sizesPayload.length === 0) {
    throw { status: 400, message: "At least one size quantity is required." };
  }

  const variant = await Variant.findById(variantId);
  if (!variant) {
    throw { status: 404, message: "Product variant not found." };
  }

  const qtyBySize = new Map();
  for (const entry of sizesPayload) {
    const sizeNum = Number(entry.size);
    const qtyNum = Number(entry.quantity);

    if (!Number.isFinite(sizeNum) || sizeNum < 30 || sizeNum > 50) {
      throw { status: 400, message: `Invalid EU size (${entry.size}).` };
    }
    if (!Number.isInteger(qtyNum) || qtyNum < 0) {
      throw { status: 400, message: `Stock for size ${sizeNum} must be a non-negative whole number.` };
    }
    if (qtyBySize.has(sizeNum)) {
      throw { status: 400, message: `Duplicate size (${sizeNum}) is not allowed.` };
    }

    qtyBySize.set(sizeNum, qtyNum);
  }

  for (const existingSize of variant.sizes) {
    if (qtyBySize.has(existingSize.size)) {
      existingSize.quantity = qtyBySize.get(existingSize.size);
    }
  }

  await variant.save();

  const { totalStock, stockStatus } = getStockStatus(variant.sizes);

  return {
    variantId: variant._id,
    sizes: variant.sizes,
    totalStock,
    stockStatus,
  };
};

module.exports = {
  getInventoryData,
  updateVariantStock,
};
