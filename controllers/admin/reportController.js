const reportService = require("../../services/admin/reportService");

const getSalesReportPage = async (req, res, next) => {
  try {
    const report = await reportService.getSalesReportData(req.query);

    res.status(200).render("admin/sales-report", {
      title: "Sales Report",
      admin: req.session.admin,
      report,
    });
  } catch (error) {
    next(error);
  }
};

const downloadSalesReportPdf = async (req, res, next) => {
  try {
    const report = await reportService.getSalesReportData(req.query);
    reportService.streamSalesReportPdf(report, res);
  } catch (error) {
    next(error);
  }
};

const downloadSalesReportExcel = async (req, res, next) => {
  try {
    const report = await reportService.getSalesReportData(req.query);
    await reportService.streamSalesReportExcel(report, res);
  } catch (error) {
    next(error);
  }
};

const downloadLedgerBook = async (req, res, next) => {
  try {
    await reportService.streamLedgerBookPdf(res);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSalesReportPage,
  downloadSalesReportPdf,
  downloadSalesReportExcel,
  downloadLedgerBook,
};
