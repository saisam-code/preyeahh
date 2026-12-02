import api from "./api.js";
import { getCachedStudentProjects, saveStudentProject } from "./plannerEntityCache.js";

export const getStudentProjects = () => getCachedStudentProjects();
export const addStudentProject = (payload) => saveStudentProject(payload);
export const listOpportunities = (params = {}) => api.get("/development/opportunities", { params }).then((r) => r.data.data);
export const listInstitutions = () => api.get("/development/institutions").then((r) => r.data.data);
export const getStudentInstitutionStatus = () => api.get("/development/institution/status").then((r) => r.data.data);
