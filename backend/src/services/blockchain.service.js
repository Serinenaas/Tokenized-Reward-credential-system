/**
 * Blockchain gateway: the only module that talks to the StudentRewardSystem
 * contract. Every state-changing call is recorded in BlockchainTransaction
 * (PENDING -> CONFIRMED / FAILED) before and after it is sent.
 */
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");
const env = require("../config/env");
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const { decrypt } = require("../utils/crypto");

const CONTRACT_JSON = path.join(__dirname, "..", "config", "contract.json");
const ARTIFACT = path.join(__dirname, "..", "..", "..", "blockchain", "artifacts", "contracts", "StudentRewardSystem.sol", "StudentRewardSystem.json");
const TX_TIMEOUT_MS = Number(process.env.TX_TIMEOUT_MS || 60_000);

// Human-friendly messages for the contract's custom errors
const ERROR_MESSAGES = {
  NotAdmin: "Only the contract admin can perform this action",
  NotAuthorized: "This account is not authorized on-chain to award points",
  InvalidAddress: "Invalid student wallet address",
  InvalidAmount: "Invalid points amount",
  InvalidIdentifier: "Invalid identifier",
  InvalidHash: "Invalid credential hash",
  AchievementAlreadyRegistered: "This achievement has already been rewarded on-chain",
  CredentialAlreadyRegistered: "This credential hash is already registered on-chain",
  CredentialNotFound: "Credential not found on-chain",
  CredentialAlreadyRevoked: "Credential is already revoked",
  RedemptionAlreadyProcessed: "This redemption has already been processed on-chain",
  InsufficientBalance: "Insufficient on-chain points balance",
  ReentrantCall: "Reentrant call rejected",
};

let provider;
let adminWallet;
let contractInfo;
const queues = new Map(); // address -> promise chain (serialises nonces per signer)

function loadContractInfo() {
  let info = {};
  if (fs.existsSync(CONTRACT_JSON)) info = JSON.parse(fs.readFileSync(CONTRACT_JSON, "utf8"));
  if (!info.abi && fs.existsSync(ARTIFACT)) info.abi = JSON.parse(fs.readFileSync(ARTIFACT, "utf8")).abi;
  const address = env.contractAddress || info.address;
  if (!info.abi) throw new Error("Contract ABI not found. Run `npm run deploy:local` in the blockchain folder first.");
  return { address, abi: info.abi, deployedAt: info.deployedAt };
}

function getProvider() {
  if (!provider) {
    const network = new ethers.Network("local", env.chainId);
    // cacheTimeout -1: never reuse a cached answer. ethers otherwise caches identical
    // requests for 250 ms, which can return a stale nonce ("nonce has already been
    // used") when two transactions from the same wallet confirm very quickly.
    provider = new ethers.JsonRpcProvider(env.rpcUrl, network, { staticNetwork: network, pollingInterval: 250, cacheTimeout: -1 });
  }
  return provider;
}

function getAdminWallet() {
  if (!adminWallet) adminWallet = new ethers.Wallet(env.adminPrivateKey, getProvider());
  return adminWallet;
}

function getContractInfo() {
  if (!contractInfo) contractInfo = loadContractInfo();
  return contractInfo;
}

function getContract(runner) {
  const { address, abi } = getContractInfo();
  if (!address) throw ApiError.unavailable("Smart contract address is not configured. Deploy the contract first.");
  return new ethers.Contract(address, abi, runner || getProvider());
}

/** Reset cached state (used by tests and after redeploying). */
function reset() {
  provider = undefined;
  adminWallet = undefined;
  contractInfo = undefined;
  queues.clear();
}

