import api from "./api.js";

export const getPublicCatalog = (params = {}) =>
  api.get("/catalog", { params }).then((response) => response.data);

export const getAdminCatalogItems = (params = {}) =>
  api.get("/admin/catalog/items", { params }).then((response) => response.data.data);

export const createCatalogDraft = (type, payload) =>
  api.post("/admin/catalog/items", { type, payload }).then((response) => response.data.data);

export const updateCatalogDraft = (type, id, payload) =>
  api.put(`/admin/catalog/items/${type}/${id}`, { payload }).then((response) => response.data.data);

export const submitCatalogForReview = (type, id) =>
  api.post(`/admin/catalog/items/${type}/${id}/submit`).then((response) => response.data.data);

export const reviewCatalogItem = (type, id, decision, notes = "") =>
  api.post(`/admin/catalog/items/${type}/${id}/review`, { decision, notes }).then((response) => response.data.data);

export const withdrawCatalogItem = (type, id, notes) =>
  api.post(`/admin/catalog/items/${type}/${id}/withdraw`, { notes }).then((response) => response.data.data);

export const dryRunCatalogImport = (format, content) =>
  api.post("/admin/catalog/import/dry-run", { format, content }).then((response) => response.data.data);

export const applyCatalogImport = (format, content) =>
  api.post("/admin/catalog/import/apply", { format, content }).then((response) => response.data.data);
