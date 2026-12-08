const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable ${name}. Copy backend/.env.example to backend/.env and fill it in.`);
  }
  return value;
}

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5000),
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  corsOrigins: (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  rpcUrl: process.env.RPC_URL || "http://127.0.0.1:8545",
  chainId: Number(process.env.CHAIN_ID || 31337),
  contractAddress: process.env.CONTRACT_ADDRESS || "",
  // Hardhat account #0 private key — PUBLIC, development only. Never use on a real network.
  adminPrivateKey: required("ADMIN_PRIVATE_KEY"),
  walletEncryptionSecret: required("WALLET_ENCRYPTION_SECRET"),
  walletFundingEth: process.env.WALLET_FUNDING_ETH || "1",
  explorerUrl: process.env.BLOCK_EXPLORER_URL || "",
  universityName: process.env.UNIVERSITY_NAME || "Demo University",
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT || 20),
};

env.isTest = env.nodeEnv === "test";
env.isProduction = env.nodeEnv === "production";

module.exports = env;
