const Coupon = require("../../models/Coupon");
const Order = require("../../models/Order");

const isNewUser = async (userId) => {
  const priorOrderCount = await Order.countDocuments({
    userId,
    orderStatus: { $nin: ["Failed", "Pending"] },
  });
  return priorOrderCount === 0;
};

const calculateCouponDiscount = (coupon, subtotal) => {
  if (!coupon || subtotal <= 0) return 0;

  let discount = 0;
  if (coupon.discountType === "PERCENTAGE") {
    discount = Math.round((subtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount && coupon.maxDiscount > 0) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = coupon.discountValue;
  }

  return Math.max(0, Math.min(Math.round(discount), subtotal));
};

const validateCouponForUser = async (rawCode, userId, subtotal) => {
  const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  if (!code) {
    throw { status: 400, message: "Please enter a coupon code." };
  }

  const coupon = await Coupon.findOne({ code, isDeleted: false }).lean();
  if (!coupon || !coupon.isActive) {
    throw { status: 404, message: "Invalid or inactive coupon code." };
  }

  const now = new Date();
  if (new Date(coupon.expiryDate) < now) {
    throw { status: 400, message: "This coupon code has expired." };
  }

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw { status: 400, message: "This coupon usage limit has been reached." };
  }

  const userEntry = (coupon.usedBy || []).find(
    (u) => String(u.userId) === String(userId)
  );
  if (userEntry && userEntry.count >= 1) {
    throw { status: 400, message: "You have already used this coupon code." };
  }

  if (coupon.newUserOnly) {
    const eligibleNewUser = await isNewUser(userId);
    if (!eligibleNewUser) {
      throw {
        status: 400,
        message: "This coupon is valid for new users (first order) only.",
      };
    }
  }

  if (coupon.minPurchase > 0 && subtotal < coupon.minPurchase) {
    throw {
      status: 400,
      message: `Minimum order subtotal of ₹${coupon.minPurchase} required for ${coupon.code}.`,
    };
  }

  const discount = calculateCouponDiscount(coupon, subtotal);
  if (discount <= 0) {
    throw { status: 400, message: "Coupon cannot be applied to this order total." };
  }

  return { coupon, discount };
};

const getAvailableCouponsForUser = async (userId, subtotal = 0) => {
  const now = new Date();
  const [coupons, userIsNew] = await Promise.all([
    Coupon.find({
      isDeleted: false,
      isActive: true,
      expiryDate: { $gte: now },
    })
      .sort({ createdAt: -1 })
      .lean(),
    isNewUser(userId),
  ]);

  return coupons
    .filter((c) => {
      if (c.newUserOnly && !userIsNew) return false;
      if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) return false;
      const used = (c.usedBy || []).find((u) => String(u.userId) === String(userId));
      return !(used && used.count >= 1);
    })
    .map((c) => ({
      ...c,
      isEligible: !c.minPurchase || subtotal >= c.minPurchase,
      estimatedDiscount: calculateCouponDiscount(c, subtotal),
    }));
};

const markCouponUsed = async (rawCode, userId) => {
  const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  if (!code) return;

  const coupon = await Coupon.findOne({ code, isDeleted: false });
  if (!coupon) return;

  coupon.usedCount += 1;
  const existing = coupon.usedBy.find((u) => String(u.userId) === String(userId));
  if (existing) {
    existing.count += 1;
  } else {
    coupon.usedBy.push({ userId, count: 1 });
  }
  await coupon.save();
};

module.exports = {
  isNewUser,
  calculateCouponDiscount,
  validateCouponForUser,
  getAvailableCouponsForUser,
  markCouponUsed,
};
