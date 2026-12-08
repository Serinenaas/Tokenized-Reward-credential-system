/**
 * Core reward flow against a real Hardhat node + PostgreSQL:
 * event creation, verification, on-chain awarding, duplicate prevention,
 * redemption, insufficient balance and credential verification.
 */
const { api, prisma, chain, createAdmin, registerStudent, createOrganizer, createEvent, bearer } = require("./helpers");

let admin, organizer, otherOrganizer, student, event, workshop, badge, reward;

beforeAll(async () => {
  admin = await createAdmin();
  const b = await api().post("/api/badges").set(bearer(admin.token)).send({ name: `Hackathon Participant ${Date.now()}`, description: "Joined a hackathon", requirement: "Attend a hackathon" });
  badge = b.body.data;
  event = await createEvent(admin.token, { title: "AI Hackathon", category: "HACKATHON", points: 150, badgeId: badge.id });
  workshop = await createEvent(admin.token, { title: "Python Workshop", points: 100 });
  organizer = await createOrganizer(admin.token, [event.id, workshop.id]);
  otherOrganizer = await createOrganizer(admin.token, []);
  student = await registerStudent({ firstName: "Sara" });
  const r = await api().post("/api/rewards").set(bearer(admin.token)).send({ name: `Free Workshop ${Date.now()}`, description: "A free workshop seat", pointsCost: 200, quantity: 5 });
  reward = r.body.data;
});

afterAll(() => prisma.$disconnect());

async function requestAndApprove(ev, opts = {}) {
  const req = await api().post("/api/participations").set(bearer(student.token)).send({ eventId: ev.id, evidence: "I was there" });
  expect(req.status).toBe(201);
  return api().post(`/api/participations/${req.body.data.id}/approve`).set(bearer(opts.token || organizer.token)).send({ notes: "Confirmed", processReward: true });
}

describe("Events", () => {
  test("admin creates an event with the points value", async () => {
    expect(event.points).toBe(150);
    expect(event.badgeId).toBe(badge.id);
  });

  test("validates event input", async () => {
    const res = await api().post("/api/events").set(bearer(admin.token)).send({ title: "x", description: "short", category: "WORKSHOP", startDate: "2026-01-02", endDate: "2026-01-01", points: 0 });
    expect(res.status).toBe(400);
  });

  test("organizers cannot create events or change points", async () => {
    const res = await api().put(`/api/events/${event.id}`).set(bearer(organizer.token)).send({ points: 5000 });
    expect(res.status).toBe(403);
  });
});

describe("Participation verification and points awarding", () => {
  let participationId;

  test("an organizer not assigned to the event cannot verify", async () => {
    const req = await api().post("/api/participations").set(bearer(student.token)).send({ eventId: event.id });
    expect(req.status).toBe(201);
    participationId = req.body.data.id;
    const res = await api().post(`/api/participations/${participationId}/approve`).set(bearer(otherOrganizer.token)).send({ processReward: true });
    expect(res.status).toBe(403);
  });

  test("students cannot approve their own participation", async () => {
    const res = await api().post(`/api/participations/${participationId}/approve`).set(bearer(student.token)).send({});
    expect(res.status).toBe(403);
  });

  test("assigned organizer verifies and the contract awards exactly the event points", async () => {
    const res = await api()
      .post(`/api/participations/${participationId}/approve`)
      .set(bearer(organizer.token))
      // a malicious client-sent points value is ignored (stripped by validation)
      .send({ notes: "Signed in at the door", processReward: true, points: 9999 });
    expect(res.status).toBe(200);
    expect(res.body.data.rewardStatus).toBe("AWARDED");
    expect(res.body.data.pointsAwarded).toBe(150);
    expect(await chain.getBalance(student.user.walletAddress)).toBe(150);

    const tx = await prisma.blockchainTransaction.findFirst({ where: { participationId, type: "AWARD" } });
    expect(tx.status).toBe("CONFIRMED");
    expect(tx.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    const receipt = await chain.getProvider().getTransactionReceipt(tx.txHash);
    expect(receipt.status).toBe(1);
  });

  test("the student receives the badge and an on-chain credential", async () => {
    const badges = await api().get("/api/students/me/badges").set(bearer(student.token));
    expect(badges.body.data.find((b) => b.id === badge.id).earned).toBe(true);
    const creds = await api().get("/api/students/me/credentials").set(bearer(student.token));
    expect(creds.body.data).toHaveLength(1);
    expect(creds.body.data[0].txHash).toBeTruthy();
    expect(creds.body.data[0].verificationUrl).toContain(`/verify/${creds.body.data[0].credentialId}`);
  });

  test("duplicate awards are prevented (API and contract)", async () => {
    const again = await api().post(`/api/participations/${participationId}/process-reward`).set(bearer(organizer.token));
    expect(again.status).toBe(409);
    const dupRequest = await api().post("/api/participations").set(bearer(student.token)).send({ eventId: event.id });
    expect(dupRequest.status).toBe(409);
    expect(await chain.getBalance(student.user.walletAddress)).toBe(150);

    // Directly at the contract level: the same achievement id is rejected
    const p = await prisma.participation.findUnique({ where: { id: participationId }, include: { credential: true } });
    const contract = chain.getContract(chain.getAdminWallet());
    await expect(contract.awardPoints(student.user.walletAddress, 150, p.achievementId, "0x" + "11".repeat(32))).rejects.toThrow();
  });

  test("a second event brings the balance to 250", async () => {
    const res = await requestAndApprove(workshop);
    expect(res.status).toBe(200);
    expect(await chain.getBalance(student.user.walletAddress)).toBe(250);
    const overview = await api().get("/api/students/me/overview").set(bearer(student.token));
    expect(overview.body.data.balance).toBe(250);
    expect(overview.body.data.onChainVerified).toBe(true);
  });

  test("rejected requests are not rewarded", async () => {
    const ev = await createEvent(admin.token, { points: 40 });
    const req = await api().post("/api/participations").set(bearer(student.token)).send({ eventId: ev.id });
    const res = await api().post(`/api/participations/${req.body.data.id}/reject`).set(bearer(admin.token)).send({ notes: "No evidence of attendance" });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("REJECTED");
    const retry = await api().post(`/api/participations/${req.body.data.id}/process-reward`).set(bearer(admin.token));
    expect(retry.status).toBe(409);
    expect(await chain.getBalance(student.user.walletAddress)).toBe(250);
  });
});

describe("Reward redemption", () => {
  test("rejects redemption with an insufficient balance", async () => {
    const poor = await registerStudent();
    const res = await api().post("/api/redemptions").set(bearer(poor.token)).send({ rewardId: reward.id });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Insufficient points/);
    expect(res.body.details.missing).toBe(200);
    const r = await prisma.reward.findUnique({ where: { id: reward.id } });
    expect(r.quantity).toBe(5);
  });

  test("redeems a 200-point reward: balance 250 -> 50", async () => {
    const res = await api().post("/api/redemptions").set(bearer(student.token)).send({ rewardId: reward.id, pointsCost: 1 });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("COMPLETED");
    expect(res.body.data.pointsSpent).toBe(200); // the client-sent cost is ignored
    expect(res.body.data.txHash).toMatch(/^0x/);
    expect(await chain.getBalance(student.user.walletAddress)).toBe(50);
    const r = await prisma.reward.findUnique({ where: { id: reward.id } });
    expect(r.quantity).toBe(4);
  });

  test("a second redemption fails (only 50 points left) and releases nothing", async () => {
    const res = await api().post("/api/redemptions").set(bearer(student.token)).send({ rewardId: reward.id });
    expect(res.status).toBe(400);
    expect(await chain.getBalance(student.user.walletAddress)).toBe(50);
  });

  test("replaying a redemption id is rejected by the contract", async () => {
    const red = await prisma.redemption.findFirst({ where: { studentId: student.user.id, status: "COMPLETED" } });
    const s = await prisma.user.findUnique({ where: { id: student.user.id } });
    const signer = chain.signerForUser(s);
    await expect(chain.getContract(signer).redeemPoints(10, red.redemptionKey)).rejects.toThrow();
    expect(await chain.getBalance(student.user.walletAddress)).toBe(50);
  });

  test("points history shows awards and the redemption", async () => {
    const res = await api().get("/api/students/me/points-history").set(bearer(student.token));
    const kinds = res.body.data.filter((t) => t.status === "CONFIRMED").map((t) => `${t.type}:${t.points}`);
    expect(kinds).toEqual(expect.arrayContaining(["AWARD:150", "AWARD:100", "REDEEM:200"]));
  });
});

