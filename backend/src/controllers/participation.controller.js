const participations = require("../services/participation.service");
const { ok } = require("./_respond");

exports.request = async (req, res) => ok(res, await participations.request(req.user, req.body), 201);
exports.cancel = async (req, res) => {
  await participations.cancel(req.user, req.params.id);
  ok(res, { message: "Request cancelled" });
};
exports.mine = async (req, res) => ok(res, await participations.mine(req.user));
exports.list = async (req, res) => ok(res, await participations.list(req.user, req.validatedQuery));
exports.approve = async (req, res) => ok(res, await participations.approve(req.user, req.params.id, req.body));
exports.reject = async (req, res) => ok(res, await participations.reject(req.user, req.params.id, req.body));
exports.processReward = async (req, res) => ok(res, await participations.processRewardFor(req.user, req.params.id));
