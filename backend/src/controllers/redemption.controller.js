const redemptions = require("../services/redemption.service");
const { ok } = require("./_respond");

exports.redeem = async (req, res) => ok(res, await redemptions.redeem(req.user, req.body.rewardId), 201);
exports.mine = async (req, res) => ok(res, await redemptions.mine(req.user));
const STATUSES = ["PENDING", "COMPLETED", "FAILED"];
exports.list = async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : undefined;
  ok(res, await redemptions.list({ ...req.validatedQuery, status }));
};
exports.fulfill = async (req, res) => ok(res, await redemptions.setFulfilled(req.user, req.params.id, req.body?.fulfilled !== false));
