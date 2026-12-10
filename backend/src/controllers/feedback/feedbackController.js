const mongoose = require("mongoose");
const FeedbackQuestion = require("../../models/feedback/FeedbackQuestion");
const FeedbackSlot = require("../../models/feedback/FeedbackSlot");
const TeacherFeedback = require("../../models/feedback/TeacherFeedback");
const Student = require("../../models/student/Student");
const User = require("../../models/user/user");
const Department = require("../../models/department/Department");
const SubDepartment = require("../../models/department/SubDepartment");

const DEFAULT_FEEDBACK_QUESTIONS = [
  "Teaching Clarity & Concept Explanation",
  "Doubt Resolution & Interaction",
  "Practical Examples & Real-world Application",
  "Punctuality & Time Management",
  "Overall Session Engagement",
];

const DEFAULT_FEEDBACK_SLOTS = [
  {
    key: "slot_1",
    title: "Slot 1",
    lectureStartMinutes: 10 * 60, // 10:00 AM
    lectureEndMinutes: 11 * 60 + 20, // 11:20 AM
    feedbackStartMinutes: 11 * 60 + 20, // 11:20 AM
    feedbackEndMinutes: 12 * 60, // 12:00 PM (next slot starts)
    isActive: true,
    order: 0,
  },
  {
    key: "slot_2",
    title: "Slot 2",
    lectureStartMinutes: 12 * 60, // 12:00 PM
    lectureEndMinutes: 13 * 60 + 30, // 01:30 PM
    feedbackStartMinutes: 13 * 60 + 30, // 01:30 PM
    feedbackEndMinutes: 13 * 60 + 50, // 01:50 PM (next slot starts)
    isActive: true,
    order: 1,
  },
  {
    key: "slot_3",
    title: "Slot 3",
    lectureStartMinutes: 13 * 60 + 50, // 01:50 PM
    lectureEndMinutes: 15 * 60 + 30, // 03:30 PM
    feedbackStartMinutes: 15 * 60 + 30, // 03:30 PM
    feedbackEndMinutes: 16 * 60, // 04:00 PM
    isActive: true,
    order: 2,
  },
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

const ensureDefaultSlotsSeeded = async () => {
  const count = await FeedbackSlot.countDocuments();
  if (count > 0) return;
  await FeedbackSlot.insertMany(DEFAULT_FEEDBACK_SLOTS);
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

const normalizeDeptKey = (val = "") =>
  String(val || "").toLowerCase().replace(/[^a-z0-9]/g, "");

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

const resolveTeacherDepartmentIdSet = async (teacher) => {
  const deptIds = new Set();
  if (!teacher) return deptIds;

  const directId = teacher.departmentId?._id || teacher.departmentId;
  if (directId && mongoose.Types.ObjectId.isValid(String(directId))) {
    deptIds.add(String(directId));
  }

  const uDeptNorm = normalizeDeptKey(teacher.department || teacher.departmentId?.name);
  if (uDeptNorm) {
    const allDepts = await Department.find({ isActive: { $ne: false } })
      .select("_id name code")
      .lean();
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
    );

    if (requestedTeacherIds.length > 0) {
      const teachers = await User.find({ _id: { $in: requestedTeacherIds }, isActive: true })
        .select("department departmentId")
        .populate("departmentId", "name code")
        .lean();
      if (teachers.length > 0) {
        const teacherDeptSets = await Promise.all(
          teachers.map((t) => resolveTeacherDepartmentIdSet(t))
        );
        questions = questions.filter((q) =>
          teacherDeptSets.some((deptIdSet) => doesQuestionApplyToDeptIds(q, deptIdSet))
        );
      }
    } else if (departmentId && mongoose.Types.ObjectId.isValid(String(departmentId))) {
      const targetDeptSet = new Set([String(departmentId)]);
      questions = questions.filter((q) => doesQuestionApplyToDeptIds(q, targetDeptSet));
    }

    return res.status(200).json({
      success: true,
      data: questions,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch feedback questions",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to add feedback question",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to update feedback question",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to delete feedback question",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to reorder feedback questions",
      error: error.message,
    });
  }
};

// ── Slots Management ─────────────────────────────────────────────────────────

exports.getSlots = async (req, res) => {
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

    await ensureDefaultSlotsSeeded();

    const activeOnly = isStudent || String(req.query.activeOnly || "").toLowerCase() === "true";
    const filter = activeOnly ? { isActive: true } : {};

    const slots = await FeedbackSlot.find(filter)
      .sort({ order: 1, lectureStartMinutes: 1, createdAt: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: slots.map(decorateSlot),
      serverCurrentMinutes: getCurrentMinutesIST(),
      serverTodayDate: getTodayDateString(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch feedback slots",
      error: error.message,
    });
  }
};

exports.createSlot = async (req, res) => {
  try {
    await ensureDefaultSlotsSeeded();

    const title = String(req.body.title || "").trim();
    const lectureStartMinutes = Number(req.body.lectureStartMinutes);
    const lectureEndMinutes = Number(req.body.lectureEndMinutes);
    const feedbackStartMinutes = Number(req.body.feedbackStartMinutes);
    const feedbackEndMinutes = Number(req.body.feedbackEndMinutes);
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;

    const lastSlot = await FeedbackSlot.findOne().sort({ order: -1 }).select("order").lean();
    const nextOrder = lastSlot && typeof lastSlot.order === "number" ? lastSlot.order + 1 : 0;
    const key = `slot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

    const created = await FeedbackSlot.create({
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
    return res.status(500).json({
      success: false,
      message: "Failed to create feedback slot",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to update feedback slot",
      error: error.message,
    });
  }
};

exports.deleteSlot = async (req, res) => {
  try {
    const { id } = req.params;
    const totalCount = await FeedbackSlot.countDocuments();
    if (totalCount <= 1) {
      return res.status(400).json({
        success: false,
        message: "At least 1 lecture slot must remain configured",
      });
    }

    const deleted = await FeedbackSlot.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Feedback slot not found",
      });
    }

    const remaining = await FeedbackSlot.find()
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
    return res.status(500).json({
      success: false,
      message: "Failed to delete feedback slot",
      error: error.message,
    });
  }
};

exports.reorderSlots = async (req, res) => {
  try {
    const { orderedIds } = req.body;
    if (Array.isArray(orderedIds) && orderedIds.length > 0) {
      await FeedbackSlot.bulkWrite(
        orderedIds.map((id, index) => ({
          updateOne: {
            filter: { _id: id },
            update: { $set: { order: index, updatedBy: req.user?.id || null } },
          },
        }))
      );
    }

    const updated = await FeedbackSlot.find()
      .sort({ order: 1, lectureStartMinutes: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      message: "Slot order updated",
      data: updated.map(decorateSlot),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to reorder feedback slots",
      error: error.message,
    });
  }
};

// ── Student Feedback Endpoints ───────────────────────────────────────────────

exports.submitStudentFeedback = async (req, res) => {
  try {
    await ensureDefaultSlotsSeeded();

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

    if (requestedTeacherIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one teacher.",
      });
    }

    // Always derive feedbackDate on the server (IST) so clients cannot spoof dates
    const feedbackDate = getTodayDateString();

    const slotDoc = await FeedbackSlot.findOne({ key: slotId, isActive: true }).lean();
    if (!slotDoc) {
      return res.status(400).json({
        success: false,
        message: "Selected lecture slot is invalid or currently disabled",
      });
    }

    const slotInfo = decorateSlot(slotDoc);
    const currentMinutes = getCurrentMinutesIST();

    if (
      currentMinutes < slotDoc.feedbackStartMinutes ||
      currentMinutes > slotDoc.feedbackEndMinutes
    ) {
      return res.status(403).json({
        success: false,
        message: `Feedback for ${slotDoc.title} is only open between ${slotInfo.feedbackStartLabel} and ${slotInfo.feedbackEndLabel}.`,
      });
    }

    const [student, teachers, activeQuestions] = await Promise.all([
      Student.findById(studentId)
        .select(
          "firstName lastName name prkey studentId course subDepartmentId currentLevelId currentSubLevelId canGiveFeedback status"
        )
        .populate("subDepartmentId", "name")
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

    const docsToCreate = [];
    for (const teacher of orderedTeachers) {
      const teacherDeptIdSet = await resolveTeacherDepartmentIdSet(teacher);
      const applicableQuestions = activeQuestions.filter((q) =>
        doesQuestionApplyToDeptIds(q, teacherDeptIdSet)
      );

      const activeQuestionMap = new Map(
        applicableQuestions.map((q) => [String(q._id), String(q.text || "").trim()])
      );

      const questionRatingsById = new Map();
      if (Array.isArray(questionRatings)) {
        questionRatings.forEach((qr) => {
          const qIdStr = String(qr?.questionId || "");
          const numRating = Number(qr?.rating);
          if (
            activeQuestionMap.has(qIdStr) &&
            Number.isFinite(numRating) &&
            numRating >= 1 &&
            numRating <= 5
          ) {
            questionRatingsById.set(qIdStr, {
              questionId: qIdStr,
              questionText: activeQuestionMap.get(qIdStr),
              rating: Math.round(numRating),
            });
          }
        });
      }

      const normalizedQuestionRatings = Array.from(questionRatingsById.values());

      if (applicableQuestions.length > 0) {
        if (normalizedQuestionRatings.length !== applicableQuestions.length) {
          return res.status(400).json({
            success: false,
            message: "Please select a rating (1 to 5) for all evaluation questions.",
          });
        }
      } else {
        const numSessionRating = Number(req.body.rating);
        if (!Number.isFinite(numSessionRating) || numSessionRating < 1 || numSessionRating > 5) {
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
          : Number(Number(req.body.rating).toFixed(1));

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
    return res.status(500).json({
      success: false,
      message: "Failed to submit feedback",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to fetch your feedbacks",
      error: error.message,
    });
  }
};

// ── SuperAdmin Feedback Endpoints ────────────────────────────────────────────

exports.getAllFeedbacksForAdmin = async (req, res) => {
  try {
    const { teacherId, slotId, feedbackDate } = req.query;

    const filter = {};
    if (teacherId) filter.teacherId = teacherId;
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

      return {
        ...sanitized,
        studentName: computedStudentName || "Student",
        studentLevel: liveLevel,
      };
    });

    return res.status(200).json({
      success: true,
      data: normalized,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch faculty feedbacks",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to fetch department students",
      error: error.message,
    });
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
    return res.status(500).json({
      success: false,
      message: "Failed to update student feedback access",
      error: error.message,
    });
  }
};
