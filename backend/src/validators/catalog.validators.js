const { z, optionalUrl } = require("./common");

const BADGE_CATEGORIES = ["PARTICIPATION", "SKILL", "ACHIEVEMENT", "EXCELLENCE"];

const badge = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(500),
  category: z.enum(BADGE_CATEGORIES).default("PARTICIPATION"),
  imageUrl: optionalUrl,
  icon: z.string().trim().max(40).optional().default("Award"),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #4f46e5").optional().default("#4f46e5"),
  requirement: z.string().trim().min(3).max(300),
});

const reward = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(1000),
  imageUrl: optionalUrl,
  icon: z.string().trim().max(40).optional().default("Gift"),
  pointsCost: z.coerce.number().int().min(1, "Cost must be at least 1 point").max(100000),
  quantity: z.coerce.number().int().min(0, "Quantity cannot be negative").max(100000),
  isActive: z.boolean().optional().default(true),
});

const redeem = z.object({ rewardId: z.string().uuid("Invalid reward") });

const revoke = z.object({ reason: z.string().trim().min(3, "Please give a reason").max(500) });

module.exports = { badge, badgeUpdate: badge.partial(), reward, rewardUpdate: reward.partial(), redeem, revoke, BADGE_CATEGORIES };
