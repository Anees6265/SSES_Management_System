const express = require("express");
const router = express.Router();
const User = require("../models/user/user");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { createAuthenticatedActionLimiter } = require("../middlewares/rateLimiters");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  createQuestionSchema,
  updateQuestionSchema,
  reorderQuestionsSchema,
  createSlotSchema,
  upsertDepartmentSlotSchema,
  syncDepartmentSlotsSchema,
  removeDepartmentSlotSchema,
  updateSlotSchema,
  reorderSlotsSchema,
  feedbackQuestionsQuerySchema,
  feedbackSlotsQuerySchema,
  submitFeedbackSchema,
  departmentIdParamSchema,
  adminFeedbackQuerySchema,
  myFeedbackQuerySchema,
  updateDepartmentStudentsFeedbackSchema,
  updateAdminFeedbackSchema,
} = require("../validators/feedbackValidators");
const feedbackController = require("../controllers/feedback/feedbackController");

const FEEDBACK_EDITOR_EMAILS = new Set([
  "himanshuvish@ssism.org",
  "aneeskhan@ssism.org",
]);

// Verify live SuperAdmin account is active & not demoted in DB (blocks stale JWT tokens)
const requireActiveSuperAdmin = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const dbUser = await User.findById(userId).select("role isActive email").lean();
    const dbRole = String(dbUser?.role || "").toLowerCase().trim();
    if (!dbUser || dbUser.isActive === false || dbRole !== "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Access Denied. Active SuperAdmin privileges required.",
      });
    }
    req.activeAdminEmail = String(dbUser.email || "").trim().toLowerCase();
    next();
  } catch (err) {
    return res.status(500).json({ success: false, message: "Authorization check failed" });
  }
};

// Strictly allow only authorized SuperAdmin emails to edit submitted student feedbacks
const requireFeedbackEditorAccess = (req, res, next) => {
  const email = String(req.activeAdminEmail || "").trim().toLowerCase();
  if (!FEEDBACK_EDITOR_EMAILS.has(email)) {
    return res.status(403).json({
      success: false,
      message: "Access Denied. You do not have permission to edit student feedbacks.",
    });
  }
  next();
};

const studentFeedbackSubmitLimiter = createAuthenticatedActionLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  message: "Too many feedback submission attempts. Please wait a few minutes.",
});

const adminFeedbackMutationLimiter = createAuthenticatedActionLimiter({
  windowMs: 10 * 60 * 1000,
  max: 80,
  message: "Too many feedback configuration requests. Please slow down.",
});

router.use(verifyToken);

// Questions (readable only by superadmin & students; manageable only by superadmin)
router.get(
  "/questions",
  checkRole(["superadmin", "student"]),
  validate(feedbackQuestionsQuerySchema),
  feedbackController.getQuestions
);
router.post(
  "/questions",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(createQuestionSchema),
  feedbackController.createQuestion
);
router.patch(
  "/questions/reorder",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(reorderQuestionsSchema),
  feedbackController.reorderQuestions
);
router.patch(
  "/questions/:id",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(updateQuestionSchema),
  feedbackController.updateQuestion
);
router.delete(
  "/questions/:id",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(idParamSchema),
  feedbackController.deleteQuestion
);

// Slots (readable only by superadmin & permitted students; manageable only by superadmin)
router.get(
  "/slots",
  checkRole(["superadmin", "student"]),
  validate(feedbackSlotsQuerySchema),
  feedbackController.getSlots
);
router.post(
  "/slots",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(createSlotSchema),
  feedbackController.createSlot
);
router.put(
  "/slots/override",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(upsertDepartmentSlotSchema),
  feedbackController.upsertDepartmentSlotOverride
);
router.post(
  "/slots/sync-schedule",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(syncDepartmentSlotsSchema),
  feedbackController.syncDepartmentSlotsFromSchedule
);
router.post(
  "/slots/remove",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(removeDepartmentSlotSchema),
  feedbackController.removeDepartmentSlot
);
router.patch(
  "/slots/reorder",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(reorderSlotsSchema),
  feedbackController.reorderSlots
);
router.patch(
  "/slots/:id",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(updateSlotSchema),
  feedbackController.updateSlot
);
router.delete(
  "/slots/:id",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(idParamSchema),
  feedbackController.deleteSlot
);

// Student Portal routes
router.get(
  "/student/my",
  checkRole(["student"]),
  validate(myFeedbackQuerySchema),
  feedbackController.getMyFeedbacks
);
router.post(
  "/student",
  checkRole(["student"]),
  studentFeedbackSubmitLimiter,
  validate(submitFeedbackSchema),
  feedbackController.submitStudentFeedback
);

// SuperAdmin overview & detail routes
router.get(
  "/admin/all",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  validate(adminFeedbackQuerySchema),
  feedbackController.getAllFeedbacksForAdmin
);
router.patch(
  "/admin/:id",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  requireFeedbackEditorAccess,
  adminFeedbackMutationLimiter,
  validate(updateAdminFeedbackSchema),
  feedbackController.updateFeedbackForAdmin
);
router.get(
  "/admin/departments/:departmentId/students",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  validate(departmentIdParamSchema),
  feedbackController.getDepartmentStudentsForFeedback
);
router.patch(
  "/admin/departments/:departmentId/students",
  checkRole(["superadmin"]),
  requireActiveSuperAdmin,
  adminFeedbackMutationLimiter,
  validate(updateDepartmentStudentsFeedbackSchema),
  feedbackController.updateDepartmentStudentsFeedbackAccess
);

module.exports = router;
