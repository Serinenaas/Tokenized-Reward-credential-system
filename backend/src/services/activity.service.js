const prisma = require("../config/prisma");

async function log(actorId, action, message) {
  try {
    await prisma.activityLog.create({ data: { actorId: actorId || null, action, message } });
  } catch (e) {
    console.warn("Activity log failed:", e.message);
  }
}

async function notify(userId, title, message, link) {
  try {
    await prisma.notification.create({ data: { userId, title, message, link: link || null } });
  } catch (e) {
    console.warn("Notification failed:", e.message);
  }
}

async function recent(limit = 15) {
  return prisma.activityLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { actor: { select: { id: true, firstName: true, lastName: true, role: true } } },
  });
}

module.exports = { log, notify, recent };
