const User = require("../models/user/user");
const { getPermissionsForRole } = require("../config/permissions");

// Checks that the authenticated user has a specific feature permission.
// Reads live permissions from MongoDB so admin updates take effect immediately,
// falling back to role defaults only when a newly added feature key is absent.
const requirePermission = (feature, access) => async (req, res, next) => {
  try {
    const tokenRole = String(req.user?.role || "").toLowerCase().trim();
    if (tokenRole === "superadmin") return next();

    const userId = req.user?.id || req.user?._id;
    let effectiveRole = tokenRole;
    let permissions = req.user?.permissions;

    if (userId) {
      const dbUser = await User.findById(userId).select("role permissions strictPermissions isActive").lean();
      if (!dbUser || dbUser.isActive === false) {
        return res.status(403).json({
          success: false,
          message: "Access Denied. Active account required.",
        });
      }
      effectiveRole = String(dbUser.role || tokenRole).toLowerCase().trim();
      if (effectiveRole === "superadmin") return next();
      permissions = dbUser.permissions;

      // Users created under strictPermissions mode have NO implicit role defaults —
      // only permissions explicitly granted by a SuperAdmin are allowed.
      if (dbUser.strictPermissions === true) {
        const strictPerm = Array.isArray(permissions)
          ? permissions.find((p) => p && p.feature === feature)
          : null;
        if (!strictPerm || !Array.isArray(strictPerm.access) || !strictPerm.access.includes(access)) {
          return res.status(403).json({
            success: false,
            message: `Permission denied: ${feature}:${access}`,
          });
        }
        return next();
      }
    }

    const perm = Array.isArray(permissions)
      ? permissions.find((p) => p && p.feature === feature)
      : null;

    if (perm) {
      if (!Array.isArray(perm.access) || !perm.access.includes(access)) {
        return res.status(403).json({
          success: false,
          message: `Permission denied: ${feature}:${access}`,
        });
      }
      return next();
    }

    // Legacy user record that predates this feature key — check role defaults
    const roleDefaults = getPermissionsForRole(effectiveRole);
    const defaultPerm = roleDefaults.find((p) => p.feature === feature);
    if (defaultPerm && Array.isArray(defaultPerm.access) && defaultPerm.access.includes(access)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Permission denied: ${feature}:${access}`,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Permission check failed",
    });
  }
};

module.exports = { requirePermission };
