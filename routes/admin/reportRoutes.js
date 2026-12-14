const express = require("express");
const router = express.Router();
const reportController = require("../../controllers/admin/reportController");
const { isAdminLogin } = require("../../middlewares/adminMiddleware");

router.get("/admin/sales-report", isAdminLogin, reportController.getSalesReportPage);
router.get("/admin/sales-report/download/pdf", isAdminLogin, reportController.downloadSalesReportPdf);
router.get("/admin/sales-report/download/excel", isAdminLogin, reportController.downloadSalesReportExcel);
router.get("/admin/ledger/download", isAdminLogin, reportController.downloadLedgerBook);

module.exports = router;
