const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { twoFactorSchemas, validateTwoFactor } = require("../validators/twoFactorValidators");
const twoFactorController = require("../controllers/auth/twoFactorController");

const superAdminOnly = [verifyToken, checkRole(["superadmin"])];

router.get("/status", verifyToken, twoFactorController.status);
router.post("/setup", verifyToken, validateTwoFactor(twoFactorSchemas.setup), twoFactorController.setup);
router.post("/enable", verifyToken, validateTwoFactor(twoFactorSchemas.enable), twoFactorController.enable);
router.post(
  "/backup-codes",
  verifyToken,
  validateTwoFactor(twoFactorSchemas.regenerateBackupCodes),
  twoFactorController.regenerateBackupCodes
);

// Admin 2FA Reset endpoints (SuperAdmin only)
router.post(
  "/admin/users/:id/reset",
  ...superAdminOnly,
  validateTwoFactor(twoFactorSchemas.adminReset),
  twoFactorController.adminResetUser
);
router.post(
  "/admin/students/:id/reset",
  ...superAdminOnly,
  validateTwoFactor(twoFactorSchemas.adminReset),
  twoFactorController.adminResetStudent
);

module.exports = router;
