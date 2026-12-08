const wishlistService = require('../../services/user/wishlistService')

const getWishlistPage = async (req, res, next) => {
    try {
        const userId = req.session.user._id;
        const { items } = await wishlistService.getWishlist(userId);

        res.status(200).render('user/wishlist', {
            title: 'Wishlist',
            user: req.session.user,
            wishlistItems: items,
        })
    } catch (error) {
        next(error);
    }
}


const toggleWishlist = async (req, res) => {
    try {
        const userId = req.session.user._id;
        const { productId } = req.body;

        const result = await wishlistService.toggleWishlist(userId, productId);
        return res.status(200).json({
            success: true,
            ...result,
        })
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message || 'Could not update wishlist.'
        });
    }
};


const removeFromWishlist = async (req, res, next) => {
    try {
        const userId = req.session.user._id;
        const { productId } = req.params;

        const result = await wishlistService.removeFromWishlist(userId, productId)

        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json')

        if (isAjax) {
            return res.status(200).json({
                success: true,
                message: 'Removed from wishlist.',
                ...result,
            });
        }

        req.flash('success', 'Removed from wishlist.');
        return res.redirect('/wishlist')
    } catch (error) {
        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json');

        if (isAjax) {
            return res.status(error.status || 400).json({
                success: false,
                message: error.message || 'Could not remove item.',
            });
        }

        next(error);
    }
};


const moveToCart = async (req, res, next) => {
    try {
        const userId = req.session.user._id;
        const { productId, variantId, size } = req.body;

        const result = await wishlistService.moveToCart(userId, productId, variantId, size);

        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json');

        if (isAjax) {
            return res.status(200).json({
                success: true,
                ...result,
            });
        }

        req.flash('success', 'Item moved to cart!');
        return res.redirect('/wishlist');
    } catch (error) {
        const isAjax = req.xhr || req.headers.accept?.includes('application/json') || req.is('json');
        if (isAjax) {
            return res.status(error.status || 400).json({
                success: false,
                message: error.message || 'Could not move item to cart.',
            });
        }

        req.flash('error', error.message || 'Could not move item to cart.')

        return res.redirect('/wishlist')
    }
};

module.exports = {
    getWishlistPage,
    toggleWishlist,
    removeFromWishlist,
    moveToCart,
}