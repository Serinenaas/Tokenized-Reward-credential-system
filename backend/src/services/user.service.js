/**
 * Account creation (with custodial development wallet), authentication and
 * profile management.
 */
const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const { encrypt } = require("../utils/crypto");
const chain = require("./blockchain.service");
const activity = require("./activity.service");
const settings = require("./settings.service");

const SALT_ROUNDS = 10;

async function hashPassword(pw) {
  return bcrypt.hash(pw, SALT_ROUNDS);
}

/**
 * Creates a user with a fresh custodial wallet, funds it with local test ETH
 * for gas and (for organizers) authorizes it on-chain.
 */
async function createUser({ email, password, firstName, lastName, role = "STUDENT", studentNumber, department, bio, avatarUrl }, actorId) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw ApiError.conflict("An account with this email already exists");
  if (studentNumber) {
    const dup = await prisma.user.findUnique({ where: { studentNumber } });
    if (dup) throw ApiError.conflict("This student number is already registered");
  }

  await chain.assertReady();

  const wallet = chain.createWallet();
  if (!chain.isValidAddress(wallet.address)) throw new Error("Generated wallet address is invalid");

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      firstName,
      lastName,
      role,
      studentNumber: role === "STUDENT" ? studentNumber || (await nextStudentNumber()) : null,
      department: department || null,
      bio: bio || null,
      avatarUrl: avatarUrl || null,
      walletAddress: wallet.address,
      encryptedPrivateKey: encrypt(wallet.privateKey),
    },
  });

  try {
    await chain.fundWallet(wallet.address, { initiatedById: actorId || user.id, studentId: role === "STUDENT" ? user.id : null });
    if (role === "ORGANIZER") await setOrganizerAuthorization(user, true, actorId);
  } catch (e) {
    // Roll back the account so the user can retry cleanly.
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    throw e;
  }

  await activity.log(actorId || user.id, "USER_CREATED", `${firstName} ${lastName} joined as ${role.toLowerCase()}`);
  return prisma.user.findUnique({ where: { id: user.id } });
}

async function nextStudentNumber() {
  const year = new Date().getFullYear();
  const count = await prisma.user.count({ where: { role: "STUDENT" } });
  for (let n = count + 1; n < count + 1000; n++) {
    const candidate = `STU-${year}-${String(n).padStart(4, "0")}`;
    const taken = await prisma.user.findUnique({ where: { studentNumber: candidate } });
    if (!taken) return candidate;
  }
  return `STU-${year}-${Date.now()}`;
}

async function setOrganizerAuthorization(user, authorized, actorId) {
  await chain.setOrganizer({
    organizerAddress: user.walletAddress,
    authorized,
    record: {
      type: "ORGANIZER_AUTH",
      walletAddress: user.walletAddress,
      initiatedById: actorId || null,
      description: `${authorized ? "Authorized" : "Revoked"} organizer ${user.firstName} ${user.lastName} on-chain`,
    },
  });
  return prisma.user.update({ where: { id: user.id }, data: { onChainAuthorized: authorized } });
}

async function register(data) {
  const allow = await settings.get("allowSelfRegistration");
  if (!allow) throw ApiError.forbidden("Self-registration is currently disabled. Contact the administrator.");
  return createUser({ ...data, role: "STUDENT" });
}

async function login(email, password) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Same message for unknown email and wrong password (no user enumeration)
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw ApiError.unauthorized("Invalid email or password");
  if (!user.isActive) throw ApiError.forbidden("Your account has been deactivated. Contact the administrator.");
  return prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
}

async function changePassword(user, currentPassword, newPassword) {
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw ApiError.badRequest("Current password is incorrect");
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } });
}

/** Read the authoritative balance from the chain and refresh the DB cache. */
async function refreshBalance(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return 0;
  const balance = await chain.getBalance(user.walletAddress);
  if (balance !== user.pointsBalance) await prisma.user.update({ where: { id: userId }, data: { pointsBalance: balance } });
  return balance;
}

module.exports = { createUser, register, login, changePassword, setOrganizerAuthorization, refreshBalance, hashPassword };
