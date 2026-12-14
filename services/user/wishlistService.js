const Wishlist = require("../../models/Wishlist")
const Product = require("../../models/Product");
const Variant = require("../../models/Variant");
const cartService = require('./cartService')
const offerService = require('./offerService')

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);


const getWishlist = async (userId) => {
    const wishlist = await Wishlist.findOne({ userId })
        .populate({
            path: 'items.productId',
            select: 'productName slug isListed isDeleted brandId categoryId',
            populate: [
                { path: 'brandId', select: 'name' },
                { path: 'categoryId', select: 'name' },
            ],
        }).lean();

    if (!wishlist || !wishlist.items.length) {
        return { items: [] };
    }


    const offersMap = await offerService.getActiveOffersMap();
    const detailedItems = [];

    for (const item of wishlist.items) {
        const product = item.productId;

        if (!product || !product.isListed || product.isDeleted) {
            continue;
        }

        const variant = await Variant.findOne({ productId: product._id }).lean();

        if (!variant) {
            continue;
        }

        const pricing = offerService.calculateBestOfferPricing({
            regularPrice: variant.regularPrice,
            salePrice: variant.salePrice,
            productId: product._id,
            categoryId: product.categoryId,
            offersMap,
        });

        const sizes = variant.sizes || [];
        const totalStock = sizes.reduce((sum, s) => sum + (s.quantity || 0), 0);

        detailedItems.push({
            productId: product._id,
            variantId: variant._id,
            productName: product.productName,
            slug: product.slug,
            brandName: product.brandId ? product.brandId.name : '',
            color: variant.color,
            price: pricing.price,
            regularPrice: pricing.regularPrice,
            appliedOffer: pricing.appliedOffer,
            image: variant.images && variant.images.length > 0 ? variant.images[0] : '/images/placeholder.jpg',
            sizes,
            totalStock,
            inStock: totalStock > 0,
            addedAt: item.addedAt
        });
    }


    detailedItems.sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));

    return { items: detailedItems };
};

const getWishlistProductIds = async (userId) => {
    if (!userId) return [];

    const wishlist = await Wishlist.findOne({ userId }).select('items.productId').lean()
    if (!wishlist || !wishlist.items) return [];

    return wishlist.items.map((item) => item.productId.toString());
};


const toggleWishlist = async (userId, productId) => {
    if (!productId || !isValidId(String(productId))) {
        throw { status: 400, message: 'Invalid product ID.' };
    }

    const product = await Product.findById(productId).lean();
    if (!product || !product.isListed || product.isDeleted) {
        throw { status: 404, message: 'Product is unavailable.' }
    }

    let wishlist = await Wishlist.findOne({ userId });
    if (!wishlist) {
        wishlist = new Wishlist({ userId, items: [] });
    }

    const existingIndex = wishlist.items.findIndex(
        (item) => item.productId.toString() === productId.toString()
    );

    let added = false;
    if (existingIndex > -1) {
        wishlist.items.splice(existingIndex, 1);
        added = false;
    } else {
        wishlist.items.push({ productId });
        added = true;
    }

    await wishlist.save();

    return {
        added,
        message: added ? 'Added to wishlist!' : 'Removed from wishlist.',
        wishlistCount: wishlist.items.length,
    }
};


const removeFromWishlist = async (userId, productId) => {
    if (!productId || !isValidId(String(productId))) {
        throw { status: 400, message: 'Invalid product ID.' }
    }

    await Wishlist.updateOne(
        { userId },
        { $pull: { items: { productId } } }
    );

    const wishlist = await Wishlist.findOne({ userId }).select('items').lean();
    return {
        wishlistCount: wishlist ? wishlist.items.length : 0,
    };
}


const moveToCart = async (userId, productId, variantId, size) => {
    if (!size) {
        throw { status: 400, message: 'Please select a size before moving to cart.' };
    }

    await cartService.addToCart(userId, productId, variantId, size);

    const wishlist = await Wishlist.findOne({ userId }).select('items').lean();
    return {
        message: 'Moved to cart!',
        wishlistCount: wishlist ? wishlist.items.length : 0,
    };
};


module.exports = {
    getWishlist,
    getWishlistProductIds,
    toggleWishlist,
    removeFromWishlist,
    moveToCart,
}