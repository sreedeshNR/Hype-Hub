const User = require("../models/User");

const isLogin = (req, res, next) => {
  if (req.session.user) return next();
  if (req.xhr || req.headers.accept?.includes('application/json') || req.is('json')) {
    return res.status(401).json({ success: false, redirect: '/login', message: 'Please log in to continue.' });
  }
  res.redirect("/login");
};

const isLogout = (req, res, next) => {
  if (!req.session.user) return next();
  res.redirect("/home");
};

const checkBlocked = async (req, res, next) => {
  try {
    if (!req.session.user) return next();

    const user = await User.findById(req.session.user._id);

    if (!user || user.isBlocked) {
      // Clear user session
      req.session.user = null;
      req.session.blockedMessage = "Your account has been blocked by admin. Contact support.";
      return req.session.save(() => {
        if (req.xhr || req.headers.accept?.includes('application/json') || req.is('json')) {
          return res.status(403).json({ success: false, redirect: '/login', message: 'Your account has been blocked by admin.' });
        }
        return res.redirect("/login");
      });
    }

    next();
  } catch (error) {
    console.error("Check blocked error:", error);
    next();
  }
};

module.exports = { isLogin, isLogout, checkBlocked };