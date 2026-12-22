const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { departmentFilter } = require("../middlewares/departmentFilter");
const { Joi, objectId, validate, idParamSchema } = require("../middlewares/validate");
const {
  studentCreateSchema,
  studentUpdateSchema,
  studentIdParamSchema,
} = require("../validators/operationsValidators");

const studentController = require("../controllers/student/studentController");
const placementController = require("../controllers/placement/placementController");
const attendanceController = require("../controllers/student/attendanceController");
const upload = require("../config/multerConfig");

const multer = require("multer");
const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,
    fieldSize: 50 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const ext = file.originalname.split(".").pop().toLowerCase();
    if (["xlsx", "xls", "csv"].includes(ext) ||
        file.mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file.mimetype === "application/vnd.ms-excel" ||
        file.mimetype === "text/csv") {
      cb(null, true);
    } else {
      cb(new Error("Only Excel (.xlsx, .xls) or CSV files are allowed!"), false);
    }
  }
});

const allowedRoles = ["superadmin", "faculty", "admin", "hod", "placement_officer", "coordinator"];
const { studentAccessFilter } = require("../middlewares/studentAccessFilter");
const { requirePermission } = require("../middlewares/permissionCheck");
const auth = [verifyToken, checkRole(allowedRoles), departmentFilter, studentAccessFilter];

const subLevelParamSchema = { params: Joi.object({ subLevelId: objectId().required().label("subLevelId") }) };
const companyIdParamSchema = { params: Joi.object({ companyId: objectId().required().label("companyId") }) };
const interviewParamsSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
    interviewId: objectId().required().label("interviewId"),
  }),
};

// =============================================================
// STUDENT BASIC CRUD  (mounted at /api/students)
// =============================================================

router.post("/", ...auth, validate(studentCreateSchema), studentController.createStudent);
router.post("/import-excel", ...auth, (req, res, next) => {
  excelUpload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: err.message });
    next();
  });
}, studentController.importStudentsExcel);
router.get("/sample-excel", ...auth, studentController.downloadSampleExcel);
router.get("/", ...auth, studentController.getAllStudents);
router.get("/getall", ...auth, studentController.getAllStudents);
router.get("/stats", ...auth, studentController.getStudentStats);

// Permission
router.get("/permission/list", ...auth, studentController.getPermissionStudents);
router.get("/leave-requests", ...auth, studentController.getLeaveRequests);

// Dummy Students
router.get("/dummy/list", ...auth, studentController.getDummyStudents);

// Internship Students
router.get("/internship/list", ...auth, studentController.getInternshipStudents);

// SubLevel progress
router.get("/sublevel/:subLevelId/progress", ...auth, validate(subLevelParamSchema), studentController.getSubLevelStudentsProgress);

// Placement: Ready / Selected / Placed lists
router.get("/Ready_Students", ...auth, placementController.getReadyStudents);
router.get("/selected_students", ...auth, placementController.getSelectedStudents);
router.get("/placed_students", ...auth, placementController.getPlacedStudents);

// Placement: Interview Management
router.post("/interviews/:id", ...auth, validate(idParamSchema), placementController.createInterview);
router.patch("/update/interviews/:studentId/:interviewId", ...auth, validate(interviewParamsSchema), placementController.updateInterviewStatus);
router.post("/interviews/:studentId/:interviewId/add_round", ...auth, validate(interviewParamsSchema), placementController.addInterviewRound);
router.patch("/reschedule/interview/:studentId/:interviewId", ...auth, validate(interviewParamsSchema), placementController.rescheduleInterview);
router.patch("/cancel/interview/:studentId/:interviewId", ...auth, validate(interviewParamsSchema), placementController.cancelInterview);
router.patch("/interviews/:studentId/:interviewId/conduct", ...auth, validate(interviewParamsSchema), placementController.markInterviewConducted);
router.patch("/interviews/:studentId/:interviewId/final-result", ...auth, validate(interviewParamsSchema), placementController.updateFinalResult);
router.get("/interview_history/:studentId", ...auth, validate(studentIdParamSchema), placementController.getStudentInterviewHistory);

// Placement: Confirm & Manage
router.post("/confirm_placement", ...auth,
  upload.fields([{ name: "applicationFile", maxCount: 1 }, { name: "offerLetterFile", maxCount: 1 }]),
  placementController.confirmPlacement
);
router.patch("/update_job_type", ...auth, placementController.updateJobType);
router.patch("/update-placement/:id", ...auth, validate(idParamSchema), placementController.updatePlacementInfo);

// Placement: Post
router.post("/placement_post", ...auth, placementController.createPlacementPost);
router.post("/placement_post/update/:studentId", ...auth, placementController.updatePlacementPost);

// Placement: Documents & Resume
router.post("/placement_documents", ...auth, placementController.uploadPlacementDocuments);
router.get("/placement_documents/:studentId", ...auth, placementController.getPlacementDocuments);
router.post("/upload_Resume_Base64", ...auth, placementController.uploadResumeBase64);

// Companies
router.get("/companies", ...auth, placementController.getAllCompanies);
router.get("/companies/check-duplicate", ...auth, placementController.checkCompanyDuplicate);
router.get("/companies/placed_students/:companyId", ...auth, validate(companyIdParamSchema), placementController.getPlacedStudentsByCompany);
router.get("/companies/detail/:id", ...auth, validate(idParamSchema), placementController.getCompanyById);
router.get("/companies/:companyName", ...auth, placementController.getCompanyByName);
router.post("/companies", ...auth, placementController.createCompany);
router.put("/companies/:id", ...auth, validate(idParamSchema), placementController.updateCompany);
router.patch("/companies/:id/status", ...auth, validate(idParamSchema), placementController.toggleCompanyStatus);

