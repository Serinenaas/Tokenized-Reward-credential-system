const { z, optionalUrl, pagination, search } = require("./common");

const requestParticipation = z.object({
  eventId: z.string().uuid("Invalid event"),
  evidence: z.string().trim().max(2000).optional().nullable(),
  evidenceUrl: optionalUrl,
});

const review = z.object({
  notes: z.string().trim().max(1000).optional().nullable(),
  processReward: z.boolean().optional().default(true),
});

const reject = z.object({
  notes: z.string().trim().min(3, "Please give a reason for the rejection").max(1000),
});

const list = z.object({
  ...pagination,
  search,
  status: z.enum(["PENDING", "VERIFIED", "REJECTED"]).optional(),
  rewardStatus: z.enum(["NOT_SUBMITTED", "PROCESSING", "AWARDED", "FAILED"]).optional(),
  eventId: z.string().uuid().optional(),
  history: z.enum(["true", "false"]).optional(),
});

module.exports = { requestParticipation, review, reject, list };
