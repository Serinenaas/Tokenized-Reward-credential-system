/** Badges and rewards CRUD (admin). */
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const activity = require("./activity.service");

const badges = {
  list: () => prisma.badge.findMany({ include: { events: { select: { id: true, title: true } }, _count: { select: { studentBadges: true } } }, orderBy: { name: "asc" } }),
  async create(actor, data) {
    const b = await prisma.badge.create({ data });
    await activity.log(actor.id, "BADGE_CREATED", `Badge "${b.name}" created`);
    return b;
  },
  async update(actor, id, data) {
    const b = await prisma.badge.update({ where: { id }, data });
    await activity.log(actor.id, "BADGE_UPDATED", `Badge "${b.name}" updated`);
    return b;
  },
  async remove(actor, id) {
    const b = await prisma.badge.findUnique({ where: { id }, include: { _count: { select: { studentBadges: true } } } });
    if (!b) throw ApiError.notFound("Badge not found");
    if (b._count.studentBadges > 0) throw ApiError.conflict("This badge has already been earned by students and cannot be deleted");
    await prisma.badge.delete({ where: { id } });
    await activity.log(actor.id, "BADGE_DELETED", `Badge "${b.name}" deleted`);
  },
};

const rewards = {
  list: (includeInactive) =>
    prisma.reward.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: { _count: { select: { redemptions: { where: { status: "COMPLETED" } } } } },
      orderBy: { pointsCost: "asc" },
    }),
  async create(actor, data) {
    const r = await prisma.reward.create({ data });
    await activity.log(actor.id, "REWARD_CREATED", `Reward "${r.name}" created (${r.pointsCost} points)`);
    return r;
  },
  async update(actor, id, data) {
    const r = await prisma.reward.update({ where: { id }, data });
    await activity.log(actor.id, "REWARD_UPDATED", `Reward "${r.name}" updated`);
    return r;
  },
  /** Rewards that were redeemed are deactivated (kept for history) instead of deleted. */
  async remove(actor, id) {
    const r = await prisma.reward.findUnique({ where: { id }, include: { _count: { select: { redemptions: true } } } });
    if (!r) throw ApiError.notFound("Reward not found");
    if (r._count.redemptions > 0) {
      await prisma.reward.update({ where: { id }, data: { isActive: false } });
      await activity.log(actor.id, "REWARD_DEACTIVATED", `Reward "${r.name}" deactivated`);
      return { deactivated: true, message: "Reward has redemptions, so it was deactivated instead of deleted" };
    }
    await prisma.reward.delete({ where: { id } });
    await activity.log(actor.id, "REWARD_DELETED", `Reward "${r.name}" deleted`);
    return { deleted: true };
  },
};

module.exports = { badges, rewards };
