import { resourceConnection } from "../../config/resourceDb.js";
import { careerDomainSchema } from "./CareerDomain.js";
import { careerSubdomainSchema } from "./CareerSubdomain.js";
import { careerRoleSchema } from "./CareerRole.js";
import { resourceSchema } from "./Resource.js";
import { opportunitySchema } from "./Opportunity.js";
import { branchSchema } from "../Branch.js";
import { governmentJobSchema, governmentNotificationSchema } from "../GovernmentCareer.js";
import { examCertificationSchema } from "../ExamCertification.js";

export function registerResourceModels() {
  if (!resourceConnection.models.Branch) {
    resourceConnection.model("Branch", branchSchema);
  }
  if (!resourceConnection.models.CareerDomain) {
    resourceConnection.model("CareerDomain", careerDomainSchema);
  }
  if (!resourceConnection.models.CareerSubdomain) {
    resourceConnection.model("CareerSubdomain", careerSubdomainSchema);
  }
  if (!resourceConnection.models.CareerRole) {
    resourceConnection.model("CareerRole", careerRoleSchema);
  }
  if (!resourceConnection.models.Resource) {
    resourceConnection.model("Resource", resourceSchema);
  }
  if (!resourceConnection.models.Opportunity) {
    resourceConnection.model("Opportunity", opportunitySchema);
  }
  if (!resourceConnection.models.GovernmentJob) {
    resourceConnection.model("GovernmentJob", governmentJobSchema);
  }
  if (!resourceConnection.models.GovernmentNotification) {
    resourceConnection.model("GovernmentNotification", governmentNotificationSchema);
  }
  if (!resourceConnection.models.ExamCertification) {
    resourceConnection.model("ExamCertification", examCertificationSchema);
  }
}
