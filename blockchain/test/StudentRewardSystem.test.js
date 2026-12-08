const { expect } = require("chai");
const { ethers } = require("hardhat");

const id = (s) => ethers.id(s); // keccak256 of a UTF-8 string -> bytes32

describe("StudentRewardSystem", function () {
  let contract, admin, organizer, student, other;

  beforeEach(async () => {
    [admin, organizer, student, other] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("StudentRewardSystem");
    contract = await Factory.deploy();
    await contract.waitForDeployment();
    await contract.connect(admin).setOrganizer(organizer.address, true);
  });

  describe("Role management", () => {
    it("sets the deployer as admin", async () => {
      expect(await contract.admin()).to.equal(admin.address);
    });

    it("emits OrganizerAuthorizationChanged and tracks authorization", async () => {
      await expect(contract.setOrganizer(other.address, true))
        .to.emit(contract, "OrganizerAuthorizationChanged")
        .withArgs(other.address, true, admin.address);
      expect(await contract.isAuthorized(other.address)).to.equal(true);
      await contract.setOrganizer(other.address, false);
      expect(await contract.isAuthorized(other.address)).to.equal(false);
    });

    it("rejects organizer changes from non-admins", async () => {
      await expect(contract.connect(organizer).setOrganizer(other.address, true))
        .to.be.revertedWithCustomError(contract, "NotAdmin");
    });
  });

  describe("Awarding points", () => {
    it("awards points successfully and emits events", async () => {
      const ach = id("achievement:1");
      const hash = id("credential:1");
      await expect(contract.connect(organizer).awardPoints(student.address, 150, ach, hash))
        .to.emit(contract, "PointsAwarded")
        .withArgs(student.address, ach, 150, 150, organizer.address)
        .and.to.emit(contract, "AchievementRegistered")
        .withArgs(ach, hash, student.address, organizer.address);
      expect(await contract.getBalance(student.address)).to.equal(150);
      expect(await contract.totalPointsAwarded()).to.equal(150);
    });

    it("rejects unauthorized awarding", async () => {
      await expect(contract.connect(other).awardPoints(student.address, 100, id("a"), id("h")))
        .to.be.revertedWithCustomError(contract, "NotAuthorized");
    });

    it("prevents a student from awarding themselves", async () => {
      await expect(contract.connect(student).awardPoints(student.address, 100, id("a"), id("h")))
        .to.be.revertedWithCustomError(contract, "NotAuthorized");
      // even an authorized account cannot award itself
      await expect(contract.connect(organizer).awardPoints(organizer.address, 100, id("a"), id("h")))
        .to.be.revertedWithCustomError(contract, "InvalidAddress");
    });

    it("rejects duplicate achievements", async () => {
      const ach = id("achievement:dup");
      await contract.connect(organizer).awardPoints(student.address, 100, ach, id("h1"));
      await expect(contract.connect(organizer).awardPoints(student.address, 100, ach, id("h2")))
        .to.be.revertedWithCustomError(contract, "AchievementAlreadyRegistered")
        .withArgs(ach);
      expect(await contract.getBalance(student.address)).to.equal(100);
    });

    it("rejects a reused credential hash", async () => {
      await contract.connect(organizer).awardPoints(student.address, 100, id("a1"), id("same"));
      await expect(contract.connect(organizer).awardPoints(student.address, 100, id("a2"), id("same")))
        .to.be.revertedWithCustomError(contract, "CredentialAlreadyRegistered");
    });

    it("validates wallet, amount, identifier and hash", async () => {
      const c = contract.connect(organizer);
      await expect(c.awardPoints(ethers.ZeroAddress, 10, id("a"), id("h"))).to.be.revertedWithCustomError(contract, "InvalidAddress");
      await expect(c.awardPoints(student.address, 0, id("a"), id("h"))).to.be.revertedWithCustomError(contract, "InvalidAmount");
      await expect(c.awardPoints(student.address, 10001, id("a"), id("h"))).to.be.revertedWithCustomError(contract, "InvalidAmount");
      await expect(c.awardPoints(student.address, 10, ethers.ZeroHash, id("h"))).to.be.revertedWithCustomError(contract, "InvalidIdentifier");
      await expect(c.awardPoints(student.address, 10, id("a"), ethers.ZeroHash)).to.be.revertedWithCustomError(contract, "InvalidHash");
    });
  });

  describe("Redeeming points", () => {
    beforeEach(async () => {
      await contract.connect(organizer).awardPoints(student.address, 250, id("a1"), id("h1"));
    });

    it("redeems successfully and emits PointsRedeemed", async () => {
      const rid = id("redemption:1");
      await expect(contract.connect(student).redeemPoints(200, rid))
        .to.emit(contract, "PointsRedeemed")
        .withArgs(student.address, rid, 200, 50);
      expect(await contract.getBalance(student.address)).to.equal(50);
      const [balance, earned, spent] = await contract.getStudentSummary(student.address);
      expect([balance, earned, spent]).to.deep.equal([50n, 250n, 200n]);
      expect(await contract.isRedemptionProcessed(rid)).to.equal(true);
    });

    it("rejects insufficient balances", async () => {
      await expect(contract.connect(student).redeemPoints(300, id("r")))
        .to.be.revertedWithCustomError(contract, "InsufficientBalance")
        .withArgs(250, 300);
      expect(await contract.getBalance(student.address)).to.equal(250);
    });

    it("prevents duplicate (replayed) redemptions", async () => {
      const rid = id("redemption:same");
      await contract.connect(student).redeemPoints(100, rid);
      await expect(contract.connect(student).redeemPoints(100, rid))
        .to.be.revertedWithCustomError(contract, "RedemptionAlreadyProcessed")
        .withArgs(rid);
      expect(await contract.getBalance(student.address)).to.equal(150);
    });

    it("only spends the caller's own balance", async () => {
      await expect(contract.connect(other).redeemPoints(100, id("r-other")))
        .to.be.revertedWithCustomError(contract, "InsufficientBalance");
    });
  });

  describe("Achievements and credential verification", () => {
    it("registers achievements without points and blocks duplicates", async () => {
      const ach = id("badge:winner");
      await expect(contract.connect(admin).registerAchievement(student.address, ach, id("cred-w")))
        .to.emit(contract, "AchievementRegistered");
      expect(await contract.isAchievementRegistered(ach)).to.equal(true);
      expect(await contract.getBalance(student.address)).to.equal(0);
      await expect(contract.registerAchievement(student.address, ach, id("cred-w2")))
        .to.be.revertedWithCustomError(contract, "AchievementAlreadyRegistered");
    });

    it("verifies registered credential hashes and rejects unknown ones", async () => {
      const ach = id("a-verify");
      const hash = id("h-verify");
      await contract.connect(organizer).awardPoints(student.address, 50, ach, hash);
      const res = await contract.verifyCredential(hash);
      expect(res.exists).to.equal(true);
      expect(res.valid).to.equal(true);
      expect(res.student).to.equal(student.address);
      expect(res.achievementId).to.equal(ach);
      expect(res.issuer).to.equal(organizer.address);

      const unknown = await contract.verifyCredential(id("nope"));
      expect(unknown.exists).to.equal(false);
      expect(unknown.valid).to.equal(false);
    });

    it("lets the admin revoke a credential", async () => {
      const hash = id("h-revoke");
      await contract.connect(organizer).awardPoints(student.address, 50, id("a-revoke"), hash);
      await expect(contract.connect(organizer).revokeCredential(hash)).to.be.revertedWithCustomError(contract, "NotAdmin");
      await expect(contract.revokeCredential(hash)).to.emit(contract, "CredentialRevoked").withArgs(hash, admin.address);
      const res = await contract.verifyCredential(hash);
      expect(res.valid).to.equal(false);
      expect(res.revoked).to.equal(true);
      await expect(contract.revokeCredential(hash)).to.be.revertedWithCustomError(contract, "CredentialAlreadyRevoked");
    });
  });
});
