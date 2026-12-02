import Guide from "../models/Guide.js";
import RoleInterest from "../models/RoleInterest.js";
import MentorshipConversation from "../models/MentorshipConversation.js";
import { InstitutionMembership } from "../models/Institution.js";
import ApiError from "../utils/ApiError.js";
import { findCareerRoleById } from "../repositories/catalogRepository.js";

function idOf(value) {
  return value?._id?.toString() || value?.toString() || "";
}

function conversationDto(conversation) {
  const latestMessage = conversation.messages.at(-1);
  return {
    id: idOf(conversation._id),
    branch: conversation.branch,
    role: conversation.roleId?._id
      ? { id: idOf(conversation.roleId._id), title: conversation.roleId.title }
      : { id: idOf(conversation.roleId), title: "Role" },
    student: conversation.studentId?._id
      ? { id: idOf(conversation.studentId._id), name: conversation.studentId.name }
      : { id: idOf(conversation.studentId), name: "Student" },
    guide: conversation.guideId?._id
      ? { id: idOf(conversation.guideId._id), name: conversation.guideId.name }
      : { id: idOf(conversation.guideId), name: "Guide" },
    messages: conversation.messages.map((message) => ({
      id: idOf(message._id),
      senderId: idOf(message.senderId),
      senderRole: message.senderRole,
      content: message.content,
      createdAt: message.createdAt,
    })),
    hasUnreadForGuide: Boolean(
      latestMessage?.senderRole === "student" &&
      (!conversation.guideReadAt || latestMessage.createdAt > conversation.guideReadAt)
    ),
    lastMessageAt: conversation.lastMessageAt,
    createdAt: conversation.createdAt,
  };
}

async function getCommittedRole(student, roleId) {
  const role = await findCareerRoleById(roleId);
  if (!role) throw ApiError.notFound("Role not found");
  return role;
}

