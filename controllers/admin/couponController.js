const Coupon = require("../../models/Coupon");
const { validateCoupon } = require("../../utils/validate");

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const getCouponsPage = async (req, res, next) => {
  try {
    const coupons = await Coupon.find({ isDeleted: false })
      .sort({ createdAt: -1 })
      .lean();

    const success = req.session.adminSuccess || null;
    req.session.adminSuccess = null;
    const error = req.session.adminError || null;
    req.session.adminError = null;

    res.status(200).render("admin/coupons", {
      title: "Coupon Management",
      admin: req.session.admin,
      coupons,
      errors: {},
      formData: {},
      success,
      error,
    });
  } catch (error) {
    next(error);
  }
};

const createCoupon = async (req, res, next) => {
  try {
    const {
      code,
      description,
      discountType,
      discountValue,
      maxDiscount,
      minPurchase,
      expiryDate,
      usageLimit,
      newUserOnly,
    } = req.body;

    const errors = validateCoupon({
      code,
      discountType,
      discountValue,
      maxDiscount,
      minPurchase,
      expiryDate,
      usageLimit,
    });

    const cleanCode = typeof code === "string" ? code.trim().toUpperCase() : "";

    if (Object.keys(errors).length === 0) {
      const existing = await Coupon.findOne({ code: cleanCode, isDeleted: false }).lean();
      if (existing) {
        errors.code = "A coupon with this code already exists.";
      }
    }

    if (Object.keys(errors).length > 0) {
      const coupons = await Coupon.find({ isDeleted: false }).sort({ createdAt: -1 }).lean();
      return res.status(400).render("admin/coupons", {
        title: "Coupon Management",
        admin: req.session.admin,
        coupons,
        errors,
        formData: req.body,
        success: null,
        error: null,
      });
    }

    await Coupon.create({
      code: cleanCode,
      description: (description || "").trim(),
      discountType,
      discountValue: Number(discountValue),
      maxDiscount: Number(maxDiscount || 0),
      minPurchase: Number(minPurchase || 0),
      expiryDate: new Date(expiryDate + "T23:59:59"),
      usageLimit: Number(usageLimit || 0),
      newUserOnly: newUserOnly === "true" || newUserOnly === "on" || newUserOnly === true,
    });

    req.session.adminSuccess = `Coupon ${cleanCode} created successfully.`;
    req.session.save((err) => {
      if (err) return next(err);
      res.redirect("/admin/coupons");
    });
  } catch (error) {
    next(error);
  }
};

const toggleCouponStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      req.session.adminError = "Invalid coupon ID.";
      return req.session.save(() => res.redirect("/admin/coupons"));
    }

    const coupon = await Coupon.findOne({ _id: id, isDeleted: false });
    if (!coupon) {
      req.session.adminError = "Coupon not found.";
      return req.session.save(() => res.redirect("/admin/coupons"));
    }

    coupon.isActive = !coupon.isActive;
    await coupon.save();

    req.session.adminSuccess = `Coupon ${coupon.code} ${coupon.isActive ? "activated" : "deactivated"}.`;
    req.session.save((err) => {
      if (err) return next(err);
      res.redirect("/admin/coupons");
    });
  } catch (error) {
    next(error);
  }
};

const deleteCoupon = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      req.session.adminError = "Invalid coupon ID.";
      return req.session.save(() => res.redirect("/admin/coupons"));
    }

    const coupon = await Coupon.findOne({ _id: id, isDeleted: false });
    if (coupon) {
      const originalCode = coupon.code;
      coupon.code = `${originalCode}_DEL_${Date.now()}`;
      coupon.isDeleted = true;
      coupon.isActive = false;
      await coupon.save();
      req.session.adminSuccess = `Coupon ${originalCode} deleted.`;
    }
    req.session.save((err) => {
      if (err) return next(err);
      res.redirect("/admin/coupons");
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCouponsPage,
  createCoupon,
  toggleCouponStatus,
  deleteCoupon,
};
