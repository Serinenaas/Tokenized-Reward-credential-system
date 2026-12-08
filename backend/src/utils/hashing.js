/**
 * Deterministic identifiers and hashes shared between the database and the
 * smart contract. Changing these functions invalidates existing credentials.
 */
const { ethers } = require("ethers");

const achievementIdForParticipation = (participationId) => ethers.id(`TRS:participation:${participationId}`);
const achievementIdForBadge = (studentId, badgeId) => ethers.id(`TRS:badge:${studentId}:${badgeId}`);
const redemptionKeyFor = (redemptionId) => ethers.id(`TRS:redemption:${redemptionId}`);

/** Canonical credential payload. No personal data — the student is referenced by wallet address only. */
function credentialPayload(c) {
  return {
    v: 1,
    credentialId: c.credentialId,
    achievementId: c.achievementId,
    title: c.title,
    issuer: c.issuerName,
    issueDate: new Date(c.issueDate).toISOString(),
    wallet: ethers.getAddress(c.walletAddress),
  };
}

function credentialHash(c) {
  return ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify(credentialPayload(c))));
}

module.exports = { achievementIdForParticipation, achievementIdForBadge, redemptionKeyFor, credentialPayload, credentialHash };
