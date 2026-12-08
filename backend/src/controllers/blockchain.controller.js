const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const chain = require("../services/blockchain.service");
const reconcile = require("../services/reconcile.service");
const { ok } = require("./_respond");

exports.status = async (req, res) => ok(res, await chain.getStatus());

exports.transactions = async (req, res) => {
  const { page, pageSize, type, status, search } = req.validatedQuery;
  const where = {};
  if (type) where.type = type;
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { txHash: { contains: search, mode: "insensitive" } },
      { walletAddress: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.blockchainTransaction.findMany({
      where,
      include: { student: { select: { id: true, firstName: true, lastName: true } }, initiatedBy: { select: { firstName: true, lastName: true, role: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.blockchainTransaction.count({ where }),
  ]);
  ok(res, { items, total, page, pageSize });
};

exports.transaction = async (req, res) => {
  const tx = await prisma.blockchainTransaction.findUnique({
    where: { id: req.params.id },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, walletAddress: true } },
      initiatedBy: { select: { firstName: true, lastName: true, role: true } },
      participation: { select: { id: true, event: { select: { title: true } } } },
      redemption: { select: { id: true, reward: { select: { name: true } } } },
    },
  });
  if (!tx) throw ApiError.notFound("Transaction not found");
  let onChain = null;
  if (tx.txHash) {
    try {
      onChain = await chain.getTransactionDetails(tx.txHash);
    } catch (e) {
      onChain = { error: "Blockchain node unavailable" };
    }
  }
  ok(res, { ...tx, onChain, explorerUrl: process.env.BLOCK_EXPLORER_URL ? `${process.env.BLOCK_EXPLORER_URL.replace(/\/$/, "")}/tx/${tx.txHash}` : null });
};

exports.reconcile = async (req, res) => {
  await chain.assertReady();
  ok(res, await reconcile.reconcilePending());
};
