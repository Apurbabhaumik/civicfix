const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
const mongoSanitize = require("express-mongo-sanitize");
const xss = require("xss-clean");
const hpp = require("hpp");

const path = require("path");
const env = require("./config/env");
const authRoutes = require("./routes/authRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { errorHandler, notFound } = require("./middleware/errorHandler");

const app = express();
app.set("trust proxy", 1);

// Behind a reverse proxy (Render/Railway/Nginx) in production, so
// express-rate-limit and req.ip read the real client IP, not the proxy's.
app.set("trust proxy", 1);

// ----- Security headers -----
app.use(helmet());

// ----- CORS: only the known frontend origin, with credentials for cookies -----
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  }),
);

// ----- Body & cookie parsing -----
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

// ----- Sanitization against NoSQL injection and XSS payloads -----
app.use(mongoSanitize());
app.use(xss());
app.use(hpp());

// ----- Logging -----
if (env.nodeEnv !== "test") {
  app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
}

// ----- Health check (for Docker/uptime checks) -----
app.get("/health", (req, res) => res.json({ status: "ok", env: env.nodeEnv }));

// ----- Static file serving for locally-stored complaint photos -----
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// ----- API routes -----
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/complaints", complaintRoutes);
app.use("/api/v1/departments", departmentRoutes);
app.use("/api/v1/admin", adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
