const express = require("express");
const usercontroller = require("../controllers/user/userController");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { createAuthenticatedActionLimiter } = require("../middlewares/rateLimiters");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  signupSchema,
  signupVerifySchema,
  signupResendSchema,
  logoutSchema,
  updateUserSchema,
  changePasswordSchema,
  adminResetPasswordSchema,
  updateUserPermissionsSchema,
} = require("../validators/authValidators");

const router = express.Router();

const superAdminOnly = [verifyToken, checkRole(["superadmin"])];
const adminRoles = ["superadmin", "admin"];
const adminOnly = [verifyToken, checkRole(adminRoles)];
const staffSelfOrLookupRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];

const signupOtpSendLimiter = createAuthenticatedActionLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many signup OTP requests. Please wait 15 minutes before trying again.",
});

const signupOtpVerifyLimiter = createAuthenticatedActionLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many OTP verification attempts. Please wait 15 minutes before trying again.",
});

// Authenticated Session / Self Endpoints
router.post("/logout", verifyToken, validate(logoutSchema), usercontroller.logout);
router.get("/me", verifyToken, usercontroller.getCurrentUser);
router.patch("/change-password", verifyToken, validate(changePasswordSchema), usercontroller.changeMyPassword);

// User Profile Lookup & Update (controller enforces self / same-department / admin checks)
router.get("/get/:id", verifyToken, checkRole([...staffSelfOrLookupRoles, "student"]), validate(idParamSchema), usercontroller.getUserById);
router.patch("/update/:id", verifyToken, checkRole(staffSelfOrLookupRoles), validate(updateUserSchema), usercontroller.updateUserFields);

// SuperAdmin-Only User Creation (OTP verification mandatory before creating any user account)
router.post("/signup/initiate", ...superAdminOnly, signupOtpSendLimiter, validate(signupSchema), usercontroller.initiateUserSignup);
router.post("/signup/verify", ...superAdminOnly, signupOtpVerifyLimiter, validate(signupVerifySchema), usercontroller.verifyUserSignupOtp);
router.post("/signup/resend", ...superAdminOnly, signupOtpSendLimiter, validate(signupResendSchema), usercontroller.resendUserSignupOtp);
router.post("/signup", ...superAdminOnly, usercontroller.createUser);
router.patch("/admin/reset-password/:id", ...adminOnly, validate(adminResetPasswordSchema), usercontroller.adminResetPassword);
router.get("/all", verifyToken, checkRole(staffSelfOrLookupRoles), usercontroller.getAllUsers);
router.delete("/delete/:id", ...superAdminOnly, validate(idParamSchema), usercontroller.deleteUser);

// Permissions Management - SuperAdmin Only
router.get("/permissions/all", ...superAdminOnly, usercontroller.getAllPossiblePermissions);
router.get("/permissions/:id", ...superAdminOnly, validate(idParamSchema), usercontroller.getUserPermissions);
router.put("/permissions/:id", ...superAdminOnly, validate(updateUserPermissionsSchema), usercontroller.updateUserPermissions);

module.exports = router;
