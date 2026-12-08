const express = require("express");
const router = express.Router();
const adminOrderController = require("../../controllers/admin/orderController");
const { isAdminLogin } = require("../../middlewares/adminMiddleware");

router.get("/admin/orders", isAdminLogin, adminOrderController.getOrders);
router.get("/admin/orders/returns", isAdminLogin, adminOrderController.getReturnRequests);
router.post("/admin/orders/:id/returns/:itemId", isAdminLogin, adminOrderController.handleReturnRequest);
router.get("/admin/orders/:id", isAdminLogin, adminOrderController.getOrderDetails);
router.post("/admin/orders/:id/status", isAdminLogin, adminOrderController.updateOrderStatus);

module.exports = router;
