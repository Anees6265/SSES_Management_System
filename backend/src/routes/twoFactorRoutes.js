const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { twoFactorSchemas, validateTwoFactor } = require("../validators/twoFactorValidators");
const twoFactorController = require("../controllers/auth/twoFactorController");

const adminOnly = [verifyToken, checkRole(["superadmin", "admin"])];
const staffRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];

router.get("/status", verifyToken, twoFactorController.status);
router.post("/setup", verifyToken, validateTwoFactor(twoFactorSchemas.setup), twoFactorController.setup);
router.post("/enable", verifyToken, validateTwoFactor(twoFactorSchemas.enable), twoFactorController.enable);
router.post(
  "/backup-codes",
  verifyToken,
  validateTwoFactor(twoFactorSchemas.regenerateBackupCodes),
  twoFactorController.regenerateBackupCodes
);

// Admin 2FA Reset endpoints
router.post(
  "/admin/users/:id/reset",
  ...adminOnly,
  validateTwoFactor(twoFactorSchemas.adminReset),
  twoFactorController.adminResetUser
);
router.post(
  "/admin/students/:id/reset",
  verifyToken,
  checkRole(staffRoles),
  validateTwoFactor(twoFactorSchemas.adminReset),
  twoFactorController.adminResetStudent
);

module.exports = router;
