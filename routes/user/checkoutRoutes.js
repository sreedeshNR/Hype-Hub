const express = require("express");
const router = express.Router();
const checkoutController = require("../../controllers/user/checkoutController");
const { isLogin, checkBlocked } = require("../../middlewares/authMiddleware");

router.get("/checkout", isLogin, checkBlocked, checkoutController.getCheckoutPage);
router.post("/checkout/place-order", isLogin, checkBlocked, checkoutController.placeOrder);
router.get("/order-success/:id", isLogin, checkBlocked, checkoutController.getOrderSuccessPage);

module.exports = router;
