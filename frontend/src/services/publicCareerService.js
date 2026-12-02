import api from "./api.js";

export const fetchPublicCareerWheel = (signal) =>
  api.get("/public/careers/wheel", { signal }).then((response) => response.data.data);
