// test/EcoFund.test.js
// Run with: npx hardhat test

const { expect } = require("chai");
const { ethers }  = require("hardhat");
const { time }    = require("@nomicfoundation/hardhat-network-helpers");

describe("EcoFund", function () {
  let ecofund, owner, creator, donor1, donor2, recipient;

  const ETH = (n) => ethers.parseEther(String(n));
  const GOAL = ETH(5);
  const DAYS = 30;

  beforeEach(async () => {
    [owner, creator, donor1, donor2, recipient] = await ethers.getSigners();
    const EcoFund = await ethers.getContractFactory("EcoFund");
    ecofund = await EcoFund.deploy();
  });

  // ── CREATE ────────────────────────────────────────────────────
  describe("createCampaign", () => {
    it("creates a campaign and emits event", async () => {
      await expect(
        ecofund.connect(creator).createCampaign(
          "Save the Amazon", "Description", "Reforestation",
          "Brazil", "1 ETH = 500 trees", GOAL, DAYS
        )
      ).to.emit(ecofund, "CampaignCreated").withArgs(1, creator.address, "Save the Amazon", GOAL, await getDeadline(DAYS));
      expect(await ecofund.campaignCount()).to.equal(1);
    });

    it("reverts with empty title", async () => {
      await expect(
        ecofund.connect(creator).createCampaign("","desc","cat","loc","ms", GOAL, DAYS)
      ).to.be.revertedWith("Title required");
    });

    it("reverts with zero goal", async () => {
      await expect(
        ecofund.connect(creator).createCampaign("T","D","C","L","M", 0, DAYS)
      ).to.be.revertedWith("Goal must be > 0");
    });

    it("reverts with duration out of range", async () => {
      await expect(
        ecofund.connect(creator).createCampaign("T","D","C","L","M", GOAL, 400)
      ).to.be.revertedWith("Duration: 1–365 days");
    });
  });

  // ── DONATE ────────────────────────────────────────────────────
  describe("donate", () => {
    beforeEach(() => makeCampaign());

    it("records donation and updates raised", async () => {
      await ecofund.connect(donor1).donate(1, "Go green!", { value: ETH(1) });
      const c = await ecofund.getCampaign(1);
      expect(c.raised).to.equal(ETH(1));
      expect(await ecofund.getDonation(1, donor1.address)).to.equal(ETH(1));
    });

    it("emits Donated event", async () => {
      await expect(
        ecofund.connect(donor1).donate(1, "Great cause", { value: ETH(1) })
      ).to.emit(ecofund, "Donated").withArgs(1, donor1.address, ETH(1), "Great cause");
    });

    it("accumulates multiple donations from same donor", async () => {
      await ecofund.connect(donor1).donate(1, "", { value: ETH(1) });
      await ecofund.connect(donor1).donate(1, "", { value: ETH(2) });
      expect(await ecofund.getDonation(1, donor1.address)).to.equal(ETH(3));
      const c = await ecofund.getCampaign(1);
      expect(c.donorCount).to.equal(1); // still 1 unique donor
    });

    it("reverts on zero value", async () => {
      await expect(
        ecofund.connect(donor1).donate(1, "", { value: 0 })
      ).to.be.revertedWith("Send ETH to donate");
    });

    it("reverts after deadline", async () => {
      await time.increase(DAYS * 24 * 3600 + 1);
      await expect(
        ecofund.connect(donor1).donate(1, "", { value: ETH(1) })
      ).to.be.revertedWith("Campaign deadline passed");
    });
  });

  // ── SPEND ─────────────────────────────────────────────────────
  describe("spendFunds", () => {
    beforeEach(async () => {
      await makeCampaign();
      await ecofund.connect(donor1).donate(1, "", { value: ETH(3) });
      await ecofund.connect(donor2).donate(1, "", { value: ETH(2) });
    });

    it("sends ETH to recipient and emits event", async () => {
      const before = await ethers.provider.getBalance(recipient.address);
      await ecofund.connect(creator).spendFunds(1, recipient.address, ETH(2), "Tree nursery");
      const after = await ethers.provider.getBalance(recipient.address);
      expect(after - before).to.equal(ETH(2));
    });

    it("tracks total spent", async () => {
      await ecofund.connect(creator).spendFunds(1, recipient.address, ETH(1), "Phase 1");
      await ecofund.connect(creator).spendFunds(1, recipient.address, ETH(2), "Phase 2");
      const c = await ecofund.getCampaign(1);
      expect(c.spent).to.equal(ETH(3));
      expect(c.spendCount).to.equal(2);
    });

    it("reverts if not creator", async () => {
      await expect(
        ecofund.connect(donor1).spendFunds(1, recipient.address, ETH(1), "Bad")
      ).to.be.revertedWith("Not campaign creator");
    });

    it("reverts if amount exceeds available", async () => {
      await expect(
        ecofund.connect(creator).spendFunds(1, recipient.address, ETH(6), "Too much")
      ).to.be.revertedWith("Invalid amount");
    });
  });

  // ── CLOSE & REFUND ────────────────────────────────────────────
  describe("closeCampaign + refunds", () => {
    beforeEach(async () => {
      await makeCampaign();
      // donor1 donates 3 ETH (60%), donor2 donates 2 ETH (40%)
      await ecofund.connect(donor1).donate(1, "", { value: ETH(3) });
      await ecofund.connect(donor2).donate(1, "", { value: ETH(2) });
    });

    it("refunds full amount if nothing spent", async () => {
      const b1Before = await ethers.provider.getBalance(donor1.address);
      const b2Before = await ethers.provider.getBalance(donor2.address);

      await ecofund.connect(creator).closeCampaign(1);

      const b1After = await ethers.provider.getBalance(donor1.address);
      const b2After = await ethers.provider.getBalance(donor2.address);

      // donor1 gets back ~3 ETH (60% of 5)
      expect(b1After - b1Before).to.be.closeTo(ETH(3), ETH(0.01));
      // donor2 gets back ~2 ETH (40% of 5)
      expect(b2After - b2Before).to.be.closeTo(ETH(2), ETH(0.01));
    });

    it("refunds only unspent portion proportionally", async () => {
      // Spend 2 ETH first
      await ecofund.connect(creator).spendFunds(1, recipient.address, ETH(2), "Phase 1");
      // 3 ETH remaining — donor1 (60%) gets 1.8 ETH, donor2 (40%) gets 1.2 ETH

      const b1Before = await ethers.provider.getBalance(donor1.address);
      const b2Before = await ethers.provider.getBalance(donor2.address);

      await ecofund.connect(creator).closeCampaign(1);

      const b1After = await ethers.provider.getBalance(donor1.address);
      const b2After = await ethers.provider.getBalance(donor2.address);

      expect(b1After - b1Before).to.be.closeTo(ETH(1.8), ETH(0.01));
      expect(b2After - b2Before).to.be.closeTo(ETH(1.2), ETH(0.01));
    });

    it("emits Refunded events", async () => {
      const tx = ecofund.connect(creator).closeCampaign(1);
      await expect(tx).to.emit(ecofund, "Refunded");
      await expect(tx).to.emit(ecofund, "CampaignClosed");
    });

    it("reverts double-close", async () => {
      await ecofund.connect(creator).closeCampaign(1);
      await expect(
        ecofund.connect(creator).closeCampaign(1)
      ).to.be.revertedWith("Already closed");
    });

    it("non-creator can trigger close after deadline", async () => {
      await time.increase(DAYS * 24 * 3600 + 1);
      await expect(
        ecofund.connect(donor1).closeCampaign(1)
      ).to.emit(ecofund, "CampaignClosed");
    });

    it("non-creator cannot close before deadline", async () => {
      await expect(
        ecofund.connect(donor1).closeCampaign(1)
      ).to.be.revertedWith("Only creator can close early");
    });
  });

  // ── READ ──────────────────────────────────────────────────────
  describe("read functions", () => {
    it("getCampaigns returns paginated list", async () => {
      await makeCampaign(); await makeCampaign(); await makeCampaign();
      const result = await ecofund.getCampaigns(1, 2);
      expect(result.length).to.equal(2);
      expect(result[0].id).to.equal(1);
      expect(result[1].id).to.equal(2);
    });

    it("getDonors returns donor list", async () => {
      await makeCampaign();
      await ecofund.connect(donor1).donate(1, "", { value: ETH(1) });
      await ecofund.connect(donor2).donate(1, "", { value: ETH(1) });
      const donors = await ecofund.getDonors(1);
      expect(donors).to.include(donor1.address);
      expect(donors).to.include(donor2.address);
    });

    it("getCampaignSpends returns spend records", async () => {
      await makeCampaign();
      await ecofund.connect(donor1).donate(1, "", { value: ETH(3) });
      await ecofund.connect(creator).spendFunds(1, recipient.address, ETH(1), "Supplies");
      const spends = await ecofund.getCampaignSpends(1);
      expect(spends.length).to.equal(1);
      expect(spends[0].purpose).to.equal("Supplies");
    });
  });

  // ── HELPERS ───────────────────────────────────────────────────
  async function makeCampaign() {
    await ecofund.connect(creator).createCampaign(
      "Test Campaign", "Test desc", "Reforestation",
      "Brazil", "Milestone", GOAL, DAYS
    );
  }

  async function getDeadline(days) {
    const block = await ethers.provider.getBlock("latest");
    return block.timestamp + days * 24 * 3600;
  }
});
