const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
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
router.get("/template/defaults", dailyScheduleController.getDefaultTemplate);
router.get("/faculty/list", dailyScheduleController.getFacultyList);

// CRUD
router.post("/", validate(dailyScheduleCreateSchema), dailyScheduleController.createSchedule);
router.get("/", dailyScheduleController.getAllSchedules);
router.get("/:id", validate(idParamSchema), dailyScheduleController.getScheduleById);
router.put("/:id", validate(dailyScheduleUpdateSchema), dailyScheduleController.updateSchedule);
router.delete("/:id", validate(idParamSchema), dailyScheduleController.deleteSchedule);
router.post("/:id/duplicate", validate(idParamSchema), dailyScheduleController.duplicateSchedule);

module.exports = router;
