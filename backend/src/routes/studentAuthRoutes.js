const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { departmentFilter } = require("../middlewares/departmentFilter");
const { studentAccessFilter } = require("../middlewares/studentAccessFilter");
const { createAuthenticatedActionLimiter } = require("../middlewares/rateLimiters");
const { validate } = require("../middlewares/validate");
const {
  setStudentPasswordSchema,
  studentChangePasswordSchema,
  studentUpdateProfileSchema,
  studentPermissionApplySchema,
  studentPermissionUpdateSchema,
  studentProfileImageSchema,
  studentTaskStatusUpdateSchema,
  studentExtraDocumentSchema,
} = require("../validators/authValidators");
const studentAuthController = require("../controllers/student/studentAuthController");

const adminAuth = [verifyToken, checkRole(["superadmin", "admin", "faculty", "hod", "placement_officer"])];
const studentAuth = [verifyToken, checkRole(["student"])];

const studentPasswordLimiter = createAuthenticatedActionLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many password change attempts. Please try again after 15 minutes.",
});

const studentUploadLimiter = createAuthenticatedActionLimiter({
  windowMs: 10 * 60 * 1000,
  max: 25,
  message: "Too many upload requests. Please wait a few minutes before trying again.",
});

// Admin/staff — set password for a student (department-scoped for non-admin staff)
router.patch(
  "/:id/set-password",
  ...adminAuth,
  validate(setStudentPasswordSchema),
  departmentFilter,
  studentAccessFilter,
  studentAuthController.setStudentPassword
);

// Student only (public /login is mounted in publicRoutes.js)
router.get("/me", ...studentAuth, studentAuthController.getMyProfile);
router.patch("/me/profile", ...studentAuth, validate(studentUpdateProfileSchema), studentAuthController.updateMyProfile);
router.patch("/me/profile-image", ...studentAuth, studentUploadLimiter, validate(studentProfileImageSchema), studentAuthController.updateMyProfileImage);
router.patch("/me/change-password", ...studentAuth, studentPasswordLimiter, validate(studentChangePasswordSchema), studentAuthController.changeMyPassword);
router.get("/me/tasks", ...studentAuth, studentAuthController.getMyTasks);
router.patch("/me/tasks/:taskId", ...studentAuth, validate(studentTaskStatusUpdateSchema), studentAuthController.updateMyTaskStatus);
router.get("/me/level-history", ...studentAuth, studentAuthController.getMyLevelHistory);
router.get("/me/syllabus", ...studentAuth, studentAuthController.getMySyllabus);
router.get("/me/snapshots", ...studentAuth, studentAuthController.getMySnapshots);
router.get("/me/event-log", ...studentAuth, studentAuthController.getMyEventLog);
router.post("/me/permissions", ...studentAuth, studentUploadLimiter, validate(studentPermissionApplySchema), studentAuthController.applyMyPermission);
router.patch("/me/permissions/:permissionId", ...studentAuth, studentUploadLimiter, validate(studentPermissionUpdateSchema), studentAuthController.updateMyPermission);
router.get("/me/permissions", ...studentAuth, studentAuthController.getMyPermissions);
router.post("/me/extra-documents", ...studentAuth, studentUploadLimiter, validate(studentExtraDocumentSchema), studentAuthController.uploadMyExtraDocument);
router.get("/me/extra-documents", ...studentAuth, studentAuthController.getMyExtraDocuments);
router.get("/me/placement", ...studentAuth, studentAuthController.getMyPlacement);
router.get("/me/report-card", ...studentAuth, studentAuthController.getMyReportCard);

router.get("/faculties", ...studentAuth, studentAuthController.getFaculties);

module.exports = router;
