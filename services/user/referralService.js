const crypto = require("crypto");
const User = require("../../models/User");
const walletService = require("./walletService");

const REFERRER_REWARD = 200;
const REFEREE_REWARD = 100;

const generateReferralCode = (fullName = "USER") => {
  const prefix =
    String(fullName)
      .replace(/[^a-zA-Z]/g, "")
      .toUpperCase()
      .slice(0, 4) || "HYPE";
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}${rand}`;
};

const generateReferralToken = () => crypto.randomBytes(16).toString("hex");

const ensureUserReferralFields = async (userDocOrId) => {
  const user =
    typeof userDocOrId === "object" && userDocOrId && userDocOrId._id
      ? await User.findById(userDocOrId._id)
      : await User.findById(userDocOrId);

  if (!user) return null;

  let changed = false;
  if (!user.referralCode) {
    user.referralCode = generateReferralCode(user.fullName);
    changed = true;
  }
  if (!user.referralToken) {
    user.referralToken = generateReferralToken();
    changed = true;
  }

  if (changed) {
    await user.save();
  }

  return user;
};

const findReferrerByCodeOrToken = async (rawInput) => {
  const clean = typeof rawInput === "string" ? rawInput.trim() : "";
  if (!clean) return null;

  return await User.findOne({
    isVerified: true,
    isBlocked: false,
    $or: [{ referralToken: clean }, { referralCode: clean.toUpperCase() }],
  }).lean();
};

const processReferralReward = async (newUserId) => {
  const user = await User.findById(newUserId);
  if (!user || !user.referredBy || user.referralRewarded) {
    return false;
  }

  if (String(user.referredBy) === String(user._id)) {
    return false;
  }

  const claimed = await User.findOneAndUpdate(
    { _id: user._id, referralRewarded: false },
    { $set: { referralRewarded: true } },
    { new: true }
  );

  if (!claimed) return false;

  await Promise.all([
    walletService.creditWallet({
      userId: user.referredBy,
      amount: REFERRER_REWARD,
      reason: `Referral reward for inviting ${user.fullName}`,
    }),
    walletService.creditWallet({
      userId: user._id,
      amount: REFEREE_REWARD,
      reason: "Welcome bonus for signing up via referral",
    }),
  ]);

  return true;
};

const getReferralStats = async () => {
  const totalReferrals = await User.countDocuments({
    referredBy: { $ne: null },
    referralRewarded: true,
  });

  const referredUsers = await User.find({
    referredBy: { $ne: null },
    referralRewarded: true,
  })
    .populate("referredBy", "fullName email referralCode")
    .sort({ updatedAt: -1 })
    .limit(10)
    .lean();

  return {
    totalReferrals,
    referrerReward: REFERRER_REWARD,
    refereeReward: REFEREE_REWARD,
    totalRewardsIssued: totalReferrals * (REFERRER_REWARD + REFEREE_REWARD),
    recentReferrals: referredUsers,
  };
};

module.exports = {
  REFERRER_REWARD,
  REFEREE_REWARD,
  generateReferralCode,
  generateReferralToken,
  ensureUserReferralFields,
  findReferrerByCodeOrToken,
  processReferralReward,
  getReferralStats,
};
