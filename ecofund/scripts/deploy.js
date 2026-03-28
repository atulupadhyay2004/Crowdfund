const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("\n🌿 Deploying EcoFund...\n");

  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);

  console.log("Deployer :", deployer.address);
  console.log("Balance  :", ethers.formatEther(balance), "ETH\n");

  const EcoFund = await ethers.getContractFactory("EcoFund");
  const contract = await EcoFund.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("✅ EcoFund deployed to:", address);

  // Write deployment.json so frontend picks it up automatically
  const info = {
    contractAddress: address,
    network: "localhost",
    chainId: 31337,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address
  };

  const outPath = path.join(__dirname, "../frontend/deployment.json");
  fs.writeFileSync(outPath, JSON.stringify(info, null, 2));
  console.log("📋 Written to frontend/deployment.json\n");
  console.log("👉 Open frontend/index.html in your browser — you're ready!\n");
}

main().catch(e => { console.error(e); process.exit(1); });
