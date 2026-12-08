const fs = require("fs");
const path = require("path");

module.exports = async () => {
  const node = global.__HARDHAT__;
  if (node && !node.killed) {
    try {
      if (process.platform === "win32") require("child_process").execSync(`taskkill /pid ${node.pid} /T /F`);
      else process.kill(-node.pid, "SIGTERM");
    } catch { /* already stopped */ }
  }
  const state = path.join(__dirname, ".test-state.json");
  if (fs.existsSync(state)) fs.unlinkSync(state);
};
