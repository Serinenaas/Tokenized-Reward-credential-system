const users = require("../services/user.service");
const { signToken } = require("../middleware/auth");
const { publicUser } = require("../utils/serialize");
const { ok } = require("./_respond");

exports.register = async (req, res) => {
  const user = await users.register(req.body);
  ok(res, { token: signToken(user), user: publicUser(user) }, 201);
};

exports.login = async (req, res) => {
  const user = await users.login(req.body.email, req.body.password);
  ok(res, { token: signToken(user), user: publicUser(user) });
};

exports.me = async (req, res) => ok(res, publicUser(req.user));

exports.changePassword = async (req, res) => {
  await users.changePassword(req.user, req.body.currentPassword, req.body.newPassword);
  ok(res, { message: "Password updated" });
};
