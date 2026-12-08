/**
 * Development seed. Requires the Hardhat node to be running and the contract
 * deployed (it performs REAL on-chain transactions for the demo history).
 *
 *   npm run seed           (or: npx prisma db seed)
 *
 * Passwords are for local development only.
 */
const prisma = require("../src/config/prisma");
const chain = require("../src/services/blockchain.service");
const users = require("../src/services/user.service");
const participations = require("../src/services/participation.service");
const redemptions = require("../src/services/redemption.service");
const credentials = require("../src/services/credential.service");
const settings = require("../src/services/settings.service");

const PASSWORDS = { admin: "Admin123!", organizer: "Organizer123!", student: "Student123!" };

const day = 24 * 60 * 60 * 1000;
const at = (offsetDays, hour = 9) => {
  const d = new Date(Date.now() + offsetDays * day);
  d.setHours(hour, 0, 0, 0);
  return d;
};

async function wipe() {
  // Order matters because of foreign keys.
  await prisma.$transaction([
    prisma.blockchainTransaction.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.activityLog.deleteMany(),
    prisma.redemption.deleteMany(),
    prisma.credential.deleteMany(),
    prisma.studentBadge.deleteMany(),
    prisma.participation.deleteMany(),
    prisma.eventOrganizer.deleteMany(),
    prisma.event.deleteMany(),
    prisma.reward.deleteMany(),
    prisma.badge.deleteMany(),
    prisma.setting.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

async function main() {
  console.log("⛓️  Checking blockchain ...");
  const status = await chain.assertReady().catch((e) => {
    console.error(`\n❌ ${e.message}\n   Terminal 1: cd blockchain && npx hardhat node\n   Terminal 2: cd blockchain && npm run deploy:local\n`);
    process.exit(1);
  });
  console.log(`   contract ${status.contractAddress} on chain ${status.chainId}`);

  console.log("🧹 Clearing existing data ...");
  await wipe();
  await settings.update({ universityName: process.env.UNIVERSITY_NAME || "Demo University", supportEmail: "rewards@demo-university.edu", allowSelfRegistration: true, pointsLabel: "points" });

  console.log("👤 Creating users ...");
  const adminWallet = chain.getAdminWallet();
  const admin = await prisma.user.create({
    data: {
      email: "admin@demo-university.edu",
      passwordHash: await users.hashPassword(PASSWORDS.admin),
      firstName: "Nadia",
      lastName: "Admin",
      role: "ADMIN",
      department: "IT Services",
      walletAddress: adminWallet.address,
      onChainAuthorized: true,
    },
  });

  const organizerData = [
    { email: "organizer@demo-university.edu", firstName: "Samir", lastName: "Khelifi", department: "Computer Science" },
    { email: "organizer2@demo-university.edu", firstName: "Claire", lastName: "Dubois", department: "Data Science Lab" },
  ];
  const organizers = [];
  for (const o of organizerData) organizers.push(await users.createUser({ ...o, password: PASSWORDS.organizer, role: "ORGANIZER" }, admin.id));

  const studentData = [
    { email: "student@demo-university.edu", firstName: "Serine", lastName: "Naas", department: "Computer Science", studentNumber: "STU-2026-0001" },
    { email: "karim@demo-university.edu", firstName: "Karim", lastName: "Mansouri", department: "Software Engineering", studentNumber: "STU-2026-0002" },
    { email: "ibtihal@demo-university.edu", firstName: "Ibtihal", lastName: "Djezzar", department: "Data Science", studentNumber: "STU-2026-0003" },
    { email: "hibatarrahmane@demo-university.edu", firstName: "Hibatarrahmane", lastName: "Remmach", department: "Electrical Engineering", studentNumber: "STU-2026-0004" },
    { email: "serine.boutiche@demo-university.edu", firstName: "Serine", lastName: "Boutiche", department: "Mathematics", studentNumber: "STU-2026-0005" },
  ];
  const students = [];
  for (const s of studentData) students.push(await users.createUser({ ...s, password: PASSWORDS.student, role: "STUDENT" }, admin.id));
  const [serineN, karim, ibtihal, hiba, serineB] = students;

  console.log("🏅 Creating badges ...");
  const badgeData = [
    { name: "Hackathon Participant", description: "Took part in a university hackathon and shipped a project.", category: "PARTICIPATION", icon: "Code2", color: "#7c3aed", requirement: "Verified participation in any hackathon" },
    { name: "Workshop Completed", description: "Completed a hands-on technical workshop.", category: "PARTICIPATION", icon: "Wrench", color: "#2563eb", requirement: "Verified attendance at a workshop" },
    { name: "AI Explorer", description: "Explored artificial intelligence through training and practice.", category: "SKILL", icon: "Brain", color: "#db2777", requirement: "Complete the Machine Learning Training" },
    { name: "Competition Winner", description: "Placed first in a university competition.", category: "EXCELLENCE", icon: "Trophy", color: "#d97706", requirement: "Awarded by the administration to competition winners" },
    { name: "Python Learner", description: "Learned the foundations of Python programming.", category: "SKILL", icon: "Terminal", color: "#059669", requirement: "Complete the Python Workshop" },
    { name: "Data Science Contributor", description: "Contributed a solution to a data science challenge.", category: "ACHIEVEMENT", icon: "BarChart3", color: "#0891b2", requirement: "Submit a verified entry to the Data Science Competition" },
  ];
  const badges = {};
  for (const b of badgeData) badges[b.name] = await prisma.badge.create({ data: b });

  console.log("📅 Creating events ...");
  const eventData = [
    { title: "AI Hackathon", category: "HACKATHON", points: 150, badge: "Hackathon Participant", start: -20, end: -19, location: "Innovation Hub, Building C", capacity: 120, organizers: [0, 1],
      description: "A 24-hour hackathon where teams build AI-powered solutions to real campus problems. Mentors from industry, prizes for the top three teams, and free food all night." },
    { title: "Python Workshop", category: "WORKSHOP", points: 100, badge: "Python Learner", start: -12, end: -12, location: "Lab 2.14", capacity: 40, organizers: [0],
      description: "Hands-on introduction to Python: variables, control flow, functions, and working with data using pandas. Bring your laptop — no prior experience needed." },
    { title: "Machine Learning Training", category: "TRAINING", points: 120, badge: "AI Explorer", start: -5, end: -3, location: "Online + Room A101", capacity: 60, organizers: [1],
      description: "Three-day training on supervised learning, model evaluation and scikit-learn, ending with a small project you can add to your portfolio." },
    { title: "Data Science Competition", category: "COMPETITION", points: 200, badge: "Data Science Contributor", start: 3, end: 10, location: "Data Science Lab", capacity: 80, organizers: [1],
      description: "A week-long Kaggle-style competition on an anonymised campus energy dataset. Submit predictions, climb the leaderboard and present your approach." },
    { title: "Blockchain Fundamentals Workshop", category: "WORKSHOP", points: 80, badge: "Workshop Completed", start: 14, end: 14, location: "Lab 2.10", capacity: 35, organizers: [0],
      description: "Learn how blockchains, smart contracts and wallets work, then deploy your own Solidity contract to a local test network." },
    { title: "Cybersecurity Awareness Seminar", category: "SEMINAR", points: 50, badge: null, start: 21, end: 21, location: "Main Auditorium", capacity: 200, organizers: [0, 1],
      description: "An interactive seminar on phishing, password hygiene and protecting your accounts, with live demos from the university security team." },
  ];
  const events = {};
  for (const e of eventData) {
    events[e.title] = await prisma.event.create({
      data: {
        title: e.title,
        description: e.description,
        category: e.category,
        points: e.points,
        location: e.location,
        capacity: e.capacity,
        startDate: at(e.start, 9),
        endDate: at(e.end, 17),
        badgeId: e.badge ? badges[e.badge].id : null,
        createdById: admin.id,
        organizers: { create: e.organizers.map((i) => ({ organizerId: organizers[i].id })) },
      },
    });
  }

  console.log("🎁 Creating rewards ...");
  const rewardData = [
    { name: "Free Workshop", description: "A free seat at any paid workshop of your choice this semester.", icon: "Ticket", pointsCost: 200, quantity: 50 },
    { name: "Online Course", description: "Voucher for a premium online course on a partner learning platform.", icon: "MonitorPlay", pointsCost: 300, quantity: 25 },
    { name: "Training Session", description: "A one-to-one career or technical training session with a mentor.", icon: "GraduationCap", pointsCost: 400, quantity: 15 },
    { name: "Special Certificate", description: "A signed certificate of excellence from the Dean, presented at the awards ceremony.", icon: "ScrollText", pointsCost: 500, quantity: 10 },
  ];
  const rewards = {};
  for (const r of rewardData) rewards[r.name] = await prisma.reward.create({ data: r });

  console.log("⛓️  Recording demo history on the blockchain (real transactions) ...");
  const [samir, claire] = organizers;
  const freshSamir = () => prisma.user.findUnique({ where: { id: samir.id } });
  const freshClaire = () => prisma.user.findUnique({ where: { id: claire.id } });

  async function participateAndAward(student, eventTitle, organizer, evidence) {
    const p = await participations.request(student, { eventId: events[eventTitle].id, evidence, evidenceUrl: null });
    await participations.approve(await organizer(), p.id, { notes: "Attendance confirmed from the sign-in sheet.", processReward: true });
    process.stdout.write(".");
  }

  await participateAndAward(serineN, "AI Hackathon", freshSamir, "Team NeuralNomads — built a study-room occupancy predictor.");
  await participateAndAward(serineN, "Python Workshop", freshSamir, "Completed all exercises.");
  await participateAndAward(serineN, "Machine Learning Training", freshClaire, "Final project: house price regression.");
  await participateAndAward(karim, "AI Hackathon", freshClaire, "Team ByteForce.");
  await participateAndAward(karim, "Python Workshop", freshSamir, null);
  await participateAndAward(ibtihal, "AI Hackathon", freshSamir, "Team DataDivas — 1st place.");
  await participateAndAward(ibtihal, "Machine Learning Training", freshClaire, null);
  await participateAndAward(hiba, "Python Workshop", freshSamir, null);

  // Redemptions (signed by each student's own wallet)
  await redemptions.redeem(await prisma.user.findUnique({ where: { id: serineN.id } }), rewards["Free Workshop"].id);
  await redemptions.redeem(await prisma.user.findUnique({ where: { id: ibtihal.id } }), rewards["Free Workshop"].id);
  process.stdout.write(".");

  // Manually awarded badge (no points)
  await credentials.awardBadge(admin, ibtihal.id, badges["Competition Winner"].id);
  process.stdout.write(".\n");

  // Pending requests for organizers to review
  await participations.request(serineB, { eventId: events["Python Workshop"].id, evidence: "I attended but forgot to sign the sheet — here is my notebook.", evidenceUrl: "https://example.com/notebook" });
  await participations.request(hiba, { eventId: events["Machine Learning Training"].id, evidence: "Attended all three days.", evidenceUrl: null });
  await participations.request(karim, { eventId: events["Data Science Competition"].id, evidence: null, evidenceUrl: null });
  await participations.request(serineB, { eventId: events["Blockchain Fundamentals Workshop"].id, evidence: null, evidenceUrl: null });

  const balances = await Promise.all(students.map(async (s) => `${s.firstName}: ${await chain.getBalance(s.walletAddress)}`));
  console.log(`\n✅ Seed complete. On-chain balances → ${balances.join(", ")}`);
  console.log("\nDemo accounts (development only):");
  console.log(`   Admin      admin@demo-university.edu       ${PASSWORDS.admin}`);
  console.log(`   Organizer  organizer@demo-university.edu   ${PASSWORDS.organizer}`);
  console.log(`   Organizer  organizer2@demo-university.edu  ${PASSWORDS.organizer}`);
  console.log(`   Student    student@demo-university.edu     ${PASSWORDS.student}  (+ karim@, ibtihal@, hibatarrahmane@, serine.boutiche@)\n`);
}

main()
  .catch((e) => {
    console.error("\n❌ Seed failed:", e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
