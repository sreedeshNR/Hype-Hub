const express = require("express");
const router = express.Router();
const orderController = require("../../controllers/user/orderController");
const { isLogin, checkBlocked } = require("../../middlewares/authMiddleware");

router.get("/orders", isLogin, checkBlocked, orderController.getOrdersPage);
router.get("/orders/:id", isLogin, checkBlocked, orderController.getOrderDetailsPage);
router.post("/orders/:id/cancel", isLogin, checkBlocked, orderController.cancelOrder);
router.post("/orders/:id/items/:itemId/cancel", isLogin, checkBlocked, orderController.cancelOrderItem);
router.post("/orders/:id/return", isLogin, checkBlocked, orderController.returnOrder);
router.post("/orders/:id/items/:itemId/return", isLogin, checkBlocked, orderController.returnOrderItem);
router.get("/orders/:id/invoice", isLogin, checkBlocked, orderController.downloadInvoice);

module.exports = router;
