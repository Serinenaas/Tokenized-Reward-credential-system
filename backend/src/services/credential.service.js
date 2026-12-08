/**
 * Credentials: listing, public verification against the chain, revocation and
 * manually awarded badges (achievements without points).
 */
const prisma = require("../config/prisma");
const env = require("../config/env");
const ApiError = require("../utils/ApiError");
const { randomCode } = require("../utils/crypto");
const { achievementIdForBadge, credentialHash } = require("../utils/hashing");
const chain = require("./blockchain.service");
const activity = require("./activity.service");
const settings = require("./settings.service");

const verifyUrl = (credentialId) => `${env.frontendUrl.replace(/\/$/, "")}/verify/${credentialId}`;

function withUrl(c) {
  return { ...c, verificationUrl: verifyUrl(c.credentialId) };
}

async function mine(student) {
  const list = await prisma.credential.findMany({
    where: { studentId: student.id, txHash: { not: null } },
    include: { badge: true, participation: { select: { event: { select: { title: true, category: true } }, pointsAwarded: true } }, issuedBy: { select: { firstName: true, lastName: true } } },
    orderBy: { issueDate: "desc" },
  });
  return list.map(withUrl);
}

async function listAll({ page, pageSize, search }) {
  const where = { txHash: { not: null } };
  if (search) {
    where.OR = [
      { credentialId: { contains: search, mode: "insensitive" } },
      { title: { contains: search, mode: "insensitive" } },
      { student: { firstName: { contains: search, mode: "insensitive" } } },
      { student: { lastName: { contains: search, mode: "insensitive" } } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.credential.findMany({
      where,
      include: { student: { select: { id: true, firstName: true, lastName: true, studentNumber: true } }, badge: true },
      orderBy: { issueDate: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.credential.count({ where }),
  ]);
  return { items: items.map(withUrl), total, page, pageSize };
}

/**
 * Public verification. Recomputes the hash from the database record and
 * checks it on-chain, so a tampered database record shows as INVALID.
 * Returns no personal data beyond a masked name.
 */
async function verify(credentialId) {
  const c = await prisma.credential.findUnique({
    where: { credentialId },
    include: { student: { select: { firstName: true, lastName: true, walletAddress: true } }, badge: true, participation: { select: { event: { select: { title: true } } } } },
  });
  if (!c || !c.txHash) {
    return { status: "INVALID", found: false, credentialId, message: "No credential with this ID exists." };
  }

  const recomputed = credentialHash({ ...c, walletAddress: c.student.walletAddress });
  const result = {
    found: true,
    credentialId: c.credentialId,
    achievement: c.title,
    description: c.description,
    event: c.participation?.event?.title || null,
    badge: c.badge ? { name: c.badge.name, icon: c.badge.icon, color: c.badge.color, imageUrl: c.badge.imageUrl } : null,
    issuer: c.issuerName,
    issueDate: c.issueDate,
    // Privacy: first name + initial only
    holder: `${c.student.firstName} ${c.student.lastName.charAt(0)}.`,
    hash: c.hash,
    txHash: c.txHash,
    hashMatches: recomputed === c.hash,
    chain: null,
  };

  let onChain;
  try {
    onChain = await chain.verifyCredential(c.hash);
  } catch (e) {
    return { ...result, status: "UNAVAILABLE", message: "The blockchain node could not be reached, so the credential cannot be verified right now." };
  }
  result.chain = {
    registered: onChain.exists,
    revoked: onChain.revoked,
    issuerAddress: onChain.issuer,
    registeredAt: onChain.timestamp ? new Date(onChain.timestamp * 1000).toISOString() : null,
    contractAddress: chain.getContractInfo().address,
    walletMatches: onChain.exists && onChain.student.toLowerCase() === c.student.walletAddress.toLowerCase(),
    achievementMatches: onChain.exists && onChain.achievementId === c.achievementId,
  };

  if (onChain.revoked || c.status === "REVOKED") {
    return { ...result, status: "REVOKED", message: "This credential was revoked by the issuer.", revokedAt: c.revokedAt, revokeReason: c.revokeReason };
  }
  if (!result.hashMatches || !onChain.exists || !result.chain.walletMatches || !result.chain.achievementMatches) {
    return { ...result, status: "INVALID", message: "The credential data does not match the record on the blockchain." };
  }
  return { ...result, status: "VERIFIED", message: "This credential is authentic and registered on the blockchain." };
}

async function revoke(actor, id, reason) {
  const c = await prisma.credential.findUnique({ where: { id }, include: { student: true } });
  if (!c) throw ApiError.notFound("Credential not found");
  if (c.status === "REVOKED") throw ApiError.conflict("Credential is already revoked");
  await chain.assertReady();
  await chain.revokeCredential({
    credentialHash: c.hash,
    record: {
      type: "REVOKE",
      walletAddress: c.student.walletAddress,
      studentId: c.studentId,
      initiatedById: actor.id,
      referenceId: c.hash,
      description: `Revoked credential ${c.credentialId}: ${c.title}`,
    },
  });
  const updated = await prisma.credential.update({ where: { id }, data: { status: "REVOKED", revokedAt: new Date(), revokeReason: reason } });
  await activity.log(actor.id, "CREDENTIAL_REVOKED", `Credential ${c.credentialId} (${c.title}) was revoked`);
  await activity.notify(c.studentId, "Credential revoked", `Your credential "${c.title}" was revoked: ${reason}`, "/student/credentials");
  return updated;
}

/** Admin manually awards a badge (e.g. "Competition Winner"): achievement + credential, no points. */
async function awardBadge(actor, studentId, badgeId) {
  const [student, badge] = await Promise.all([prisma.user.findUnique({ where: { id: studentId } }), prisma.badge.findUnique({ where: { id: badgeId } })]);
  if (!student || student.role !== "STUDENT") throw ApiError.notFound("Student not found");
  if (!badge) throw ApiError.notFound("Badge not found");
  const has = await prisma.studentBadge.findUnique({ where: { studentId_badgeId: { studentId, badgeId } } });
  if (has) throw ApiError.conflict("The student already has this badge");
  await chain.assertReady();

  const achievementId = achievementIdForBadge(studentId, badgeId);
  let credential = await prisma.credential.findUnique({ where: { achievementId } });
  if (!credential) {
    const data = {
      credentialId: `TRS-${randomCode(8)}`,
      studentId,
      badgeId,
      title: badge.name,
      description: badge.description,
      issuerName: await settings.get("universityName"),
      issuedById: actor.id,
      issueDate: new Date(Math.floor(Date.now() / 1000) * 1000),
      achievementId,
    };
    data.hash = credentialHash({ ...data, walletAddress: student.walletAddress });
    credential = await prisma.credential.create({ data });
  }

  let txHash = null;
  if (!(await chain.isAchievementRegistered(achievementId))) {
    const { receipt } = await chain.registerAchievement({
      signer: chain.getAdminWallet(),
      studentWallet: student.walletAddress,
      achievementId,
      credentialHash: credential.hash,
      record: {
        type: "ACHIEVEMENT",
        walletAddress: student.walletAddress,
        studentId,
        initiatedById: actor.id,
        points: 0,
        referenceId: achievementId,
        description: `Badge awarded: ${badge.name}`,
      },
    });
    txHash = receipt.hash;
  } else {
    const tx = await prisma.blockchainTransaction.findFirst({ where: { referenceId: achievementId, txHash: { not: null } } });
    txHash = tx?.txHash || null;
  }

  await prisma.$transaction([
    prisma.credential.update({ where: { id: credential.id }, data: { txHash } }),
    prisma.studentBadge.create({ data: { studentId, badgeId } }),
  ]);
  await activity.log(actor.id, "BADGE_AWARDED", `${student.firstName} ${student.lastName} received the "${badge.name}" badge`);
  await activity.notify(studentId, "New badge unlocked", `You received the "${badge.name}" badge.`, "/student/badges");
  return prisma.credential.findUnique({ where: { id: credential.id } });
}

module.exports = { mine, listAll, verify, revoke, awardBadge, verifyUrl };
