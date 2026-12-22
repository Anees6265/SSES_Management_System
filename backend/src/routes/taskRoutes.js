const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { Joi, objectId, validate } = require("../middlewares/validate");
const {
  taskGeneralCreateSchema,
  taskUpdateSchema,
  studentTaskBulkUpdateSchema,
  studentTaskSingleUpdateSchema,
} = require("../validators/academicValidators");
const { taskCreateForStudentSchema } = require("../validators/operationsValidators");
const { studentIdParamSchema } = require("../validators/operationsValidators");
const { escapeRegex, pickAllowed } = require("../utils/securityHelpers");
const Task = require("../models/syllabus/Task");
const StudentTask = require("../models/syllabus/StudentTask");
const Student = require("../models/student/Student");
const {
  syncTasksToSubLevelStudents,
  updateStudentTaskStatus,
  syncTaskToStudents,
  filterStudentTasksBySession,
  selectBestSyllabusForStudent
} = require("../services/taskAssignmentService");
const { getDepartmentScopeForUser } = require("../utils/departmentHelper");

const writeRoles = ["superadmin", "admin", "faculty", "hod", "placement_officer", "coordinator"];

const taskIdParamSchema = { params: Joi.object({ taskId: objectId().required().label("taskId") }) };
const subLevelIdParamSchema = { params: Joi.object({ subLevelId: objectId().required().label("subLevelId") }) };

const ensureStudentTaskAccess = async (req, res, studentDoc) => {
  const role = String(req.user?.role || "").toLowerCase().trim();
  if (role === "student") {
    if (String(req.user?.id || req.user?._id) !== String(studentDoc._id)) {
      res.status(403).json({ success: false, message: "Access Denied. Unauthorized to view another student's data." });
      return false;
    }
    return true;
  }
  const scope = await getDepartmentScopeForUser(req.user);
  if (scope?.isDeptScoped) {
    const allowedSubDepts = (scope.subDeptIds || []).map(String);
    if (!studentDoc.subDepartmentId || !allowedSubDepts.includes(String(studentDoc.subDepartmentId))) {
      res.status(403).json({ success: false, message: "Access Denied. Student belongs to another department." });
      return false;
    }
  }
  return true;
};

const populateTaskContext = [
  { path: "sessionId", select: "name startDate endDate status" },
  {
    path: "levelId",
    select: "name order subDepartmentId",
    populate: {
      path: "subDepartmentId",
      select: "name departmentId",
      populate: { path: "departmentId", select: "name" }
    }
  },
  { path: "subLevelId", select: "name order levelId" },
  {
    path: "syllabusVersionId",
    select: "sessionId levelId subLevelId version title status",
    populate: [
      { path: "sessionId", select: "name startDate endDate status" },
      {
        path: "levelId",
        select: "name order subDepartmentId",
        populate: {
          path: "subDepartmentId",
          select: "name departmentId",
          populate: { path: "departmentId", select: "name" }
        }
      },
      { path: "subLevelId", select: "name order levelId" }
    ]
  }
];

const buildAcademicYear = (session) => {
  if (!session?.startDate || !session?.endDate) return "";
  const startYear = new Date(session.startDate).getFullYear();
  const endYear = new Date(session.endDate).getFullYear();
  if (!startYear || !endYear) return "";
  return `${startYear}-${String(endYear).slice(-2)}`;
};

const serializeTask = (task) => {
  const version = task.syllabusVersionId || null;
  const level = task.levelId || version?.levelId || null;
  const subLevel = task.subLevelId || version?.subLevelId || null;
  const subDepartment = level?.subDepartmentId || null;
  const department = subDepartment?.departmentId || null;
  const session = task.sessionId || version?.sessionId || null;

  return {
    ...task,
    context: {
      academicYear: buildAcademicYear(session),
      session: session ? { _id: session._id, name: session.name, status: session.status } : null,
      department: department ? { _id: department._id, name: department.name } : null,
      subDepartment: subDepartment ? { _id: subDepartment._id, name: subDepartment.name } : null,
      level: level ? { _id: level._id, name: level.name, order: level.order } : null,
      subLevel: subLevel ? { _id: subLevel._id, name: subLevel.name, order: subLevel.order } : null,
      syllabusVersion: version ? {
        _id: version._id,
        title: version.title,
        version: version.version,
        status: version.status
      } : null
    }
  };
};

