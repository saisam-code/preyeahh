import RoleRequest from "../models/RoleRequest.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import RoleInterest from "../models/RoleInterest.js";
import MentorshipConversation from "../models/MentorshipConversation.js";
import { InstitutionMembership } from "../models/Institution.js";
import { getGuideRoleQuery } from "../utils/guideScope.js";
import { findCareerRoleById, getGuideCatalogRoleModel } from "../repositories/catalogRepository.js";

async function getGuideRequestFilter(guide) {
  const roles = await getGuideCatalogRoleModel(guide).find(getGuideRoleQuery(guide)).select("_id title").lean();
  const roleIds = roles.map((role) => role._id);
  const [roleInterestStudents, mentorshipStudents, memberStudents] = await Promise.all([
    roleIds.length ? RoleInterest.distinct("student", { role: { $in: roleIds } }) : [],
    MentorshipConversation.distinct("studentId", { guideId: guide._id, status: { $ne: "ARCHIVED" } }),
    guide.guideType === "INSTITUTION" && guide.institutionId
      ? InstitutionMembership.distinct("student", { institution: guide.institutionId, status: "ACTIVE" })
      : [],
  ]);
  const linkedStudentIds = [...new Set([
    ...roleInterestStudents.map(String),
    ...mentorshipStudents.map(String),
    ...memberStudents.map(String),
  ])];
  return {
    $or: [
      { roleName: { $in: roles.map((role) => role.title) } },
      { acceptedRole: { $in: roles.map((role) => role._id) } },
      ...(linkedStudentIds.length ? [{ student: { $in: linkedStudentIds } }] : []),
    ],
  };
}

/**
 * POST /api/role-requests
 * Mirrors submitRoleRequest() in roles.html. The original wrote to
 * localStorage only (never actually hit Supabase's role_requests table
 * despite it existing in schema) — this wires it to a real, shared
 * backend so every admin sees every request, not just the submitter's browser.
 * optionalAuth: works logged-out (original modal doesn't require login),
 * but attaches the student if one happens to be signed in.
 */
export const createRoleRequest = asyncHandler(async (req, res) => {
  const { roleName, branch, summary, email } = req.body;
  const studentId = req.user?.role === "student" ? req.user.id : null;
  const userEmail = req.user?.doc?.email || email || null;

  const request = await RoleRequest.create({
    roleName,
    branch,
    summary,
    student: studentId,
    email: userEmail,
  });
  res.status(201).json(new ApiResponse(201, request, "Request submitted! Admin will review it."));
});

// GET /api/role-requests — guides see requests linked to assigned roles or students.
export const listRoleRequests = asyncHandler(async (req, res) => {
  const filter = { status: "pending" };
  if (req.user.role === "guide") {
    Object.assign(filter, await getGuideRequestFilter(req.user.doc));
  }
  const requests = await RoleRequest.find(filter)
    .populate("student", "name email branch isVerified")
    .sort({ createdAt: -1 });
  res.status(200).json(new ApiResponse(200, requests, "Role requests fetched"));
});

// PATCH /api/role-requests/:id/dismiss — admin, mirrors dismissRequest()
export const dismissRoleRequest = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id, status: "pending" };
  if (req.user.role === "guide") {
    Object.assign(filter, await getGuideRequestFilter(req.user.doc));
  }
  const request = await RoleRequest.findOneAndUpdate(filter, { status: "dismissed" }, { new: true });
  if (!request) throw ApiError.notFound("Role request not found");
  res.status(200).json(new ApiResponse(200, request, "Request dismissed"));
});

// PATCH /api/role-requests/:id/accept — admin accepts request and links the newly created role
export const acceptRoleRequest = asyncHandler(async (req, res) => {
  if (req.user.role === "guide") {
    throw ApiError.forbidden("Only administrators can add requested roles to the catalog");
  }
  const { roleId } = req.body;
  const request = await RoleRequest.findById(req.params.id).populate("student", "name email");
  if (!request) throw ApiError.notFound("Role request not found");

  request.status = "accepted";
  if (roleId) request.acceptedRole = roleId;
  request.notifiedStudent = false;
  await request.save();
  res.status(200).json(new ApiResponse(200, request, "Role request accepted and student will be notified"));
});

// GET /api/role-requests/student-notifications — student checks for accepted requests when logged in
export const getStudentNotifications = asyncHandler(async (req, res) => {
  const studentId = req.user.id;
  const studentEmail = req.user.doc?.email;

  const filter = {
    status: "accepted",
    notifiedStudent: false,
  };
  if (studentEmail) {
    filter.$or = [{ student: studentId }, { email: studentEmail.toLowerCase() }];
  } else {
    filter.student = studentId;
  }

  const acceptedRequests = await RoleRequest.find(filter).lean();
  await Promise.all(acceptedRequests.map(async (request) => {
    if (!request.acceptedRole) return;
    const role = await findCareerRoleById(request.acceptedRole);
    request.acceptedRole = role
      ? { _id: role._id, title: role.title, branch: role.branch }
      : null;
  }));
  res.status(200).json(new ApiResponse(200, acceptedRequests, "Notifications fetched"));
});

// POST /api/role-requests/student-notifications/:id/read — student acknowledges the notification
export const markNotificationRead = asyncHandler(async (req, res) => {
  const studentId = req.user.id;
  const studentEmail = req.user.doc?.email;

  // IDOR fix: only let the student mark their OWN notifications as read
  const ownerFilter = studentEmail
    ? { _id: req.params.id, $or: [{ student: studentId }, { email: studentEmail.toLowerCase() }] }
    : { _id: req.params.id, student: studentId };

  const request = await RoleRequest.findOneAndUpdate(
    ownerFilter,
    { notifiedStudent: true },
    { new: true }
  );
  if (!request) throw ApiError.notFound("Notification not found");
  res.status(200).json(new ApiResponse(200, null, "Notification marked as read"));
});

// DELETE /api/role-requests — admin, mirrors clearRoleRequests()
export const clearRoleRequests = asyncHandler(async (req, res) => {
  await RoleRequest.deleteMany({});
  res.status(200).json(new ApiResponse(200, null, "All role requests cleared"));
});
