const express = require("express")
const session = require("express-session");
const passport = require("passport");
const cookieParser = require("cookie-parser");
require("../config/passport");
const flash = require("connect-flash")

const setupMiddleware = (app) => {
  // Basic
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(express.static(require("path").join(__dirname, "../public")));

  // No cache
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    next();
  });

  // Separate isolated sessions for User (/) and Admin (/admin)
  const isAdminRequest = (req) =>
    req.path === "/admin" || req.path.startsWith("/admin/");

  const userSession = session({
    name: "user_session",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 2,
    },
  });

  const adminSession = session({
    name: "admin_session",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      path: "/admin",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 2,
    },
  });

  app.use((req, res, next) => {
    if (isAdminRequest(req)) {
      return adminSession(req, res, next);
    }
    return userSession(req, res, next);
  });

  app.use(flash());

  app.use((req, res, next) => {
    const flashSuccess = req.flash('success');
    const flashError = req.flash('error');
    res.locals.success = flashSuccess.length > 0 ? (flashSuccess.length === 1 ? flashSuccess[0] : flashSuccess) : null;
    res.locals.error = flashError.length > 0 ? (flashError.length === 1 ? flashError[0] : flashError) : null;
    next();
  });

  // Passport (user routes only so OAuth session regeneration cannot touch admin_session)
  const passportInit = passport.initialize();
  const passportSess = passport.session();

  app.use((req, res, next) => {
    if (isAdminRequest(req)) return next();
    passportInit(req, res, (err) => {
      if (err) return next(err);
      passportSess(req, res, next);
    });
  });

  // Passport blocked message
  app.use((req, res, next) => {
    if (req.session && req.session.messages && req.session.messages.length > 0) {
      const message = req.session.messages[0];
      if (message === "blocked") {
        req.session.blockedMessage = "Your account has been blocked. Contact support.";
      }
      req.session.messages = [];
    }
    next();
  });

  // Global locals
  app.use((req, res, next) => {
    res.locals.user = (req.session && req.session.user) || null;
    res.locals.currentPath = req.path || "/";
    next();
  });
};

module.exports = setupMiddleware;