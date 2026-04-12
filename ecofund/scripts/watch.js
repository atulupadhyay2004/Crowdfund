const { ethers } = require("hardhat");

async function main() {
  console.log("👀 Watching for new blocks and transactions...\n");
  console.log("Network :", (await ethers.provider.getNetwork()).name);
  console.log("Block   :", await ethers.provider.getBlockNumber(), "\n");
  console.log("─".repeat(50));

  ethers.provider.on("block", async (blockNumber) => {
    const block = await ethers.provider.getBlock(blockNumber, true);
    const time  = new Date(block.timestamp * 1000).toLocaleTimeString();
    const txs   = block.transactions ?? block.prefetchedTransactions ?? [];

    console.log(`\n🟢 Block #${blockNumber}  [${time}]`);
    console.log(`   Transactions: ${txs.length}`);

    if (txs.length === 0) {
      console.log("   (no transactions)");
      return;
    }

    for (const tx of txs) {
      const txHash = typeof tx === "string" ? tx : tx.hash;
      if (!txHash) {
        console.log("   ⚠️ Skipping transaction with missing hash:", tx);
        continue;
      }

      const txObj = typeof tx === "string"
        ? await ethers.provider.getTransaction(txHash)
        : tx;
      const receipt = await ethers.provider.getTransactionReceipt(txHash);
      const status  = receipt.status === 1 ? "✅ Success" : "❌ Failed";
      const isContract = txObj?.data && txObj.data !== "0x";

      console.log(`\n   📦 Tx: ${txHash}`);
      console.log(`   Status  : ${status}`);
      console.log(`   From    : ${txObj?.from ?? receipt.from}`);
      console.log(`   To      : ${txObj?.to ?? receipt.to}`);
      console.log(`   Value   : ${txObj?.value ? ethers.formatEther(txObj.value) : "0"} ETH`);
      console.log(`   Gas used: ${receipt.gasUsed.toString()}`);
      console.log(`   Type    : ${isContract ? "📝 Contract Call" : "💸 ETH Transfer"}`);
      console.log(`   Logs    : ${receipt.logs.length} event(s)`);
      console.log("   " + "─".repeat(46));
    }
  });

  // Keep the process alive forever
  await new Promise(() => {});
}

main().catch(console.error);