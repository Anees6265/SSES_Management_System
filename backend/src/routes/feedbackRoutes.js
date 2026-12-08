const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  createQuestionSchema,
  updateQuestionSchema,
  reorderQuestionsSchema,
  createSlotSchema,
  updateSlotSchema,
  reorderSlotsSchema,
  submitFeedbackSchema,
  updateDepartmentStudentsFeedbackSchema,
} = require("../validators/feedbackValidators");
const feedbackController = require("../controllers/feedback/feedbackController");

router.use(verifyToken);

// Questions (readable by students and staff; manageable only by superadmin)
router.get(
  "/questions",
  checkRole(["superadmin", "student", "admin", "hod", "faculty", "coordinator", "placement_officer"]),
  feedbackController.getQuestions
);
router.post(
  "/questions",
  checkRole(["superadmin"]),
  validate(createQuestionSchema),
  feedbackController.createQuestion
);
router.patch(
  "/questions/reorder",
  checkRole(["superadmin"]),
  validate(reorderQuestionsSchema),
  feedbackController.reorderQuestions
);
router.patch(
  "/questions/:id",
  checkRole(["superadmin"]),
  validate(updateQuestionSchema),
  feedbackController.updateQuestion
);
router.delete(
  "/questions/:id",
  checkRole(["superadmin"]),
  validate(idParamSchema),
  feedbackController.deleteQuestion
);

// Slots (readable by permitted students and staff; manageable only by superadmin)
router.get(
  "/slots",
  checkRole(["superadmin", "student", "admin", "hod", "faculty", "coordinator", "placement_officer"]),
  feedbackController.getSlots
);
router.post(
  "/slots",
  checkRole(["superadmin"]),
  validate(createSlotSchema),
  feedbackController.createSlot
);
router.patch(
  "/slots/reorder",
  checkRole(["superadmin"]),
  validate(reorderSlotsSchema),
  feedbackController.reorderSlots
);
router.patch(
  "/slots/:id",
  checkRole(["superadmin"]),
  validate(updateSlotSchema),
  feedbackController.updateSlot
);
router.delete(
  "/slots/:id",
  checkRole(["superadmin"]),
  validate(idParamSchema),
  feedbackController.deleteSlot
);

// Student Portal routes
router.get("/student/my", checkRole(["student"]), feedbackController.getMyFeedbacks);
router.post(
  "/student",
  checkRole(["student"]),
  validate(submitFeedbackSchema),
  feedbackController.submitStudentFeedback
);

// SuperAdmin overview & detail routes
router.get("/admin/all", checkRole(["superadmin"]), feedbackController.getAllFeedbacksForAdmin);
router.get(
  "/admin/departments/:departmentId/students",
  checkRole(["superadmin"]),
  feedbackController.getDepartmentStudentsForFeedback
);
router.patch(
  "/admin/departments/:departmentId/students",
  checkRole(["superadmin"]),
  validate(updateDepartmentStudentsFeedbackSchema),
  feedbackController.updateDepartmentStudentsFeedbackAccess
);

module.exports = router;
