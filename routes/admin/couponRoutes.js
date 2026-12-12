const express = require("express");
const router = express.Router();
const couponController = require("../../controllers/admin/couponController");
const { isAdminLogin } = require("../../middlewares/adminMiddleware");

router.get("/admin/coupons", isAdminLogin, couponController.getCouponsPage);
router.post("/admin/coupons/add", isAdminLogin, couponController.createCoupon);
router.post("/admin/coupons/toggle/:id", isAdminLogin, couponController.toggleCouponStatus);
router.post("/admin/coupons/delete/:id", isAdminLogin, couponController.deleteCoupon);

module.exports = router;
