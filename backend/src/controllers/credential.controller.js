const credentials = require("../services/credential.service");
const { ok } = require("./_respond");

exports.verify = async (req, res) => ok(res, await credentials.verify(req.params.credentialId));
exports.list = async (req, res) => ok(res, await credentials.listAll(req.validatedQuery));
exports.revoke = async (req, res) => ok(res, await credentials.revoke(req.user, req.params.id, req.body.reason));
