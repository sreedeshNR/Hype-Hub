const express = require("express");
const router = express.Router();
const inventoryController = require("../../controllers/admin/inventoryController");
const { isAdminLogin } = require("../../middlewares/adminMiddleware");

router.get("/admin/inventory", isAdminLogin, inventoryController.getInventory);
router.post("/admin/inventory/update-stock", isAdminLogin, inventoryController.updateStock);

module.exports = router;
