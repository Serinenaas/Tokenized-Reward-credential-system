/**
 * Deploys StudentRewardSystem and writes the address + ABI where the backend
 * can find them:
 *   - blockchain/deployments/<network>.json
 *   - backend/src/config/contract.json   (read automatically by the backend)
 */
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = hre.network.name;
  console.log(`Deploying StudentRewardSystem to "${network}" with ${deployer.address} ...`);

  const Factory = await hre.ethers.getContractFactory("StudentRewardSystem");
  const contract = await Factory.deploy();
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  const receipt = await contract.deploymentTransaction().wait();

  const artifact = await hre.artifacts.readArtifact("StudentRewardSystem");
  const info = {
    network,
    chainId: Number((await hre.ethers.provider.getNetwork()).chainId),
    address,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    blockNumber: receipt.blockNumber,
    abi: artifact.abi,
  };

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  fs.writeFileSync(path.join(deploymentsDir, `${network}.json`), JSON.stringify(info, null, 2));

  const backendConfig = path.join(__dirname, "..", "..", "backend", "src", "config", "contract.json");
  if (fs.existsSync(path.dirname(backendConfig))) {
    fs.writeFileSync(backendConfig, JSON.stringify(info, null, 2));
    console.log(`Wrote contract address + ABI to backend/src/config/contract.json`);
  }

  console.log(`\nStudentRewardSystem deployed at: ${address}`);
  console.log(`Set CONTRACT_ADDRESS=${address} in backend/.env (optional: the backend also reads contract.json)\n`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
