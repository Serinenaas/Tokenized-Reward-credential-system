const prisma = require("../config/prisma");
const chain = require("./blockchain.service");
const activity = require("./activity.service");

function monthKey(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
}

function lastMonths(n) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: monthKey(d), label: d.toLocaleString("en", { month: "short" }) });
  }
  return out;
}

async function adminOverview() {
  const since = new Date();
  since.setMonth(since.getMonth() - 5, 1);
  since.setHours(0, 0, 0, 0);

  const [students, organizers, events, verified, pending, redeemed, pointsAwardedDb, parts, txs, byCategory, topStudents, recent] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "ORGANIZER" } }),
    prisma.event.count(),
    prisma.participation.count({ where: { status: "VERIFIED" } }),
    prisma.participation.count({ where: { status: "PENDING" } }),
    prisma.redemption.count({ where: { status: "COMPLETED" } }),
    prisma.participation.aggregate({ where: { rewardStatus: "AWARDED" }, _sum: { pointsAwarded: true } }),
    prisma.participation.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, status: true } }),
    prisma.blockchainTransaction.findMany({ where: { createdAt: { gte: since }, status: "CONFIRMED", type: { in: ["AWARD", "REDEEM"] } }, select: { createdAt: true, type: true, points: true } }),
    prisma.participation.findMany({ where: { rewardStatus: "AWARDED" }, select: { event: { select: { category: true } } } }),
    prisma.user.findMany({ where: { role: "STUDENT" }, orderBy: { pointsBalance: "desc" }, take: 5, select: { id: true, firstName: true, lastName: true, pointsBalance: true, avatarUrl: true } }),
    activity.recent(10),
  ]);

  const months = lastMonths(6);
  const monthly = months.map((m) => ({ month: m.label, participations: 0, verified: 0, awarded: 0, redeemed: 0 }));
  const idx = Object.fromEntries(months.map((m, i) => [m.key, i]));
  for (const p of parts) {
    const i = idx[monthKey(p.createdAt)];
    if (i === undefined) continue;
    monthly[i].participations++;
    if (p.status === "VERIFIED") monthly[i].verified++;
  }
  for (const t of txs) {
    const i = idx[monthKey(t.createdAt)];
    if (i === undefined) continue;
    if (t.type === "AWARD") monthly[i].awarded += t.points || 0;
    else monthly[i].redeemed += t.points || 0;
  }
  const cat = {};
  for (const p of byCategory) cat[p.event.category] = (cat[p.event.category] || 0) + 1;

  let onChain = null;
  try {
    const s = await chain.getStatus();
    onChain = s.onChain || null;
  } catch { /* chain offline */ }

  return {
    totals: {
      students,
      organizers,
      events,
      verifiedParticipations: verified,
      pendingParticipations: pending,
      pointsDistributed: onChain ? onChain.totalPointsAwarded : pointsAwardedDb._sum.pointsAwarded || 0,
      pointsRedeemed: onChain ? onChain.totalPointsRedeemed : null,
      rewardsRedeemed: redeemed,
    },
    onChainTotals: Boolean(onChain),
    monthly,
    categories: Object.entries(cat).map(([category, count]) => ({ category, count })),
    topStudents,
    recentActivity: recent,
  };
}

async function organizerOverview(user) {
  const eventWhere = { organizers: { some: { organizerId: user.id } } };
  const [events, participants, pending, recentVerified] = await Promise.all([
    prisma.event.findMany({
      where: eventWhere,
      include: { badge: true, _count: { select: { participations: true } } },
      orderBy: { startDate: "asc" },
    }),
    prisma.participation.count({ where: { event: eventWhere } }),
    prisma.participation.count({ where: { event: eventWhere, status: "PENDING" } }),
    prisma.participation.findMany({
      where: { event: eventWhere, status: "VERIFIED" },
      include: { student: { select: { firstName: true, lastName: true, studentNumber: true, avatarUrl: true } }, event: { select: { title: true, points: true } } },
      orderBy: { verifiedAt: "desc" },
      take: 6,
    }),
  ]);
  const statusCounts = await prisma.participation.groupBy({ by: ["eventId", "status"], where: { event: eventWhere }, _count: true });
  const perEvent = events.map((e) => {
    const row = { event: e.title.length > 18 ? `${e.title.slice(0, 18)}…` : e.title, PENDING: 0, VERIFIED: 0, REJECTED: 0 };
    for (const s of statusCounts) if (s.eventId === e.id) row[s.status] = s._count;
    return row;
  });
  return {
    totals: { events: events.length, participants, pending, verified: perEvent.reduce((a, r) => a + r.VERIFIED, 0) },
    events,
    perEvent,
    recentVerified,
    onChainAuthorized: user.onChainAuthorized,
    canVerify: user.canVerify,
  };
}

module.exports = { adminOverview, organizerOverview };
