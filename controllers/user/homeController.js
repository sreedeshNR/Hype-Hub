const productService = require("../../services/user/productService");
const wishlistService = require("../../services/user/wishlistService");

const getLandingPage = async (req, res, next) => {
  try {
    const [products, categories, wishlistIds] = await Promise.all([
      productService.getFeaturedProducts(6),
      productService.getHomeCategories(4),
      req.session.user
        ? wishlistService.getWishlistProductIds(req.session.user._id)
        : Promise.resolve([]),
    ]);

    res.status(200).render("user/landing", {
      title: "HypeHub - Authentic Sneakers & Streetwear",
      user: req.session.user || null,
      products,
      categories,
      wishlistIds,
    });
  } catch (error) {
    next(error);
  }
};

const getHomePage = async (req, res, next) => {
  try {
    const [products, categories, wishlistIds] = await Promise.all([
      productService.getFeaturedProducts(6),
      productService.getHomeCategories(4),
      req.session.user
        ? wishlistService.getWishlistProductIds(req.session.user._id)
        : Promise.resolve([]),
    ]);

    res.status(200).render("user/home", {
      title: "Home - HypeHub",
      user: req.session.user,
      products,
      categories,
      wishlistIds,
    });
  } catch (error) {
    next(error);
  }
};

const getAboutPage = (req, res) => {
  res.status(200).render("user/about", {
    title: "About Us - HypeHub",
    user: req.session.user || null,
  });
};

const getContactPage = (req, res) => {
  const contactSuccess = req.session.contactSuccess || null;
  req.session.contactSuccess = null;

  res.status(200).render("user/contact", {
    title: "Contact Us - HypeHub",
    user: req.session.user || null,
    errors: {},
    formData: {},
    success: contactSuccess,
  });
};

const postContactPage = (req, res, next) => {
  const fullName = (req.body.fullName || "").trim();
  const email = (req.body.email || "").trim();
  const subject = (req.body.subject || "").trim();
  const message = (req.body.message || "").trim();

  const errors = {};
  if (!fullName || fullName.length < 2) {
    errors.fullName = "Please enter your name (at least 2 characters).";
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Please enter a valid email address.";
  }
  if (!subject || subject.length < 3) {
    errors.subject = "Please enter a subject (at least 3 characters).";
  }
  if (!message || message.length < 10) {
    errors.message = "Please enter a message of at least 10 characters.";
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).render("user/contact", {
      title: "Contact Us - HypeHub",
      user: req.session.user || null,
      errors,
      formData: { fullName, email, subject, message },
      success: null,
    });
  }

  req.session.contactSuccess =
    "Thank you for reaching out! Our support team will reply within 24 hours.";
  req.session.save((err) => {
    if (err) return next(err);
    res.redirect("/contact");
  });
};

module.exports = {
  getLandingPage,
  getHomePage,
  getAboutPage,
  getContactPage,
  postContactPage,
};
