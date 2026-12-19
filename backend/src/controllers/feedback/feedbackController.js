const mongoose = require("mongoose");
const FeedbackQuestion = require("../../models/feedback/FeedbackQuestion");
const FeedbackSlot = require("../../models/feedback/FeedbackSlot");
const TeacherFeedback = require("../../models/feedback/TeacherFeedback");
const Student = require("../../models/student/Student");
const User = require("../../models/user/user");
const Department = require("../../models/department/Department");
const SubDepartment = require("../../models/department/SubDepartment");
const { resolveDepartmentScheduleSlots } = require("../schedule/dailyScheduleController");

const normalizeDeptKey = (val = "") =>
  String(val || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const doesUserMatchDepartment = (userDoc, deptDoc) => {
  if (!userDoc || !deptDoc) return false;
  const uDeptId = userDoc.departmentId?._id || userDoc.departmentId;
  if (uDeptId && String(uDeptId) === String(deptDoc._id)) return true;

  const uNorm = normalizeDeptKey(userDoc.department);
  if (!uNorm) return false;

  const dNameNorm = normalizeDeptKey(deptDoc.name);
  const dCodeNorm = normalizeDeptKey(deptDoc.code);
  if (dNameNorm && uNorm === dNameNorm) return true;
  if (dCodeNorm && uNorm === dCodeNorm) return true;

  if (
    (dNameNorm.includes("btech") || dNameNorm.includes("ssec")) &&
    (uNorm.includes("btech") || uNorm.includes("ssec"))
  ) {
    return true;
  }
  return false;
};

const resolveCallerFeedbackScope = async (reqUser) => {
  const userId = reqUser?.id || reqUser?._id;
  if (!userId) {
    return { errorStatus: 401, errorMessage: "Unauthorized" };
  }

  const callerUser = await User.findById(userId)
    .select("role isActive email department departmentId")
    .lean();
  if (!callerUser || callerUser.isActive === false) {
    return { errorStatus: 403, errorMessage: "Access Denied. Active account required." };
  }

  const callerRole = String(callerUser.role || "").toLowerCase().trim();
  const callerEmail = String(callerUser.email || "").trim().toLowerCase();

  if (callerRole === "superadmin") {
    return {
      isSuperAdmin: true,
      callerEmail,
      deptDoc: null,
      allowedTeacherIds: null,
    };
  }

  let deptDoc = null;
  if (callerUser.departmentId && mongoose.Types.ObjectId.isValid(String(callerUser.departmentId))) {
    deptDoc = await Department.findById(callerUser.departmentId)
      .select("_id name code reportConfig allowedCourses")
      .lean();
  }

  if (!deptDoc && callerUser.department) {
    const allDepts = await Department.find({ isActive: { $ne: false } })
      .select("_id name code reportConfig allowedCourses")
      .lean();
    deptDoc =
      allDepts.find((d) =>
        doesUserMatchDepartment({ department: callerUser.department }, d)
      ) || null;
  }

  if (!deptDoc) {
    return {
      errorStatus: 403,
      errorMessage: "Department not assigned to your account.",
    };
  }

  const allStaffUsers = await User.find({})
    .select("_id department departmentId")
    .lean();
  const allowedTeacherIds = allStaffUsers
    .filter((u) => doesUserMatchDepartment(u, deptDoc))
    .map((u) => u._id);

  return {
    isSuperAdmin: false,
    callerEmail,
    deptDoc,
    allowedTeacherIds,
  };
};

const FEEDBACK_EDITOR_EMAILS = new Set([
  "himanshuvish@ssism.org",
  "aneeskhan@ssism.org",
]);

const isFeedbackEditorEmail = (email) =>
  FEEDBACK_EDITOR_EMAILS.has(String(email || "").trim().toLowerCase());

const sendServerError = (res, message, error) => {
  console.error(message, error?.message || error);
  return res.status(500).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && error?.message ? { error: error.message } : {}),
  });
};

const DEFAULT_FEEDBACK_QUESTIONS = [
  "Teaching Clarity & Concept Explanation",
  "Doubt Resolution & Interaction",
  "Practical Examples & Real-world Application",
  "Punctuality & Time Management",
  "Overall Session Engagement",
];

