const prisma = require("../config/prisma");
const chain = require("./blockchain.service");

/** Student dashboard data. Balance is read from the smart contract. */
async function overview(student) {
  let onChain = null;
  let chainError = null;
  try {
    onChain = await chain.getStudentSummary(student.walletAddress);
    if (onChain.balance !== student.pointsBalance) await prisma.user.update({ where: { id: student.id }, data: { pointsBalance: onChain.balance } });
  } catch (e) {
    chainError = "Blockchain unavailable — showing the last known balance";
  }
  const balance = onChain ? onChain.balance : student.pointsBalance;

  const [badges, achievements, redeemed, rewards, recentTx, participations, totalBadges] = await Promise.all([
    prisma.studentBadge.count({ where: { studentId: student.id } }),
    prisma.participation.count({ where: { studentId: student.id, rewardStatus: "AWARDED" } }),
    prisma.redemption.count({ where: { studentId: student.id, status: "COMPLETED" } }),
    prisma.reward.findMany({ where: { isActive: true }, orderBy: { pointsCost: "asc" } }),
    prisma.blockchainTransaction.findMany({
      where: { studentId: student.id, type: { in: ["AWARD", "REDEEM", "ACHIEVEMENT"] } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.participation.findMany({ where: { studentId: student.id, rewardStatus: "AWARDED" }, include: { event: { select: { category: true, points: true } } } }),
    prisma.badge.count(),
  ]);

  const nextReward = rewards.find((r) => r.pointsCost > balance) || null;
  const byCategory = {};
  for (const p of participations) {
    byCategory[p.event.category] = (byCategory[p.event.category] || 0) + p.pointsAwarded;
  }

  // Cumulative balance over time for the chart
  const history = await prisma.blockchainTransaction.findMany({
    where: { studentId: student.id, type: { in: ["AWARD", "REDEEM"] }, status: "CONFIRMED" },
    orderBy: { createdAt: "asc" },
    select: { type: true, points: true, createdAt: true },
  });
  let running = 0;
  const timeline = history.map((h) => {
    running += h.type === "AWARD" ? h.points : -h.points;
    return { date: h.createdAt, balance: running };
  });
  if (timeline.length) timeline.push({ date: new Date(), balance: running });

  return {
    student: { id: student.id, firstName: student.firstName, lastName: student.lastName, avatarUrl: student.avatarUrl, studentNumber: student.studentNumber, department: student.department, walletAddress: student.walletAddress },
    balance,
    totalEarned: onChain?.earned ?? null,
    totalSpent: onChain?.spent ?? null,
    onChainVerified: Boolean(onChain),
    chainError,
    totals: { badges, totalBadges, achievements, redeemed },
    nextReward: nextReward && { id: nextReward.id, name: nextReward.name, pointsCost: nextReward.pointsCost, remaining: nextReward.pointsCost - balance, progress: Math.round((balance / nextReward.pointsCost) * 100) },
    affordableRewards: rewards.filter((r) => r.pointsCost <= balance && r.quantity > 0).length,
    recentActivity: recentTx,
    pointsByCategory: Object.entries(byCategory).map(([category, points]) => ({ category, points })),
    timeline,
  };
}

async function badges(student) {
  const [all, earned] = await Promise.all([
    prisma.badge.findMany({ include: { events: { where: { status: "ACTIVE" }, select: { id: true, title: true, points: true } } }, orderBy: { name: "asc" } }),
    prisma.studentBadge.findMany({ where: { studentId: student.id } }),
  ]);
  const earnedMap = new Map(earned.map((e) => [e.badgeId, e.awardedAt]));
  return all.map((b) => ({ ...b, earned: earnedMap.has(b.id), awardedAt: earnedMap.get(b.id) || null }));
}

async function pointsHistory(student) {
  return prisma.blockchainTransaction.findMany({
    where: { studentId: student.id, type: { in: ["AWARD", "REDEEM", "ACHIEVEMENT"] } },
    orderBy: { createdAt: "desc" },
    include: { participation: { select: { event: { select: { title: true } } } }, redemption: { select: { reward: { select: { name: true } } } } },
  });
}

module.exports = { overview, badges, pointsHistory };
