const express = require("express");
const router = express.Router();
const { isLogin, checkBlocked } = require("../../middlewares/authMiddleware");
const homeController = require("../../controllers/user/homeController");

// Home page - login needed
router.get("/home", isLogin, checkBlocked, homeController.getHomePage);

// Public information pages
router.get("/about", homeController.getAboutPage);
router.get("/contact", homeController.getContactPage);
router.post("/contact", homeController.postContactPage);

module.exports = router;