const getTodayDateString = () => {
  // Format YYYY-MM-DD in IST so late-night/early-morning submissions match Indian campus day
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const getCurrentMinutesIST = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const hour = Number(parts.find((p) => p.type === "hour")?.value || 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
  return (hour % 24) * 60 + minute;
};

const formatMinutes12h = (totalMins) => {
  const mins = Number(totalMins) || 0;
  const normalized = ((mins % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
};

const decorateSlot = (slot) => ({
  ...slot,
  id: slot.key,
  time: `${formatMinutes12h(slot.lectureStartMinutes)} to ${formatMinutes12h(slot.lectureEndMinutes)}`,
  startLabel: formatMinutes12h(slot.lectureStartMinutes),
  endLabel: formatMinutes12h(slot.lectureEndMinutes),
  feedbackStartLabel: formatMinutes12h(slot.feedbackStartMinutes),
  feedbackEndLabel: formatMinutes12h(slot.feedbackEndMinutes),
  feedbackWindowLabel: `${formatMinutes12h(slot.feedbackStartMinutes)} to ${formatMinutes12h(slot.feedbackEndMinutes)}`,
});

const ensureDefaultQuestionsSeeded = async () => {
  const count = await FeedbackQuestion.countDocuments();
  if (count > 0) return;

  const docs = DEFAULT_FEEDBACK_QUESTIONS.map((text, index) => ({
    text,
    isActive: true,
    order: index,
  }));
  await FeedbackQuestion.insertMany(docs);
};

let departmentSlotIndexSynced = false;
const ensureDepartmentSlotIndexSynced = async () => {
  if (departmentSlotIndexSynced) return;
  try {
    const indexes = await FeedbackSlot.collection.indexes();
    const legacyKeyIndex = indexes.find((idx) => idx.name === "key_1");
    if (legacyKeyIndex) {
      await FeedbackSlot.collection.dropIndex("key_1");
    }
    await FeedbackSlot.syncIndexes();
    departmentSlotIndexSynced = true;
  } catch (err) {
    if (err?.codeName === "NamespaceNotFound" || err?.code === 26) {
      departmentSlotIndexSynced = true;
    }
  }
};

const resolveStudentDepartment = async (student) => {
  const populatedDept = student?.subDepartmentId?.departmentId;
  if (populatedDept && populatedDept._id) {
    return populatedDept;
  }

  const allDepts = await Department.find({ isActive: { $ne: false } })
    .select("_id name code reportConfig allowedCourses")
    .lean();

  if (allDepts.length === 0) return null;

  const courseNorm = String(student?.course || "").trim().toLowerCase();
  const subDeptNameNorm = String(student?.subDepartmentId?.name || "").trim().toLowerCase();

  if (courseNorm) {
    const byCourse = allDepts.find(
      (d) =>
        Array.isArray(d.allowedCourses) &&
        d.allowedCourses.some(
          (c) => String(c?.courseName || c || "").trim().toLowerCase() === courseNorm
        )
    );
    if (byCourse) return byCourse;
  }

  if (/b\.?tech|cse|ai\/?ml|ece|mechanical|civil|ssec/i.test(`${courseNorm} ${subDeptNameNorm}`)) {
    const btech = allDepts.find((d) => /b\.?tech|ssec|eng/i.test(`${d.name} ${d.code}`));
    if (btech) return btech;
  }
  if (/bba|b\.?com|mba|management|commerce|meg/i.test(`${courseNorm} ${subDeptNameNorm}`)) {
    const meg = allDepts.find((d) => /meg|manage|comm/i.test(`${d.name} ${d.code}`));
    if (meg) return meg;
  }
  if (/b\.?sc|bio|micro|science|beg/i.test(`${courseNorm} ${subDeptNameNorm}`)) {
    const beg = allDepts.find((d) => /beg|bio|science/i.test(`${d.name} ${d.code}`));
    if (beg) return beg;
  }

  return allDepts.find((d) => /iteg/i.test(d.name || "")) || allDepts[0];
};

const getDepartmentMergedSlots = async (departmentDoc, { activeOnly = false, todayDate } = {}) => {
  const resolvedToday = todayDate || getTodayDateString();
  await ensureDepartmentSlotIndexSynced();

  const scheduleData = await resolveDepartmentScheduleSlots(departmentDoc, resolvedToday);
  const deptId = departmentDoc?._id || null;

  const savedOverrides = deptId
    ? await FeedbackSlot.find({ departmentId: deptId })
        .sort({ order: 1, lectureStartMinutes: 1, createdAt: 1 })
        .lean()
    : [];

  const overrideByKey = new Map(savedOverrides.map((s) => [String(s.key), s]));
  const scheduleKeys = new Set();
  const merged = [];
  let deletedCount = 0;

  scheduleData.slots.forEach((baseSlot, idx) => {
    scheduleKeys.add(baseSlot.key);
    const custom = overrideByKey.get(baseSlot.key);
    if (custom?.isDeleted === true) {
      deletedCount += 1;
      return;
    }
    const combined = {
      _id: custom?._id ? String(custom._id) : null,
      departmentId: deptId ? String(deptId) : null,
      key: baseSlot.key,
      title: custom?.title || baseSlot.title,
      lectureStartMinutes: baseSlot.lectureStartMinutes,
      lectureEndMinutes: baseSlot.lectureEndMinutes,
      feedbackStartMinutes:
        custom?.feedbackStartMinutes !== undefined
          ? custom.feedbackStartMinutes
          : baseSlot.feedbackStartMinutes,
      feedbackEndMinutes:
        custom?.feedbackEndMinutes !== undefined
          ? custom.feedbackEndMinutes
          : baseSlot.feedbackEndMinutes,
      isActive: custom ? custom.isActive !== false : true,
      order: custom?.order !== undefined ? custom.order : idx,
      source: "daily_schedule",
      hasCustomOverride: Boolean(custom),
    };
    merged.push(decorateSlot(combined));
  });

  savedOverrides.forEach((extra) => {
    if (extra.isDeleted === true) {
      if (!scheduleKeys.has(String(extra.key))) deletedCount += 1;
      return;
    }
    if (!scheduleKeys.has(String(extra.key)) && extra.source === "manual") {
      merged.push(
        decorateSlot({
          ...extra,
          _id: String(extra._id),
          departmentId: extra.departmentId ? String(extra.departmentId) : null,
          source: "manual",
          hasCustomOverride: true,
        })
      );
    }
  });

  merged.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.lectureStartMinutes - b.lectureStartMinutes);

  const visibleSlots = activeOnly ? merged.filter((s) => s.isActive !== false) : merged;

  return {
    departmentId: deptId ? String(deptId) : null,
    departmentName: departmentDoc?.name || scheduleData.templateType,
    templateType: scheduleData.templateType,
    scheduleSource: scheduleData.scheduleSource,
    scheduleDateFormatted: scheduleData.scheduleDateFormatted,
    hasDeletedSlots: deletedCount > 0,
    slots: visibleSlots,
  };
};

let multiTeacherIndexSynced = false;
const ensureMultiTeacherIndexSynced = async () => {
  if (multiTeacherIndexSynced) return;
  try {
    const indexes = await TeacherFeedback.collection.indexes();
    const legacySlotIndex = indexes.find(
      (idx) => idx.name === "studentId_1_slotId_1_feedbackDate_1"
    );
    if (legacySlotIndex) {
      await TeacherFeedback.collection.dropIndex("studentId_1_slotId_1_feedbackDate_1");
    }
    await TeacherFeedback.syncIndexes();
    multiTeacherIndexSynced = true;
  } catch (err) {
    if (err?.codeName === "NamespaceNotFound" || err?.code === 26) {
      multiTeacherIndexSynced = true;
    }
  }
};

const normalizeQuestionDepartmentIds = async (rawDepartments) => {
  if (!Array.isArray(rawDepartments) || rawDepartments.length === 0) {
    return [];
  }
  const uniqueIds = Array.from(
    new Set(
      rawDepartments
        .map((d) => String(d?._id || d || "").trim())
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
    )
  );
  if (uniqueIds.length === 0) return [];
  const validDepts = await Department.find({ _id: { $in: uniqueIds } })
    .select("_id")
    .lean();
  return validDepts.map((d) => d._id);
};

const resolveTeacherDepartmentIdSet = async (teacher, cachedDepts = null) => {
  const deptIds = new Set();
  if (!teacher) return deptIds;

  const directId = teacher.departmentId?._id || teacher.departmentId;
  if (directId && mongoose.Types.ObjectId.isValid(String(directId))) {
    deptIds.add(String(directId));
  }

  const uDeptNorm = normalizeDeptKey(teacher.department || teacher.departmentId?.name);
  if (uDeptNorm) {
    const allDepts =
      cachedDepts ||
      (await Department.find({ isActive: { $ne: false } })
        .select("_id name code")
        .lean());
    for (const dept of allDepts) {
      const dNameNorm = normalizeDeptKey(dept.name);
      const dCodeNorm = normalizeDeptKey(dept.code);
      const isMatch =
        dNameNorm === uDeptNorm ||
        dCodeNorm === uDeptNorm ||
        (dNameNorm.includes("iteg") && uDeptNorm.includes("iteg")) ||
        (dNameNorm.includes("meg") && uDeptNorm.includes("meg")) ||
        (dNameNorm.includes("beg") && uDeptNorm.includes("beg")) ||
        ((dNameNorm.includes("btech") || dNameNorm.includes("ssec")) &&
          (uDeptNorm.includes("btech") || uDeptNorm.includes("ssec")));
      if (isMatch) {
        deptIds.add(String(dept._id));
      }
    }
  }

  return deptIds;
};

const doesQuestionApplyToDeptIds = (question, deptIdSet) => {
  const qDepts = Array.isArray(question?.departments) ? question.departments : [];
  // Empty departments array means global question (applies to all departments)
  if (qDepts.length === 0) return true;
  if (!deptIdSet || deptIdSet.size === 0) return false;
  return qDepts.some((d) => deptIdSet.has(String(d?._id || d)));
};

// ── Questions Management ─────────────────────────────────────────────────────

exports.getQuestions = async (req, res) => {
  try {
    const isStudent = String(req.user?.role || "").toLowerCase() === "student";
    if (isStudent) {
      const student = await Student.findById(req.user?.id)
        .select("canGiveFeedback status")
        .lean();
      if (!student || student.status === "Dropped" || !student.canGiveFeedback) {
        return res.status(403).json({
          success: false,
          message: "Feedback access is not enabled for your account. Please contact administration.",
        });
      }
    }

    await ensureDefaultQuestionsSeeded();

    const activeOnly = isStudent || String(req.query.activeOnly || "").toLowerCase() === "true";
    const { teacherId, teacherIds, departmentId } = req.query;

    const filter = activeOnly ? { isActive: true } : {};
    let questions = await FeedbackQuestion.find(filter)
      .populate("departments", "_id name code")
      .sort({ order: 1, createdAt: 1 })
      .lean();

    const requestedTeacherIds = Array.from(
      new Set(
        [
          ...(teacherIds ? String(teacherIds).split(",") : []),
          ...(teacherId ? [String(teacherId)] : []),
        ]
          .map((id) => id.trim())
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      )
    ).slice(0, 20);

    if (requestedTeacherIds.length > 0) {
      const teachers = await User.find({ _id: { $in: requestedTeacherIds }, isActive: true })
        .select("department departmentId")
        .populate("departmentId", "name code")
        .lean();
      if (teachers.length === 0) {
        questions = [];
      } else {
        const allDepts = await Department.find({ isActive: { $ne: false } })
          .select("_id name code")
          .lean();
        const teacherDeptSets = await Promise.all(
          teachers.map((t) => resolveTeacherDepartmentIdSet(t, allDepts))
        );
        questions = questions.filter((q) =>
          teacherDeptSets.some((deptIdSet) => doesQuestionApplyToDeptIds(q, deptIdSet))
        );
      }
    } else if (!isStudent && departmentId && mongoose.Types.ObjectId.isValid(String(departmentId))) {
      const targetDeptSet = new Set([String(departmentId)]);
      questions = questions.filter((q) => doesQuestionApplyToDeptIds(q, targetDeptSet));
    }

    const sanitizedQuestions = isStudent
      ? questions.map(({ _id, text, order, isActive }) => ({ _id, text, order, isActive }))
      : questions;

    return res.status(200).json({
      success: true,
      data: sanitizedQuestions,
    });
  } catch (error) {
    return sendServerError(res, "Failed to fetch feedback questions", error);
  }
};

exports.createQuestion = async (req, res) => {
  try {
    await ensureDefaultQuestionsSeeded();

    const text = String(req.body.text || "").trim();
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;
    const departments = await normalizeQuestionDepartmentIds(req.body.departments);

    const lastQuestion = await FeedbackQuestion.findOne().sort({ order: -1 }).select("order").lean();
    const nextOrder = lastQuestion && typeof lastQuestion.order === "number" ? lastQuestion.order + 1 : 0;

    const created = await FeedbackQuestion.create({
      text,
      isActive,
      departments,
      order: nextOrder,
      createdBy: req.user?.id || null,
      updatedBy: req.user?.id || null,
    });

    const populatedCreated = await FeedbackQuestion.findById(created._id)
      .populate("departments", "_id name code")
      .lean();

    return res.status(201).json({
      success: true,
      message: "Feedback question added successfully",
      data: populatedCreated || created,
    });
  } catch (error) {
    return sendServerError(res, "Failed to add feedback question", error);
  }
};

exports.updateQuestion = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {
      updatedBy: req.user?.id || null,
    };

    if (req.body.text !== undefined) updates.text = String(req.body.text).trim();
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
    if (req.body.order !== undefined) updates.order = Number(req.body.order);
    if (req.body.departments !== undefined) {
      updates.departments = await normalizeQuestionDepartmentIds(req.body.departments);
    }

    const updated = await FeedbackQuestion.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    })
      .populate("departments", "_id name code")
      .lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Feedback question not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Feedback question updated successfully",
      data: updated,
    });
  } catch (error) {
    return sendServerError(res, "Failed to update feedback question", error);
  }
};

