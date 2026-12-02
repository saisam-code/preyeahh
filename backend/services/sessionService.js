import Student from "../models/Student.js";
import Guide from "../models/Guide.js";
import Admin from "../models/Admin.js";
import Parent from "../models/Parent.js";
import { Institution } from "../models/Institution.js";
import { clearAllRefreshCookies, verifyRefreshToken } from "./tokenService.js";

const MODEL_BY_ROLE = {
  student: Student,
  guide: Guide,
  admin: Admin,
  parent: Parent,
  institution: Institution,
};

async function invalidateRefreshSessions(req, res, modelByRole = MODEL_BY_ROLE) {
  const sessions = new Map();
  for (const [role, Model] of Object.entries(modelByRole)) {
    const token = req.cookies?.[`pp_rt_${role}`];
    if (!token) continue;
    try {
      const decoded = verifyRefreshToken(token);
      if (decoded.role === role && decoded.id) {
        sessions.set(`${role}:${decoded.id}`, { Model, id: decoded.id });
      }
    } catch {
      // Invalid or expired cookies still need to be removed from the browser.
    }
  }

  if (req.user?.doc && modelByRole[req.user.role]) {
    const id = String(req.user.doc._id || req.user.id || "");
    if (id) {
      sessions.set(`${req.user.role}:${id}`, {
        Model: modelByRole[req.user.role],
        id,
      });
    }
  }

  try {
    await Promise.all(
      [...sessions.values()].map(({ Model, id }) =>
        Model.updateOne({ _id: id }, { $inc: { refreshTokenVersion: 1 } })
      )
    );
  } finally {
    clearAllRefreshCookies(res);
  }
}

export { invalidateRefreshSessions };
