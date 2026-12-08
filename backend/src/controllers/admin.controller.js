const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const { publicUser } = require("../utils/serialize");
const stats = require("../services/stats.service");
const settings = require("../services/settings.service");
const activity = require("../services/activity.service");
const credentials = require("../services/credential.service");
const chain = require("../services/blockchain.service");
const { ok } = require("./_respond");

exports.overview = async (req, res) => ok(res, await stats.adminOverview());

exports.listStudents = async (req, res) => {
  const { page, pageSize, search, status } = req.validatedQuery;
  const where = { role: "STUDENT" };
  if (status) where.isActive = status === "active";
  if (search) {
    where.OR = ["firstName", "lastName", "email", "studentNumber", "department"].map((f) => ({ [f]: { contains: search, mode: "insensitive" } }));
  }
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { badges: true, participations: true, redemptions: true } } },
    }),
    prisma.user.count({ where }),
  ]);
  ok(res, { items: items.map(publicUser), total, page, pageSize });
};

exports.getStudent = async (req, res) => {
  const user = await prisma.user.findFirst({
    where: { id: req.params.id, role: "STUDENT" },
    include: {
      badges: { include: { badge: true }, orderBy: { awardedAt: "desc" } },
      participations: { include: { event: { select: { id: true, title: true, points: true, category: true, startDate: true } } }, orderBy: { createdAt: "desc" } },
      redemptions: { include: { reward: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      credentials: { where: { txHash: { not: null } }, orderBy: { issueDate: "desc" } },
    },
  });
  if (!user) throw ApiError.notFound("Student not found");
  let onChain = null;
  try {
    onChain = await chain.getStudentSummary(user.walletAddress);
  } catch { /* offline */ }
  ok(res, { ...publicUser(user), onChain });
};

exports.setUserStatus = async (req, res) => {
  if (req.params.id === req.user.id) throw ApiError.badRequest("You cannot deactivate your own account");
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw ApiError.notFound("User not found");
  if (target.role === "ADMIN") throw ApiError.forbidden("Admin accounts cannot be deactivated here");
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { isActive: req.body.isActive } });
  await activity.log(req.user.id, "USER_STATUS", `${user.firstName} ${user.lastName} was ${user.isActive ? "activated" : "deactivated"}`);
  ok(res, publicUser(user));
};

exports.awardBadge = async (req, res) => ok(res, await credentials.awardBadge(req.user, req.params.id, req.body.badgeId), 201);

exports.getSettings = async (req, res) => ok(res, await settings.getAll());
exports.updateSettings = async (req, res) => {
  const s = await settings.update(req.body);
  await activity.log(req.user.id, "SETTINGS_UPDATED", "System settings updated");
  ok(res, s);
};

exports.activity = async (req, res) => ok(res, await activity.recent(Math.min(Number(req.query.limit) || 30, 100)));
