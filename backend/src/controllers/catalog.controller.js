const { badges, rewards } = require("../services/catalog.service");
const { ok } = require("./_respond");

exports.listBadges = async (req, res) => ok(res, await badges.list());
exports.createBadge = async (req, res) => ok(res, await badges.create(req.user, req.body), 201);
exports.updateBadge = async (req, res) => ok(res, await badges.update(req.user, req.params.id, req.body));
exports.deleteBadge = async (req, res) => {
  await badges.remove(req.user, req.params.id);
  ok(res, { deleted: true });
};

exports.listRewards = async (req, res) => ok(res, await rewards.list(req.user.role === "ADMIN" && req.query.all === "true"));
exports.createReward = async (req, res) => ok(res, await rewards.create(req.user, req.body), 201);
exports.updateReward = async (req, res) => ok(res, await rewards.update(req.user, req.params.id, req.body));
exports.deleteReward = async (req, res) => ok(res, await rewards.remove(req.user, req.params.id));
