/**
 * Participation lifecycle:
 *   student requests -> PENDING
 *   organizer/admin approves -> VERIFIED (rewardStatus NOT_SUBMITTED)
 *   submit for reward -> PROCESSING -> smart contract awardPoints() -> AWARDED
 *                                                   (on error)     -> FAILED (retryable)
 * Points always come from the event definition (set by the admin), never from the request.
 */
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const { randomCode } = require("../utils/crypto");
const { achievementIdForParticipation, credentialHash } = require("../utils/hashing");
const chain = require("./blockchain.service");
const activity = require("./activity.service");
const settings = require("./settings.service");
const { refreshBalance } = require("./user.service");

const studentSelect = { id: true, firstName: true, lastName: true, email: true, studentNumber: true, department: true, avatarUrl: true, walletAddress: true };

/** Organizers may only act on events assigned to them; admins on everything. */
async function assertCanManageEvent(user, eventId) {
  if (user.role === "ADMIN") return;
  if (user.role !== "ORGANIZER") throw ApiError.forbidden();
  if (!user.canVerify) throw ApiError.forbidden("Your verification permission has been disabled by the administrator");
  const link = await prisma.eventOrganizer.findUnique({ where: { eventId_organizerId: { eventId, organizerId: user.id } } });
  if (!link) throw ApiError.forbidden("This event is not assigned to you");
}

async function request(student, { eventId, evidence, evidenceUrl }) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: { _count: { select: { participations: true } } } });
  if (!event || event.status !== "ACTIVE") throw ApiError.notFound("Event not found or no longer open");
  if (event.capacity && event._count.participations >= event.capacity) throw ApiError.conflict("This event is full");
  const existing = await prisma.participation.findUnique({ where: { studentId_eventId: { studentId: student.id, eventId } } });
  if (existing) {
    if (existing.status !== "REJECTED") throw ApiError.conflict("You have already requested participation for this event");
    // A rejected request may be resubmitted with new evidence.
    return prisma.participation.update({
      where: { id: existing.id },
      data: { status: "PENDING", evidence, evidenceUrl, verificationNotes: null, verifiedAt: null, verifiedById: null },
    });
  }
  const p = await prisma.participation.create({ data: { studentId: student.id, eventId, evidence, evidenceUrl } });
  await activity.log(student.id, "PARTICIPATION_REQUESTED", `${student.firstName} ${student.lastName} registered for ${event.title}`);
  const organizers = await prisma.eventOrganizer.findMany({ where: { eventId } });
  await Promise.all(
    organizers.map((o) => activity.notify(o.organizerId, "New participation request", `${student.firstName} ${student.lastName} registered for ${event.title}`, "/organizer/participants"))
  );
  return p;
}

async function cancel(student, id) {
  const p = await prisma.participation.findUnique({ where: { id } });
  if (!p || p.studentId !== student.id) throw ApiError.notFound("Participation not found");
  if (p.status !== "PENDING") throw ApiError.conflict("Only pending requests can be cancelled");
  await prisma.participation.delete({ where: { id } });
}