async function getStatus() {
  const info = (() => {
    try { return getContractInfo(); } catch { return {}; }
  })();
  const status = {
    rpcUrl: env.rpcUrl,
    chainId: env.chainId,
    contractAddress: info.address || null,
    connected: false,
    contractDeployed: false,
    blockNumber: null,
    adminAddress: null,
    explorerUrl: env.explorerUrl || null,
  };
  try {
    const p = getProvider();
    status.blockNumber = await p.getBlockNumber();
    status.connected = true;
    status.adminAddress = getAdminWallet().address;
    if (info.address) {
      const code = await p.getCode(info.address);
      status.contractDeployed = code && code !== "0x";
      if (status.contractDeployed) {
        const c = getContract();
        const [totalAwarded, totalRedeemed, achievements] = await Promise.all([
          c.totalPointsAwarded(), c.totalPointsRedeemed(), c.achievementCount(),
        ]);
        status.onChain = {
          totalPointsAwarded: Number(totalAwarded),
          totalPointsRedeemed: Number(totalRedeemed),
          achievementCount: Number(achievements),
        };
      }
    }
  } catch (e) {
    status.error = e.shortMessage || e.message;
  }
  return status;
}

async function assertReady() {
  const s = await getStatus();
  if (!s.connected) throw ApiError.unavailable(`Blockchain node is not reachable at ${env.rpcUrl}. Start it with \`npx hardhat node\`.`);
  if (!s.contractDeployed) throw ApiError.unavailable("StudentRewardSystem contract is not deployed on the current node. Run the deploy script and re-seed.");
  return s;
}

// ------------------------------------------------------------------ wallets

function createWallet() {
  return ethers.Wallet.createRandom();
}

function isValidAddress(address) {
  return typeof address === "string" && ethers.isAddress(address);
}

function signerForUser(user) {
  if (user.role === "ADMIN" || !user.encryptedPrivateKey) {
    const admin = getAdminWallet();
    if (user.role === "ADMIN") return admin;
    throw ApiError.badRequest("This account has no signing wallet");
  }
  return new ethers.Wallet(decrypt(user.encryptedPrivateKey), getProvider());
}

/** Serialise transactions per sending address so nonces never collide. */
function enqueue(address, task) {
  const prev = queues.get(address) || Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  queues.set(address, next.catch(() => {}));
  return next;
}

/** Fresh "pending" nonce straight from the node (no caching). */
async function freshNonce(address) {
  return Number(await getProvider().send("eth_getTransactionCount", [address, "pending"]));
}

const isNonceError = (e) => e?.code === "NONCE_EXPIRED" || /nonce (has already been used|too low)/i.test(e?.shortMessage || e?.message || "");

/** Send with an explicit nonce; if the node says the nonce is stale, retry once with a new one. */
async function sendWithNonce(address, send) {
  try {
    return await send(await freshNonce(address));
  } catch (e) {
    if (!isNonceError(e)) throw e;
    return send(await freshNonce(address));
  }
}

/** Make sure a custodial wallet has enough ETH to pay gas on the local chain. */
async function ensureGas(address, { initiatedById, studentId } = {}) {
  const p = getProvider();
  const bal = await p.getBalance(address);
  if (bal >= ethers.parseEther("0.05")) return null;
  return fundWallet(address, { initiatedById, studentId });
}

async function fundWallet(address, { initiatedById, studentId } = {}) {
  const admin = getAdminWallet();
  const value = ethers.parseEther(env.walletFundingEth);
  const record = await prisma.blockchainTransaction.create({
    data: {
      type: "WALLET_FUNDING",
      fromAddress: admin.address,
      walletAddress: address,
      studentId: studentId || null,
      initiatedById: initiatedById || null,
      description: `Funded wallet with ${env.walletFundingEth} test ETH for gas`,
    },
  });
  try {
    const receipt = await enqueue(admin.address, async () => {
      const tx = await sendWithNonce(admin.address, (nonce) => admin.sendTransaction({ to: address, value, nonce }));
      await prisma.blockchainTransaction.update({ where: { id: record.id }, data: { txHash: tx.hash } });
      return tx.wait(1, TX_TIMEOUT_MS);
    });
    return prisma.blockchainTransaction.update({
      where: { id: record.id },
      data: { status: "CONFIRMED", blockNumber: receipt.blockNumber, gasUsed: receipt.gasUsed.toString(), confirmedAt: new Date() },
    });
  } catch (e) {
    await prisma.blockchainTransaction.update({ where: { id: record.id }, data: { status: "FAILED", errorMessage: e.shortMessage || e.message } });
    throw ApiError.unavailable(`Could not fund wallet: ${e.shortMessage || e.message}`);
  }
}