exports.deleteQuestion = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await FeedbackQuestion.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Feedback question not found",
      });
    }

    // Re-pack order sequence cleanly
    const remaining = await FeedbackQuestion.find().sort({ order: 1, createdAt: 1 }).select("_id").lean();
    if (remaining.length > 0) {
      await FeedbackQuestion.bulkWrite(
        remaining.map((q, index) => ({
          updateOne: {
            filter: { _id: q._id },
            update: { $set: { order: index } },
          },
        }))
      );
    }

    return res.status(200).json({
      success: true,
      message: "Feedback question deleted successfully",
    });
  } catch (error) {
    return sendServerError(res, "Failed to delete feedback question", error);
  }
};

exports.reorderQuestions = async (req, res) => {
  try {
    const { orderedIds } = req.body;

    if (Array.isArray(orderedIds) && orderedIds.length > 0) {
      await FeedbackQuestion.bulkWrite(
        orderedIds.map((id, index) => ({
          updateOne: {
            filter: { _id: id },
            update: { $set: { order: index, updatedBy: req.user?.id || null } },
          },
        }))
      );
    }

    const updatedList = await FeedbackQuestion.find()
      .populate("departments", "_id name code")
      .sort({ order: 1, createdAt: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      message: "Question order updated",
      data: updatedList,
    });
  } catch (error) {
    return sendServerError(res, "Failed to reorder feedback questions", error);
  }
};

// ── Slots Management (Synced with Department Daily Schedules) ────────────────

