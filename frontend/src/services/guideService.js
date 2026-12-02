import api from "./api.js";

export function fetchGuides() {
  return api.get("/guides").then((r) => r.data.data);
}

export function fetchGuideOverview() {
  return api.get("/guides/me/overview").then((r) => r.data.data);
}

export function setGuideStatus(id, status) {
  return api.put(`/guides/${id}/status`, { status }).then((r) => r.data.data);
}

export function assignGuideRoles(id, roleIds) {
  return api.put(`/guides/${id}/roles`, { roleIds }).then((r) => r.data.data);
}

export function assignGuideDomain(id, domainId) {
  return api.put(`/guides/${id}/domain`, { domainId }).then((r) => r.data.data);
}

export function deleteGuide(id) {
  return api.delete(`/guides/${id}`).then((r) => r.data);
}
