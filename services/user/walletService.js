const Wallet = require("../../models/Wallet");

const getOrCreateWallet = async (userId) => {
  let wallet = await Wallet.findOne({ userId });
  if (!wallet) {
    wallet = await Wallet.create({ userId, balance: 0, transactions: [] });
  }
  return wallet;
};

const getWalletDetails = async (userId) => {
  const wallet = await Wallet.findOne({ userId }).lean();
  if (!wallet) {
    return { balance: 0, transactions: [] };
  }

  const transactions = [...(wallet.transactions || [])].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  return {
    balance: wallet.balance || 0,
    transactions,
  };
};

const creditWallet = async ({ userId, amount, reason, orderId = "" }) => {
  const safeAmount = Math.round(Number(amount) || 0);
  if (safeAmount <= 0) {
    return null;
  }

  return await Wallet.findOneAndUpdate(
    { userId },
    {
      $inc: { balance: safeAmount },
      $push: {
        transactions: {
          type: "CREDIT",
          amount: safeAmount,
          reason: reason || "Wallet credit",
          orderId: orderId || "",
          createdAt: new Date(),
        },
      },
    },
    { upsert: true, new: true }
  );
};

const debitWallet = async ({ userId, amount, reason, orderId = "" }) => {
  const safeAmount = Math.round(Number(amount) || 0);
  if (safeAmount <= 0) {
    throw { status: 400, message: "Invalid wallet payment amount." };
  }

  const updated = await Wallet.findOneAndUpdate(
    { userId, balance: { $gte: safeAmount } },
    {
      $inc: { balance: -safeAmount },
      $push: {
        transactions: {
          type: "DEBIT",
          amount: safeAmount,
          reason: reason || "Order payment via Wallet",
          orderId: orderId || "",
          createdAt: new Date(),
        },
      },
    },
    { new: true }
  );

  if (!updated) {
    throw {
      status: 400,
      message: "Insufficient wallet balance to complete this payment.",
    };
  }

  return updated;
};

module.exports = {
  getOrCreateWallet,
  getWalletDetails,
  creditWallet,
  debitWallet,
};
