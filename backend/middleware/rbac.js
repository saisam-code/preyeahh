import ApiError from "../utils/ApiError.js";

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      throw ApiError.forbidden("You do not have permission to perform this action");
    }
    next();
  };
}

export function requirePermission(resource, action) {
  const rolePermissions = {
    catalog: {
      review: new Set(["admin"]),
      publish: new Set(["admin"]),
      submit: new Set(["guide", "institution"]),
    },
    moderation: {
      review: new Set(["admin"]),
      decide: new Set(["admin"]),
    },
    institution: {
      manage: new Set(["institution", "admin"]),
      approve_membership: new Set(["institution", "admin"]),
    },
  };

  return (req, res, next) => {
    if (!req.user) throw ApiError.unauthorized("Not authenticated");
    const allowed = rolePermissions[resource]?.[action];
    if (!allowed?.has(req.user.role)) {
      throw ApiError.forbidden("Permission denied");
    }
    if (req.user.role === "admin" && req.user.doc?.adminSubrole) {
      const subrole = req.user.doc.adminSubrole;
      if (subrole === "support" && action === "manage") return next();
    }
    next();
  };
}
