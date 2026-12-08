/**
 * End-to-end scenario from the project brief, executed against the RUNNING
 * application (backend + Hardhat node + seeded database):
 *
 *   npm run e2e                (API_URL defaults to http://localhost:5000/api)
 *
 * It creates a brand-new student "Sara" each time, so it can be run repeatedly.
 */
const API = process.env.API_URL || "http://localhost:5000/api";
const ADMIN = { email: "admin@demo-university.edu", password: "Admin123!" };
const ORGANIZER = { email: "organizer@demo-university.edu", password: "Organizer123!" };

let step = 0;
const ok = (msg) => console.log(`  ✅ ${++step}. ${msg}`);
function assert(cond, msg) {
  if (!cond) {
    console.error(`  ❌ ${msg}`);
    process.exit(1);
  }
}

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${json.message || res.statusText}`);
  return json.data;
}

async function main() {
  console.log(`\nRunning the Sara scenario against ${API}\n`);
  const status = await call("GET", "/blockchain/status");
  assert(status.connected && status.contractDeployed, "Blockchain node + contract must be running (see README)");

  // 1. Sara registers and logs in
  const email = `sara.${Date.now()}@demo-university.edu`;
  await call("POST", "/auth/register", { body: { firstName: "Sara", lastName: "Benali", email, password: "Student123!", department: "Computer Science" } });
  const sara = await call("POST", "/auth/login", { body: { email, password: "Student123!" } });
  ok(`Sara registered and logged in (wallet ${sara.user.walletAddress})`);

  // 2. Admin creates an AI Hackathon worth 150 points
  const admin = await call("POST", "/auth/login", { body: ADMIN });
  const org = await call("POST", "/auth/login", { body: ORGANIZER });
  const badges = await call("GET", "/badges", { token: admin.token });
  const hackBadge = badges.find((b) => b.name === "Hackathon Participant");
  const pyBadge = badges.find((b) => b.name === "Python Learner");
  const now = Date.now();
  const hackathon = await call("POST", "/events", {
    token: admin.token,
    body: {
      title: `AI Hackathon (E2E ${new Date(now).toLocaleTimeString()})`,
      description: "AI Hackathon created by the end-to-end scenario script.",
      category: "HACKATHON",
      startDate: new Date(now - 86400e3).toISOString(),
      endDate: new Date(now).toISOString(),
      points: 150,
      badgeId: hackBadge?.id,
      organizerIds: [org.user.id],
    },
  });
  ok(`Admin created "${hackathon.title}" worth ${hackathon.points} points`);

  // 3. Organizer confirms Sara's participation  /  4. contract awards 150 points
  const p1 = await call("POST", "/participations", { token: sara.token, body: { eventId: hackathon.id, evidence: "Built an AI study planner with my team." } });
  const awarded = await call("POST", `/participations/${p1.id}/approve`, { token: org.token, body: { notes: "Present all weekend", processReward: true } });
  assert(awarded.rewardStatus === "AWARDED", "participation should be AWARDED");
  ok("Organizer confirmed Sara's participation");
  let overview = await call("GET", "/students/me/overview", { token: sara.token });
  assert(overview.balance === 150, `balance should be 150, got ${overview.balance}`);
  ok(`Smart contract awarded 150 points (on-chain balance: ${overview.balance})`);

  // 5. Badge
  const myBadges = await call("GET", "/students/me/badges", { token: sara.token });
  assert(myBadges.some((b) => b.name === "Hackathon Participant" && b.earned), "badge should be earned");
  ok('Sara received the "Hackathon Participant" badge');

  // 6. Credential
  let creds = await call("GET", "/students/me/credentials", { token: sara.token });
  assert(creds.length === 1 && creds[0].txHash, "credential should be issued on-chain");
  ok(`Digital credential ${creds[0].credentialId} issued (tx ${creds[0].txHash.slice(0, 12)}…)`);

  // 7-8. Python Workshop worth 100 points -> 250
  const workshop = await call("POST", "/events", {
    token: admin.token,
    body: {
      title: `Python Workshop (E2E ${new Date(now).toLocaleTimeString()})`,
      description: "Python Workshop created by the end-to-end scenario script.",
      category: "WORKSHOP",
      startDate: new Date(now - 3600e3).toISOString(),
      endDate: new Date(now).toISOString(),
      points: 100,
      badgeId: pyBadge?.id,
      organizerIds: [org.user.id],
    },
  });
  const p2 = await call("POST", "/participations", { token: sara.token, body: { eventId: workshop.id } });
  await call("POST", `/participations/${p2.id}/approve`, { token: org.token, body: { processReward: true } });
  ok("Sara completed the Python Workshop (100 points)");
  overview = await call("GET", "/students/me/overview", { token: sara.token });
  assert(overview.balance === 250, `balance should be 250, got ${overview.balance}`);
  ok(`Sara's balance is now ${overview.balance} points`);

  // 9-10. Redeem a 200-point reward -> 50
  const rewards = await call("GET", "/rewards", { token: sara.token });
  const reward = rewards.find((r) => r.pointsCost === 200 && r.quantity > 0);
  assert(reward, "a 200-point reward with stock is required (run the seed)");
  const red = await call("POST", "/redemptions", { token: sara.token, body: { rewardId: reward.id } });
  assert(red.status === "COMPLETED", "redemption should be COMPLETED");
  ok(`Sara redeemed "${reward.name}" for 200 points`);
  overview = await call("GET", "/students/me/overview", { token: sara.token });
  assert(overview.balance === 50, `balance should be 50, got ${overview.balance}`);
  ok(`Sara's balance is now ${overview.balance} points`);

  // 11. All blockchain transactions
  const txs = await call("GET", "/blockchain/transactions?pageSize=100", { token: admin.token });
  const saraTx = txs.items.filter((t) => t.walletAddress === sara.user.walletAddress && ["AWARD", "REDEEM"].includes(t.type));
  assert(saraTx.length === 3 && saraTx.every((t) => t.status === "CONFIRMED"), "3 confirmed transactions expected");
  ok(`Blockchain transactions recorded: ${saraTx.map((t) => `${t.type === "AWARD" ? "+" : "-"}${t.points}`).join(", ")}`);

  // 12. Public verification
  creds = await call("GET", "/students/me/credentials", { token: sara.token });
  const verification = await call("GET", `/credentials/verify/${creds[creds.length - 1].credentialId}`);
  assert(verification.status === "VERIFIED", `credential should be VERIFIED, got ${verification.status}`);
  ok(`Public verification page confirms the credential is ${verification.status}`);

  console.log(`\n🎉 Scenario passed. Open http://localhost:5173/verify/${creds[creds.length - 1].credentialId} to see it in the browser.`);
  console.log(`   Log in as ${email} / Student123! to explore Sara's dashboard.\n`);
}

main().catch((e) => {
  console.error(`\n❌ ${e.message}\n`);
  process.exit(1);
});
