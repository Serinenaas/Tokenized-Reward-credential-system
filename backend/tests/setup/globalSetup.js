/**
 * Test environment:
 *  - starts a throw-away Hardhat node on port 8546 (from ../blockchain)
 *  - deploys a fresh StudentRewardSystem contract
 *  - resets the TEST database (TEST_DATABASE_URL) with Prisma migrations
 */
const { spawn, execSync } = require("child_process");
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

const BLOCKCHAIN_DIR = path.join(__dirname, "..", "..", "..", "blockchain");
const STATE_FILE = path.join(__dirname, ".test-state.json");
const PORT = 8546;

function waitForNode(child) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Hardhat node did not start within 120s")), 120000);
    const onData = (buf) => {
      if (buf.toString().includes("Started HTTP")) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", (b) => process.stderr.write(b));
    child.on("exit", (code) => reject(new Error(`Hardhat node exited with code ${code}`)));
  });
}

module.exports = async () => {
  const testDb = process.env.TEST_DATABASE_URL;
  if (!testDb) throw new Error("TEST_DATABASE_URL is not set in backend/.env");
  if (testDb === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL must be different from DATABASE_URL (the test DB is wiped)");

  console.log("\n[test] compiling contract and starting Hardhat node on port", PORT);
  execSync("npx hardhat compile --quiet", { cwd: BLOCKCHAIN_DIR, stdio: "inherit", shell: true });
  const node = spawn("npx", ["hardhat", "node", "--port", String(PORT)], { cwd: BLOCKCHAIN_DIR, shell: true, detached: process.platform !== "win32" });
  global.__HARDHAT__ = node;
  await waitForNode(node);

  const { ethers } = require("ethers");
  const artifact = JSON.parse(fs.readFileSync(path.join(BLOCKCHAIN_DIR, "artifacts/contracts/StudentRewardSystem.sol/StudentRewardSystem.json"), "utf8"));
  const provider = new ethers.JsonRpcProvider(`http://127.0.0.1:${PORT}`, 31337, { staticNetwork: true });
  const admin = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);
  const contract = await new ethers.ContractFactory(artifact.abi, artifact.bytecode, admin).deploy();
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log("[test] contract deployed at", address);

  console.log("[test] resetting test database");
  execSync("npx prisma migrate reset --force --skip-seed --skip-generate", {
    cwd: path.join(__dirname, "..", ".."),
    env: { ...process.env, DATABASE_URL: testDb },
    stdio: "inherit",
    shell: true,
  });

  fs.writeFileSync(STATE_FILE, JSON.stringify({ rpcUrl: `http://127.0.0.1:${PORT}`, contractAddress: address, pid: node.pid }));
};
