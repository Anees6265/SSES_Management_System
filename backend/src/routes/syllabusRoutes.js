const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { requirePermission } = require("../middlewares/permissionCheck");
const { Joi, objectId, validate, idParamSchema } = require("../middlewares/validate");
const {
  syllabusCreateSchema,
  syllabusBodyObjectSchema,
  syllabusIdAndOptionalBodySchema,
  syllabusSubjectParamsSchema,
  syllabusTopicParamsSchema,
  syllabusTopicOnlyParamsSchema,
  syllabusSubTopicParamsSchema,
  syllabusTaskParamsSchema,
  syllabusBulkDeleteTopicsSchema,
  syllabusAssignmentStudentSchema,
  syllabusAssignmentBulkSchema,
  syllabusAssignmentManualSchema,
  syllabusAssignmentSessionLevelSchema,
  syllabusStudentTasksBulkSchema,
  syllabusStudentTaskSingleSchema,
  syllabusStudentTaskDeleteSchema,
  syllabusToggleActiveSchema,
  syllabusCreateTaskSchema,
  syllabusSubjectCreateSchema,
} = require("../validators/academicValidators");
const embeddedSyllabusController = require("../controllers/syllabus/embeddedSyllabusController");
const taskAssignmentController = require("../controllers/syllabus/taskAssignmentController");
const taskMasterBulkController = require("../controllers/syllabus/taskMasterBulkController");
const excelUpload = require("../config/excelUploadConfig");
const SyllabusVersion = require("../models/syllabus/SyllabusVersion");
const Task = require("../models/syllabus/Task");
const StudentTask = require("../models/syllabus/StudentTask");
const Student = require("../models/student/Student");
const { updateStudentTaskStatus, deleteStudentTaskService } = require("../services/taskAssignmentService");

const writeRoles = ["superadmin", "admin", "faculty", "hod", "placement_officer", "coordinator"];
const subLevelParamSchema = { params: Joi.object({ subLevelId: objectId().required().label("subLevelId") }) };
const studentParamSchema = { params: Joi.object({ studentId: objectId().required().label("studentId") }) };

// ── Bulk Task Upload ──
router.post("/bulk-upload-tasks", verifyToken, checkRole(writeRoles), validate(syllabusBodyObjectSchema), taskMasterBulkController.bulkUploadTasks);

// ── Combined Syllabus + Tasks Upload (one Excel) ──
router.post("/upload-combined", verifyToken, checkRole(writeRoles), validate(syllabusBodyObjectSchema), embeddedSyllabusController.uploadCombined);

// ── Syllabus Version CRUD ──
router.post("/", verifyToken, checkRole(writeRoles), validate(syllabusCreateSchema), embeddedSyllabusController.createSyllabusVersion);
router.get("/", verifyToken, checkRole(writeRoles), embeddedSyllabusController.getAllSyllabusVersions);

