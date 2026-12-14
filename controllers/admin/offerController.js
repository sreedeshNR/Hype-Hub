const Offer = require("../../models/Offer");
const Product = require("../../models/Product");
const Category = require("../../models/Category");
const referralService = require("../../services/user/referralService");
const { validateOffer } = require("../../utils/validate");

const isValidId = (id) => typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

const getOffersPage = async (req, res, next) => {
  try {
    const [offers, products, categories, referralStats] = await Promise.all([
      Offer.find({ isDeleted: false })
        .populate("productId", "productName")
        .populate("categoryId", "name")
        .sort({ createdAt: -1 })
        .lean(),
      Product.find({ isDeleted: false, isListed: true })
        .select("_id productName")
        .sort({ productName: 1 })
        .lean(),
      Category.find({ isDeleted: false, isActive: true })
        .select("_id name")
        .sort({ name: 1 })
        .lean(),
      referralService.getReferralStats(),
    ]);

    const success = req.session.adminSuccess || null;
    req.session.adminSuccess = null;
    const error = req.session.adminError || null;
    req.session.adminError = null;

    res.status(200).render("admin/offers", {
      title: "Offer Management",
      admin: req.session.admin,
      offers,
      products,
      categories,
      referralStats,
      errors: {},
      formData: {},
      success,
      error,
    });
  } catch (error) {
    next(error);
  }
};

const createOffer = async (req, res, next) => {
  try {
    const {
      title,
      offerType,
      productId,
      categoryId,
      discountPercentage,
      startDate,
      expiryDate,
    } = req.body;

    const errors = validateOffer({
      title,
      offerType,
      productId,
      categoryId,
      discountPercentage,
      startDate,
      expiryDate,
    });

    if (Object.keys(errors).length > 0) {
      const [offers, products, categories, referralStats] = await Promise.all([
        Offer.find({ isDeleted: false })
          .populate("productId", "productName")
          .populate("categoryId", "name")
          .sort({ createdAt: -1 })
          .lean(),
        Product.find({ isDeleted: false, isListed: true }).select("_id productName").lean(),
        Category.find({ isDeleted: false, isActive: true }).select("_id name").lean(),
        referralService.getReferralStats(),
      ]);

      return res.status(400).render("admin/offers", {
        title: "Offer Management",
        admin: req.session.admin,
        offers,
        products,
        categories,
        referralStats,
        errors,
        formData: req.body,
        success: null,
        error: null,
      });
    }

    await Offer.create({
      title: title.trim(),
      offerType,
      productId: offerType === "PRODUCT" ? productId : null,
      categoryId: offerType === "CATEGORY" ? categoryId : null,
      discountPercentage: Number(discountPercentage),
      startDate: new Date(startDate + "T00:00:00"),
      expiryDate: new Date(expiryDate + "T23:59:59"),
    });

    req.session.adminSuccess = `${offerType === "PRODUCT" ? "Product" : "Category"} offer "${title.trim()}" created successfully.`;
    req.session.save((err) => {
      if (err) return next(err);
      res.redirect("/admin/offers");
    });
  } catch (error) {
    next(error);
  }
};

const toggleOfferStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      req.session.adminError = "Invalid offer ID.";
      return req.session.save(() => res.redirect("/admin/offers"));
    }

    const offer = await Offer.findOne({ _id: id, isDeleted: false });
    if (!offer) {
      req.session.adminError = "Offer not found.";
      return req.session.save(() => res.redirect("/admin/offers"));
    }

    offer.isActive = !offer.isActive;
    await offer.save();

    req.session.adminSuccess = `Offer "${offer.title}" ${offer.isActive ? "activated" : "deactivated"}.`;
    req.session.save((err) => {
      if (err) return next(err);
      res.redirect("/admin/offers");
    });
  } catch (error) {
    next(error);
  }
};

const deleteOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      req.session.adminError = "Invalid offer ID.";
      return req.session.save(() => res.redirect("/admin/offers"));
    }

    const offer = await Offer.findByIdAndUpdate(
      id,
      { isDeleted: true, isActive: false },
      { new: true }
    );
    if (offer) {
      req.session.adminSuccess = `Offer "${offer.title}" deleted.`;
    }
    req.session.save((err) => {
      if (err) return next(err);
      res.redirect("/admin/offers");
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOffersPage,
  createOffer,
  toggleOfferStatus,
  deleteOffer,
};
