const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const activity = require("./activity.service");

const include = {
  badge: true,
  organizers: { include: { organizer: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true } } } },
  _count: { select: { participations: true } },
};

function shape(e, myParticipation) {
  const { organizers, _count, ...rest } = e;
  return {
    ...rest,
    organizers: organizers.map((o) => o.organizer),
    participantCount: _count.participations,
    myParticipation: myParticipation || null,
  };
}

async function list(user, q) {
  const where = {};
  if (q.status !== "ALL") where.status = q.status || "ACTIVE";
  if (user.role === "STUDENT") where.status = "ACTIVE";
  if (q.category) where.category = q.category;
  if (q.search) where.OR = [{ title: { contains: q.search, mode: "insensitive" } }, { description: { contains: q.search, mode: "insensitive" } }];
  if (user.role === "ORGANIZER" && q.mine !== "false") where.organizers = { some: { organizerId: user.id } };

  const [events, total] = await Promise.all([
    prisma.event.findMany({ where, include, orderBy: { startDate: "desc" }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
    prisma.event.count({ where }),
  ]);

  let mine = new Map();
  if (user.role === "STUDENT") {
    const ps = await prisma.participation.findMany({
      where: { studentId: user.id, eventId: { in: events.map((e) => e.id) } },
      select: { id: true, eventId: true, status: true, rewardStatus: true, verificationNotes: true },
    });
    mine = new Map(ps.map((p) => [p.eventId, p]));
  }
  return { items: events.map((e) => shape(e, mine.get(e.id))), total, page: q.page, pageSize: q.pageSize };
}

async function get(user, id) {
  const e = await prisma.event.findUnique({ where: { id }, include });
  if (!e) throw ApiError.notFound("Event not found");
  if (user.role === "STUDENT" && e.status !== "ACTIVE") throw ApiError.notFound("Event not found");
  let my = null;
  if (user.role === "STUDENT") my = await prisma.participation.findUnique({ where: { studentId_eventId: { studentId: user.id, eventId: id } } });
  const stats = await prisma.participation.groupBy({ by: ["status"], where: { eventId: id }, _count: true });
  return { ...shape(e, my), stats: Object.fromEntries(stats.map((s) => [s.status, s._count])) };
}

async function validateRefs({ badgeId, organizerIds }) {
  if (badgeId) {
    const b = await prisma.badge.findUnique({ where: { id: badgeId } });
    if (!b) throw ApiError.badRequest("Selected badge does not exist");
  }
  if (organizerIds?.length) {
    const count = await prisma.user.count({ where: { id: { in: organizerIds }, role: "ORGANIZER" } });
    if (count !== new Set(organizerIds).size) throw ApiError.badRequest("One or more selected organizers are invalid");
  }
}

async function create(admin, data) {
  const { organizerIds = [], ...fields } = data;
  await validateRefs(data);
  const e = await prisma.event.create({
    data: { ...fields, createdById: admin.id, organizers: { create: [...new Set(organizerIds)].map((organizerId) => ({ organizerId })) } },
    include,
  });
  await activity.log(admin.id, "EVENT_CREATED", `Event "${e.title}" created (${e.points} points)`);
  await Promise.all(organizerIds.map((oid) => activity.notify(oid, "New event assigned", `You were assigned to "${e.title}"`, "/organizer/events")));
  return shape(e);
}

async function update(admin, id, data) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("Event not found");
  const { organizerIds, ...fields } = data;
  await validateRefs(data);
  const start = fields.startDate || existing.startDate;
  const end = fields.endDate || existing.endDate;
  if (end < start) throw ApiError.badRequest("End date must be after the start date");
  const e = await prisma.$transaction(async (db) => {
    if (organizerIds) {
      await db.eventOrganizer.deleteMany({ where: { eventId: id } });
      await db.eventOrganizer.createMany({ data: [...new Set(organizerIds)].map((organizerId) => ({ eventId: id, organizerId })) });
    }
    return db.event.update({ where: { id }, data: fields, include });
  });
  await activity.log(admin.id, "EVENT_UPDATED", `Event "${e.title}" updated`);
  return shape(e);
}

async function setArchived(admin, id, archived) {
  const e = await prisma.event.update({ where: { id }, data: { status: archived ? "ARCHIVED" : "ACTIVE" }, include });
  await activity.log(admin.id, archived ? "EVENT_ARCHIVED" : "EVENT_RESTORED", `Event "${e.title}" ${archived ? "archived" : "restored"}`);
  return shape(e);
}

/** Events with participation history are archived instead of deleted to keep points traceable. */
async function remove(admin, id) {
  const e = await prisma.event.findUnique({ where: { id }, include: { _count: { select: { participations: true } } } });
  if (!e) throw ApiError.notFound("Event not found");
  if (e._count.participations > 0) {
    await setArchived(admin, id, true);
    return { archived: true, message: "Event has participations, so it was archived instead of deleted" };
  }
  await prisma.event.delete({ where: { id } });
  await activity.log(admin.id, "EVENT_DELETED", `Event "${e.title}" deleted`);
  return { deleted: true };
}

async function participants(user, id, search) {
  const where = { eventId: id };
  if (search) {
    where.student = {
      OR: [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { studentNumber: { contains: search, mode: "insensitive" } },
      ],
    };
  }
  return prisma.participation.findMany({
    where,
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true, studentNumber: true, department: true, avatarUrl: true } },
      verifiedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

module.exports = { list, get, create, update, setArchived, remove, participants };