async function list(user, q) {
  const where = {};
  if (q.status) where.status = q.status;
  if (q.rewardStatus) where.rewardStatus = q.rewardStatus;
  if (q.eventId) where.eventId = q.eventId;
  if (q.history === "true") where.status = { in: ["VERIFIED", "REJECTED"] };
  if (user.role === "ORGANIZER") where.event = { organizers: { some: { organizerId: user.id } } };
  if (q.search) {
    where.OR = [
      { student: { firstName: { contains: q.search, mode: "insensitive" } } },
      { student: { lastName: { contains: q.search, mode: "insensitive" } } },
      { student: { email: { contains: q.search, mode: "insensitive" } } },
      { student: { studentNumber: { contains: q.search, mode: "insensitive" } } },
      { event: { title: { contains: q.search, mode: "insensitive" } } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.participation.findMany({
      where,
      include: {
        student: { select: studentSelect },
        event: { select: { id: true, title: true, points: true, category: true, startDate: true, badge: { select: { id: true, name: true } } } },
        verifiedBy: { select: { id: true, firstName: true, lastName: true } },
        credential: { select: { credentialId: true, txHash: true } },
        transactions: { where: { type: "AWARD" }, orderBy: { createdAt: "desc" }, take: 1, select: { txHash: true, status: true } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
    prisma.participation.count({ where }),
  ]);
  return { items, total, page: q.page, pageSize: q.pageSize };
}

async function approve(user, id, { notes, processReward }) {
  const p = await prisma.participation.findUnique({ where: { id }, include: { event: true, student: true } });
  if (!p) throw ApiError.notFound("Participation not found");
  await assertCanManageEvent(user, p.eventId);
  if (p.status === "VERIFIED") throw ApiError.conflict("Participation is already verified");

  const updated = await prisma.participation.update({
    where: { id },
    data: { status: "VERIFIED", verificationNotes: notes || null, verifiedById: user.id, verifiedAt: new Date() },
  });
  await activity.log(user.id, "PARTICIPATION_VERIFIED", `${user.firstName} ${user.lastName} verified ${p.student.firstName} ${p.student.lastName} for ${p.event.title}`);
  await activity.notify(p.studentId, "Participation verified", `Your participation in ${p.event.title} was verified.`, "/student/achievements");

  if (processReward) return processRewardFor(user, id);
  return updated;
}

async function reject(user, id, { notes }) {
  const p = await prisma.participation.findUnique({ where: { id }, include: { event: true, student: true } });
  if (!p) throw ApiError.notFound("Participation not found");
  await assertCanManageEvent(user, p.eventId);
  if (p.rewardStatus === "AWARDED" || p.rewardStatus === "PROCESSING") throw ApiError.conflict("Points were already awarded for this participation; it cannot be rejected");
  const updated = await prisma.participation.update({
    where: { id },
    data: { status: "REJECTED", verificationNotes: notes, verifiedById: user.id, verifiedAt: new Date(), rewardStatus: "NOT_SUBMITTED" },
  });
  await activity.log(user.id, "PARTICIPATION_REJECTED", `${user.firstName} ${user.lastName} rejected ${p.student.firstName} ${p.student.lastName}'s request for ${p.event.title}`);
  await activity.notify(p.studentId, "Participation request rejected", `Your request for ${p.event.title} was rejected: ${notes}`, "/student/events");
  return updated;
}

/**
 * Award the event's points on-chain, register the credential hash, then
 * issue the badge and credential in the database.
 */
async function processRewardFor(user, id) {
  const p = await prisma.participation.findUnique({ where: { id }, include: { event: { include: { badge: true } }, student: true } });
  if (!p) throw ApiError.notFound("Participation not found");
  await assertCanManageEvent(user, p.eventId);
  if (p.status !== "VERIFIED") throw ApiError.conflict("Participation must be verified before rewards are processed");
  if (p.rewardStatus === "AWARDED") throw ApiError.conflict("Points have already been awarded for this participation");
  if (!p.student.isActive) throw ApiError.conflict("The student account is deactivated");
  if (!chain.isValidAddress(p.student.walletAddress)) throw ApiError.badRequest("Student wallet address is invalid");

  await chain.assertReady();

  if (user.role === "ORGANIZER" && !user.onChainAuthorized) {
    throw ApiError.forbidden("Your wallet is not authorized on-chain. Ask the administrator to enable your organizer permission.");
  }

  // Claim the job atomically: only one request can move NOT_SUBMITTED/FAILED -> PROCESSING.
  const claimed = await prisma.participation.updateMany({
    where: { id, rewardStatus: { in: ["NOT_SUBMITTED", "FAILED"] } },
    data: { rewardStatus: "PROCESSING", rewardError: null },
  });
  if (claimed.count !== 1) throw ApiError.conflict("This reward is already being processed");

  const achievementId = achievementIdForParticipation(p.id);
  const issuerName = await settings.get("universityName");

  // Prepare (or reuse) the credential so its hash can be registered on-chain.
  let credential = await prisma.credential.findUnique({ where: { achievementId } });
  if (!credential) {
    const data = {
      credentialId: `TRS-${randomCode(8)}`,
      studentId: p.studentId,
      participationId: p.id,
      badgeId: p.event.badgeId,
      title: p.event.badge ? p.event.badge.name : `${p.event.title} — Participant`,
      description: `Verified participation in ${p.event.title}`,
      issuerName,
      issuedById: user.id,
      issueDate: new Date(Math.floor(Date.now() / 1000) * 1000),
      achievementId,
    };
    data.hash = credentialHash({ ...data, walletAddress: p.student.walletAddress });
    credential = await prisma.credential.create({ data });
  }

  try {
    // Idempotency: if a previous attempt reached the chain, just reconcile.
    if (await chain.isAchievementRegistered(achievementId)) {
      return finalizeAward(p.id, null, user.id);
    }
    const signer = chain.signerForUser(user);
    if (user.role !== "ADMIN") await chain.ensureGas(signer.address, { initiatedById: user.id });
    const { receipt } = await chain.awardPoints({
      signer,
      studentWallet: p.student.walletAddress,
      points: p.event.points,
      achievementId,
      credentialHash: credential.hash,
      record: {
        type: "AWARD",
        walletAddress: p.student.walletAddress,
        studentId: p.studentId,
        initiatedById: user.id,
        points: p.event.points,
        referenceId: achievementId,
        participationId: p.id,
        description: `+${p.event.points} points: ${p.event.title}`,
      },
    });
    return finalizeAward(p.id, receipt.hash, user.id);
  } catch (e) {
    if (e.chainError === "AchievementAlreadyRegistered") return finalizeAward(p.id, null, user.id);
    if (e.pending) {
      await prisma.participation.update({ where: { id }, data: { rewardError: "Transaction submitted, waiting for confirmation" } });
      throw e;
    }
    await prisma.participation.update({ where: { id }, data: { rewardStatus: "FAILED", rewardError: e.message } });
    throw e;
  }
}

/** Mark the reward as awarded and issue badge + credential. Safe to call more than once. */
async function finalizeAward(participationId, txHash, actorId) {
  const p = await prisma.participation.findUnique({ where: { id: participationId }, include: { event: { include: { badge: true } }, student: true, credential: true } });
  if (!txHash) {
    const tx = await prisma.blockchainTransaction.findFirst({
      where: { participationId, type: "AWARD", txHash: { not: null } },
      orderBy: { createdAt: "desc" },
    });
    txHash = tx?.txHash || null;
    if (tx && tx.status !== "CONFIRMED") {
      await prisma.blockchainTransaction.update({ where: { id: tx.id }, data: { status: "CONFIRMED", confirmedAt: new Date(), errorMessage: null } });
    }
  }

  await prisma.$transaction(async (db) => {
    await db.participation.update({
      where: { id: participationId },
      data: { rewardStatus: "AWARDED", pointsAwarded: p.event.points, achievementId: achievementIdForParticipation(participationId), rewardError: null },
    });
    if (p.credential) await db.credential.update({ where: { id: p.credential.id }, data: { txHash } });
    if (p.event.badgeId) {
      const has = await db.studentBadge.findUnique({ where: { studentId_badgeId: { studentId: p.studentId, badgeId: p.event.badgeId } } });
      if (!has) await db.studentBadge.create({ data: { studentId: p.studentId, badgeId: p.event.badgeId, participationId } });
    }
  });

  await refreshBalance(p.studentId).catch(() => {});
  await activity.log(actorId, "POINTS_AWARDED", `${p.student.firstName} ${p.student.lastName} earned ${p.event.points} points for ${p.event.title}`);
  await activity.notify(
    p.studentId,
    `+${p.event.points} points earned`,
    `You earned ${p.event.points} points${p.event.badge ? ` and the "${p.event.badge.name}" badge` : ""} for ${p.event.title}.`,
    "/student/credentials"
  );
  return prisma.participation.findUnique({
    where: { id: participationId },
    include: { event: { select: { id: true, title: true, points: true } }, credential: true, student: { select: studentSelect } },
  });
}

/** For the student "My Achievements" page. */
async function mine(student) {
  return prisma.participation.findMany({
    where: { studentId: student.id },
    include: {
      event: { include: { badge: true } },
      credential: { select: { credentialId: true, txHash: true, status: true } },
      verifiedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
}

module.exports = { request, cancel, list, approve, reject, processRewardFor, finalizeAward, mine, assertCanManageEvent };
