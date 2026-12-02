import crypto from "node:crypto";
import ApiError from "../utils/ApiError.js";

export const CSRF_COOKIE = "pp_csrf";

export function issueCsrfToken(req, res) {
  let token = req.cookies?.[CSRF_COOKIE];
  if (!token) {
    token = crypto.randomBytes(32).toString("hex");
  }
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/api",
    maxAge: 60 * 60 * 1000,
  });
  res.status(200).json({ success: true, statusCode: 200, data: { csrfToken: token } });
}

export function requireCsrf(req, res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get("x-csrf-token");
  if (
    !cookieToken
    || !headerToken
    || cookieToken.length !== headerToken.length
    || !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
  ) {
    throw ApiError.forbidden("Invalid CSRF token");
  }
  next();
}
