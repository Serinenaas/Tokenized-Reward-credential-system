const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const env = require("./config/env");
const routes = require("./routes");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { UPLOAD_DIR } = require("./middleware/upload");

const app = express();

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / tools (no Origin header) and the configured frontends
      if (!origin || env.corsOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));
if (!env.isTest) app.use(morgan("dev"));

app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d" }));
app.get("/api/health", (req, res) => res.json({ success: true, data: { status: "ok", time: new Date().toISOString() } }));
app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
