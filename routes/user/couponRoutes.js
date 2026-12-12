const express = require("express");
const router = express.Router();
const couponController = require("../../controllers/user/couponController");
const { isLogin, checkBlocked } = require("../../middlewares/authMiddleware");

router.get("/coupons", isLogin, checkBlocked, couponController.getUserCouponsPage);

module.exports = router;
