/**
 * Resolves transactions left PENDING (e.g. the server stopped while waiting
 * for a confirmation). The chain is the source of truth: we look at the
 * receipt and at the contract's duplicate-protection maps.
 */
const prisma = require("../config/prisma");
const chain = require("./blockchain.service");
const participation = require("./participation.service");
const redemption = require("./redemption.service");

async function reconcileTransaction(tx) {
  const provider = chain.getProvider();
  if (tx.type === "AWARD" && tx.participationId && tx.referenceId) {
    if (await chain.isAchievementRegistered(tx.referenceId)) {
      await participation.finalizeAward(tx.participationId, tx.txHash, tx.initiatedById);
      return "CONFIRMED";
    }
  } else if (tx.type === "REDEEM" && tx.redemptionId && tx.referenceId) {
    if (await chain.isRedemptionProcessed(tx.referenceId)) {
      await redemption.completeRedemption(tx.redemptionId, tx.txHash);
      return "CONFIRMED";
    }
  }
  if (tx.txHash) {
    const receipt = await provider.getTransactionReceipt(tx.txHash);
    if (receipt) {
      const status = receipt.status === 1 ? "CONFIRMED" : "FAILED";
      await prisma.blockchainTransaction.update({
        where: { id: tx.id },
        data: { status, blockNumber: receipt.blockNumber, gasUsed: receipt.gasUsed.toString(), confirmedAt: new Date(), errorMessage: status === "FAILED" ? "Transaction reverted" : null },
      });
      return status;
    }
    // Unknown to the node (e.g. the local chain was restarted)
    const known = await provider.getTransaction(tx.txHash);
    if (known) return "PENDING";
  }
  // Never reached the chain, or the chain forgot it: mark as failed and release resources.
  await prisma.blockchainTransaction.update({ where: { id: tx.id }, data: { status: "FAILED", errorMessage: "Transaction was not found on the blockchain" } });
  if (tx.type === "AWARD" && tx.participationId) {
    await prisma.participation.updateMany({ where: { id: tx.participationId, rewardStatus: "PROCESSING" }, data: { rewardStatus: "FAILED", rewardError: "Transaction was not confirmed. Retry the reward." } });
  }
  if (tx.type === "REDEEM" && tx.redemptionId) await redemption.failRedemption(tx.redemptionId, "Transaction was not confirmed");
  return "FAILED";
}

async function reconcilePending() {
  const pending = await prisma.blockchainTransaction.findMany({ where: { status: "PENDING", createdAt: { lt: new Date(Date.now() - 5000) } } });
  const results = [];
  for (const tx of pending) {
    try {
      results.push({ id: tx.id, status: await reconcileTransaction(tx) });
    } catch (e) {
      results.push({ id: tx.id, error: e.message });
    }
  }
  // Participations stuck in PROCESSING with no pending transaction
  const stuck = await prisma.participation.findMany({ where: { rewardStatus: "PROCESSING", updatedAt: { lt: new Date(Date.now() - 60000) } } });
  for (const p of stuck) {
    const open = await prisma.blockchainTransaction.count({ where: { participationId: p.id, status: "PENDING" } });
    if (!open) await prisma.participation.update({ where: { id: p.id }, data: { rewardStatus: "FAILED", rewardError: "Processing was interrupted. Retry the reward." } });
  }
  return results;
}

module.exports = { reconcileTransaction, reconcilePending };