// ------------------------------------------------------------------ errors

function decodeError(e) {
  const iface = new ethers.Interface(getContractInfo().abi);
  let name = e?.revert?.name;
  let args = e?.revert?.args;
  const data = e?.data || e?.info?.error?.data || e?.error?.data;
  if (!name && data && typeof data === "string") {
    try {
      const parsed = iface.parseError(data);
      if (parsed) { name = parsed.name; args = parsed.args; }
    } catch { /* not a contract error */ }
  }
  if (name) {
    let message = ERROR_MESSAGES[name] || name;
    if (name === "InsufficientBalance" && args) message += ` (available ${args[0]}, required ${args[1]})`;
    return { name, message };
  }
  if (e?.code === "ECONNREFUSED" || /ECONNREFUSED|failed to detect network/i.test(e?.message || "")) {
    return { name: "NodeUnavailable", message: `Blockchain node is not reachable at ${env.rpcUrl}` };
  }
  if (e?.code === "TIMEOUT") return { name: "Timeout", message: "Timed out waiting for transaction confirmation" };
  return { name: e?.code || "Error", message: e?.shortMessage || e?.reason || e?.message || "Blockchain transaction failed" };
}

class ChainError extends ApiError {
  constructor(decoded, txRecord, pending = false) {
    super(pending ? 202 : 400, decoded.message);
    this.chainError = decoded.name;
    this.txRecord = txRecord;
    this.pending = pending;
  }
}

/**
 * Send a contract transaction and track it in the database.
 * @returns {Promise<{receipt, record}>}
 * @throws ChainError — `pending=true` when the tx was sent but not yet confirmed.
 */
async function sendContractTx({ signer, method, args, record }) {
  const contract = getContract(signer);
  const row = await prisma.blockchainTransaction.create({
    data: { ...record, fromAddress: signer.address, status: "PENDING" },
  });

  let sentHash = null;
  try {
    const receipt = await enqueue(signer.address, async () => {
      const tx = await sendWithNonce(signer.address, (nonce) => contract[method](...args, { nonce }));
      sentHash = tx.hash;
      await prisma.blockchainTransaction.update({ where: { id: row.id }, data: { txHash: tx.hash } });
      return tx.wait(1, TX_TIMEOUT_MS);
    });
    if (!receipt || receipt.status !== 1) throw new Error("Transaction reverted");
    const updated = await prisma.blockchainTransaction.update({
      where: { id: row.id },
      data: {
        status: "CONFIRMED",
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        confirmedAt: new Date(),
      },
    });
    return { receipt, record: updated };
  } catch (e) {
    const decoded = decodeError(e);
    // Sent but confirmation timed out: keep it PENDING so it can be reconciled later.
    if (sentHash && decoded.name === "Timeout") {
      await prisma.blockchainTransaction.update({ where: { id: row.id }, data: { errorMessage: decoded.message } });
      throw new ChainError({ ...decoded, message: "Transaction submitted; waiting for confirmation" }, row, true);
    }
    const failed = await prisma.blockchainTransaction.update({
      where: { id: row.id },
      data: { status: "FAILED", errorMessage: decoded.message },
    });
    throw new ChainError(decoded, failed);
  }
}

// ------------------------------------------------------------------ contract operations