// Attendance
router.get("/attendance/stats", ...auth, attendanceController.getOverallAttendanceStats);

// =============================================================
// STUDENT BY ID  (keep /:id routes after all static routes)
// =============================================================

router.get("/:id", ...auth, validate(idParamSchema), studentController.getStudentById);
router.patch("/:id", ...auth, validate(studentUpdateSchema), studentController.updateStudent);
router.delete("/:id", ...auth, requirePermission("Page_AdmittedStudents", "delete"), validate(idParamSchema), studentController.deleteStudent);
router.patch("/update_technology/:id", ...auth, validate(idParamSchema), studentController.updateTechnology);
router.patch("/:id/technology", ...auth, validate(idParamSchema), studentController.updateTechnology);

// Readiness & Promotion
router.patch("/:id/readiness-status", ...auth, validate(idParamSchema), studentController.updateReadinessStatus);
router.post("/:id/promote", ...auth, validate(idParamSchema), studentController.promoteStudent);
router.post("/:id/demote", ...auth, validate(idParamSchema), studentController.demoteStudent);
router.get("/:id/level-history", ...auth, validate(idParamSchema), studentController.getStudentLevelHistory);

// Profile Image
router.patch("/:id/profile-image", ...auth, validate(idParamSchema), studentController.updateProfileImage);

const docParamsSchema = { params: Joi.object({ id: objectId().required().label("id"), docId: objectId().required().label("docId") }) };
const permParamsSchema = { params: Joi.object({ id: objectId().required().label("id"), permissionId: objectId().required().label("permissionId") }) };
const studentSubLevelParamsSchema = { params: Joi.object({ id: objectId().required().label("id"), subLevelId: objectId().required().label("subLevelId") }) };
const studentTaskParamsSchema = { params: Joi.object({ id: objectId().required().label("id"), taskId: objectId().required().label("taskId") }) };

// Student Documents
router.post("/:id/documents", ...auth, validate(idParamSchema), studentController.uploadDocument);
router.delete("/:id/documents/:docId", ...auth, validate(docParamsSchema), studentController.deleteDocument);

// Extra Documents
router.post("/:id/extra-documents", ...auth, validate(idParamSchema), studentController.uploadExtraDocument);
router.get("/:id/extra-documents", ...auth, validate(idParamSchema), studentController.getExtraDocuments);
router.delete("/:id/extra-documents/:docId", ...auth, validate(docParamsSchema), studentController.deleteDocument);

// Permission (history-based flow)
router.post("/:id/permissions", ...auth, validate(idParamSchema), studentController.applyPermission);
router.get("/:id/permissions", ...auth, validate(idParamSchema), studentController.getPermissions);
router.patch("/:id/permissions/:permissionId/resolve", ...auth, validate(permParamsSchema), studentController.resolvePermission);

// Permission (legacy)
router.patch("/:id/permission", ...auth, validate(idParamSchema), studentController.updatePermission);
router.patch("/:id/permission/status", ...auth, validate(idParamSchema), studentController.updatePermissionStatus);

// Placement Readiness (updates StudentPlacement.readinessStatus, creates record if missing)
router.patch("/:id/placement-readiness", ...auth, validate(idParamSchema), studentController.updatePlacementReadiness);
router.post("/:id/move-ready-for-placement", ...auth, validate(idParamSchema), studentController.moveToReadyForPlacement);

// Mark Dropped (with document upload)
router.patch("/:id/mark-dropped", ...auth, validate(idParamSchema), studentController.markDropped);
router.patch("/:id/mark-dummy", ...auth, validate(idParamSchema), studentController.markDummy);
router.patch("/:id/dummy", ...auth, validate(idParamSchema), studentController.updateDummyDetails);

// Internship Actions
router.patch("/:id/mark-internship", ...auth, validate(idParamSchema), studentController.markInternship);
router.patch("/:id/revert-internship", ...auth, validate(idParamSchema), studentController.revertInternship);

// Syllabus Tasks
router.get("/:id/tasks", ...auth, validate(idParamSchema), studentController.getStudentTasks);
router.get("/:id/tasks/sublevel/:subLevelId", ...auth, validate(studentSubLevelParamsSchema), studentController.getStudentTasksBySubLevel);
router.delete("/:id/tasks/:taskId", ...auth, validate(studentTaskParamsSchema), studentController.deleteStudentTask);

// Extra Tasks (outside syllabus, individual student only)
router.post("/:id/extra-tasks", ...auth, validate(idParamSchema), studentController.assignExtraTask);
router.get("/:id/extra-tasks", ...auth, validate(idParamSchema), studentController.getExtraTasks);

// History & Snapshots
router.get("/:id/task-history", ...auth, validate(idParamSchema), studentController.getStudentTaskHistory);
router.get("/:id/archived-tasks", ...auth, validate(idParamSchema), studentController.getStudentArchivedTasks);
router.get("/:id/progress-snapshots", ...auth, validate(idParamSchema), studentController.getStudentProgressSnapshots);
router.get("/:id/activity", ...auth, validate(idParamSchema), studentController.getStudentActivity);

module.exports = router;
