const express = require("express");
const router = express.Router();
const checkoutController = require("../../controllers/user/checkoutController");
const { isLogin, checkBlocked } = require("../../middlewares/authMiddleware");

router.get("/checkout", isLogin, checkBlocked, checkoutController.getCheckoutPage);
router.post("/checkout/apply-coupon", isLogin, checkBlocked, checkoutController.applyCoupon);
router.post("/checkout/remove-coupon", isLogin, checkBlocked, checkoutController.removeCoupon);
router.post("/checkout/place-order", isLogin, checkBlocked, checkoutController.placeOrder);
router.post("/checkout/create-payment-order", isLogin, checkBlocked, checkoutController.createPaymentOrder);
router.post("/checkout/verify-payment", isLogin, checkBlocked, checkoutController.verifyPayment);
router.post("/checkout/payment-failure", isLogin, checkBlocked, checkoutController.recordPaymentFailure);

router.post("/payment/retry/:id", isLogin, checkBlocked, checkoutController.retryPayment);
router.get("/order-success/:id", isLogin, checkBlocked, checkoutController.getOrderSuccessPage);
router.get("/payment-success/:id", isLogin, checkBlocked, checkoutController.getPaymentSuccessPage);
router.get("/payment-failure/:id", isLogin, checkBlocked, checkoutController.getPaymentFailurePage);

module.exports = router;