describe("Credential verification", () => {
  let credential;
  beforeAll(async () => {
    const res = await api().get("/api/students/me/credentials").set(bearer(student.token));
    credential = res.body.data[0];
  });

  test("public verification confirms a valid credential without personal data", async () => {
    const res = await api().get(`/api/credentials/verify/${credential.credentialId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("VERIFIED");
    expect(res.body.data.chain.registered).toBe(true);
    expect(JSON.stringify(res.body.data)).not.toContain(student.user.email);
    expect(res.body.data.holder).toBe("Sara T.");
  });

  test("unknown credential ids are INVALID", async () => {
    const res = await api().get("/api/credentials/verify/TRS-DOESNOTEXIST");
    expect(res.body.data.status).toBe("INVALID");
  });

  test("tampering with the database record makes the credential INVALID", async () => {
    const original = await prisma.credential.findUnique({ where: { credentialId: credential.credentialId } });
    await prisma.credential.update({ where: { id: original.id }, data: { title: "Hackathon Winner (forged)" } });
    const res = await api().get(`/api/credentials/verify/${credential.credentialId}`);
    expect(res.body.data.status).toBe("INVALID");
    await prisma.credential.update({ where: { id: original.id }, data: { title: original.title } });
    const ok = await api().get(`/api/credentials/verify/${credential.credentialId}`);
    expect(ok.body.data.status).toBe("VERIFIED");
  });

  test("revoked credentials show as REVOKED", async () => {
    const ev = await createEvent(admin.token, { points: 30 });
    const req = await api().post("/api/participations").set(bearer(student.token)).send({ eventId: ev.id });
    await api().post(`/api/participations/${req.body.data.id}/approve`).set(bearer(admin.token)).send({ processReward: true });
    const c = await prisma.credential.findFirst({ where: { participationId: req.body.data.id } });
    const res = await api().post(`/api/credentials/${c.id}/revoke`).set(bearer(admin.token)).send({ reason: "Issued by mistake" });
    expect(res.status).toBe(200);
    const v = await api().get(`/api/credentials/verify/${c.credentialId}`);
    expect(v.body.data.status).toBe("REVOKED");
  });
});

describe("Blockchain transactions", () => {
  test("admin lists confirmed transactions with hashes", async () => {
    const res = await api().get("/api/blockchain/transactions?type=AWARD").set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    const detail = await api().get(`/api/blockchain/transactions/${res.body.data.items[0].id}`).set(bearer(admin.token));
    expect(detail.body.data.onChain.status).toBe("success");
    expect(detail.body.data.onChain.events.map((e) => e.name)).toContain("PointsAwarded");
  });
});
