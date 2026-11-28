const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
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
router.post("/", dailyScheduleController.createSchedule);
router.get("/", dailyScheduleController.getAllSchedules);
router.get("/:id", dailyScheduleController.getScheduleById);
router.put("/:id", dailyScheduleController.updateSchedule);
router.delete("/:id", dailyScheduleController.deleteSchedule);
router.post("/:id/duplicate", dailyScheduleController.duplicateSchedule);

module.exports = router;
