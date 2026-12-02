import express from "express";
import { getPublicCareerWheel } from "../controllers/publicCareerController.js";

const router = express.Router();

router.get("/wheel", getPublicCareerWheel);

export default router;
