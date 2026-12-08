const students = require("../services/student.service");
const participations = require("../services/participation.service");
const credentials = require("../services/credential.service");
const redemptions = require("../services/redemption.service");
const { ok } = require("./_respond");

exports.overview = async (req, res) => ok(res, await students.overview(req.user));
exports.achievements = async (req, res) => ok(res, await participations.mine(req.user));
exports.badges = async (req, res) => ok(res, await students.badges(req.user));
exports.credentials = async (req, res) => ok(res, await credentials.mine(req.user));
exports.pointsHistory = async (req, res) => ok(res, await students.pointsHistory(req.user));
exports.redemptions = async (req, res) => ok(res, await redemptions.mine(req.user));
