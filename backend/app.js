import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import cookieParser from "cookie-parser";
import mongoSanitize from "express-mongo-sanitize";
import rateLimit from "express-rate-limit";

import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";
import ApiResponse from "./utils/ApiResponse.js";

import roleRoutes from "./routes/roleRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import guideRoutes from "./routes/guideRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import branchRoutes from "./routes/branchRoutes.js";
import guidanceRoutes from "./routes/guidanceRoutes.js";
import roleRequestRoutes from "./routes/roleRequestRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import resourceRoutes from "./routes/resourceRoutes.js";
import aiRoadmapRoutes from "./routes/aiRoadmapRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import progressRoutes from "./routes/progressRoutes.js";
import performanceRoutes from "./routes/performanceRoutes.js";
import googleAuthRoutes from "./routes/googleAuthRoutes.js";
import careerIntelligenceRoutes from "./routes/careerIntelligenceRoutes.js";
import plannerRoutes from "./routes/plannerRoutes.js";
import studentDevelopmentRoutes from "./routes/studentDevelopmentRoutes.js";
import extendedAuthRoutes from "./routes/extendedAuthRoutes.js";
import governmentCareersRoutes from "./routes/governmentCareersRoutes.js";
import careerDomainRoutes from "./routes/careerDomainRoutes.js";
import careerSubdomainRoutes from "./routes/careerSubdomainRoutes.js";
import exploreRoutes from "./routes/exploreRoutes.js";
import mentorshipRoutes from "./routes/mentorshipRoutes.js";
import mongoose from "mongoose";
import { getResourceDBStatus, resourceConnection } from "./config/resourceDb.js";
import authRoutes from "./routes/authRoutes.js";
import plannerSplitRoutes from "./routes/plannerSplitRoutes.js";
import institutionRoutes from "./routes/institutionRoutes.js";
import safetyRoutes from "./routes/safetyRoutes.js";
import experienceRoutes from "./routes/experienceRoutes.js";
import publicCareerRoutes from "./routes/publicCareerRoutes.js";
import publicCatalogRoutes from "./routes/publicCatalogRoutes.js";
import adminCatalogRoutes from "./routes/adminCatalogRoutes.js";
import { requestContext } from "./middleware/requestContext.js";

const app = express();

// ── Security & parsing middleware ──────────────────────────────
app.set("trust proxy", 1); // required behind Render's proxy for rate-limit/IP + secure cookies
app.use(requestContext);

app.use(helmet());
app.use(compression());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use(mongoSanitize()); // strips $ and . from req.body/query/params to block NoSQL injection

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// ── CORS ────────────────────────────────────────────────────────
const allowedOrigins = new Set([
  "https://preyeahh.vercel.app",
  ...(process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/^['"]|['"]$/g, "").replace(/\/+$/, ""))
    .filter(Boolean),
]);
console.log("[cors] allowed origins:", [...allowedOrigins]);

app.use(
  cors({
    origin(origin, callback) {
      // allow non-browser tools (curl/Postman) with no origin header
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

// ── Rate limiting (global baseline; auth routes add stricter limiters) ──
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, statusCode: 429, message: "Too many requests, please try again later." },
});
app.use("/api", globalLimiter);

// ── Health check ────────────────────────────────────────────────
app.get("/api/health", async (req, res) => {
  const startedAt = process.hrtime.bigint();
  const pingUserDb = async () => {
    if (mongoose.connection.readyState !== 1) {
      return { status: "down", latencyMs: null };
    }
    const pingStarted = process.hrtime.bigint();
    await mongoose.connection.db.admin().ping();
    return {
      status: "up",
      latencyMs: Number(process.hrtime.bigint() - pingStarted) / 1_000_000,
    };
  };
  const pingResourceDb = async () => {
    const resourceStatus = getResourceDBStatus();
    if (resourceStatus.status !== "up") {
      return { ...resourceStatus, latencyMs: null };
    }
    const pingStarted = process.hrtime.bigint();
    await resourceConnection.db.admin().ping();
    return {
      ...resourceStatus,
      latencyMs: Number(process.hrtime.bigint() - pingStarted) / 1_000_000,
    };
  };

  const [userDb, resourceDb] = await Promise.all([
    pingUserDb().catch(() => ({ status: "down", latencyMs: null })),
    pingResourceDb().catch(() => ({ ...getResourceDBStatus(), latencyMs: null })),
  ]);

  res.status(userDb.status === "up" ? 200 : 503).json(
    new ApiResponse(
      userDb.status === "up" ? 200 : 503,
      {
        uptime: process.uptime(),
        timestamp: Date.now(),
        responseTimeMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
        userDb: {
          ...userDb,
          name: mongoose.connection.name || process.env.USER_DB_NAME || "preyeah",
        },
        resourceDb,
      },
      "Preyeahh API health"
    )
  );
});

// ── Core feature routes ─────────────
app.use("/api/roles", roleRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/branches", branchRoutes);
app.use("/api/guides", guideRoutes);
app.use("/api/guidance", guidanceRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin/catalog", adminCatalogRoutes);
app.use("/api/role-requests", roleRequestRoutes);
app.use("/api/auth", googleAuthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/auth/extended", extendedAuthRoutes);

// ── AI learning modules (student-facing) ──
app.use("/api/chat", chatRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/ai-roadmaps", aiRoadmapRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api/performance", performanceRoutes);

// ── Career Intelligence, Personal Planner & Student Development ──
app.use("/api/career-intelligence", careerIntelligenceRoutes);
app.use("/api/planner", plannerRoutes);
app.use("/api/planner-v2", plannerSplitRoutes);
app.use("/api/institution", institutionRoutes);
app.use("/api/safety", safetyRoutes);
app.use("/api/experience", experienceRoutes);
app.use("/api/development", studentDevelopmentRoutes);
app.use("/api/government-careers", governmentCareersRoutes);
app.use("/api/career-domains", careerDomainRoutes);
app.use("/api/career-subdomains", careerSubdomainRoutes);
app.use("/api/explore", exploreRoutes);
app.use("/api/mentorship", mentorshipRoutes);
app.use("/api/public/careers", publicCareerRoutes);
app.use("/api/catalog", publicCatalogRoutes);

// ── 404 + centralized error handler (must be last) ───────────────
app.use(notFound);
app.use(errorHandler);

export default app;
