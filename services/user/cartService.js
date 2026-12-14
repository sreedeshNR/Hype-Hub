const Wishlist = require("../../models/Wishlist")
const Cart = require('../../models/Cart');
const Product = require('../../models/Product');
const Variant = require('../../models/Variant');
const offerService = require('./offerService');

const MAX_QTY_PER_ITEM = 5;

const getCart = async (userId) => {
    let cart = await Cart.findOne({ userId }).populate({
        path: 'items.productId',
        select: 'productName slug isListed isDeleted categoryId'
    }).lean();

    if (!cart) return { items: [], cartTotal: 0 };

    const offersMap = await offerService.getActiveOffersMap();
    let validItems = [];
    let cartTotal = 0;

    for (let item of cart.items) {
        if (!item.productId || !item.productId.isListed || item.productId.isDeleted) {
            item.isDisabled = true;
            item.errorMsg = "Product is currently unavailable";
        } else {
            const variant = await Variant.findById(item.variantId).lean();
            if (!variant) {
                item.isDisabled = true;
                item.errorMsg = "Product variant is unavailable";
            } else {
                const pricing = offerService.calculateBestOfferPricing({
                    regularPrice: variant.regularPrice,
                    salePrice: variant.salePrice,
                    productId: item.productId._id,
                    categoryId: item.productId.categoryId,
                    offersMap,
                });
                const activePrice = pricing.price;
                const sizeData = variant.sizes ? variant.sizes.find(s => s.size === item.size) : null;

                item.price = activePrice;
                item.appliedOffer = pricing.appliedOffer;
                item.image = (variant.images && variant.images.length > 0) ? variant.images[0] : null;
                item.color = variant.color;
                item.maxStock = sizeData ? sizeData.quantity : 0;

                if (!sizeData || sizeData.quantity < 1) {
                    item.isDisabled = true;
                    item.errorMsg = "Out of stock";
                } else if (sizeData.quantity < item.quantity) {
                    item.isDisabled = true;
                    item.errorMsg = `Only ${sizeData.quantity} left in stock`;
                } else {
                    item.isDisabled = false;
                    cartTotal += (activePrice * item.quantity);
                }
            }
        }
        validItems.push(item);
    }

    cart.items = validItems;
    cart.cartTotal = cartTotal;
    return cart;
};

const addToCart = async (userId, productId, variantId, size) => {
    const product = await Product.findById(productId).lean();
    if (!product || !product.isListed || product.isDeleted) {
        throw { status: 400, message: "This product is unavailable." };
    }

    const variant = await Variant.findById(variantId).lean();
    const sizeInfo = variant.sizes.find(s => s.size === Number(size));
    if (!sizeInfo || sizeInfo.quantity < 1) {
        throw { status: 400, message: "Selected size is out of stock." };
    }

    let cart = await Cart.findOne({ userId });
    if (!cart) {
        cart = new Cart({ userId, items: [] });
    }

    const existingItemIndex = cart.items.findIndex(
        item => item.productId.toString() === productId &&
            item.variantId.toString() === variantId &&
            item.size === Number(size)
    );

    if (existingItemIndex > -1) {
        let currentQty = cart.items[existingItemIndex].quantity;

        if (currentQty >= MAX_QTY_PER_ITEM) {
            throw { status: 400, message: `Maximum limit of ${MAX_QTY_PER_ITEM} reached for this item.` };
        }
        if (currentQty >= sizeInfo.quantity) {
            throw { status: 400, message: "Not enough stock available." };
        }

        cart.items[existingItemIndex].quantity += 1;
    } else {
        cart.items.push({ productId, variantId, size: Number(size), quantity: 1 });
    }

    await cart.save();

    await Wishlist.updateOne(
        { userId },
        { $pull: { items: { productId } } }
    );

    return true;
};

const updateQuantity = async (userId, itemId, action) => {
    const cart = await Cart.findOne({ userId });
    if (!cart) throw { status: 404, message: "Cart not found" };

    const item = cart.items.id(itemId);
    if (!item) throw { status: 404, message: "Item not found in cart" };

    const variant = await Variant.findById(item.variantId).lean();
    if (!variant) throw { status: 404, message: "Variant not found" };
    const sizeInfo = variant.sizes.find(s => s.size === item.size);
    const availableStock = sizeInfo ? sizeInfo.quantity : 0;

    if (action === 'increment') {
        if (item.quantity >= MAX_QTY_PER_ITEM) {
            throw { status: 400, message: `Maximum limit of ${MAX_QTY_PER_ITEM} reached for this item.` };
        }
        if (item.quantity >= availableStock) {
            throw { status: 400, message: "No more stock available for this size." };
        }
        item.quantity += 1;
    } else if (action === 'decrement') {
        if (item.quantity > 1) {
            item.quantity -= 1;
        } else {
            throw { status: 400, message: "Quantity cannot be less than 1." };
        }
    } else {
        throw { status: 400, message: "Invalid action." };
    }

    await cart.save();

    const fullCart = await getCart(userId);
    const updatedItem = fullCart.items.find(i => i._id.toString() === itemId);

    return {
        itemQuantity: updatedItem ? updatedItem.quantity : item.quantity,
        itemPrice: updatedItem ? updatedItem.price : 0,
        itemTotal: updatedItem ? ((updatedItem.price || 0) * updatedItem.quantity) : 0,
        maxStock: updatedItem ? (updatedItem.maxStock || availableStock) : availableStock,
        cartTotal: fullCart.cartTotal,
        totalItems: fullCart.items.reduce((sum, i) => sum + (i.quantity || 1), 0),
        cartCount: fullCart.items.length
    };
};

const removeItem = async (userId, itemId) => {
    const cart = await Cart.findOne({ userId });
    if (!cart) return false;

    cart.items = cart.items.filter(item => item._id.toString() !== itemId);
    await cart.save();
    return true;
};

module.exports = {
    getCart,
    addToCart,
    updateQuantity,
    removeItem
};