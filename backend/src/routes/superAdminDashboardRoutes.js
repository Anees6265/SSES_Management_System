const express = require("express");
const router = express.Router();
const User = require("../models/user/user");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const dashboard = require("../controllers/placement/superAdminDashboardController");

const allowedRoles = ["superadmin", "admin"];

// Verify caller's live role & active status from DB (blocks demoted/deactivated stale JWTs)
const requireActiveAdminOrSuperAdmin = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const dbUser = await User.findById(userId).select("role isActive").lean();
    const dbRole = String(dbUser?.role || "").toLowerCase().trim();
    if (!dbUser || dbUser.isActive === false || !allowedRoles.includes(dbRole)) {
      return res.status(403).json({
        success: false,
        message: "Access Denied. Active Admin or SuperAdmin privileges required.",
      });
    }
    next();
  } catch (err) {
    return res.status(500).json({ success: false, message: "Authorization check failed" });
  }
};

const adminGuard = [verifyToken, checkRole(allowedRoles), requireActiveAdminOrSuperAdmin];

// ── Super Admin Placement Dashboard ─────────────────────────
router.get("/overview",            ...adminGuard, dashboard.getOverview);
router.get("/departments",         ...adminGuard, dashboard.getDepartmentStats);
router.get("/funnel",              ...adminGuard, dashboard.getPlacementFunnel);
router.get("/top-companies",       ...adminGuard, dashboard.getTopCompanies);
router.get("/alerts",              ...adminGuard, dashboard.getAlerts);

module.exports = router;