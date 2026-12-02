import { resourceConnection } from "../../config/resourceDb.js";
import { careerDomainSchema } from "./CareerDomain.js";
import { careerSubdomainSchema } from "./CareerSubdomain.js";
import { careerRoleSchema } from "./CareerRole.js";
import { resourceSchema } from "./Resource.js";
import { opportunitySchema } from "./Opportunity.js";

export function registerResourceModels() {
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
}
