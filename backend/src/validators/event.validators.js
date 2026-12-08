const { z, optionalUrl, pagination, search } = require("./common");

const CATEGORIES = ["HACKATHON", "WORKSHOP", "TRAINING", "COMPETITION", "SEMINAR", "OTHER"];

const base = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(4000),
  category: z.enum(CATEGORIES),
  imageUrl: optionalUrl,
  location: z.string().trim().max(200).optional().nullable(),
  startDate: z.coerce.date({ invalid_type_error: "Invalid start date" }),
  endDate: z.coerce.date({ invalid_type_error: "Invalid end date" }),
  points: z.coerce.number().int().min(1, "Points must be at least 1").max(10000, "Points cannot exceed 10,000"),
  capacity: z.coerce.number().int().min(1).max(100000).optional().nullable(),
  badgeId: z.string().uuid().optional().nullable().or(z.literal("").transform(() => null)),
  organizerIds: z.array(z.string().uuid()).max(20).optional(),
});

const createEvent = base.refine((d) => d.endDate >= d.startDate, { message: "End date must be after the start date", path: ["endDate"] });
const updateEvent = base.partial().refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
  message: "End date must be after the start date",
  path: ["endDate"],
});

const listEvents = z.object({
  ...pagination,
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  search,
  category: z.enum(CATEGORIES).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED", "ALL"]).optional(),
  mine: z.enum(["true", "false"]).optional(),
});

module.exports = { createEvent, updateEvent, listEvents, CATEGORIES };
