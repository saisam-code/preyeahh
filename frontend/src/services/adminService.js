import api, { clearAuthSession, ensureCsrfToken } from "./api.js";

export function loginAdmin(email, password, sessionOnly = false) {
  return api.post("/admin/login", { email, password, sessionOnly }).then((r) => r.data);
}

export function refreshAdmin() {
  return api.post("/admin/refresh").then((r) => r.data);
}

export function logoutAdmin() {
  return ensureCsrfToken()
    .then((csrfToken) =>
      api.post("/auth/logout", {}, { headers: { "X-CSRF-Token": csrfToken } }).then((r) => r.data)
    )
    .finally(() => clearAuthSession({ broadcast: true }));
}

export function fetchAdminMe() {
  return api.get("/admin/me").then((r) => r.data);
}

export function fetchDashboardStats() {
  return api.get("/admin/dashboard").then((r) => r.data);
}

export function fetchRoleInterest(params = {}) {
  return api.get("/admin/interest", { params }).then((r) => r.data);
}

// ── Student management ──────────────────────────────────────────────────────
export function fetchOverviewStats() {
  return api.get("/admin/overview-stats").then((r) => r.data);
}

export function fetchAllStudents(params = {}) {
  return api.get("/admin/students", { params }).then((r) => r.data);
}

export function fetchStudentById(studentId) {
  return api.get(`/admin/students/${studentId}`).then((r) => r.data);
}

export function deleteAdminStudent(studentId) {
  return api.delete(`/admin/students/${studentId}`).then((r) => r.data);
}

export function fetchStudentChats(studentId) {
  return api.get(`/admin/students/${studentId}/chats`).then((r) => r.data);
}

export function fetchStudentChatDetail(studentId, chatId) {
  return api.get(`/admin/students/${studentId}/chats/${chatId}`).then((r) => r.data);
}

export function fetchStudentRoadmaps(studentId) {
  return api.get(`/admin/students/${studentId}/roadmaps`).then((r) => r.data);
}

// ── Platform activity & global management ───────────────────────────────────
export function fetchDashboardRecent() {
  return api.get("/admin/recent").then((r) => r.data);
}

export function fetchAllChats(params = {}) {
  return api.get("/admin/chats", { params }).then((r) => r.data);
}

export function fetchAllRoadmaps(params = {}) {
  return api.get("/admin/roadmaps", { params }).then((r) => r.data);
}

export function fetchAllMessages(params = {}) {
  return api.get("/admin/messages", { params }).then((r) => r.data);
}

export function fetchAllInstitutions() {
  return api.get("/admin/institutions").then((r) => r.data);
}

export function updateInstitutionStatus(institutionId, status) {
  return api.put(`/admin/institutions/${institutionId}/status`, { status }).then((r) => r.data);
}

export function fetchAdminAuditLogs(params = {}) {
  return api.get("/admin/audit-logs", { params }).then((r) => r.data);
}
