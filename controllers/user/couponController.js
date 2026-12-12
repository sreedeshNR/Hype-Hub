const couponService = require("../../services/user/couponService");

const getUserCouponsPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const coupons = await couponService.getAvailableCouponsForUser(userId, 0);

    res.status(200).render("user/coupons", {
      title: "Coupons",
      user: req.session.user,
      coupons,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getUserCouponsPage };
