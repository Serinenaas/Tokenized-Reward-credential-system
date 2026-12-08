/**
 * Reward redemption. The reward cost always comes from the database (never
 * from the client). Stock is reserved first, then the student's own wallet
 * calls redeemPoints() on-chain. The redemption is only COMPLETED after the
 * transaction is confirmed; on failure the stock is released.
 */
const crypto = require("crypto");
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const { redemptionKeyFor } = require("../utils/hashing");
const chain = require("./blockchain.service");
const activity = require("./activity.service");
const { refreshBalance } = require("./user.service");

// One redemption at a time per student (prevents double-click races in this process).
const inFlight = new Set();

async function redeem(student, rewardId) {
  if (inFlight.has(student.id)) throw ApiError.conflict("A redemption is already in progress for your account");
  inFlight.add(student.id);
  try {
    return await doRedeem(student, rewardId);
  } finally {
    inFlight.delete(student.id);
  }
}

async function doRedeem(student, rewardId) {
  const reward = await prisma.reward.findUnique({ where: { id: rewardId } });
  if (!reward || !reward.isActive) throw ApiError.notFound("Reward not found or no longer available");
  if (reward.quantity <= 0) throw ApiError.conflict("This reward is out of stock");

  const pending = await prisma.redemption.findFirst({ where: { studentId: student.id, status: "PENDING" } });
  if (pending) throw ApiError.conflict("You have a redemption waiting for blockchain confirmation. Please wait a moment.");

  await chain.assertReady();
  const balance = await chain.getBalance(student.walletAddress);
  if (balance < reward.pointsCost) {
    throw ApiError.badRequest(`Insufficient points: you have ${balance} and need ${reward.pointsCost - balance} more`, {
      balance,
      required: reward.pointsCost,
      missing: reward.pointsCost - balance,
    });
  }

  // Reserve one unit of stock and create the PENDING redemption atomically.
  const id = crypto.randomUUID();
  const redemptionKey = redemptionKeyFor(id);
  const redemption = await prisma.$transaction(async (db) => {
    const reserved = await db.reward.updateMany({ where: { id: rewardId, quantity: { gt: 0 }, isActive: true }, data: { quantity: { decrement: 1 } } });
    if (reserved.count !== 1) throw ApiError.conflict("This reward just went out of stock");
    return db.redemption.create({ data: { id, studentId: student.id, rewardId, pointsSpent: reward.pointsCost, redemptionKey } });
  });

  try {
    const signer = chain.signerForUser(student);
    await chain.ensureGas(signer.address, { studentId: student.id });
    const { receipt } = await chain.redeemPoints({
      signer,
      points: reward.pointsCost,
      redemptionKey,
      record: {
        type: "REDEEM",
        walletAddress: student.walletAddress,
        studentId: student.id,
        initiatedById: student.id,
        points: reward.pointsCost,
        referenceId: redemptionKey,
        redemptionId: id,
        description: `-${reward.pointsCost} points: ${reward.name}`,
      },
    });
    return completeRedemption(id, receipt.hash);
  } catch (e) {
    if (e.chainError === "RedemptionAlreadyProcessed") return completeRedemption(id, null);
    if (e.pending) throw e; // stays PENDING; reconciled later
    await failRedemption(id, e.message);
    throw e;
  }
}

async function completeRedemption(id, txHash) {
  const r = await prisma.redemption.findUnique({ where: { id }, include: { reward: true, student: true } });
  if (r.status === "COMPLETED") return r;
  if (!txHash) {
    const tx = await prisma.blockchainTransaction.findFirst({ where: { redemptionId: id, txHash: { not: null } }, orderBy: { createdAt: "desc" } });
    txHash = tx?.txHash || null;
    if (tx && tx.status !== "CONFIRMED") await prisma.blockchainTransaction.update({ where: { id: tx.id }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
  }
  const updated = await prisma.redemption.update({
    where: { id },
    data: { status: "COMPLETED", txHash, failureReason: null },
    include: { reward: true },
  });
  const balance = await refreshBalance(r.studentId).catch(() => null);
  await activity.log(r.studentId, "REWARD_REDEEMED", `${r.student.firstName} ${r.student.lastName} redeemed ${r.reward.name} for ${r.pointsSpent} points`);
  await activity.notify(r.studentId, "Reward redeemed", `You redeemed "${r.reward.name}" for ${r.pointsSpent} points.`, "/student/points");
  return { ...updated, newBalance: balance };
}

async function failRedemption(id, reason) {
  await prisma.$transaction(async (db) => {
    const r = await db.redemption.findUnique({ where: { id } });
    if (r.status !== "PENDING") return;
    await db.redemption.update({ where: { id }, data: { status: "FAILED", failureReason: reason } });
    await db.reward.update({ where: { id: r.rewardId }, data: { quantity: { increment: 1 } } });
  });
}

async function mine(student) {
  return prisma.redemption.findMany({ where: { studentId: student.id }, include: { reward: true }, orderBy: { createdAt: "desc" } });
}

async function list({ page, pageSize, status, search }) {
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { reward: { name: { contains: search, mode: "insensitive" } } },
      { student: { firstName: { contains: search, mode: "insensitive" } } },
      { student: { lastName: { contains: search, mode: "insensitive" } } },
      { student: { email: { contains: search, mode: "insensitive" } } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.redemption.findMany({
      where,
      include: { reward: true, student: { select: { id: true, firstName: true, lastName: true, email: true, studentNumber: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.redemption.count({ where }),
  ]);
  return { items, total, page, pageSize };
}

async function setFulfilled(actor, id, fulfilled) {
  const r = await prisma.redemption.findUnique({ where: { id }, include: { reward: true } });
  if (!r) throw ApiError.notFound("Redemption not found");
  if (r.status !== "COMPLETED") throw ApiError.conflict("Only completed redemptions can be fulfilled");
  const updated = await prisma.redemption.update({ where: { id }, data: { fulfilled, fulfilledAt: fulfilled ? new Date() : null } });
  if (fulfilled) await activity.notify(r.studentId, "Reward ready", `Your reward "${r.reward.name}" has been fulfilled.`, "/student/rewards");
  await activity.log(actor.id, "REDEMPTION_FULFILLED", `Redemption of ${r.reward.name} marked as ${fulfilled ? "fulfilled" : "not fulfilled"}`);
  return updated;
}

module.exports = { redeem, completeRedemption, failRedemption, mine, list, setFulfilled };
