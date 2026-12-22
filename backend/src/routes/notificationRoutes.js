const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validate, idParamSchema } = require("../middlewares/validate");
const { notificationQuerySchema, emptyMutationSchema } = require("../validators/operationsValidators");
const notificationController = require("../controllers/notification/notificationController");

const allPortalRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator", "student"];
const adminOnly = ["superadmin", "admin"];

// All notification routes require authenticated portal user
router.use(verifyToken, checkRole(allPortalRoles));

router.get("/", validate(notificationQuerySchema), notificationController.getNotifications);
router.post("/clear-all", validate(emptyMutationSchema), notificationController.clearAllNotifications);
router.delete("/purge-unnecessary", checkRole(adminOnly), validate(emptyMutationSchema), notificationController.purgeUnnecessaryNotifications);
router.delete("/:id", validate(idParamSchema), notificationController.dismissNotification);
router.patch("/:id/read", validate(idParamSchema), notificationController.markAsRead);

module.exports = router;