async function awardPoints({ signer, studentWallet, points, achievementId, credentialHash, record }) {
  return sendContractTx({ signer, method: "awardPoints", args: [studentWallet, points, achievementId, credentialHash], record });
}

async function registerAchievement({ signer, studentWallet, achievementId, credentialHash, record }) {
  return sendContractTx({ signer, method: "registerAchievement", args: [studentWallet, achievementId, credentialHash], record });
}

async function redeemPoints({ signer, points, redemptionKey, record }) {
  return sendContractTx({ signer, method: "redeemPoints", args: [points, redemptionKey], record });
}

async function setOrganizer({ organizerAddress, authorized, record }) {
  return sendContractTx({ signer: getAdminWallet(), method: "setOrganizer", args: [organizerAddress, authorized], record });
}

async function revokeCredential({ credentialHash, record }) {
  return sendContractTx({ signer: getAdminWallet(), method: "revokeCredential", args: [credentialHash], record });
}

// ------------------------------------------------------------------ reads

async function getBalance(address) {
  return Number(await getContract().getBalance(address));
}

async function getStudentSummary(address) {
  const [balance, earned, spent] = await getContract().getStudentSummary(address);
  return { balance: Number(balance), earned: Number(earned), spent: Number(spent) };
}

async function isAchievementRegistered(achievementId) {
  return getContract().isAchievementRegistered(achievementId);
}

async function isRedemptionProcessed(key) {
  return getContract().isRedemptionProcessed(key);
}

async function isOrganizerAuthorized(address) {
  return getContract().isAuthorized(address);
}

async function verifyCredential(hash) {
  const r = await getContract().verifyCredential(hash);
  return {
    exists: r.exists,
    valid: r.valid,
    revoked: r.revoked,
    student: r.student,
    achievementId: r.achievementId,
    timestamp: Number(r.timestamp),
    issuer: r.issuer,
  };
}

/** Receipt + decoded contract events for the transaction detail page. */
async function getTransactionDetails(txHash) {
  const p = getProvider();
  const [tx, receipt] = await Promise.all([p.getTransaction(txHash), p.getTransactionReceipt(txHash)]);
  if (!tx) return null;
  const iface = new ethers.Interface(getContractInfo().abi);
  let block = null;
  if (receipt) block = await p.getBlock(receipt.blockNumber);
  const events = (receipt?.logs || [])
    .map((log) => {
      try {
        const parsed = iface.parseLog(log);
        if (!parsed) return null;
        const args = {};
        parsed.fragment.inputs.forEach((input, i) => {
          const v = parsed.args[i];
          args[input.name] = typeof v === "bigint" ? v.toString() : v;
        });
        return { name: parsed.name, args };
      } catch { return null; }
    })
    .filter(Boolean);
  return {
    hash: tx.hash,
    from: tx.from,
    to: tx.to,
    nonce: tx.nonce,
    value: ethers.formatEther(tx.value),
    data: tx.data,
    blockNumber: receipt?.blockNumber ?? null,
    blockHash: receipt?.blockHash ?? null,
    timestamp: block ? new Date(block.timestamp * 1000).toISOString() : null,
    status: receipt ? (receipt.status === 1 ? "success" : "reverted") : "pending",
    gasUsed: receipt?.gasUsed?.toString() ?? null,
    gasPrice: tx.gasPrice?.toString() ?? null,
    events,
  };
}

module.exports = {
  ChainError,
  getProvider,
  getAdminWallet,
  getContract,
  getContractInfo,
  getStatus,
  assertReady,
  reset,
  createWallet,
  isValidAddress,
  signerForUser,
  ensureGas,
  fundWallet,
  decodeError,
  awardPoints,
  registerAchievement,
  redeemPoints,
  setOrganizer,
  revokeCredential,
  getBalance,
  getStudentSummary,
  isAchievementRegistered,
  isRedemptionProcessed,
  isOrganizerAuthorized,
  verifyCredential,
  getTransactionDetails,
};
