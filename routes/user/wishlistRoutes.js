const express = require('express')
const router = express.Router();
const wishlistController = require('../../controllers/user/wishlistController')
const { isLogin, checkBlocked } = require('../../middlewares/authMiddleware')


router.get('/wishlist', isLogin, checkBlocked, wishlistController.getWishlistPage)
router.post('/wishlist/toggle', isLogin, checkBlocked, wishlistController.toggleWishlist)
router.post('/wishlist/remove/:productId', isLogin, checkBlocked, wishlistController.removeFromWishlist)
router.post('/wishlist/move-to-cart', isLogin, checkBlocked, wishlistController.moveToCart)

module.exports = router;