exports.getSlots = async (req, res) => {
  try {
    const isStudent = String(req.user?.role || "").toLowerCase() === "student";
    const activeOnly = isStudent || String(req.query.activeOnly || "").toLowerCase() === "true";
    const todayDate = getTodayDateString();

    if (isStudent) {
      const student = await Student.findById(req.user?.id)
        .select("canGiveFeedback status course subDepartmentId")
        .populate({
          path: "subDepartmentId",
          select: "name departmentId",
          populate: { path: "departmentId", select: "_id name code reportConfig allowedCourses" },
        })
        .lean();
      if (!student || student.status === "Dropped" || !student.canGiveFeedback) {
        return res.status(403).json({
          success: false,
          message: "Feedback access is not enabled for your account. Please contact administration.",
        });
      }

      const deptDoc = await resolveStudentDepartment(student);
      const merged = await getDepartmentMergedSlots(deptDoc, { activeOnly: true, todayDate });

      const studentSlots = merged.slots.map(
        ({ createdBy, updatedBy, hasCustomOverride, ...safeSlot }) => safeSlot
      );

      return res.status(200).json({
        success: true,
        data: studentSlots,
        departmentId: merged.departmentId,
        departmentName: merged.departmentName,
        templateType: merged.templateType,
        scheduleSource: merged.scheduleSource,
        scheduleDateFormatted: merged.scheduleDateFormatted,
        serverCurrentMinutes: getCurrentMinutesIST(),
        serverTodayDate: todayDate,
      });
    }

    // SuperAdmin or permitted department staff (HODs strictly scoped to their own department)
    const scope = await resolveCallerFeedbackScope(req.user);
    if (scope.errorStatus) {
      return res.status(scope.errorStatus).json({
        success: false,
        message: scope.errorMessage,
      });
    }

    let deptDoc = null;

    if (!scope.isSuperAdmin) {
      // Non-superadmin users can only view slots for their own assigned department
      deptDoc = scope.deptDoc;
    } else {
      const requestedDeptId = req.query.departmentId;

      if (requestedDeptId && mongoose.Types.ObjectId.isValid(String(requestedDeptId))) {
        deptDoc = await Department.findById(requestedDeptId)
          .select("_id name code reportConfig allowedCourses")
          .lean();
      }

      if (!deptDoc) {
        const allDepts = await Department.find({ isActive: { $ne: false } })
          .select("_id name code reportConfig allowedCourses")
          .sort({ createdAt: 1 })
          .lean();
        deptDoc = allDepts[0] || null;
      }
    }

    if (!deptDoc) {
      return res.status(200).json({
        success: true,
        data: [],
        serverCurrentMinutes: getCurrentMinutesIST(),
        serverTodayDate: todayDate,
      });
    }

    const merged = await getDepartmentMergedSlots(deptDoc, {
      activeOnly: scope.isSuperAdmin ? activeOnly : true,
      todayDate,
    });
    const safeSlots = scope.isSuperAdmin
      ? merged.slots
      : merged.slots.map(({ createdBy, updatedBy, hasCustomOverride, ...safe }) => safe);

    return res.status(200).json({
      success: true,
      data: safeSlots,
      departmentId: merged.departmentId,
      departmentName: merged.departmentName,
      templateType: merged.templateType,
      scheduleSource: merged.scheduleSource,
      scheduleDateFormatted: merged.scheduleDateFormatted,
      hasDeletedSlots: Boolean(merged.hasDeletedSlots),
      serverCurrentMinutes: getCurrentMinutesIST(),
      serverTodayDate: todayDate,
    });
  } catch (error) {
    return sendServerError(res, "Failed to fetch feedback slots", error);
  }
};

