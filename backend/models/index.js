/**
 * Central model registry. Imported once from server.js (and scripts) so every
 * schema is registered with Mongoose before any request is handled.
 *
 * Why this exists: Role's and Branch's pre("findOneAndDelete") cascade hooks
 * call mongoose.model("Guidance") directly (to avoid a circular import).
 * If Guidance.js was never imported in the process, deleting a role would
 * throw MissingSchemaError.
 */
import "./Branch.js";
import "./CareerDomain.js";
import "./CareerSubdomain.js";
import "./Role.js";
import "./Guidance.js";
import "./Opportunity.js";
import "./Student.js";
import "./Guide.js";
import "./Admin.js";
import "./RoleInterest.js";
import "./RoleRequest.js";
import "./Chat.js";
import "./Resource.js";
import "./AIRoadmap.js";
import "./Quiz.js";
import "./QuizResult.js";
import "./MentorshipConversation.js";
import "./MentorshipMessage.js";
import "./CareerIntelligence.js";
import "./PersonalCareerPlan.js";
import "./StudentDevelopment.js";
import "./StudentGoal.js";
import "./Institution.js";
import "./Parent.js";
import "./ParentLink.js";
import "./AuditLog.js";
import "./SafetyAndOutcomes.js";
import "./GovernmentCareer.js";
import { registerResourceModels } from "./resources/index.js";

registerResourceModels();
import "./UserDomainModels.js";
import "./PlannerModels.js";
import "./InstitutionEcosystemModels.js";
import "./ModerationModels.js";
