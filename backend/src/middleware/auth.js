const jwt = require("jsonwebtoken");
const env = require("../config/env");
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");

/** Verifies the Bearer JWT and loads the (active) user onto req.user. */
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw ApiError.unauthorized();
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw ApiError.unauthorized("Your session has expired. Please sign in again.");
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw ApiError.unauthorized("Account no longer exists");
    if (!user.isActive) throw ApiError.forbidden("Your account has been deactivated. Contact the administrator.");
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

/** Role-based access control: authorize("ADMIN", "ORGANIZER") */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden(`This action requires role: ${roles.join(" or ")}`));
  next();
};

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

module.exports = { authenticate, authorize, signToken };
