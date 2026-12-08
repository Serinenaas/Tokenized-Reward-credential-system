const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const { publicUser } = require("../utils/serialize");
const users = require("../services/user.service");
const stats = require("../services/stats.service");
const activity = require("../services/activity.service");
const { ok } = require("./_respond");

const include = { organizedEvents: { include: { event: { select: { id: true, title: true, status: true, startDate: true } } } } };

exports.list = async (req, res) => {
  const search = req.query.search;
  const where = { role: "ORGANIZER" };
  if (search) where.OR = ["firstName", "lastName", "email", "department"].map((f) => ({ [f]: { contains: search, mode: "insensitive" } }));
  const items = await prisma.user.findMany({ where, include: { ...include, _count: { select: { verifiedParticipations: true } } }, orderBy: { createdAt: "desc" } });
  ok(res, items.map(publicUser));
};

exports.create = async (req, res) => {
  const { eventIds, ...data } = req.body;
  const user = await users.createUser({ ...data, role: "ORGANIZER" }, req.user.id);
  if (eventIds.length) {
    await prisma.eventOrganizer.createMany({ data: eventIds.map((eventId) => ({ eventId, organizerId: user.id })), skipDuplicates: true });
  }
  const full = await prisma.user.findUnique({ where: { id: user.id }, include });
  ok(res, publicUser(full), 201);
};

exports.update = async (req, res) => {
  const target = await prisma.user.findFirst({ where: { id: req.params.id, role: "ORGANIZER" } });
  if (!target) throw ApiError.notFound("Organizer not found");
  const { onChainAuthorized, ...data } = req.body;
  if (onChainAuthorized !== undefined && onChainAuthorized !== target.onChainAuthorized) {
    await users.setOrganizerAuthorization(target, onChainAuthorized, req.user.id);
  }
  const user = await prisma.user.update({ where: { id: target.id }, data, include });
  await activity.log(req.user.id, "ORGANIZER_UPDATED", `Organizer ${user.firstName} ${user.lastName} updated`);
  ok(res, publicUser(user));
};

exports.assignEvents = async (req, res) => {
  const target = await prisma.user.findFirst({ where: { id: req.params.id, role: "ORGANIZER" } });
  if (!target) throw ApiError.notFound("Organizer not found");
  const { eventIds } = req.body;
  await prisma.$transaction([
    prisma.eventOrganizer.deleteMany({ where: { organizerId: target.id } }),
    prisma.eventOrganizer.createMany({ data: [...new Set(eventIds)].map((eventId) => ({ eventId, organizerId: target.id })) }),
  ]);
  await activity.notify(target.id, "Event assignments updated", `You are now assigned to ${eventIds.length} event(s).`, "/organizer/events");
  const user = await prisma.user.findUnique({ where: { id: target.id }, include });
  ok(res, publicUser(user));
};

exports.overview = async (req, res) => ok(res, await stats.organizerOverview(req.user));
