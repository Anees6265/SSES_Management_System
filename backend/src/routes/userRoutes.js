const express = require("express");
const usercontroller = require("../controllers/user/userController");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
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
const userManagementRoles = ["superadmin", "admin", "hod", "placement_officer"];
const userManagementOnly = [verifyToken, checkRole(userManagementRoles)];
const permissionWriteOnly = [verifyToken, checkRole(["superadmin", "admin", "hod"])];
const staffSelfOrLookupRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];

// Authenticated Session / Self Endpoints
router.post("/logout", verifyToken, validate(logoutSchema), usercontroller.logout);
router.get("/me", verifyToken, usercontroller.getCurrentUser);
router.patch("/change-password", verifyToken, validate(changePasswordSchema), usercontroller.changeMyPassword);

// User Profile Lookup & Update (controller enforces self / same-department / admin checks)
router.get("/get/:id", verifyToken, checkRole([...staffSelfOrLookupRoles, "student"]), validate(idParamSchema), usercontroller.getUserById);
router.patch("/update/:id", verifyToken, checkRole(staffSelfOrLookupRoles), validate(updateUserSchema), usercontroller.updateUserFields);

// Admin User Management (OTP verification mandatory before creating any user account)
router.post("/signup/initiate", ...adminOnly, validate(signupSchema), usercontroller.initiateUserSignup);
router.post("/signup/verify", ...adminOnly, validate(signupVerifySchema), usercontroller.verifyUserSignupOtp);
router.post("/signup/resend", ...adminOnly, validate(signupResendSchema), usercontroller.resendUserSignupOtp);
router.post("/signup", ...adminOnly, usercontroller.createUser);
router.patch("/admin/reset-password/:id", ...adminOnly, validate(adminResetPasswordSchema), usercontroller.adminResetPassword);
router.get("/all", verifyToken, checkRole(staffSelfOrLookupRoles), usercontroller.getAllUsers);
router.delete("/delete/:id", ...superAdminOnly, validate(idParamSchema), usercontroller.deleteUser);

// Permissions Management - SuperAdmin, Admin, HOD (HOD scoped to department faculties within HOD ceiling)
router.get("/permissions/all", ...userManagementOnly, usercontroller.getAllPossiblePermissions);
router.get("/permissions/:id", ...userManagementOnly, validate(idParamSchema), usercontroller.getUserPermissions);
router.put("/permissions/:id", ...permissionWriteOnly, validate(updateUserPermissionsSchema), usercontroller.updateUserPermissions);

module.exports = router;
