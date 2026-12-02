import test from "node:test";
import assert from "node:assert/strict";
import {
  getGuideRoleQuery,
  isGuideAssignedToRole,
  isGuideLinkedToStudent,
} from "../utils/guideScope.js";

test("guide visibility does not include unrelated students sharing the guide's branch", () => {
  const guide = { branch: "CSE", guideType: "PREYEAHH", roleIds: ["role-1"] };
  const relationships = {
    roleInterestStudentIds: new Set(),
    mentorshipStudentIds: new Set(),
    activeMemberStudentIds: new Set(),
  };
  const unrelatedStudent = { id: "student-unrelated", branch: "CSE" };

  assert.equal(isGuideLinkedToStudent(guide, unrelatedStudent.id, relationships), false);
});

test("an explicit role-interest link makes a cross-branch student visible", () => {
  const guide = { branch: "CSE", guideType: "PREYEAHH", roleIds: ["role-1"] };
  const relationships = {
    roleInterestStudentIds: new Set(["student-linked"]),
    mentorshipStudentIds: new Set(),
    activeMemberStudentIds: new Set(),
  };
  const linkedStudent = { id: "student-linked", branch: "MECH" };

  assert.equal(isGuideLinkedToStudent(guide, linkedStudent.id, relationships), true);
});

test("an active mentorship conversation links a student without matching branch metadata", () => {
  const guide = { branch: "CSE", guideType: "PREYEAHH", roleIds: [] };
  const relationships = {
    roleInterestStudentIds: new Set(),
    mentorshipStudentIds: new Set(["student-mentored"]),
    activeMemberStudentIds: new Set(),
  };

  assert.equal(isGuideLinkedToStudent(guide, "student-mentored", relationships), true);
});

test("guide role queries and content permissions use assigned role ids, not branch labels", () => {
  const guide = { branch: "CSE", guideType: "PREYEAHH", roleIds: ["role-1"] };
  const role = { _id: "role-1", branch: "MECH", institution: null };
  const query = getGuideRoleQuery(guide);

  assert.deepEqual(query, { _id: { $in: ["role-1"] }, institution: null });
  assert.equal(isGuideAssignedToRole(guide, role), true);
  assert.equal(isGuideAssignedToRole(guide, { _id: "other-role", branch: "CSE", institution: null }), false);
});

test("a new guide with no administrator-assigned role has no role content access", () => {
  const guide = {
    branch: "CSE",
    guideType: "PREYEAHH",
    roleNames: ["Software Engineer"],
    roleIds: [],
    roleAssignmentsExplicit: true,
  };

  assert.deepEqual(getGuideRoleQuery(guide), { _id: { $in: [] } });
  assert.equal(isGuideAssignedToRole(guide, { _id: "role-1", title: "Software Engineer", branch: "CSE", institution: null }), false);
});

test("an institution guide sees institution members only through active membership", () => {
  const guide = { guideType: "INSTITUTION", institutionId: "institution-1" };
  const relationships = {
    roleInterestStudentIds: new Set(),
    mentorshipStudentIds: new Set(),
    activeMemberStudentIds: new Set(["active-student"]),
  };

  assert.equal(isGuideLinkedToStudent(guide, "active-student", relationships), true);
  assert.equal(isGuideLinkedToStudent(guide, "unrelated-student", relationships), false);
});
