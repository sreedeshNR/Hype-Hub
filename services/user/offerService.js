const Offer = require("../../models/Offer");

const getActiveOffersMap = async () => {
  const now = new Date();
  const activeOffers = await Offer.find({
    isDeleted: false,
    isActive: true,
    startDate: { $lte: now },
    expiryDate: { $gte: now },
  }).lean();

  const productOffers = new Map();
  const categoryOffers = new Map();

  for (const offer of activeOffers) {
    if (offer.offerType === "PRODUCT" && offer.productId) {
      const key = String(offer.productId);
      const existing = productOffers.get(key);
      if (!existing || offer.discountPercentage > existing.discountPercentage) {
        productOffers.set(key, offer);
      }
    } else if (offer.offerType === "CATEGORY" && offer.categoryId) {
      const key = String(offer.categoryId);
      const existing = categoryOffers.get(key);
      if (!existing || offer.discountPercentage > existing.discountPercentage) {
        categoryOffers.set(key, offer);
      }
    }
  }

  return { productOffers, categoryOffers };
};

const calculateBestOfferPricing = ({
  regularPrice,
  salePrice,
  productId,
  categoryId,
  offersMap,
}) => {
  const reg = Number(regularPrice) || 0;
  const variantSale = salePrice && Number(salePrice) > 0 ? Number(salePrice) : reg;

  if (!offersMap) {
    return {
      price: variantSale,
      regularPrice: reg,
      appliedOffer: null,
    };
  }

  const rawCategoryId =
    categoryId && typeof categoryId === "object" && categoryId._id
      ? categoryId._id
      : categoryId;

  const productOffer = productId
    ? offersMap.productOffers.get(String(productId))
    : null;
  const categoryOffer = rawCategoryId
    ? offersMap.categoryOffers.get(String(rawCategoryId))
    : null;

  const prodPct = productOffer ? productOffer.discountPercentage : 0;
  const catPct = categoryOffer ? categoryOffer.discountPercentage : 0;

  let chosenOffer = null;
  if (prodPct > 0 || catPct > 0) {
    chosenOffer = prodPct >= catPct ? productOffer : categoryOffer;
  }

  if (!chosenOffer) {
    return {
      price: variantSale,
      regularPrice: reg,
      appliedOffer: null,
    };
  }

  const offerPrice = Math.max(
    1,
    Math.round(reg * (1 - chosenOffer.discountPercentage / 100))
  );

  if (offerPrice <= variantSale) {
    return {
      price: offerPrice,
      regularPrice: reg,
      appliedOffer: {
        title: chosenOffer.title,
        offerType: chosenOffer.offerType,
        discountPercentage: chosenOffer.discountPercentage,
      },
    };
  }

  return {
    price: variantSale,
    regularPrice: reg,
    appliedOffer: null,
  };
};

module.exports = {
  getActiveOffersMap,
  calculateBestOfferPricing,
};
