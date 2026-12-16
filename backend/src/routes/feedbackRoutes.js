const express = require("express");
const router = express.Router();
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
  submitFeedbackSchema,
  departmentIdParamSchema,
  adminFeedbackQuerySchema,
  myFeedbackQuerySchema,
  updateDepartmentStudentsFeedbackSchema,
} = require("../validators/feedbackValidators");
const feedbackController = require("../controllers/feedback/feedbackController");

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
  feedbackController.getQuestions
);
router.post(
  "/questions",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(createQuestionSchema),
  feedbackController.createQuestion
);
router.patch(
  "/questions/reorder",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(reorderQuestionsSchema),
  feedbackController.reorderQuestions
);
router.patch(
  "/questions/:id",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(updateQuestionSchema),
  feedbackController.updateQuestion
);
router.delete(
  "/questions/:id",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(idParamSchema),
  feedbackController.deleteQuestion
);

// Slots (readable only by superadmin & permitted students; manageable only by superadmin)
router.get(
  "/slots",
  checkRole(["superadmin", "student"]),
  feedbackController.getSlots
);
router.post(
  "/slots",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(createSlotSchema),
  feedbackController.createSlot
);
router.put(
  "/slots/override",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(upsertDepartmentSlotSchema),
  feedbackController.upsertDepartmentSlotOverride
);
router.post(
  "/slots/sync-schedule",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(syncDepartmentSlotsSchema),
  feedbackController.syncDepartmentSlotsFromSchedule
);
router.post(
  "/slots/remove",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(removeDepartmentSlotSchema),
  feedbackController.removeDepartmentSlot
);
router.patch(
  "/slots/reorder",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(reorderSlotsSchema),
  feedbackController.reorderSlots
);
router.patch(
  "/slots/:id",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(updateSlotSchema),
  feedbackController.updateSlot
);
router.delete(
  "/slots/:id",
  checkRole(["superadmin"]),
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
  validate(adminFeedbackQuerySchema),
  feedbackController.getAllFeedbacksForAdmin
);
router.get(
  "/admin/departments/:departmentId/students",
  checkRole(["superadmin"]),
  validate(departmentIdParamSchema),
  feedbackController.getDepartmentStudentsForFeedback
);
router.patch(
  "/admin/departments/:departmentId/students",
  checkRole(["superadmin"]),
  adminFeedbackMutationLimiter,
  validate(updateDepartmentStudentsFeedbackSchema),
  feedbackController.updateDepartmentStudentsFeedbackAccess
);

module.exports = router;
