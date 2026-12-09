const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { requirePermission } = require("../middlewares/permissionCheck");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  dailyScheduleCreateSchema,
  dailyScheduleUpdateSchema,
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

// All schedule routes require valid authentication and staff role
router.use(verifyToken);
router.use(checkRole(allowedRoles));

// Helpers
router.get("/template/defaults", requirePermission("Page_DailySchedule", "read"), dailyScheduleController.getDefaultTemplate);
router.get("/faculty/list", requirePermission("Page_DailySchedule", "read"), dailyScheduleController.getFacultyList);

// CRUD
router.post("/", requirePermission("Page_DailySchedule", "create"), validate(dailyScheduleCreateSchema), dailyScheduleController.createSchedule);
router.get("/", requirePermission("Page_DailySchedule", "read"), dailyScheduleController.getAllSchedules);
router.get("/:id", requirePermission("Page_DailySchedule", "read"), validate(idParamSchema), dailyScheduleController.getScheduleById);
router.put("/:id", requirePermission("Page_DailySchedule", "update"), validate(dailyScheduleUpdateSchema), dailyScheduleController.updateSchedule);
router.delete("/:id", requirePermission("Page_DailySchedule", "delete"), validate(idParamSchema), dailyScheduleController.deleteSchedule);
router.post("/:id/duplicate", requirePermission("Page_DailySchedule", "create"), validate(idParamSchema), dailyScheduleController.duplicateSchedule);

module.exports = router;
