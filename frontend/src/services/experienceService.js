import api from "./api.js";

export function fetchExperienceProfile() {
  return api.get("/experience/profile").then((response) => response.data.data);
}

export function updateExperienceProfile(payload) {
  return api.put("/experience/profile", payload).then((response) => response.data.data);
}

export function resetExperienceProfile() {
  return api.post("/experience/profile/reset").then((response) => response.data.data);
}
