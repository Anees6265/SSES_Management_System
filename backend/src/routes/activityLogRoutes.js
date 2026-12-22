const express = require("express");
const router = express.Router();
const activityLogController = require("../controllers/activity/activityLogController");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validate } = require("../middlewares/validate");
const { activityLogQuerySchema, emptyMutationSchema } = require("../validators/operationsValidators");

const allowedRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];

// All activity logs routes require authentication and staff role
router.use(verifyToken, checkRole(allowedRoles));

// GET /api/activity-logs (Paginated logs with filters)
router.get("/", validate(activityLogQuerySchema), activityLogController.getActivityLogs);

// GET /api/activity-logs/stats (Top metric cards)
router.get("/stats", activityLogController.getActivityStats);

// GET /api/activity-logs/users (Distinct active users list)
router.get("/users", activityLogController.getActivityLogUsers);

// DELETE /api/activity-logs/purge-unnecessary (Super Admin / Admin only)
router.delete("/purge-unnecessary", checkRole(["superadmin", "admin"]), validate(emptyMutationSchema), activityLogController.purgeUnnecessaryLogs);

module.exports = router;
