const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
const chain = require("../src/services/blockchain.service");
const { hashPassword } = require("../src/services/user.service");

const api = () => request(app);
let counter = 0;
const unique = (prefix) => `${prefix}${Date.now()}${++counter}`;

async function createAdmin() {
  const email = `${unique("admin")}@test.edu`;
  const existing = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  const admin =
    existing ||
    (await prisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword("Admin123!"),
        firstName: "Test",
        lastName: "Admin",
        role: "ADMIN",
        walletAddress: chain.getAdminWallet().address,
        onChainAuthorized: true,
      },
    }));
  const res = await api().post("/api/auth/login").send({ email: admin.email, password: "Admin123!" });
  return { user: admin, token: res.body.data.token };
}

async function registerStudent(overrides = {}) {
  const body = { firstName: "Sara", lastName: "Tester", email: `${unique("sara")}@test.edu`, password: "Student123!", ...overrides };
  const res = await api().post("/api/auth/register").send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { user: res.body.data.user, token: res.body.data.token, password: body.password };
}

async function createOrganizer(adminToken, eventIds = []) {
  const res = await api()
    .post("/api/organizers")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ firstName: "Olga", lastName: "Organizer", email: `${unique("org")}@test.edu`, password: "Organizer123!", eventIds });
  if (res.status !== 201) throw new Error(`organizer failed: ${res.status} ${JSON.stringify(res.body)}`);
  const login = await api().post("/api/auth/login").send({ email: res.body.data.email, password: "Organizer123!" });
  return { user: res.body.data, token: login.body.data.token };
}

async function createEvent(adminToken, data = {}) {
  const res = await api()
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: unique("Event "),
      description: "An event created by the automated test suite.",
      category: "WORKSHOP",
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 3600e3).toISOString(),
      points: 100,
      ...data,
    });
  if (res.status !== 201) throw new Error(`event failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { api, prisma, chain, unique, createAdmin, registerStudent, createOrganizer, createEvent, bearer };
