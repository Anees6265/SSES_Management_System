const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validate, idParamSchema } = require("../middlewares/validate");
const { notificationQuerySchema } = require("../validators/operationsValidators");
const notificationController = require("../controllers/notification/notificationController");

const allPortalRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator", "student"];
const adminOnly = ["superadmin", "admin"];

// All notification routes require authenticated portal user
router.use(verifyToken, checkRole(allPortalRoles));

router.get("/", validate(notificationQuerySchema), notificationController.getNotifications);
router.post("/clear-all", notificationController.clearAllNotifications);
router.delete("/purge-unnecessary", checkRole(adminOnly), notificationController.purgeUnnecessaryNotifications);
router.delete("/:id", validate(idParamSchema), notificationController.dismissNotification);
router.patch("/:id/read", validate(idParamSchema), notificationController.markAsRead);

module.exports = router;
