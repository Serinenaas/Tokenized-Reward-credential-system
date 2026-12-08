const { Prisma } = require("@prisma/client");
const env = require("../config/env");

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || "Internal server error";
  let details = err.details;

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      status = 409;
      message = `A record with this ${(err.meta?.target || []).join(", ") || "value"} already exists`;
    } else if (err.code === "P2025") {
      status = 404;
      message = "Record not found";
    } else if (err.code === "P2003") {
      status = 409;
      message = "This record is referenced by other data and cannot be changed";
    }
  } else if (err instanceof Prisma.PrismaClientInitializationError) {
    status = 503;
    message = "Database is not reachable. Check that PostgreSQL is running and DATABASE_URL is correct.";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Malformed JSON body";
  } else if (err.code === "LIMIT_FILE_SIZE") {
    status = 400;
    message = "File too large (max 2 MB)";
  }

  if (status >= 500 && !env.isTest) console.error(err);
  const body = { success: false, message };
  if (details) body.details = details;
  if (err.chainError) body.chainError = err.chainError;
  if (err.pending) body.pending = true;
  if (status >= 500 && !env.isProduction && !env.isTest) body.stack = err.stack;
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
