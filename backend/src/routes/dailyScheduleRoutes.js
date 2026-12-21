const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { requirePermission } = require("../middlewares/permissionCheck");
const { createAuthenticatedActionLimiter } = require("../middlewares/rateLimiters");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  dailyScheduleCreateSchema,
  dailyScheduleUpdateSchema,
  dailyScheduleDuplicateSchema,
  dailyScheduleMarkExportedSchema,
  dailyScheduleQuerySchema,
  dailyScheduleHelperQuerySchema,
} = require("../validators/operationsValidators");
const dailyScheduleController = require("../controllers/schedule/dailyScheduleController");

const allowedRoles = [
  "superadmin",
  "admin",
  "faculty",
  "hod",
  "coordinator",
  "placement_officer",
];

const scheduleMutationLimiter = createAuthenticatedActionLimiter({
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: "Too many schedule modification requests. Please wait a few minutes.",
});

// All schedule routes require valid authentication and staff role
router.use(verifyToken);
router.use(checkRole(allowedRoles));

// Helpers
router.get(
  "/template/defaults",
  requirePermission("Page_DailySchedule", "read"),
  validate(dailyScheduleHelperQuerySchema),
  dailyScheduleController.getDefaultTemplate
);
router.get(
  "/faculty/list",
  requirePermission("Page_DailySchedule", "read"),
  validate(dailyScheduleHelperQuerySchema),
  dailyScheduleController.getFacultyList
);

// CRUD
router.post(
  "/",
  requirePermission("Page_DailySchedule", "create"),
  scheduleMutationLimiter,
  validate(dailyScheduleCreateSchema),
  dailyScheduleController.createSchedule
);
router.get(
  "/",
  requirePermission("Page_DailySchedule", "read"),
  validate(dailyScheduleQuerySchema),
  dailyScheduleController.getAllSchedules
);
router.get(
  "/:id",
  requirePermission("Page_DailySchedule", "read"),
  validate(idParamSchema),
  dailyScheduleController.getScheduleById
);
router.put(
  "/:id",
  requirePermission("Page_DailySchedule", "update"),
  scheduleMutationLimiter,
  validate(dailyScheduleUpdateSchema),
  dailyScheduleController.updateSchedule
);
router.delete(
  "/:id",
  requirePermission("Page_DailySchedule", "delete"),
  scheduleMutationLimiter,
  validate(idParamSchema),
  dailyScheduleController.deleteSchedule
);
router.post(
  "/:id/duplicate",
  requirePermission("Page_DailySchedule", "create"),
  scheduleMutationLimiter,
  validate(dailyScheduleDuplicateSchema),
  dailyScheduleController.duplicateSchedule
);
router.patch(
  "/:id/mark-exported",
  requirePermission("Page_DailySchedule", "read"),
  scheduleMutationLimiter,
  validate(dailyScheduleMarkExportedSchema),
  dailyScheduleController.markScheduleExported
);

module.exports = router;
