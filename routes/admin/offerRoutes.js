const express = require("express");
const router = express.Router();
const offerController = require("../../controllers/admin/offerController");
const { isAdminLogin } = require("../../middlewares/adminMiddleware");

router.get("/admin/offers", isAdminLogin, offerController.getOffersPage);
router.post("/admin/offers/add", isAdminLogin, offerController.createOffer);
router.post("/admin/offers/toggle/:id", isAdminLogin, offerController.toggleOfferStatus);
router.post("/admin/offers/delete/:id", isAdminLogin, offerController.deleteOffer);

module.exports = router;
