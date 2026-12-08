const { api, prisma, chain, createAdmin, registerStudent, bearer } = require("./helpers");

afterAll(() => prisma.$disconnect());

describe("Authentication", () => {
  test("registers a student with a funded, valid wallet", async () => {
    const { user, token } = await registerStudent();
    expect(token).toBeTruthy();
    expect(user.role).toBe("STUDENT");
    expect(chain.isValidAddress(user.walletAddress)).toBe(true);
    expect(user.passwordHash).toBeUndefined();
    expect(user.encryptedPrivateKey).toBeUndefined();
    const eth = await chain.getProvider().getBalance(user.walletAddress);
    expect(eth > 0n).toBe(true);
  });

  test("rejects duplicate emails and weak passwords", async () => {
    const { user } = await registerStudent();
    const dup = await api().post("/api/auth/register").send({ firstName: "A", lastName: "B", email: user.email, password: "Student123!" });
    expect(dup.status).toBe(409);
    const weak = await api().post("/api/auth/register").send({ firstName: "A", lastName: "B", email: "weak@test.edu", password: "short" });
    expect(weak.status).toBe(400);
  });

  test("ignores a role sent by the client at registration", async () => {
    const res = await api().post("/api/auth/register").send({ firstName: "Evil", lastName: "User", email: `evil${Date.now()}@test.edu`, password: "Student123!", role: "ADMIN" });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe("STUDENT");
  });

  test("logs in with valid credentials", async () => {
    const { user, password } = await registerStudent();
    const res = await api().post("/api/auth/login").send({ email: user.email, password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    const me = await api().get("/api/auth/me").set(bearer(res.body.data.token));
    expect(me.body.data.email).toBe(user.email);
  });

  test("rejects invalid credentials", async () => {
    const { user } = await registerStudent();
    const wrong = await api().post("/api/auth/login").send({ email: user.email, password: "WrongPass1" });
    expect(wrong.status).toBe(401);
    const unknown = await api().post("/api/auth/login").send({ email: "nobody@test.edu", password: "Whatever1" });
    expect(unknown.status).toBe(401);
    expect(unknown.body.message).toBe(wrong.body.message); // no user enumeration
  });

  test("rejects requests without or with a bad token", async () => {
    expect((await api().get("/api/auth/me")).status).toBe(401);
    expect((await api().get("/api/auth/me").set(bearer("not-a-jwt"))).status).toBe(401);
  });

  test("blocks deactivated accounts", async () => {
    const admin = await createAdmin();
    const { user, password, token } = await registerStudent();
    const res = await api().patch(`/api/admin/users/${user.id}/status`).set(bearer(admin.token)).send({ isActive: false });
    expect(res.status).toBe(200);
    expect((await api().post("/api/auth/login").send({ email: user.email, password })).status).toBe(403);
    expect((await api().get("/api/auth/me").set(bearer(token))).status).toBe(403);
  });
});

describe("Role permissions (RBAC)", () => {
  let admin, student;
  beforeAll(async () => {
    admin = await createAdmin();
    student = await registerStudent();
  });

  test("students cannot access admin or organizer endpoints", async () => {
    expect((await api().get("/api/admin/overview").set(bearer(student.token))).status).toBe(403);
    expect((await api().get("/api/participations").set(bearer(student.token))).status).toBe(403);
    expect((await api().get("/api/blockchain/transactions").set(bearer(student.token))).status).toBe(403);
    const ev = await api().post("/api/events").set(bearer(student.token)).send({ title: "Hack", description: "Not allowed at all", category: "OTHER", startDate: new Date(), endDate: new Date(), points: 9999 });
    expect(ev.status).toBe(403);
  });

  test("admins cannot use student-only endpoints", async () => {
    expect((await api().get("/api/students/me/overview").set(bearer(admin.token))).status).toBe(403);
  });

  test("admin can open the overview", async () => {
    const res = await api().get("/api/admin/overview").set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.totals).toHaveProperty("students");
  });
});