// Get all active tasks with academic context for management page
router.get("/", verifyToken, checkRole([...writeRoles, "placement_officer"]), async (req, res) => {
  try {
    const { priority, type, status, search, course } = req.query;
    const filter = { deletedAt: null };

    if (status === "all") {
      // keep both active and inactive records, but still exclude soft-deleted rows
    } else if (status === "inactive") filter.isActive = false;
    else filter.isActive = true;

    if (priority) filter.priority = priority;
    if (type) filter.type = type;

    const scope = await getDepartmentScopeForUser(req.user);
    const andConditions = [];

    if (scope?.isDeptScoped) {
      andConditions.push({
        $or: [
          { levelId: { $in: scope.levelIds } },
          { syllabusVersionId: { $in: scope.versionIds } }
        ]
      });
    }

    if (course && course !== "All") {
      const escaped = course.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      andConditions.push({
        $or: [
          { course: course },
          { courses: course },
          { course: { $regex: escaped, $options: "i" } }
        ]
      });
    }
    if (search) {
      const escapedSearch = escapeRegex(search);
      andConditions.push({
        $or: [
          { title: { $regex: escapedSearch, $options: "i" } },
          { description: { $regex: escapedSearch, $options: "i" } },
          { subjectName: { $regex: escapedSearch, $options: "i" } },
          { topicName: { $regex: escapedSearch, $options: "i" } }
        ]
      });
    }

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    const tasks = await Task.find(filter)
      .populate(populateTaskContext)
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    let serialized = tasks.map(serializeTask);
    if (scope?.isDeptScoped && scope.departmentId) {
      serialized = serialized.filter((t) => {
        const dId = t.context?.department?._id;
        const dName = t.context?.department?.name;
        if (dId && String(dId) === String(scope.departmentId)) return true;
        if (dName && scope.departmentName && dName.toLowerCase() === scope.departmentName.toLowerCase()) return true;
        return false;
      });
    }

    res.status(200).json({
      success: true,
      count: serialized.length,
      data: serialized
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create general task (not tied to syllabus)
router.post("/general", verifyToken, checkRole(writeRoles), validate(taskGeneralCreateSchema), async (req, res) => {
  try {
    const {
      levelId,
      subLevelId,
      title,
      description,
      type,
      priority,
      maxMarks,
      timeDays,
      measurablePoints,
      dueDate,
      sessionId,
      sessionIds,
      subjectName,
      topicName,
      domain,
      course,
      courses,
      assignTo,
      studentIds
    } = req.body;
    
    if (!levelId || !subLevelId || !title) {
      return res.status(400).json({ 
        success: false, 
        message: "levelId, subLevelId and title are required" 
      });
    }

    const scope = await getDepartmentScopeForUser(req.user);
    if (scope?.isDeptScoped && scope.departmentId) {
      if (!scope.levelIds.map(String).includes(String(levelId))) {
        return res.status(403).json({ success: false, message: "Access denied. Cannot create task for another department." });
      }
    }

    let normalizedCourses = ["All"];
    if (Array.isArray(courses) && courses.length > 0) {
      normalizedCourses = courses.map((c) => String(c).trim()).filter(Boolean);
    } else if (course && typeof course === "string") {
      normalizedCourses = course.split(",").map((c) => c.trim()).filter(Boolean);
    }
    if (normalizedCourses.length === 0) normalizedCourses = ["All"];

    const targetSessions = Array.isArray(sessionIds) && sessionIds.length > 0
      ? [...new Set(sessionIds.filter(Boolean))]
      : (sessionId ? [sessionId] : [null]);

    let primaryTask = null;
    let totalSynced = 0;

    for (const currSessId of targetSessions) {
      const task = await Task.create({
        sessionId: currSessId || null,
        levelId,
        subLevelId,
        subjectName: subjectName || "General",
        topicName: topicName || "",
        title: title.trim(),
        domain: (domain || "").trim(),
        course: normalizedCourses.join(", "),
        courses: normalizedCourses,
        description: description || "",
        type: type || "assignment",
        priority: priority || "medium",
        maxMarks: typeof maxMarks === "number" ? Math.min(5, Math.max(1, maxMarks)) : (Number(maxMarks) > 0 ? Math.min(5, Number(maxMarks)) : 5),
        timeDays: timeDays !== undefined && timeDays !== null && String(timeDays).trim() !== "" ? String(timeDays).trim() : null,
        measurablePoints: measurablePoints || "",
        dueDate: dueDate || null,
        isGeneralTask: true,
        taskNodeType: "general",
        assignTo: assignTo === "specific" ? "specific" : "all",
        specificStudentIds: assignTo === "specific" && Array.isArray(studentIds) ? studentIds : [],
        assignedByName: req.user?.name || "System",
        isActive: true
      });

      if (!primaryTask) primaryTask = task;
      const syncRes = await syncTaskToStudents(task, assignTo === "specific" ? studentIds : null).catch((err) => console.error("syncTaskToStudents error:", err));
      totalSynced += syncRes?.count || 0;
    }

    res.status(201).json({
      success: true,
      message: targetSessions.length > 1 ? `General task created for ${targetSessions.length} session(s)` : "General task created successfully",
      data: primaryTask,
      syncedStudents: totalSynced
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Update task handler
const handleUpdateTaskRoute = async (req, res) => {
  try {
    const { taskId } = req.params;
    const existingTask = await Task.findById(taskId);
    if (!existingTask) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    const scope = await getDepartmentScopeForUser(req.user);
    if (scope?.isDeptScoped && scope.departmentId) {
      const isLevelMatch = existingTask.levelId && scope.levelIds.map(String).includes(String(existingTask.levelId));
      const isVersionMatch = existingTask.syllabusVersionId && scope.versionIds.map(String).includes(String(existingTask.syllabusVersionId));
      if (!isLevelMatch && !isVersionMatch) {
        return res.status(403).json({ success: false, message: "Access denied. Cannot modify tasks from another department." });
      }
    }

    const allowedTaskFields = [
      "title", "description", "type", "priority", "maxMarks", "timeDays",
      "measurablePoints", "dueDate", "subjectName", "topicName", "domain",
      "course", "courses", "mandatory", "isActive", "assignTo", "specificStudentIds"
    ];
    const updateData = { ...pickAllowed(req.body, allowedTaskFields), updatedAt: new Date() };

    // Support both title and taskTitle from frontend
    if (req.body.taskTitle && !req.body.title) {
      updateData.title = req.body.taskTitle;
    }
    // Support status ('active'/'inactive' or boolean) mapping to isActive boolean
    if (req.body.status !== undefined) {
      updateData.isActive = req.body.status === "active" || req.body.status === true;
    }

    if (req.body.courses !== undefined || req.body.course !== undefined) {
      let normalizedCourses = ["All"];
      if (Array.isArray(req.body.courses) && req.body.courses.length > 0) {
        normalizedCourses = req.body.courses.map((c) => String(c).trim()).filter(Boolean);
      } else if (req.body.course && typeof req.body.course === "string") {
        normalizedCourses = req.body.course.split(",").map((c) => c.trim()).filter(Boolean);
      }
      if (normalizedCourses.length === 0) normalizedCourses = ["All"];
      updateData.courses = normalizedCourses;
      updateData.course = normalizedCourses.join(", ");
    }

    // Clean up non-schema fields so Mongoose validators don't complain
    delete updateData.taskTitle;
    delete updateData.status;
    delete updateData.taskId;

    if (req.body.maxMarks !== undefined) {
      updateData.maxMarks = Number(req.body.maxMarks) >= 0 ? Math.min(5, Math.max(1, Number(req.body.maxMarks))) : 5;
    }
    if (req.body.timeDays !== undefined) {
      updateData.timeDays = req.body.timeDays !== "" && req.body.timeDays !== null ? String(req.body.timeDays).trim() : null;
    }
    if (req.body.mandatory !== undefined) {
      updateData.mandatory = req.body.mandatory === true || req.body.mandatory === "true";
    }

    const task = await Task.findByIdAndUpdate(
      taskId,
      updateData,
      { new: true, runValidators: true }
    );

    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    // Direct synchronous sync to all assigned student tasks
    await StudentTask.updateMany(
      { taskId: task._id },
      {
        $set: {
          title: task.title,
          description: task.description || "",
          type: task.type || "assignment",
          priority: task.priority || "medium",
          mandatory: task.mandatory !== false,
          maxMarks: typeof task.maxMarks === "number" ? Math.min(5, Math.max(1, task.maxMarks)) : 5,
          timeDays: task.timeDays || null,
          dueDate: task.dueDate || null,
          measurablePoints: task.measurablePoints || "",
          isActive: task.isActive !== false,
          course: task.course,
          courses: task.courses
        }
      }
    );

    // Sync changes to any new students matching courses asynchronously in background
    setImmediate(() => {
      syncTaskToStudents(task).catch((err) => {
        console.error("Async syncTaskToStudents error:", err);
      });
    });

    res.status(200).json({
      success: true,
      message: "Task updated successfully",
      data: task
    });
  } catch (error) {
    console.error("Task update error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

router.patch("/:taskId", verifyToken, checkRole(writeRoles), validate(taskUpdateSchema), handleUpdateTaskRoute);
router.put("/:taskId", verifyToken, checkRole(writeRoles), validate(taskUpdateSchema), handleUpdateTaskRoute);

// Delete task (soft delete)
router.delete("/:taskId", verifyToken, checkRole(writeRoles), validate(taskIdParamSchema), async (req, res) => {
  try {
    const existingTask = await Task.findById(req.params.taskId);
    if (!existingTask) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    const scope = await getDepartmentScopeForUser(req.user);
    if (scope?.isDeptScoped && scope.departmentId) {
      const isLevelMatch = existingTask.levelId && scope.levelIds.map(String).includes(String(existingTask.levelId));
      const isVersionMatch = existingTask.syllabusVersionId && scope.versionIds.map(String).includes(String(existingTask.syllabusVersionId));
      if (!isLevelMatch && !isVersionMatch) {
        return res.status(403).json({ success: false, message: "Access denied. Cannot delete tasks from another department." });
      }
    }

    const task = await Task.findByIdAndUpdate(
      req.params.taskId,
      { isActive: false, deletedAt: new Date() },
      { new: true }
    );

    // Match student tasks linked directly by taskId or by syllabus/title match
    const studentTaskCriteria = [
      { taskId: task._id },
      { taskId: req.params.taskId }
    ];
    if (task.syllabusVersionId && task.title) {
      studentTaskCriteria.push({
        syllabusVersionId: task.syllabusVersionId,
        title: task.title
      });
    } else if (task.subLevelId && task.title) {
      studentTaskCriteria.push({
        subLevelId: task.subLevelId,
        title: task.title,
        ...(task.sessionId ? { sessionId: task.sessionId } : { sessionId: null })
      });
    }

    // Delete pending or inProgress tasks completely so they vanish immediately from the student board
    await StudentTask.deleteMany({
      $or: studentTaskCriteria,
      status: { $in: ["pending", "inProgress"] }
    }).catch(() => {});

    // For any remaining completed tasks, mark them inactive and archived
    await StudentTask.updateMany(
      { $or: studentTaskCriteria },
      {
        $set: {
          isActive: false,
          isArchived: true,
          archivedAt: new Date(),
          archivedReason: "Task deleted by faculty"
        }
      }
    ).catch(() => {});

    res.status(200).json({
      success: true,
      message: "Task deleted successfully"
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get tasks by level/sublevel (including general tasks)
router.get("/level/:subLevelId", verifyToken, checkRole([...writeRoles, "placement_officer"]), validate(subLevelIdParamSchema), async (req, res) => {
  try {
    const { subLevelId } = req.params;
    const { syllabusVersionId, sessionId } = req.query;

    const generalTaskClause = {
      subLevelId,
      isGeneralTask: true,
      ...(sessionId ? { $or: [{ sessionId }, { sessionId: null }] } : {})
    };

    const filter = syllabusVersionId
      ? {
          $or: [generalTaskClause, { syllabusVersionId }],
          isActive: true
        }
      : { ...generalTaskClause, isActive: true };

    const tasks = await Task.find(filter).sort({ createdAt: 1, _id: 1 });

    res.status(200).json({
      success: true,
      data: tasks
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ── Student Task Endpoints ──────────────────────────────────────────────────
// Get student task performance (Subject-wise metrics & completion rate)
const SyllabusVersion = require("../models/syllabus/SyllabusVersion");

const isSoftSkillSubject = (name = "") => {
  if (!name || typeof name !== "string") return false;
  const clean = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    clean.includes("softskill") ||
    clean.includes("communicationskill") ||
    clean.includes("personalitydevelopment") ||
    clean === "softskills" ||
    clean === "softskill"
  );
};

// Get student task performance (Subject-wise metrics & completion rate)
router.get("/student/:studentId/performance", verifyToken, checkRole([...writeRoles, "placement_officer", "student"]), validate(studentIdParamSchema), async (req, res) => {
  try {
    const { studentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, message: "Invalid student ID" });
    }

    const studentDoc = await Student.findById(studentId)
      .select("sessionId isUIUX isFTP syllabusVersionId currentSubLevelId course subDepartmentId")
      .lean();
    if (!studentDoc) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }

    if (!(await ensureStudentTaskAccess(req, res, studentDoc))) return;

    const rawTasks = await StudentTask.find({ studentId, isActive: true })
      .populate("subLevelId", "name")
      .sort({ assignedAt: 1, createdAt: 1, _id: 1 });
    const tasks = await filterStudentTasksBySession(rawTasks, studentDoc);

    const grouped = {};
    tasks.forEach(t => {
      const subLevelName = t.subLevelId?.name || "";
      const key = subLevelName ? `${t.subjectName || "Technical Course"} (${subLevelName})` : (t.subjectName || "Technical Course");
      if (!grouped[key]) grouped[key] = { tasks: [] };
      grouped[key].tasks.push(t);
    });

    const technicalSkills = [];
    const softSkillsTasks = [];
    let softSkillSubjectName = null;
    let totalAllTasks = 0;
    let completedAllTasks = 0;

    Object.keys(grouped).forEach(subjectName => {
      if (subjectName.trim() === "" || subjectName.toLowerCase() === "other") return;

      const subjectTasks = grouped[subjectName].tasks || [];
      const totalTasks = subjectTasks.length;
      if (totalTasks === 0) return;

      if (isSoftSkillSubject(subjectName)) {
        if (!softSkillSubjectName) softSkillSubjectName = subjectName;
        softSkillsTasks.push(...subjectTasks);
        return;
      }

      totalAllTasks += totalTasks;
      const completedTasks = subjectTasks.filter(t => t.status === "completed");
      const completedCount = completedTasks.length;
      completedAllTasks += completedCount;

      const completedWithMarks = completedTasks.filter(t => typeof t.marks === "number");
      const averageMarks = completedWithMarks.length > 0
        ? Number((completedWithMarks.reduce((sum, t) => sum + t.marks, 0) / completedWithMarks.length).toFixed(2))
        : 0;

      let performanceLevel = "Not Started";
      if (completedCount === 0) {
        performanceLevel = "Not Started";
      } else if (completedWithMarks.length === 0) {
        performanceLevel = "Pending Evaluation";
      } else if (averageMarks >= 4.5) {
        performanceLevel = "Outstanding";
      } else if (averageMarks >= 4.0) {
        performanceLevel = "Excellent";
      } else if (averageMarks >= 3.5) {
        performanceLevel = "Very Good";
      } else if (averageMarks >= 3.0) {
        performanceLevel = "Good";
      } else if (averageMarks >= 2.5) {
        performanceLevel = "Average";
      } else {
        performanceLevel = "Needs Improvement";
      }

      const pct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;
      const rating = averageMarks > 0 ? averageMarks : 0;

      technicalSkills.push({
        skillName: subjectName,
        completedTasks: completedCount,
        totalTasks: totalTasks,
        totalPercentage: pct,
        rating: rating,
        remark: performanceLevel
      });
    });

    technicalSkills.sort((a, b) => a.skillName.localeCompare(b.skillName));

    // Calculate topic-wise Soft Skills
    let softSkillsData = null;
    if (softSkillsTasks.length > 0) {
      const topicMap = {};
      softSkillsTasks.forEach(t => {
        const topic = (t.topicName || "General Topics").trim();
        if (!topicMap[topic]) topicMap[topic] = [];
        topicMap[topic].push(t);
      });

      const softItems = Object.keys(topicMap).map(topicName => {
        const tTasks = topicMap[topicName];
        const total = tTasks.length;
        const completed = tTasks.filter(t => t.status === "completed").length;
        const inProgress = tTasks.filter(t => t.status === "inProgress").length;
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

        let scoreSum = 0;
        let gradedCount = 0;
        let obtainedMarks = 0;
        let totalMaxMarks = 0;

        tTasks.forEach(t => {
          if (t.status === "completed" && typeof t.marks === "number" && t.marks >= 0) {
            const max = t.maxMarks || 5;
            scoreSum += (t.marks / max) * 5;
            gradedCount++;
            obtainedMarks += t.marks;
            totalMaxMarks += max;
          }
        });

        let rating = 0;
        if (gradedCount > 0) {
          rating = Number((scoreSum / gradedCount).toFixed(1));
        } else if (completed > 0) {
          rating = Number(Math.min(5, Math.max(1, (completed / total) * 5)).toFixed(1));
        } else {
          rating = 0;
        }

        let remark = "Not Started";
        if (completed === 0 && inProgress === 0) {
          remark = "Not Started";
        } else if (completed === 0 && inProgress > 0) {
          remark = "In Progress";
        } else if (completed > 0 && gradedCount === 0) {
          remark = "Pending Evaluation";
        } else if (rating >= 4.5 || pct >= 90) {
          remark = "Outstanding";
        } else if (rating >= 4.0 || pct >= 75) {
          remark = "Excellent";
        } else if (rating >= 3.5 || pct >= 60) {
          remark = "Very Good";
        } else if (rating >= 3.0 || pct >= 50) {
          remark = "Good";
        } else if (rating >= 2.5) {
          remark = "Average";
        } else {
          remark = "Needs Improvement";
        }

        return {
          itemName: topicName,
          value: rating,
          maxMarks: 5,
          score: completed,
          totalTasks: total,
          completedTasks: completed,
          completionPercentage: pct,
          obtainedMarks: obtainedMarks,
          totalMaxMarks: totalMaxMarks,
          remark: remark,
          isFromSyllabus: true
        };
      });

      softSkillsData = {
        sectionName: "Soft Skills & Behavioural Evaluation",
        sectionType: "SoftSkillsRating",
        subjectName: softSkillSubjectName ? softSkillSubjectName.split("(")[0].trim() : "Soft Skills",
        hasSyllabusTasks: true,
        items: softItems
      };
    } else {
      // Check if student has a syllabus with soft skills topics even if no tasks completed yet
      let sv = null;
      const allowCrossSession = Boolean(studentDoc.isFTP || !studentDoc.sessionId);
      if (studentDoc.syllabusVersionId) {
        const candidateSv = await SyllabusVersion.findById(studentDoc.syllabusVersionId).lean();
        if (
          candidateSv &&
          (allowCrossSession || !candidateSv.sessionId || candidateSv.sessionId.toString() === studentDoc.sessionId.toString())
        ) {
          sv = candidateSv;
        }
      }
      if (!sv && studentDoc.currentSubLevelId) {
        const svQuery = {
          subLevelId: studentDoc.currentSubLevelId,
          status: "active",
          isActive: true
        };
        if (!allowCrossSession) {
          svQuery.sessionId = studentDoc.sessionId;
        }
        const candidates = await SyllabusVersion.find(svQuery).sort({ createdAt: -1 }).lean();
        sv = selectBestSyllabusForStudent(candidates, studentDoc.course);
      }
      if (sv?.subjects) {
        const softSub = sv.subjects.find(s => isSoftSkillSubject(s.name));
        if (softSub && softSub.topics?.length > 0) {
          softSkillsData = {
            sectionName: "Soft Skills & Behavioural Evaluation",
            sectionType: "SoftSkillsRating",
            subjectName: softSub.name,
            hasSyllabusTasks: true,
            items: softSub.topics.map(t => ({
              itemName: t.name,
              value: 0,
              maxMarks: 5,
              score: 0,
              totalTasks: 0,
              completedTasks: 0,
              completionPercentage: 0,
              remark: "Pending",
              isFromSyllabus: true
            }))
          };
        }
      }
    }

    const overallPct = totalAllTasks > 0 ? Math.round((completedAllTasks / totalAllTasks) * 100) : 0;

    res.status(200).json({
      success: true,
      performance: {
        totalTasks: totalAllTasks,
        completedTasks: completedAllTasks,
        completionRate: overallPct,
        technicalSkills,
        softSkills: softSkillsData,
        tasks: tasks.map(t => ({
          _id: t._id,
          subjectName: t.subjectName,
          topicName: t.topicName,
          title: t.title,
          status: t.status,
          marks: t.marks,
          maxMarks: t.maxMarks
        }))
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get tasks for a specific student
router.get("/student/:studentId", verifyToken, checkRole([...writeRoles, "placement_officer", "student"]), validate(studentIdParamSchema), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { status, subLevelId, levelId } = req.query;

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, message: "Invalid student ID" });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }
    if (!(await ensureStudentTaskAccess(req, res, student))) return;

    const filter = { studentId, isActive: true };
    if (status) filter.status = status;

    if (subLevelId === "all") {
      // all tasks
    } else if (subLevelId) {
      filter.$or = [
        { subLevelId },
        {
          subLevelId: null,
          levelId: levelId || student.currentLevelId || null,
          $or: [{ isExtra: true }, { isGeneralTask: true }]
        }
      ];
    } else if (student.currentSubLevelId) {
      filter.$or = [
        { subLevelId: student.currentSubLevelId },
        { syllabusVersionId: student.syllabusVersionId },
        {
          levelId: student.currentLevelId || null,
          subLevelId: null,
          $or: [{ isExtra: true }, { isGeneralTask: true }]
        }
      ];
    }

    const rawTasks = await StudentTask.find(filter)
      .populate("subLevelId", "name")
      .populate("levelId", "name")
      .sort({ assignedAt: 1, createdAt: 1, _id: 1 });
    const tasks = await filterStudentTasksBySession(rawTasks, student);

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Bulk update student task status
router.put("/student/:studentId/tasks-bulk", verifyToken, checkRole([...writeRoles, "placement_officer"]), validate(studentTaskBulkUpdateSchema), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { taskIds, status, notes, marks, taskMarksMap, taskUpdates } = req.body;

    if (!Array.isArray(taskIds) || taskIds.length === 0) {
      return res.status(400).json({ success: false, message: "taskIds must be a non-empty array" });
    }

    if (!["pending", "inProgress", "completed"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status value" });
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
          notes,
          marks: taskMark,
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

    res.status(200).json({
      success: true,
      message: `Successfully updated ${updated.length} tasks`,
      count: updated.length,
      data: updated,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update student task status
router.put("/student/:studentId/task/:taskId", verifyToken, checkRole([...writeRoles, "placement_officer"]), validate(studentTaskSingleUpdateSchema), async (req, res) => {
  try {
    const { studentId, taskId } = req.params;
    const { status, notes, marks } = req.body;

    const result = await updateStudentTaskStatus(studentId, taskId, {
      status,
      notes,
      marks: marks !== undefined ? marks : (status === "completed" ? 4 : null),
      actor: req.user
    });

    res.status(200).json({
      success: true,
      message: "Student task updated successfully",
      data: result
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Create individual task for a student
router.post("/student/:studentId/create", verifyToken, checkRole(writeRoles), validate(taskCreateForStudentSchema), async (req, res) => {
  try {
    const { studentId } = req.params;
    const { title, description, subjectName, topicName, maxMarks, dueDate, priority, subLevelId, levelId } = req.body;

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found" });
    }
    if (!(await ensureStudentTaskAccess(req, res, student))) return;

    const targetSubLevel = subLevelId || student.currentSubLevelId || null;
    const targetLevel = levelId || student.currentLevelId || null;

    const task = await StudentTask.create({
      studentId,
      sessionId: student.sessionId || null,
      levelId: targetLevel,
      subLevelId: targetSubLevel,
      syllabusVersionId: student.syllabusVersionId || null,
      title: title?.trim() || "Individual Assignment",
      description: description || "",
      subjectName: subjectName || "General",
      topicName: topicName || "Assessment",
      taskNodeType: "topic",
      maxMarks: typeof maxMarks === "number" ? Math.min(5, Math.max(1, maxMarks)) : (Number(maxMarks) > 0 ? Math.min(5, Number(maxMarks)) : 5),
      dueDate: dueDate || null,
      priority: priority || "medium",
      isExtra: true,
      assignedType: "manual",
      assignedBy: req.user?._id || null,
      assignedByName: req.user?.name || "Faculty",
      assignedByRole: req.user?.role || "faculty",
      isActive: true
    });

    try {
      const { createNotification } = require("../services/notificationService");
      createNotification({
        title: "New Task Assigned",
        message: `Task "${task.title}" has been assigned to ${student.firstName || ""} ${student.lastName || ""} (${student.prkey || ""})`,
        type: "info",
        category: "task",
        studentId: student._id,
        recipientRole: "student",
        actorId: req.user?._id || req.user?.id,
        actorName: req.user?.name || "Faculty",
        actorRole: req.user?.role || "faculty",
        metadata: { taskId: task._id, title: task.title },
      }).catch(err => console.error("Notification creation error:", err));
    } catch (notifErr) {
      console.error("Failed to trigger task notification:", notifErr);
    }

    res.status(201).json({
      success: true,
      message: "Task created for student successfully",
      data: task
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

module.exports = router;
