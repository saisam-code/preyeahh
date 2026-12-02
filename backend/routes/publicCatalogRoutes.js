import express from "express";
import { getPublicCatalog } from "../controllers/publicCatalogController.js";

const router = express.Router();
router.get("/", getPublicCatalog);

export default router;
