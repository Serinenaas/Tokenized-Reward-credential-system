// Runs in every test worker before the app is loaded.
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });
const state = JSON.parse(fs.readFileSync(path.join(__dirname, ".test-state.json"), "utf8"));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.RPC_URL = state.rpcUrl;
process.env.CONTRACT_ADDRESS = state.contractAddress;
process.env.TX_TIMEOUT_MS = "30000";
