import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import {
  applyCatalogImport,
  createCatalogDraft,
  dryRunCatalogImport,
  listAdminCatalogItems,
  reviewCatalogItem,
  submitCatalogForReview,
  updateCatalogDraft,
  withdrawCatalogItem,
} from "../controllers/catalogCmsController.js";

const router = express.Router();
export const requireCatalogAdmin = authorize("admin");
router.use(protect, requireCatalogAdmin);

router.get("/items", listAdminCatalogItems);
router.post("/items", createCatalogDraft);
router.put("/items/:type/:id", updateCatalogDraft);
router.post("/items/:type/:id/submit", submitCatalogForReview);
router.post("/items/:type/:id/review", reviewCatalogItem);
router.post("/items/:type/:id/withdraw", withdrawCatalogItem);
router.post("/import/dry-run", dryRunCatalogImport);
router.post("/import/apply", applyCatalogImport);

export default router;