// ── Sublevel filter (must be before /:id) ──
router.get("/sublevel/:subLevelId", verifyToken, checkRole(writeRoles), validate(subLevelParamSchema), async (req, res) => {
  try {
    const { subLevelId } = req.params;
    const { sessionId } = req.query;
    const filter = { subLevelId, isActive: true };
    if (sessionId) filter.sessionId = sessionId;
    const versions = await SyllabusVersion.find(filter)
      .populate("sessionId", "name startDate endDate status")
      .populate({
        path: "levelId",
        select: "name order subDepartmentId",
        populate: {
          path: "subDepartmentId",
          select: "name departmentId",
          populate: { path: "departmentId", select: "name" }
        }
      })
      .populate("subLevelId", "name order")
      .sort({ createdAt: -1 });
    res.json({ success: true, count: versions.length, data: versions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Assignment routes (must be before /:id) ──
router.post("/assignments/student", verifyToken, checkRole(writeRoles), validate(syllabusAssignmentStudentSchema), taskAssignmentController.assignTasksToStudent);
router.post("/assignments/bulk", verifyToken, checkRole(writeRoles), validate(syllabusAssignmentBulkSchema), taskAssignmentController.assignTasksToMultipleStudents);
router.post("/assignments/manual", verifyToken, checkRole(writeRoles), validate(syllabusAssignmentManualSchema), taskAssignmentController.assignSelectedTasksToStudents);
router.post("/assignments/session-level", verifyToken, checkRole(writeRoles), validate(syllabusAssignmentSessionLevelSchema), taskAssignmentController.assignTasksToSessionLevel);

// ── Student task routes (must be before /:id) ──
router.get("/students/:studentId/tasks", verifyToken, checkRole([...writeRoles, "student"]), validate(studentParamSchema), async (req, res) => {
  try {
    const { studentId } = req.params;
    const isStaff = writeRoles.includes(req.user?.role);
    const isSelf = req.user?.role === "student" && req.user?.id?.toString() === studentId.toString();
    if (!isStaff && !isSelf) {
      return res.status(403).json({ success: false, message: "Access Denied. Unauthorized to view another student's tasks." });
    }

    const { syllabusVersionId, status } = req.query;
    if (!syllabusVersionId) return res.status(400).json({ success: false, message: "syllabusVersionId is required" });
    const query = { studentId, syllabusVersionId, isActive: true };
    if (status) query.status = status;
    const tasks = await StudentTask.find(query).sort({ assignedAt: 1, createdAt: 1, _id: 1 });
    res.json({ success: true, data: tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get("/students/:studentId/tasks/summary", verifyToken, checkRole([...writeRoles, "student"]), validate(studentParamSchema), async (req, res) => {
  try {
    const { studentId } = req.params;
    const isStaff = writeRoles.includes(req.user?.role);
    const isSelf = req.user?.role === "student" && req.user?.id?.toString() === studentId.toString();
    if (!isStaff && !isSelf) {
      return res.status(403).json({ success: false, message: "Access Denied. Unauthorized to view another student's task summary." });
    }

    const { syllabusVersionId } = req.query;
    if (!syllabusVersionId) return res.status(400).json({ success: false, message: "syllabusVersionId is required" });
    const tasks = await StudentTask.find({ studentId, syllabusVersionId, isActive: true });
    const summary = { total: tasks.length, pending: 0, inProgress: 0, completed: 0, progressPercent: 0 };
    tasks.forEach(t => { summary[t.status] = (summary[t.status] || 0) + 1; });
    if (summary.total > 0) summary.progressPercent = Math.round((summary.completed / summary.total) * 100);
    res.json({ success: true, data: summary });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Bulk Student Task Status Update (Must be before :taskId) ──
router.patch("/students/:studentId/tasks-bulk", verifyToken, checkRole(writeRoles), validate(syllabusStudentTasksBulkSchema), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { taskIds, status, marks, taskMarksMap, taskUpdates, notes } = req.body;

    if (!Array.isArray(taskIds) || taskIds.length === 0) {
      return res.status(400).json({ success: false, message: "taskIds must be a non-empty array" });
    }

    if (!["pending", "inProgress", "completed"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status value. Allowed: pending, inProgress, completed" });
    }

    // Build per-task marks map if provided
    const marksMap = {};
    if (taskMarksMap && typeof taskMarksMap === "object") {
      Object.assign(marksMap, taskMarksMap);
    }
    if (Array.isArray(taskUpdates)) {
      taskUpdates.forEach(tu => {
        if (tu && (tu.taskId || tu._id)) {
          marksMap[tu.taskId || tu._id] = tu.marks;
        }
      });
    }

    const updated = [];
    const errors = [];

    for (const taskId of taskIds) {
      try {
        let taskMark;
        if (status === "pending") {
          taskMark = null;
        } else if (marksMap[taskId] !== undefined) {
          taskMark = marksMap[taskId];
        } else if (marks !== undefined) {
          taskMark = marks;
        } else {
          // Keep existing task marks if already rated in progress
          taskMark = undefined;
        }

        const result = await updateStudentTaskStatus(studentId, taskId, {
          status,
          marks: taskMark,
          notes,
          actor: req.user
        });
        updated.push(result);
      } catch (err) {
        errors.push({ taskId, error: err.message });
      }
    }

    if (updated.length === 0 && errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0]?.error || "Failed to update selected tasks",
        errors
      });
    }

    res.json({
      success: true,
      count: updated.length,
      data: updated,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch("/students/:studentId/tasks/:taskId", verifyToken, checkRole(writeRoles), validate(syllabusStudentTaskSingleSchema), async (req, res) => {
  try {
    const result = await updateStudentTaskStatus(req.params.studentId, req.params.taskId, { ...req.body, actor: req.user });
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete("/students/:studentId/tasks/:taskId", verifyToken, checkRole(writeRoles), requirePermission("Page_TaskManagement", "delete"), validate(syllabusStudentTaskDeleteSchema), async (req, res) => {
  try {
    const result = await deleteStudentTaskService(req.params.studentId, req.params.taskId, req.user);
    res.json(result);
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── Version by ID ──
router.get("/:id", verifyToken, checkRole(writeRoles), validate(idParamSchema), embeddedSyllabusController.getSyllabusVersionById);
router.patch("/:id", verifyToken, checkRole(writeRoles), validate(idParamSchema), embeddedSyllabusController.updateDraftSyllabusVersion);
router.delete("/:id", verifyToken, checkRole(writeRoles), requirePermission("Page_CurriculumManagement", "delete"), validate(idParamSchema), async (req, res) => {
  try {
    const sv = await SyllabusVersion.findById(req.params.id);
    if (!sv || !sv.isActive) return res.status(404).json({ success: false, message: "Syllabus version not found" });

    const { getDepartmentScopeForUser } = require("../utils/departmentHelper");
    const scope = await getDepartmentScopeForUser(req.user);
    if (scope?.isDeptScoped && scope.departmentId) {
      if (!scope.levelIds.map(String).includes(String(sv.levelId))) {
        return res.status(403).json({ success: false, message: "Access denied. Cannot delete curriculum from another department." });
      }
    }

    sv.isActive = false;
    sv.status = "archived";
    await sv.save();

    // Permanently remove associated tasks and student tasks strictly scoped to this syllabus version
    await Task.deleteMany({ syllabusVersionId: sv._id });

    // Remove associated student tasks from student side strictly for this syllabus version
    await StudentTask.deleteMany({ syllabusVersionId: sv._id });

    // Clean up student progress snapshots for this deleted syllabus (scoped to session)
    const StudentProgressSnapshot = require("../models/student/StudentProgressSnapshot");
    await StudentProgressSnapshot.deleteMany({ syllabusVersionId: sv._id });

    // If no other active syllabus exists for this sublevel + session, clean up session-scoped StudentLevelProgress
    if (sv.subLevelId) {
      const otherActive = await SyllabusVersion.findOne({
        subLevelId: sv.subLevelId,
        ...(sv.sessionId ? { sessionId: sv.sessionId } : {}),
        _id: { $ne: sv._id },
        isActive: true,
        status: { $ne: "archived" }
      });
      if (!otherActive) {
        const StudentLevelProgress = require("../models/student/StudentLevelProgress");
        await StudentLevelProgress.deleteMany({
          subLevelId: sv.subLevelId,
          ...(sv.sessionId ? { sessionId: sv.sessionId } : {})
        });
      }
    }

    // Clear student syllabusVersionId reference
    await Student.updateMany(
      { syllabusVersionId: sv._id },
      { $set: { syllabusVersionId: null } }
    );

    res.json({ success: true, message: "Curriculum deleted successfully" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
router.patch("/:id/activate", verifyToken, checkRole(writeRoles), validate(syllabusToggleActiveSchema), embeddedSyllabusController.activateSyllabusVersion);
router.patch("/:id/archive", verifyToken, checkRole(writeRoles), requirePermission("Page_CurriculumManagement", "delete"), validate(syllabusToggleActiveSchema), embeddedSyllabusController.archiveSyllabusVersion);

// ── Subject upload ──
router.post("/:id/subjects/upload", verifyToken, checkRole(writeRoles), validate(syllabusIdAndOptionalBodySchema), embeddedSyllabusController.uploadSubjectWiseSyllabus);
router.post("/:id/subjects/upload-excel", verifyToken, checkRole(writeRoles), validate(idParamSchema), excelUpload.single("file"), embeddedSyllabusController.uploadSubjectWiseSyllabusExcel);

// ── Subject CRUD ──
router.post("/:id/subjects", verifyToken, checkRole(writeRoles), validate(syllabusSubjectCreateSchema), embeddedSyllabusController.addSubjectToSyllabusVersion);
router.patch("/:id/subjects/:subjectId", verifyToken, checkRole(writeRoles), validate(syllabusSubjectParamsSchema), embeddedSyllabusController.updateSubjectInSyllabusVersion);
router.put("/:id/subjects/:subjectId", verifyToken, checkRole(writeRoles), validate(syllabusSubjectParamsSchema), embeddedSyllabusController.updateSubjectInSyllabusVersion);
router.patch("/:id/subjects/:subjectId/active", verifyToken, checkRole(writeRoles), validate(syllabusSubjectParamsSchema), embeddedSyllabusController.toggleSubjectActive);
router.delete("/:id/subjects/:subjectId", verifyToken, checkRole(writeRoles), requirePermission("Page_CurriculumManagement", "delete"), validate(syllabusSubjectParamsSchema), embeddedSyllabusController.deleteSubjectFromSyllabusVersion);

// ── Topic CRUD ──
router.post("/:id/subjects/:subjectId/topics", verifyToken, checkRole(writeRoles), validate(syllabusSubjectParamsSchema), embeddedSyllabusController.addTopicToSyllabusVersion);
router.patch("/:id/subjects/:subjectId/topics/:topicId", verifyToken, checkRole(writeRoles), validate(syllabusTopicParamsSchema), embeddedSyllabusController.updateTopicInSyllabusVersion);
router.put("/:id/subjects/:subjectId/topics/:topicId", verifyToken, checkRole(writeRoles), validate(syllabusTopicParamsSchema), embeddedSyllabusController.updateTopicInSyllabusVersion);
router.patch("/:id/subjects/:subjectId/topics/:topicId/active", verifyToken, checkRole(writeRoles), validate(syllabusTopicParamsSchema), embeddedSyllabusController.toggleTopicActive);
router.delete("/:id/subjects/:subjectId/topics/:topicId", verifyToken, checkRole(writeRoles), requirePermission("Page_CurriculumManagement", "delete"), validate(syllabusTopicParamsSchema), embeddedSyllabusController.deleteTopicFromSyllabusVersion);

// Convenience & bulk topic routes
router.patch("/:id/topics/:topicId", verifyToken, checkRole(writeRoles), validate(syllabusTopicOnlyParamsSchema), embeddedSyllabusController.updateTopicInSyllabusVersion);
router.put("/:id/topics/:topicId", verifyToken, checkRole(writeRoles), validate(syllabusTopicOnlyParamsSchema), embeddedSyllabusController.updateTopicInSyllabusVersion);
router.delete("/:id/topics/:topicId", verifyToken, checkRole(writeRoles), requirePermission("Page_CurriculumManagement", "delete"), validate(syllabusTopicOnlyParamsSchema), embeddedSyllabusController.deleteTopicFromSyllabusVersion);
router.post("/:id/topics/bulk-delete", verifyToken, checkRole(writeRoles), requirePermission("Page_CurriculumManagement", "delete"), validate(syllabusBulkDeleteTopicsSchema), embeddedSyllabusController.bulkDeleteTopicsFromSyllabusVersion);

// ── SubTopic CRUD ──
router.post("/:id/subjects/:subjectId/topics/:topicId/subtopics", verifyToken, checkRole(writeRoles), validate(syllabusTopicParamsSchema), embeddedSyllabusController.addSubTopicToSyllabusVersion);
router.patch("/:id/subjects/:subjectId/topics/:topicId/subtopics/:subTopicId", verifyToken, checkRole(writeRoles), validate(syllabusSubTopicParamsSchema), embeddedSyllabusController.updateSubTopicInSyllabusVersion);
router.patch("/:id/subjects/:subjectId/topics/:topicId/subtopics/:subTopicId/active", verifyToken, checkRole(writeRoles), validate(syllabusSubTopicParamsSchema), embeddedSyllabusController.toggleSubTopicActive);

// ── Task CRUD ──
router.get("/:id/tasks", verifyToken, checkRole(writeRoles), validate(idParamSchema), embeddedSyllabusController.getTasksBySyllabusVersion);
router.post("/:id/tasks", verifyToken, checkRole(writeRoles), validate(syllabusCreateTaskSchema), embeddedSyllabusController.addTaskToSyllabusVersion);
router.patch("/:id/tasks/:taskId/active", verifyToken, checkRole(writeRoles), validate(syllabusTaskParamsSchema), embeddedSyllabusController.toggleTaskActive);

module.exports = router;
