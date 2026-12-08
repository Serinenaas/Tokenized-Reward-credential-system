const { z, password, pagination, search } = require("./common");

const listUsers = z.object({ ...pagination, search, status: z.enum(["active", "inactive"]).optional() });

const setStatus = z.object({ isActive: z.boolean() });

const createOrganizer = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email(),
  password,
  department: z.string().trim().max(100).optional(),
  eventIds: z.array(z.string().uuid()).optional().default([]),
});

const updateOrganizer = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  department: z.string().trim().max(100).optional().nullable(),
  isActive: z.boolean().optional(),
  canVerify: z.boolean().optional(),
  onChainAuthorized: z.boolean().optional(),
});

const assignEvents = z.object({ eventIds: z.array(z.string().uuid()) });

const awardBadge = z.object({ badgeId: z.string().uuid(), note: z.string().trim().max(300).optional() });

const settings = z.object({
  universityName: z.string().trim().min(2).max(120).optional(),
  supportEmail: z.string().trim().email().optional(),
  allowSelfRegistration: z.boolean().optional(),
  pointsLabel: z.string().trim().min(1).max(30).optional(),
});

const listTx = z.object({
  ...pagination,
  type: z.enum(["AWARD", "REDEEM", "ACHIEVEMENT", "REVOKE", "ORGANIZER_AUTH", "WALLET_FUNDING"]).optional(),
  status: z.enum(["PENDING", "CONFIRMED", "FAILED"]).optional(),
  search,
});

module.exports = { listUsers, setStatus, createOrganizer, updateOrganizer, assignEvents, awardBadge, settings, listTx };
