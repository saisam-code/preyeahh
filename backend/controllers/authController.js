import Student from "../models/Student.js";
import Guide from "../models/Guide.js";
import Admin from "../models/Admin.js";
import Parent from "../models/Parent.js";
import { Institution } from "../models/Institution.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import { issueTokens } from "../services/tokenService.js";

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

async function findByEmail(email) {
  const [student, guide, parent, institution, admin] = await Promise.all([
    Student.findOne({ email }).select("+password +failedLoginCount +loginLockedUntil"),
    Guide.findOne({ email }).select("+password"),
    Parent.findOne({ email }).select("+password"),
    Institution.findOne({ contactEmail: email }).select("+password"),
    Admin.findOne({ email }).select("+password"),
  ]);
  return [
    student && { role: "student", doc: student },
    guide && { role: "guide", doc: guide },
    parent && { role: "parent", doc: parent },
    institution && { role: "institution", doc: institution },
    admin && { role: "admin", doc: admin },
  ].filter(Boolean);
}

export const login = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!email || !password) throw ApiError.badRequest("Email and password are required");

  const matches = await findByEmail(email);
  if (matches.length === 0) throw ApiError.unauthorized("Invalid email or password");
  if (matches.length > 1) {
    throw ApiError.conflict("This email is associated with multiple accounts. Sign in from the account-specific page.");
  }

  const { role, doc } = matches[0];
  if (role === "student" && doc.loginLockedUntil && doc.loginLockedUntil > new Date()) {
    throw ApiError.forbidden("Account temporarily locked. Please try again later.");
  }

  if (!doc.password || !(await doc.comparePassword(password))) {
    if (role === "student") {
      doc.failedLoginCount = (doc.failedLoginCount || 0) + 1;
      if (doc.failedLoginCount >= MAX_FAILED_LOGINS) {
        doc.loginLockedUntil = new Date(Date.now() + LOCKOUT_MS);
        doc.failedLoginCount = 0;
      }
      await doc.save();
    }
    throw ApiError.unauthorized("Invalid email or password");
  }

  if (role === "student") {
    doc.failedLoginCount = 0;
    doc.loginLockedUntil = null;
    await doc.save();
  }
  if (role === "student" && !doc.isVerified) {
    throw ApiError.forbidden("Sign in with Google using this email to verify and link your account.");
  }
  if (role === "guide" && doc.status !== "approved") {
    throw ApiError.forbidden("Your guide registration is pending or was not approved.");
  }
  if (role === "institution" && doc.status !== "APPROVED") {
    throw ApiError.forbidden(`Institution access is ${doc.status}.`);
  }

  const accessToken = issueTokens(res, doc, role, { sessionOnly: req.body.sessionOnly === true });
  res.status(200).json(
    new ApiResponse(200, { accessToken, user: doc.toSafeJSON(), role }, "Login successful")
  );
});
