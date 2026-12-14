const walletService = require("../../services/user/walletService");
const referralService = require("../../services/user/referralService");

const getWalletPage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const [walletData, userDoc] = await Promise.all([
      walletService.getWalletDetails(userId),
      referralService.ensureUserReferralFields(userId),
    ]);

    const success = req.session.success || null;
    req.session.success = null;

    const baseUrl = `${req.protocol}://${req.get("host")}`;

    res.status(200).render("user/wallet", {
      title: "Wallet",
      user: req.session.user,
      balance: walletData.balance,
      transactions: walletData.transactions,
      referralCode: userDoc ? userDoc.referralCode : "",
      referralLink:
        userDoc && userDoc.referralToken
          ? `${baseUrl}/register?ref=${userDoc.referralToken}`
          : "",
      success,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getWalletPage };
