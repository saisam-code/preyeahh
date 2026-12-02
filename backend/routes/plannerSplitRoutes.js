import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import {
  getPlannerProfile,
  updatePlannerProfile,
  listPlannerTasks,
  addPlannerTask,
  generatePlannerSchedule,
  approvePlannerSchedule,
} from "../controllers/plannerSplitController.js";

const router = express.Router();

router.use(protect, authorize("student"));
router.get("/profile", getPlannerProfile);
router.put("/profile", updatePlannerProfile);
router.get("/tasks", listPlannerTasks);
router.post("/tasks", addPlannerTask);
router.post("/schedule/generate", generatePlannerSchedule);
router.post("/schedule/:scheduleId/approve", approvePlannerSchedule);

export default router;
