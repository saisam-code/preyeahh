import ApiError from "./ApiError.js";

function idOf(value) {
  return value?._id?.toString() || value?.toString() || "";
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getGuideRoleQuery(guide) {
  if (guide?.guideType === "INSTITUTION" && !guide.institutionId) return { _id: { $in: [] } };
  const institutionFilter = guide?.guideType === "INSTITUTION"
    ? { institution: guide.institutionId }
    : { institution: null };
  const roleIds = (guide?.roleIds || []).map(idOf).filter(Boolean);

  if (roleIds.length) {
    return { _id: { $in: roleIds }, ...institutionFilter };
  }
  if (guide?.roleAssignmentsExplicit) return { _id: { $in: [] } };

  const roleNames = [...new Set((guide?.roleNames || []).map((name) => String(name).trim()).filter(Boolean))];
  if (!roleNames.length || !guide?.domainId) return { _id: { $in: [] } };

  return {
    ...institutionFilter,
    domainId: guide.domainId,
    title: { $in: roleNames.map((name) => new RegExp(`^${escapeRegex(name)}$`, "i")) },
  };
}

export function isGuideAssignedToRole(guide, role) {
  if (!guide || !role) return false;
  const institutionAllowed = guide.guideType === "INSTITUTION"
    ? idOf(guide.institutionId) && idOf(guide.institutionId) === idOf(role.institution)
    : !role.institution;
  if (!institutionAllowed) return false;

  const roleIds = (guide.roleIds || []).map(idOf);
  if (roleIds.length) return roleIds.includes(idOf(role));
  if (guide.roleAssignmentsExplicit) return false;

  const hasAssignedName = (guide.roleNames || []).some(
    (name) => String(name).trim().toLowerCase() === String(role.title || "").trim().toLowerCase()
  );
  return Boolean(
    hasAssignedName
    && guide.domainId
    && idOf(guide.domainId) === idOf(role.domainId)
  );
}

export function isGuideLinkedToStudent(guide, studentId, relationships) {
  const id = idOf(studentId);
  if (!id) return false;
  return relationships.roleInterestStudentIds.has(id)
    || relationships.mentorshipStudentIds.has(id)
    || (guide?.guideType === "INSTITUTION" && relationships.activeMemberStudentIds.has(id));
}

export function requireGuideRole(guide, role) {
  if (!isGuideAssignedToRole(guide, role)) {
    throw ApiError.forbidden("This role is not assigned to your guide account");
  }
}
