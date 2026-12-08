const events = require("../services/event.service");
const participations = require("../services/participation.service");
const { ok } = require("./_respond");

exports.list = async (req, res) => ok(res, await events.list(req.user, req.validatedQuery));
exports.get = async (req, res) => ok(res, await events.get(req.user, req.params.id));
exports.create = async (req, res) => ok(res, await events.create(req.user, req.body), 201);
exports.update = async (req, res) => ok(res, await events.update(req.user, req.params.id, req.body));
exports.archive = async (req, res) => ok(res, await events.setArchived(req.user, req.params.id, true));
exports.restore = async (req, res) => ok(res, await events.setArchived(req.user, req.params.id, false));
exports.remove = async (req, res) => ok(res, await events.remove(req.user, req.params.id));
exports.participants = async (req, res) => {
  await participations.assertCanManageEvent(req.user, req.params.id);
  ok(res, await events.participants(req.user, req.params.id, req.query.search));
};
