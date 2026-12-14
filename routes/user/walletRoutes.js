const express = require("express");
const router = express.Router();
const walletController = require("../../controllers/user/walletController");
const { isLogin, checkBlocked } = require("../../middlewares/authMiddleware");

router.get("/wallet", isLogin, checkBlocked, walletController.getWalletPage);

module.exports = router;