exports.upsertDepartmentSlotOverride = async (req, res) => {
  try {
    await ensureDepartmentSlotIndexSynced();

    const {
      departmentId,
      key,
      title,
      lectureStartMinutes,
      lectureEndMinutes,
      feedbackStartMinutes,
      feedbackEndMinutes,
      isActive,
      order,
    } = req.body;

    const dept = await Department.findById(departmentId).select("_id name").lean();
    if (!dept) {
      return res.status(404).json({
        success: false,
        message: "Department not found",
      });
    }

    const existing = await FeedbackSlot.findOne({ departmentId: dept._id, key: String(key).trim() });
    const updateDoc = {
      departmentId: dept._id,
      key: String(key).trim(),
      title: String(title).trim(),
      lectureStartMinutes: Number(lectureStartMinutes),
      lectureEndMinutes: Number(lectureEndMinutes),
      feedbackStartMinutes: Number(feedbackStartMinutes),
      feedbackEndMinutes: Number(feedbackEndMinutes),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      isDeleted: false,
      order: order !== undefined ? Number(order) : existing?.order ?? 0,
      source: existing?.source || "daily_schedule",
      updatedBy: req.user?.id || null,
      ...(existing ? {} : { createdBy: req.user?.id || null }),
    };

    const saved = await FeedbackSlot.findOneAndUpdate(
      { departmentId: dept._id, key: String(key).trim() },
      { $set: updateDoc },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return res.status(200).json({
      success: true,
      message: `${saved.title} feedback window updated for ${dept.name}`,
      data: decorateSlot({ ...saved, hasCustomOverride: true }),
    });
  } catch (error) {
    return sendServerError(res, "Failed to update department slot window", error);
  }
};

exports.syncDepartmentSlotsFromSchedule = async (req, res) => {
  try {
    await ensureDepartmentSlotIndexSynced();

    const { departmentId } = req.body;
    const dept = await Department.findById(departmentId)
      .select("_id name code reportConfig allowedCourses")
      .lean();
    if (!dept) {
      return res.status(404).json({
        success: false,
        message: "Department not found",
      });
    }

    // Clear daily-schedule custom overrides for this department so timings match Daily Schedule directly
    await FeedbackSlot.deleteMany({ departmentId: dept._id, source: { $ne: "manual" } });

    const todayDate = getTodayDateString();
    const merged = await getDepartmentMergedSlots(dept, { activeOnly: false, todayDate });

    return res.status(200).json({
      success: true,
      message: `Synced ${merged.slots.length} slots from ${dept.name} Daily Schedule`,
      data: merged.slots,
      departmentId: merged.departmentId,
      departmentName: merged.departmentName,
      scheduleSource: merged.scheduleSource,
      scheduleDateFormatted: merged.scheduleDateFormatted,
    });
  } catch (error) {
    return sendServerError(res, "Failed to sync slots from daily schedule", error);
  }
};

exports.removeDepartmentSlot = async (req, res) => {
  try {
    await ensureDepartmentSlotIndexSynced();

    const { departmentId, key } = req.body;
    const targetKey = String(key || "").trim();
    const dept = await Department.findById(departmentId)
      .select("_id name code reportConfig allowedCourses")
      .lean();
    if (!dept) {
      return res.status(404).json({
        success: false,
        message: "Department not found",
      });
    }

    const todayDate = getTodayDateString();
    const merged = await getDepartmentMergedSlots(dept, { activeOnly: false, todayDate });
    const targetSlot = merged.slots.find((s) => String(s.key) === targetKey);

    if (!targetSlot) {
      return res.status(404).json({
        success: false,
        message: "Feedback slot not found for this department",
      });
    }

    if (merged.slots.length <= 1) {
      return res.status(400).json({
        success: false,
        message: "At least 1 lecture slot must remain configured",
      });
    }

    const existing = await FeedbackSlot.findOne({ departmentId: dept._id, key: targetKey });
    if (existing && existing.source === "manual") {
      await FeedbackSlot.findByIdAndDelete(existing._id);
    } else {
      await FeedbackSlot.findOneAndUpdate(
        { departmentId: dept._id, key: targetKey },
        {
          $set: {
            departmentId: dept._id,
            key: targetKey,
            title: String(targetSlot.title || existing?.title || "Lecture Slot").trim(),
            lectureStartMinutes: Number(targetSlot.lectureStartMinutes ?? existing?.lectureStartMinutes ?? 600),
            lectureEndMinutes: Number(targetSlot.lectureEndMinutes ?? existing?.lectureEndMinutes ?? 680),
            feedbackStartMinutes: Number(targetSlot.feedbackStartMinutes ?? existing?.feedbackStartMinutes ?? 680),
            feedbackEndMinutes: Number(targetSlot.feedbackEndMinutes ?? existing?.feedbackEndMinutes ?? 720),
            isActive: false,
            isDeleted: true,
            order: Number(targetSlot.order ?? existing?.order ?? 0),
            source: "daily_schedule",
            updatedBy: req.user?.id || null,
          },
          ...(existing ? {} : { $setOnInsert: { createdBy: req.user?.id || null } }),
        },
        { new: true, upsert: true, runValidators: true }
      );
    }

    const updatedMerged = await getDepartmentMergedSlots(dept, { activeOnly: false, todayDate });
    return res.status(200).json({
      success: true,
      message: `${targetSlot.title} deleted for ${dept.name}`,
      data: updatedMerged.slots,
      hasDeletedSlots: Boolean(updatedMerged.hasDeletedSlots),
    });
  } catch (error) {
    return sendServerError(res, "Failed to delete department feedback slot", error);
  }
};

exports.createSlot = async (req, res) => {
  try {
    await ensureDepartmentSlotIndexSynced();

    const departmentId = req.body.departmentId || null;
    const title = String(req.body.title || "").trim();
    const lectureStartMinutes = Number(req.body.lectureStartMinutes);
    const lectureEndMinutes = Number(req.body.lectureEndMinutes);
    const feedbackStartMinutes = Number(req.body.feedbackStartMinutes);
    const feedbackEndMinutes = Number(req.body.feedbackEndMinutes);
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;

    const lastSlot = await FeedbackSlot.findOne({ departmentId }).sort({ order: -1 }).select("order").lean();
    const nextOrder = lastSlot && typeof lastSlot.order === "number" ? lastSlot.order + 1 : 0;
    const key = `slot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

    const created = await FeedbackSlot.create({
      departmentId,
      source: "manual",
      key,
      title,
      lectureStartMinutes,
      lectureEndMinutes,
      feedbackStartMinutes,
      feedbackEndMinutes,
      isActive,
      order: nextOrder,
      createdBy: req.user?.id || null,
      updatedBy: req.user?.id || null,
    });

    return res.status(201).json({
      success: true,
      message: "Feedback slot created successfully",
      data: decorateSlot(created.toObject()),
    });
  } catch (error) {
    return sendServerError(res, "Failed to create feedback slot", error);
  }
};

exports.updateSlot = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await FeedbackSlot.findById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Feedback slot not found",
      });
    }

    const nextLectureStart =
      req.body.lectureStartMinutes !== undefined
        ? Number(req.body.lectureStartMinutes)
        : existing.lectureStartMinutes;
    const nextLectureEnd =
      req.body.lectureEndMinutes !== undefined
        ? Number(req.body.lectureEndMinutes)
        : existing.lectureEndMinutes;
    const nextFeedbackStart =
      req.body.feedbackStartMinutes !== undefined
        ? Number(req.body.feedbackStartMinutes)
        : existing.feedbackStartMinutes;
    const nextFeedbackEnd =
      req.body.feedbackEndMinutes !== undefined
        ? Number(req.body.feedbackEndMinutes)
        : existing.feedbackEndMinutes;

    if (nextLectureEnd <= nextLectureStart) {
      return res.status(400).json({
        success: false,
        message: "Lecture end time must be after lecture start time",
      });
    }
    if (nextFeedbackEnd <= nextFeedbackStart) {
      return res.status(400).json({
        success: false,
        message: "Feedback end time must be after feedback start time",
      });
    }

    if (req.body.title !== undefined) existing.title = String(req.body.title).trim();
    existing.lectureStartMinutes = nextLectureStart;
    existing.lectureEndMinutes = nextLectureEnd;
    existing.feedbackStartMinutes = nextFeedbackStart;
    existing.feedbackEndMinutes = nextFeedbackEnd;
    if (req.body.isActive !== undefined) existing.isActive = Boolean(req.body.isActive);
    if (req.body.order !== undefined) existing.order = Number(req.body.order);
    existing.updatedBy = req.user?.id || null;

    await existing.save();

    return res.status(200).json({
      success: true,
      message: "Feedback slot updated successfully",
      data: decorateSlot(existing.toObject()),
    });
  } catch (error) {
    return sendServerError(res, "Failed to update feedback slot", error);
  }
};

exports.deleteSlot = async (req, res) => {
  try {
    const { id } = req.params;
    const target = await FeedbackSlot.findById(id).lean();
    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Feedback slot not found",
      });
    }

    if (target.source === "daily_schedule") {
      if (target.departmentId) {
        const dept = await Department.findById(target.departmentId)
          .select("_id name code reportConfig allowedCourses")
          .lean();
        if (dept) {
          const merged = await getDepartmentMergedSlots(dept, {
            activeOnly: false,
            todayDate: getTodayDateString(),
          });
          if (!target.isDeleted && merged.slots.length <= 1) {
            return res.status(400).json({
              success: false,
              message: "At least 1 lecture slot must remain configured",
            });
          }
        }
      }

      await FeedbackSlot.findByIdAndUpdate(id, {
        $set: {
          isDeleted: true,
          isActive: false,
          updatedBy: req.user?.id || null,
        },
      });

      return res.status(200).json({
        success: true,
        message: "Feedback slot deleted for department",
      });
    }

    await FeedbackSlot.findByIdAndDelete(id);

    const remaining = await FeedbackSlot.find({
      departmentId: target.departmentId || null,
      isDeleted: { $ne: true },
    })
      .sort({ order: 1, lectureStartMinutes: 1 })
      .select("_id")
      .lean();
    if (remaining.length > 0) {
      await FeedbackSlot.bulkWrite(
        remaining.map((s, index) => ({
          updateOne: {
            filter: { _id: s._id },
            update: { $set: { order: index } },
          },
        }))
      );
    }

    return res.status(200).json({
      success: true,
      message: "Feedback slot deleted successfully",
    });
  } catch (error) {
    return sendServerError(res, "Failed to delete feedback slot", error);
  }
};

exports.reorderSlots = async (req, res) => {
  try {
    const { orderedIds } = req.body;
    if (Array.isArray(orderedIds) && orderedIds.length > 0) {
      await FeedbackSlot.bulkWrite(
        orderedIds.map((id, index) => ({
          updateOne: {
            filter: { _id: id, isDeleted: { $ne: true } },
            update: { $set: { order: index, updatedBy: req.user?.id || null } },
          },
        }))
      );
    }

    const updated = await FeedbackSlot.find({
      _id: { $in: Array.isArray(orderedIds) ? orderedIds : [] },
      isDeleted: { $ne: true },
    })
      .sort({ order: 1, lectureStartMinutes: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      message: "Slot order updated",
      data: updated.map(decorateSlot),
    });
  } catch (error) {
    return sendServerError(res, "Failed to reorder feedback slots", error);
  }
};

// ── Student Feedback Endpoints ───────────────────────────────────────────────

exports.submitStudentFeedback = async (req, res) => {
  try {
    await ensureDepartmentSlotIndexSynced();

    const studentId = req.user?.id;
    const { teacherId, teacherIds, slotId, subject = "", questionRatings = [], feedback } = req.body;
    const requestedTeacherIds = Array.from(
      new Set(
        [
          ...(Array.isArray(teacherIds) ? teacherIds : []),
          ...(teacherId ? [teacherId] : []),
        ]
          .map((id) => String(id || "").trim())
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      )
    );

    if (requestedTeacherIds.length === 0 || requestedTeacherIds.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Please select between 1 and 20 teachers.",
      });
    }

    // Always derive feedbackDate on the server (IST) so clients cannot spoof dates
    const feedbackDate = getTodayDateString();
    const currentMinutes = getCurrentMinutesIST();

    const [student, teachers, activeQuestions] = await Promise.all([
      Student.findById(studentId)
        .select(
          "firstName lastName name prkey studentId course subDepartmentId currentLevelId currentSubLevelId canGiveFeedback status"
        )
        .populate({
          path: "subDepartmentId",
          select: "name departmentId",
          populate: { path: "departmentId", select: "_id name code reportConfig allowedCourses" },
        })
        .populate("currentLevelId", "name")
        .populate("currentSubLevelId", "name")
        .lean(),
      User.find({ _id: { $in: requestedTeacherIds }, isActive: true })
        .select("name role position profileImage department departmentId")
        .populate("departmentId", "name code")
        .lean(),
      FeedbackQuestion.find({ isActive: true }).select("_id text departments").lean(),
    ]);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student account not found",
      });
    }

    if (student.status === "Dropped" || !student.canGiveFeedback) {
      return res.status(403).json({
        success: false,
        message: "Feedback permission has not been granted for your account. Please contact administration.",
      });
    }

    const studentDeptDoc = await resolveStudentDepartment(student);
    const deptSlotsResult = await getDepartmentMergedSlots(studentDeptDoc, {
      activeOnly: true,
      todayDate: feedbackDate,
    });

    const slotInfo = deptSlotsResult.slots.find((s) => s.key === slotId || s.id === slotId);
    if (!slotInfo) {
      return res.status(400).json({
        success: false,
        message: "Selected lecture slot is invalid or inactive for your department",
      });
    }

    if (
      currentMinutes < slotInfo.feedbackStartMinutes ||
      currentMinutes > slotInfo.feedbackEndMinutes
    ) {
      return res.status(403).json({
        success: false,
        message: `Feedback for ${slotInfo.title} is only open between ${slotInfo.feedbackStartLabel} and ${slotInfo.feedbackEndLabel}.`,
      });
    }

    if (!teachers || teachers.length !== requestedTeacherIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more selected teachers were not found or are inactive",
      });
    }

    for (const teacher of teachers) {
      const teacherRoleLower = String(teacher.role || "").toLowerCase();
      const teacherPosLower = String(teacher.position || "").toLowerCase();
      if (
        teacherRoleLower === "ceo" ||
        teacherRoleLower === "chairman" ||
        teacherRoleLower === "student" ||
        /\bceo\b|\bchairman\b/i.test(teacherPosLower)
      ) {
        return res.status(400).json({
          success: false,
          message: "Feedback cannot be submitted for CEO or Chairman roles.",
        });
      }
    }

    const existing = await TeacherFeedback.findOne({
      studentId,
      slotId,
      feedbackDate,
    }).lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `You have already submitted feedback for ${slotInfo.title} on ${feedbackDate}. Only 1 feedback submission per slot is allowed.`,
      });
    }

    await ensureMultiTeacherIndexSynced();

    const studentName =
      `${student.firstName || ""} ${student.lastName || ""}`.trim() ||
      student.name ||
      "Student";

    const studentLevel =
      student.currentLevelId?.name && student.currentSubLevelId?.name
        ? `${student.currentLevelId.name} (${student.currentSubLevelId.name})`
        : student.currentLevelId?.name || student.currentSubLevelId?.name || "";

    const trimmedSubject = String(subject || "").trim();
    const trimmedFeedback = String(feedback || "").trim();
    const teachersById = new Map(teachers.map((t) => [String(t._id), t]));
    const orderedTeachers = requestedTeacherIds.map((id) => teachersById.get(id)).filter(Boolean);

    const allActiveDepts = await Department.find({ isActive: { $ne: false } })
      .select("_id name code")
      .lean();

    const docsToCreate = [];
    for (const teacher of orderedTeachers) {
      const teacherDeptIdSet = await resolveTeacherDepartmentIdSet(teacher, allActiveDepts);
      const applicableQuestions = activeQuestions.filter((q) =>
        doesQuestionApplyToDeptIds(q, teacherDeptIdSet)
      );

      const activeQuestionMap = new Map(
        applicableQuestions.map((q) => [String(q._id), String(q.text || "").trim()])
      );

      const questionRatingsById = new Map();
      const allIncomingRatings = [];
      if (Array.isArray(questionRatings)) {
        questionRatings.forEach((qr) => {
          const qIdStr = String(qr?.questionId || "");
          const numRating = Number(qr?.rating);
          if (Number.isFinite(numRating) && numRating >= 1 && numRating <= 5) {
            allIncomingRatings.push(Math.round(numRating));
            if (activeQuestionMap.has(qIdStr)) {
              questionRatingsById.set(qIdStr, {
                questionId: qIdStr,
                questionText: activeQuestionMap.get(qIdStr),
                rating: Math.round(numRating),
              });
            }
          }
        });
      }

      const normalizedQuestionRatings = Array.from(questionRatingsById.values());
      const explicitSessionRating = Number(req.body.rating);
      const fallbackRatingFromQuestions =
        allIncomingRatings.length > 0
          ? Number(
              (
                allIncomingRatings.reduce((sum, val) => sum + val, 0) /
                allIncomingRatings.length
              ).toFixed(1)
            )
          : NaN;

      if (applicableQuestions.length > 0) {
        if (normalizedQuestionRatings.length !== applicableQuestions.length) {
          return res.status(400).json({
            success: false,
            message: "Please select a rating (1 to 5) for all evaluation questions.",
          });
        }
      } else {
        const usableRating =
          Number.isFinite(explicitSessionRating) &&
          explicitSessionRating >= 1 &&
          explicitSessionRating <= 5
            ? explicitSessionRating
            : fallbackRatingFromQuestions;
        if (!Number.isFinite(usableRating) || usableRating < 1 || usableRating > 5) {
          return res.status(400).json({
            success: false,
            message: "Please select a rating (1 to 5).",
          });
        }
      }

      const effectiveOverallRating =
        normalizedQuestionRatings.length > 0
          ? Number(
              (
                normalizedQuestionRatings.reduce((sum, qr) => sum + qr.rating, 0) /
                normalizedQuestionRatings.length
              ).toFixed(1)
            )
          : Number(
              (
                Number.isFinite(explicitSessionRating) &&
                explicitSessionRating >= 1 &&
                explicitSessionRating <= 5
                  ? explicitSessionRating
                  : fallbackRatingFromQuestions
              ).toFixed(1)
            );

      docsToCreate.push({
        studentId,
        studentName,
        studentPrkey: student.prkey || student.studentId || "",
        studentCourse: student.course || student.subDepartmentId?.name || "",
        studentLevel,
        teacherId: teacher._id,
        teacherName: teacher.name,
        teacherRole: teacher.role || "",
        teacherPosition: teacher.position || "",
        teacherDepartment: teacher.departmentId?.name || teacher.department || "",
        teacherDepartmentId: teacher.departmentId?._id || teacher.departmentId || null,
        slotId: slotInfo.id,
        slotTitle: slotInfo.title,
        slotTime: slotInfo.time,
        feedbackDate,
        subject: trimmedSubject,
        rating: effectiveOverallRating,
        questionRatings: normalizedQuestionRatings,
        feedback: trimmedFeedback,
      });
    }

    const createdDocs = await TeacherFeedback.insertMany(docsToCreate);
    const firstCreated = createdDocs[0];

    return res.status(201).json({
      success: true,
      message: "Feedback submitted successfully!",
      data: {
        _id: firstCreated._id,
        slotId: firstCreated.slotId,
        slotTitle: firstCreated.slotTitle,
        slotTime: firstCreated.slotTime,
        feedbackDate: firstCreated.feedbackDate,
        teacherCount: createdDocs.length,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already submitted feedback for this slot today. Only 1 feedback per slot is allowed.",
      });
    }
    return sendServerError(res, "Failed to submit feedback", error);
  }
};

exports.getMyFeedbacks = async (req, res) => {
  try {
    const studentId = req.user?.id;
    const student = await Student.findById(studentId)
      .select("canGiveFeedback status")
      .lean();
    if (!student || student.status === "Dropped" || !student.canGiveFeedback) {
      return res.status(403).json({
        success: false,
        message: "Feedback access is not enabled for your account.",
      });
    }
    const { slotId, feedbackDate } = req.query;

    const filter = { studentId };
    if (slotId && slotId !== "all") {
      filter.slotId = slotId;
    }
    if (feedbackDate === "today") {
      filter.feedbackDate = getTodayDateString();
    } else if (feedbackDate && /^\d{4}-\d{2}-\d{2}$/.test(feedbackDate)) {
      filter.feedbackDate = feedbackDate;
    }

    // Privacy: return only minimal slot completion status (no teacher, rating, or feedback text)
    const feedbacks = await TeacherFeedback.find(filter)
      .select("_id slotId slotTitle slotTime feedbackDate createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: feedbacks,
    });
  } catch (error) {
    return sendServerError(res, "Failed to fetch your feedbacks", error);
  }
};

// ── SuperAdmin Feedback Endpoints ────────────────────────────────────────────

exports.getAllFeedbacksForAdmin = async (req, res) => {
  try {
    const scope = await resolveCallerFeedbackScope(req.user);
    if (scope.errorStatus) {
      return res.status(scope.errorStatus).json({
        success: false,
        message: scope.errorMessage,
      });
    }

    const { teacherId, slotId, feedbackDate } = req.query;

    const filter = {};
    if (!scope.isSuperAdmin) {
      const allowedSet = new Set(scope.allowedTeacherIds.map((id) => String(id)));
      if (teacherId) {
        if (!allowedSet.has(String(teacherId))) {
          return res.status(200).json({
            success: true,
            canEditFeedbacks: false,
            data: [],
          });
        }
        filter.teacherId = teacherId;
      } else {
        if (scope.allowedTeacherIds.length === 0) {
          return res.status(200).json({
            success: true,
            canEditFeedbacks: false,
            data: [],
          });
        }
        filter.teacherId = { $in: scope.allowedTeacherIds };
      }
    } else if (teacherId) {
      filter.teacherId = teacherId;
    }

    if (slotId && slotId !== "all") filter.slotId = slotId;
    if (feedbackDate && /^\d{4}-\d{2}-\d{2}$/.test(feedbackDate)) {
      filter.feedbackDate = feedbackDate;
    }

    const feedbacks = await TeacherFeedback.find(filter)
      .populate({
        path: "teacherId",
        select: "name role position profileImage departmentId department",
        populate: { path: "departmentId", select: "name code" },
      })
      .populate({
        path: "studentId",
        select:
          "firstName lastName currentLevelId currentSubLevelId",
        populate: [
          { path: "currentLevelId", select: "name" },
          { path: "currentSubLevelId", select: "name" },
        ],
      })
      .sort({ createdAt: -1 })
      .lean();

    const normalized = feedbacks.map((fb) => {
      const st = fb.studentId && typeof fb.studentId === "object" ? fb.studentId : null;
      const computedStudentName = st
        ? `${st.firstName || ""} ${st.lastName || ""}`.trim() || fb.studentName
        : fb.studentName;
      const liveLevel =
        st?.currentLevelId?.name && st?.currentSubLevelId?.name
          ? `${st.currentLevelId.name} (${st.currentSubLevelId.name})`
          : st?.currentLevelId?.name || st?.currentSubLevelId?.name || fb.studentLevel || "";

      const sanitized = { ...fb };
      delete sanitized.studentId;
      delete sanitized.studentPrkey;
      delete sanitized.studentCourse;
      delete sanitized.editedBy;
      delete sanitized.editedByEmail;
      delete sanitized.editedAt;

      return {
        ...sanitized,
        studentName: computedStudentName || "Student",
        studentLevel: liveLevel,
      };
    });

    return res.status(200).json({
      success: true,
      canEditFeedbacks: scope.isSuperAdmin && isFeedbackEditorEmail(scope.callerEmail),
      data: normalized,
    });
  } catch (error) {
    return sendServerError(res, "Failed to fetch faculty feedbacks", error);
  }
};

exports.updateFeedbackForAdmin = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const callerUser = userId
      ? await User.findById(userId).select("email role isActive").lean()
      : null;
    const callerRole = String(callerUser?.role || "").toLowerCase().trim();
    const callerEmail = String(callerUser?.email || "").trim().toLowerCase();

    if (!callerUser || callerUser.isActive === false || callerRole !== "superadmin" || !isFeedbackEditorEmail(callerEmail)) {
      return res.status(403).json({
        success: false,
        message: "Access Denied. You do not have permission to edit student feedbacks.",
      });
    }

    const { id } = req.params;
    const existing = await TeacherFeedback.findById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Feedback record not found",
      });
    }

    const nextSubject = String(req.body.subject || "").trim();
    if (nextSubject.length < 2 || nextSubject.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Topic / Subject must be between 2 and 150 characters.",
      });
    }

    const nextFeedbackText = String(req.body.feedback || "").trim();
    const existingQuestionRatings = Array.isArray(existing.questionRatings)
      ? existing.questionRatings
      : [];

    let nextQuestionRatings = [];
    let nextOverallRating = existing.rating;

    if (existingQuestionRatings.length > 0) {
      const incomingById = new Map();
      (Array.isArray(req.body.questionRatings) ? req.body.questionRatings : []).forEach((qr) => {
        const qId = String(qr?.questionId || "").trim();
        const rVal = Number(qr?.rating);
        if (qId && Number.isFinite(rVal) && rVal >= 1 && rVal <= 5) {
          incomingById.set(qId, Math.round(rVal));
        }
      });

      if (incomingById.size !== existingQuestionRatings.length) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid ratings (1 to 5) for all evaluation questions.",
        });
      }

      nextQuestionRatings = existingQuestionRatings.map((qr) => ({
        questionId: String(qr.questionId),
        questionText: String(qr.questionText),
        rating: incomingById.get(String(qr.questionId)),
      }));

      nextOverallRating = Number(
        (
          nextQuestionRatings.reduce((sum, item) => sum + Number(item.rating), 0) /
          nextQuestionRatings.length
        ).toFixed(1)
      );
    } else {
      const rawRating = Number(req.body.rating);
      if (!Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid rating between 1 and 5.",
        });
      }
      nextOverallRating = Number(rawRating.toFixed(1));
    }

    existing.subject = nextSubject;
    existing.questionRatings = nextQuestionRatings;
    existing.rating = nextOverallRating;
    existing.feedback = nextFeedbackText;
    existing.editedBy = callerUser._id;
    existing.editedByEmail = callerEmail;
    existing.editedAt = new Date();

    await existing.save();

    const populated = await TeacherFeedback.findById(existing._id)
      .populate({
        path: "teacherId",
        select: "name role position profileImage departmentId department",
        populate: { path: "departmentId", select: "name code" },
      })
      .populate({
        path: "studentId",
        select: "firstName lastName currentLevelId currentSubLevelId",
        populate: [
          { path: "currentLevelId", select: "name" },
          { path: "currentSubLevelId", select: "name" },
        ],
      })
      .lean();

    const st = populated?.studentId && typeof populated.studentId === "object" ? populated.studentId : null;
    const computedStudentName = st
      ? `${st.firstName || ""} ${st.lastName || ""}`.trim() || populated.studentName
      : populated?.studentName || existing.studentName;
    const liveLevel =
      st?.currentLevelId?.name && st?.currentSubLevelId?.name
        ? `${st.currentLevelId.name} (${st.currentSubLevelId.name})`
        : st?.currentLevelId?.name || st?.currentSubLevelId?.name || populated?.studentLevel || "";

    const sanitized = { ...(populated || existing.toObject()) };
    delete sanitized.studentId;
    delete sanitized.studentPrkey;
    delete sanitized.studentCourse;
    delete sanitized.editedBy;
    delete sanitized.editedByEmail;
    delete sanitized.editedAt;

    return res.status(200).json({
      success: true,
      message: "Feedback updated successfully",
      data: {
        ...sanitized,
        studentName: computedStudentName || "Student",
        studentLevel: liveLevel,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to update student feedback", error);
  }
};

// ── Department Student Feedback Permission Management ────────────────────────

const GENERAL_DEPT_ID = "__general_leadership__";

const buildDepartmentStudentFilter = async (departmentId) => {
  if (departmentId === GENERAL_DEPT_ID) {
    return { status: { $ne: "Dropped" } };
  }

  if (!mongoose.Types.ObjectId.isValid(departmentId)) {
    return { errorStatus: 400, errorMessage: "Invalid departmentId" };
  }

  const [dept, subDepts] = await Promise.all([
    Department.findById(departmentId).select("name code").lean(),
    SubDepartment.find({ departmentId }).select("_id name").lean(),
  ]);

  if (!dept) {
    return { errorStatus: 404, errorMessage: "Department not found" };
  }

  const orParts = [];
  if (subDepts.length > 0) {
    orParts.push({ subDepartmentId: { $in: subDepts.map((s) => s._id) } });
  }

  const isIteg =
    /iteg/i.test(dept.name || "") ||
    /i-001/i.test(dept.code || "") ||
    subDepts.some((s) => /iteg/i.test(s.name || ""));
  const isUiUx =
    /ui\/?ux/i.test(dept.name || "") ||
    subDepts.some((s) => /ui\/?ux/i.test(s.name || ""));

  if (isIteg) orParts.push({ withITEG: true });
  if (isUiUx) orParts.push({ isUIUX: true });

  if (orParts.length === 0) {
    return { filter: { _id: null } };
  }

  return {
    filter: {
      status: { $ne: "Dropped" },
      $or: orParts,
    },
  };
};

exports.getDepartmentStudentsForFeedback = async (req, res) => {
  try {
    const { departmentId } = req.params;
    const resolved = await buildDepartmentStudentFilter(departmentId);

    if (resolved.errorStatus) {
      return res.status(resolved.errorStatus).json({
        success: false,
        message: resolved.errorMessage,
      });
    }

    const filter = resolved.filter || resolved;
    const students = await Student.find(filter)
      .select(
        "_id firstName lastName course isFTP ftpDomain subDepartmentId currentLevelId currentSubLevelId canGiveFeedback status"
      )
      .populate("subDepartmentId", "name")
      .populate("currentLevelId", "name order")
      .populate("currentSubLevelId", "name order")
      .sort({ firstName: 1, lastName: 1 })
      .lean();

    const selectedCount = students.filter((s) => Boolean(s.canGiveFeedback)).length;

    return res.status(200).json({
      success: true,
      data: students,
      totalCount: students.length,
      selectedCount,
    });
  } catch (error) {
    return sendServerError(res, "Failed to fetch department students", error);
  }
};

exports.updateDepartmentStudentsFeedbackAccess = async (req, res) => {
  try {
    const { departmentId } = req.params;
    const { selectedStudentIds = [] } = req.body;

    const resolved = await buildDepartmentStudentFilter(departmentId);
    if (resolved.errorStatus) {
      return res.status(resolved.errorStatus).json({
        success: false,
        message: resolved.errorMessage,
      });
    }

    const filter = resolved.filter || resolved;
    const deptStudents = await Student.find(filter).select("_id").lean();
    const deptIds = deptStudents.map((s) => String(s._id));

    const selectedSet = new Set(selectedStudentIds.map(String));
    const toEnable = deptIds.filter((id) => selectedSet.has(id));
    const toDisable = deptIds.filter((id) => !selectedSet.has(id));

    await Promise.all([
      toEnable.length > 0
        ? Student.updateMany(
            { _id: { $in: toEnable } },
            { $set: { canGiveFeedback: true } }
          )
        : null,
      toDisable.length > 0
        ? Student.updateMany(
            { _id: { $in: toDisable } },
            { $set: { canGiveFeedback: false } }
          )
        : null,
    ]);

    return res.status(200).json({
      success: true,
      message: `Feedback access updated (${toEnable.length} of ${deptIds.length} students selected)`,
      enabledCount: toEnable.length,
      totalCount: deptIds.length,
    });
  } catch (error) {
    return sendServerError(res, "Failed to update student feedback access", error);
  }
};

exports._slotHelpers = {
  getTodayDateString,
  getCurrentMinutesIST,
  resolveStudentDepartment,
  getDepartmentMergedSlots,
};
