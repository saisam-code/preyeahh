import express from "express";
import { getRoles, getManagedRoles, getRoleById, createRole, updateRole, deleteRole } from "../controllers/roleController.js";

import { protect, authorize, optionalAuth } from "../middleware/auth.js";
import validate from "../middleware/validate.js";
import {
  createRoleRules,
  updateRoleRules,
  idParamRule,
  listQueryRules,
  managedRoleQueryRules,
} from "../validators/roleValidator.js";

const router = express.Router();

router.get("/", optionalAuth, listQueryRules, validate, getRoles);
router.get("/manage", protect, authorize("admin", "institution"), managedRoleQueryRules, validate, getManagedRoles);
router.get("/:id", optionalAuth, idParamRule, validate, getRoleById);

// Admin + institution users create catalog entries; guides edit assigned role records.
router.post("/", protect, authorize("admin", "institution"), createRoleRules, validate, createRole);
router.put("/:id", protect, authorize("admin", "guide", "institution"), updateRoleRules, validate, updateRole);

// Admin and institutions manage catalog entries; guides are checked against assigned role records.
router.delete("/:id", protect, authorize("admin", "institution"), idParamRule, validate, deleteRole);

export default router;
