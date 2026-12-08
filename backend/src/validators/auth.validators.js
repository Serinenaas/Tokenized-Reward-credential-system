const { z, password } = require("./common");

const register = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(60),
  lastName: z.string().trim().min(1, "Last name is required").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password,
  studentNumber: z.string().trim().max(30).optional().transform((v) => v || undefined),
  department: z.string().trim().max(100).optional(),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const changePassword = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: password,
});

const updateProfile = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  department: z.string().trim().max(100).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  avatarUrl: z.string().trim().max(500).optional().nullable(),
});

module.exports = { register, login, changePassword, updateProfile };
