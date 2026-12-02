import ApiError from "../utils/ApiError.js";
import ParentLink from "../models/ParentLink.js";

export function requireGuardianPermission(scope) {
  return async (req, res, next) => {
    if (!req.user?.id || req.user.role !== "parent") {
      throw ApiError.forbidden("Guardian permission is required");
    }
    const studentId = req.params.studentId;
    if (!studentId) throw ApiError.badRequest("Student id is required");

    const link = await ParentLink.findOne({
      parent: req.user.id,
      student: studentId,
      status: "ACTIVE",
    }).lean();
    if (!link) throw ApiError.forbidden("No active guardian link");

    const permissionMap = {
      milestones: "viewMilestones",
      attendance: "viewAttendance",
      performance: "viewPerformance",
    };
    const field = permissionMap[scope];
    if (field && link.permissions?.[field] !== true) {
      throw ApiError.forbidden("This guardian permission is not enabled");
    }
    next();
  };
}