function getRoleGuideAssignmentFilter(role) {
  const assignments = [{ roleIds: role._id }];
  if (role.domainId) {
    assignments.push({
      roleAssignmentsExplicit: { $ne: true },
      $and: [{ $or: [{ roleIds: { $exists: false } }, { roleIds: { $size: 0 } }] }],
      roleNames: { $regex: `^${String(role.title).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
      domainId: role.domainId,
    });
  }
  return { $or: assignments };
}

function getGuideInstitutionFilter(role, activeMembership) {
  if (role.institution) {
    if (String(activeMembership?.institution || "") !== String(role.institution)) {
      return { guideType: "__NO_MATCHING_INSTITUTION__" };
    }
    return { guideType: "INSTITUTION", institutionId: role.institution };
  }
  return {
    $or: [
      { guideType: "PREYEAHH" },
      ...(activeMembership?.institution
        ? [{ guideType: "INSTITUTION", institutionId: activeMembership.institution }]
        : []),
    ],
  };
}

export async function listRoleMentors(student, roleId) {
  const role = await getCommittedRole(student, roleId);
  const activeMembership = await InstitutionMembership.findOne({
    student: student.id,
    status: "ACTIVE",
  }).select("institution").lean();
  const guideFilter = {
    status: "approved",
    $and: [getRoleGuideAssignmentFilter(role), getGuideInstitutionFilter(role, activeMembership)],
  };
  const guides = await Guide.find(guideFilter)
    .select("name branch roleNames roleIds bio guideType institutionId")
    .sort({ name: 1 })
    .lean();

  return guides
    .map((guide) => ({
      id: guide._id,
      name: guide.name,
      branch: guide.branch,
      roleTitle: role.title,
      bio: guide.bio,
      guideType: guide.guideType,
      institutionScoped: guide.guideType === "INSTITUTION",
    }));
}

export async function startConversation(student, { roleId, guideId }) {
  // 1.12: Check minor consent under DPDP Act
  // TODO: Review DPDP Act parental-consent requirements with a lawyer
  if (student.doc?.ageBand === "UNDER_18") {
    const ParentLink = (await import("../models/ParentLink.js")).default;
    const activeLink = await ParentLink.findOne({
      student: student.id,
      status: "ACTIVE",
      parentalConsentGranted: true,
    });
    if (!activeLink) {
      throw ApiError.forbidden(
        "Parental consent is required before engaging with faculty mentors. Please link your parent/guardian in settings."
      );
    }
  }

  // 1.11: Enforce UserBlock in mentorship start
  const { UserBlock } = await import("../models/SafetyAndOutcomes.js");
  const isBlocked = await UserBlock.findOne({
    $or: [
      { blocker: student.id, blockedUser: guideId },
      { blocker: guideId, blockedUser: student.id },
    ],
  });
  if (isBlocked) {
    throw ApiError.forbidden("Mentorship communication between these users is restricted.");
  }

  const role = await getCommittedRole(student, roleId);
  const activeMembership = await InstitutionMembership.findOne({
    student: student.id,
    status: "ACTIVE",
  }).select("institution").lean();
  const guideFilter = {
    _id: guideId,
    status: "approved",
    $and: [getRoleGuideAssignmentFilter(role), getGuideInstitutionFilter(role, activeMembership)],
  };
  const guide = await Guide.findOne(guideFilter).select("name roleNames roleIds guideType institutionId");
  if (!guide) {
    throw ApiError.notFound("Approved guide for this role not found");
  }

  let conversation = await MentorshipConversation.findOne({ studentId: student.id, guideId: guide._id, roleId: role._id });
  if (!conversation) {
    try {
      conversation = await MentorshipConversation.create({
        studentId: student.id,
        guideId: guide._id,
        roleId: role._id,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      conversation = await MentorshipConversation.findOne({ studentId: student.id, guideId: guide._id, roleId: role._id });
    }
  }

  return conversationDto(await MentorshipConversation.findById(conversation._id)
    .populate("studentId", "name")
    .populate("guideId", "name")
    .populate("roleId", "title"));
}

async function findConversationForUser(conversationId, user) {
  const filter = user.role === "student"
    ? { _id: conversationId, studentId: user.id }
    : { _id: conversationId, guideId: user.id };
  const conversation = await MentorshipConversation.findOne(filter)
    .populate("studentId", "name")
    .populate("guideId", "name")
    .populate("roleId", "title");
  if (!conversation) throw ApiError.notFound("Mentor conversation not found");
  return conversation;
}

export async function listConversations(user) {
  const filter = user.role === "student" ? { studentId: user.id } : { guideId: user.id };
  const conversations = await MentorshipConversation.find(filter)
    .sort({ lastMessageAt: -1 })
    .limit(100)
    .slice("messages", -1)
    .populate("studentId", "name")
    .populate("guideId", "name")
    .populate("roleId", "title");
  return conversations.map(conversationDto);
}

export async function getConversation(conversationId, user) {
  const conversation = await findConversationForUser(conversationId, user);
  if (user.role === "guide") {
    conversation.guideReadAt = new Date();
    await conversation.save();
  }
  return conversationDto(conversation);
}

export async function sendConversationMessage(conversationId, user, content) {
  const conversation = await findConversationForUser(conversationId, user);

  // 1.11: Enforce UserBlock on message send
  const { UserBlock } = await import("../models/SafetyAndOutcomes.js");
  const isBlocked = await UserBlock.findOne({
    $or: [
      { blocker: conversation.studentId, blockedUser: conversation.guideId },
      { blocker: conversation.guideId, blockedUser: conversation.studentId },
    ],
  });
  if (isBlocked) {
    throw ApiError.forbidden("Mentorship communication between these users is restricted.");
  }

  conversation.messages.push({ senderId: user.id, senderRole: user.role, content: content.trim() });
  conversation.lastMessageAt = new Date();
  await conversation.save();
  return conversationDto(conversation);
}