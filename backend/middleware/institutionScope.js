import ApiError from "../utils/ApiError.js";
import { InstitutionMembership } from "../models/Institution.js";

export function requireActiveMembership(req, res, next) {
  if (!req.user?.id) throw ApiError.unauthorized("Not authenticated");
  if (req.user.role !== "student") {
    throw ApiError.forbidden("Active institution membership is required");
  }

  InstitutionMembership.findOne({
    student: req.user.id,
    status: "ACTIVE",
  }).then((membership) => {
    if (!membership) {
      throw ApiError.forbidden("This institution feature requires an ACTIVE membership");
    }
    req.institutionId = membership.institution.toString();
    next();
  }).catch(next);
}

export function requireInstitutionScope(req, res, next) {
  if (!req.user?.id) throw ApiError.unauthorized("Not authenticated");
  if (!["institution", "admin"].includes(req.user.role)) {
    throw ApiError.forbidden("Institution scope is required");
  }
  if (req.user.role === "admin") return next();

  if (!req.user.doc?.institutionId && !req.user.doc?._id) {
    throw ApiError.forbidden("Institution identity is unavailable");
  }
  req.institutionId = (req.user.doc.institutionId || req.user.doc._id).toString();
  next();
}
