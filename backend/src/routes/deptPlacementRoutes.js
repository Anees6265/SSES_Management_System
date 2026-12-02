const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { departmentFilter } = require("../middlewares/departmentFilter");
const { validate, idParamSchema } = require("../middlewares/validate");
const ctrl = require("../controllers/placement/deptPlacementController");

// superadmin + admin see all; faculty/hod restricted to own dept (guard inside controller)
const allowedRoles = ["superadmin", "admin", "faculty", "hod", "placement_officer"];
const auth = [verifyToken, checkRole(allowedRoles), departmentFilter];

router.get("/global/dashboard",       ...auth, ctrl.getGlobalPlacementDashboard);
router.get("/:id/dashboard",          ...auth, validate(idParamSchema), ctrl.getDeptFullDashboard);
router.get("/:id/overview",           ...auth, validate(idParamSchema), ctrl.getDeptOverview);
router.get("/:id/funnel",             ...auth, validate(idParamSchema), ctrl.getDeptFunnel);
router.get("/:id/status-breakdown",   ...auth, validate(idParamSchema), ctrl.getDeptStatusBreakdown);
router.get("/:id/alerts",             ...auth, validate(idParamSchema), ctrl.getDeptAlerts);
router.get("/:id/ready-students",     ...auth, validate(idParamSchema), ctrl.getDeptReadyStudents);
router.get("/:id/recent-placements",  ...auth, validate(idParamSchema), ctrl.getDeptRecentPlacements);
router.get("/:id/top-companies",      ...auth, validate(idParamSchema), ctrl.getDeptTopCompanies);
router.get("/:id/monthly-trend",      ...auth, validate(idParamSchema), ctrl.getDeptMonthlyTrend);

module.exports = router;
