const { z } = require("zod");

const id = z.string().uuid("Invalid id");
const idParam = z.object({ id });
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https?:\/\/|\/uploads\/)/.test(v), "Must be an http(s) URL or an uploaded file path")
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(100)
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");
const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};
const search = z.string().trim().max(100).optional();

module.exports = { z, id, idParam, optionalUrl, password, pagination, search };
