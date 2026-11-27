const cartService = require('../../services/user/cartService');

const getCartPage = async (req, res, next) => {
    try {
        const userId = req.session.user._id; 
        const cartData = await cartService.getCart(userId);

        res.render('user/cart', {
            title: 'Your Cart - HypeHub',
            user: req.session.user,
            cart: cartData.items,
            cartTotal: cartData.cartTotal
        });
    } catch (error) {
        next(error);
    }
};

const addToCart = async (req, res, next) => {
    try {
        const userId = req.session.user._id;
        const { productId, variantId, selectedSize } = req.body;

        await cartService.addToCart(userId, productId, variantId, selectedSize);
        
        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json');
        if (isAjax) {
            return res.status(200).json({ 
                success: true, 
                message: 'Product added to cart!' 
            });
        }

        req.flash('success', 'Product added to cart!');
        res.redirect('back');
    } catch (error) {
        const errorMsg = error.message || 'Could not add to cart.';
        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json');
        if (isAjax) {
            return res.status(error.status || 400).json({ 
                success: false, 
                message: errorMsg 
            });
        }

        req.flash('error', errorMsg);
        res.redirect('back');
    }
};

const updateQuantity = async (req, res) => {
    try {
        const userId = req.session.user._id;
        const { itemId, action } = req.body; 

        const data = await cartService.updateQuantity(userId, itemId, action);
        res.status(200).json({ 
            success: true, 
            message: "Quantity updated",
            ...data
        });
    } catch (error) {
        res.status(error.status || 400).json({ 
            success: false, 
            message: error.message || "Failed to update quantity." 
        });
    }
};

const removeItem = async (req, res, next) => {
    try {
        const userId = req.session.user._id;
        const itemId = req.params.itemId;

        await cartService.removeItem(userId, itemId);

        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json');
        if (isAjax) {
            const updatedCart = await cartService.getCart(userId);
            return res.status(200).json({
                success: true,
                message: "Item removed from cart",
                cartTotal: updatedCart.cartTotal,
                cartCount: updatedCart.items.length
            });
        }

        res.redirect('/cart');
    } catch (error) {
        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json');
        if (isAjax) {
            return res.status(error.status || 400).json({ success: false, message: error.message });
        }
        next(error);
    }
};

module.exports = {
    getCartPage,
    addToCart,
    updateQuantity,
    removeItem
};