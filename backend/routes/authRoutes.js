import express from "express";
import { login } from "../controllers/authController.js";
import { logoutSession } from "../controllers/sessionController.js";
import { issueCsrfToken, requireCsrf } from "../middleware/csrf.js";
import { authLimiter } from "../middleware/rateLimiters.js";
import validate from "../middleware/validate.js";
import { body } from "express-validator";

const router = express.Router();

const loginRules = [
  body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
  body("password").isString().isLength({ min: 6, max: 128 }).withMessage("Password is required"),
];

router.post("/login", authLimiter, loginRules, validate, login);
router.get("/csrf", issueCsrfToken);
router.post("/csrf-check", requireCsrf, (req, res) => {
  res.status(200).json({ success: true, statusCode: 200, message: "CSRF token valid" });
});
router.post("/logout", requireCsrf, logoutSession);

export default router;
