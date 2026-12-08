const prisma = require("../config/prisma");
const env = require("../config/env");

const DEFAULTS = {
  universityName: env.universityName,
  supportEmail: "rewards@demo-university.edu",
  allowSelfRegistration: "true",
  pointsLabel: "points",
};

async function getAll() {
  const rows = await prisma.setting.findMany();
  const out = { ...DEFAULTS };
  for (const r of rows) out[r.key] = r.value;
  out.allowSelfRegistration = String(out.allowSelfRegistration) === "true";
  return out;
}

async function get(key) {
  return (await getAll())[key];
}

async function update(values) {
  const entries = Object.entries(values).filter(([, v]) => v !== undefined);
  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.setting.upsert({ where: { key }, create: { key, value: String(value) }, update: { value: String(value) } })
    )
  );
  return getAll();
}

module.exports = { getAll, get, update };
