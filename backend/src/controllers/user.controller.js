const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const { publicUser } = require("../utils/serialize");
const chain = require("../services/blockchain.service");
const { ok } = require("./_respond");

exports.updateProfile = async (req, res) => {
  const user = await prisma.user.update({ where: { id: req.user.id }, data: req.body });
  ok(res, publicUser(user));
};

exports.uploadAvatar = async (req, res) => {
  if (!req.file) throw ApiError.badRequest("No image uploaded");
  const user = await prisma.user.update({ where: { id: req.user.id }, data: { avatarUrl: `/uploads/${req.file.filename}` } });
  ok(res, publicUser(user));
};

exports.notifications = async (req, res) => {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.notification.count({ where: { userId: req.user.id, read: false } }),
  ]);
  ok(res, { items, unread });
};

exports.markNotificationsRead = async (req, res) => {
  const where = { userId: req.user.id };
  if (req.body?.id) where.id = req.body.id;
  await prisma.notification.updateMany({ where, data: { read: true } });
  ok(res, { message: "Marked as read" });
};

exports.wallet = async (req, res) => {
  const u = req.user;
  const data = { address: u.walletAddress, cachedBalance: u.pointsBalance, onChain: null, ethBalance: null };
  try {
    data.onChain = await chain.getStudentSummary(u.walletAddress);
    data.ethBalance = (await chain.getProvider().getBalance(u.walletAddress)).toString();
    if (u.role !== "STUDENT") data.authorized = await chain.isOrganizerAuthorized(u.walletAddress);
  } catch (e) {
    data.error = "Blockchain unavailable";
  }
  ok(res, data);
};

exports.upload = async (req, res) => {
  if (!req.file) throw ApiError.badRequest("No image uploaded");
  ok(res, { url: `/uploads/${req.file.filename}` }, 201);
};
