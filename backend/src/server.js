const env = require("./config/env");
const app = require("./app");
const prisma = require("./config/prisma");
const chain = require("./services/blockchain.service");
const { reconcilePending } = require("./services/reconcile.service");

async function start() {
  try {
    await prisma.$connect();
  } catch (e) {
    console.error("\n❌ Cannot connect to PostgreSQL. Check DATABASE_URL in backend/.env and that PostgreSQL is running.\n", e.message);
    process.exit(1);
  }

  const status = await chain.getStatus();
  if (!status.connected) console.warn(`⚠️  Blockchain node not reachable at ${env.rpcUrl}. Start it with: cd blockchain && npx hardhat node`);
  else if (!status.contractDeployed) console.warn("⚠️  Contract not deployed on this node. Run: cd blockchain && npm run deploy:local (then re-seed the database)");
  else {
    console.log(`⛓️  Connected to chain ${status.chainId}, contract ${status.contractAddress}, block #${status.blockNumber}`);
    reconcilePending().then((r) => r.length && console.log(`Reconciled ${r.length} pending transaction(s)`)).catch(() => {});
  }

  app.listen(env.port, () => {
    console.log(`🚀 API running on http://localhost:${env.port}/api  (frontend: ${env.frontendUrl})`);
  });
}

start();
