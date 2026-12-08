const FeedbackQuestion = require("../../models/feedback/FeedbackQuestion");
const TeacherFeedback = require("../../models/feedback/TeacherFeedback");
const Student = require("../../models/student/Student");
const User = require("../../models/user/user");

const DEFAULT_FEEDBACK_QUESTIONS = [
  "Teaching Clarity & Concept Explanation",
  "Doubt Resolution & Interaction",
  "Practical Examples & Real-world Application",
  "Punctuality & Time Management",
  "Overall Session Engagement",
];

const LECTURE_SLOTS = {
  slot_1: { id: "slot_1", title: "Slot 1", time: "10:00 AM to 11:20 AM" },
  slot_2: { id: "slot_2", title: "Slot 2", time: "12:00 PM to 01:30 PM" },
  slot_3: { id: "slot_3", title: "Slot 3", time: "01:50 PM to 03:30 PM" },
};

const getTodayDateString = () => {
  // Format YYYY-MM-DD in IST so late-night/early-morning submissions match Indian campus day
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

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

// ── Questions Management ─────────────────────────────────────────────────────

exports.getQuestions = async (req, res) => {
  try {
    await ensureDefaultQuestionsSeeded();

    const isStudent = String(req.user?.role || "").toLowerCase() === "student";
    const activeOnly = isStudent || String(req.query.activeOnly || "").toLowerCase() === "true";

    const filter = activeOnly ? { isActive: true } : {};
    const questions = await FeedbackQuestion.find(filter)
      .sort({ order: 1, createdAt: 1 })
      .lean();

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

    const lastQuestion = await FeedbackQuestion.findOne().sort({ order: -1 }).select("order").lean();
    const nextOrder = lastQuestion && typeof lastQuestion.order === "number" ? lastQuestion.order + 1 : 0;

    const created = await FeedbackQuestion.create({
      text,
      isActive,
      order: nextOrder,
      createdBy: req.user?.id || null,
      updatedBy: req.user?.id || null,
    });

    return res.status(201).json({
      success: true,
      message: "Feedback question added successfully",
      data: created,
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

    const updated = await FeedbackQuestion.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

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

    const updatedList = await FeedbackQuestion.find().sort({ order: 1, createdAt: 1 }).lean();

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

// ── Student Feedback Endpoints ───────────────────────────────────────────────

exports.submitStudentFeedback = async (req, res) => {
  try {
    const studentId = req.user?.id;
    const { teacherId, slotId, subject = "", questionRatings = [], feedback } = req.body;
    const feedbackDate = req.body.feedbackDate || getTodayDateString();
    const slotInfo = LECTURE_SLOTS[slotId];

    if (!slotInfo) {
      return res.status(400).json({
        success: false,
        message: "Invalid lecture slot selected",
      });
    }

    const [student, teacher] = await Promise.all([
      Student.findById(studentId)
        .select(
          "firstName lastName name prkey studentId course subDepartmentId currentLevelId currentSubLevelId"
        )
        .populate("subDepartmentId", "name")
        .populate("currentLevelId", "name")
        .populate("currentSubLevelId", "name")
        .lean(),
      User.findOne({ _id: teacherId, isActive: true })
        .select("name role position profileImage department departmentId")
        .populate("departmentId", "name code")
        .lean(),
    ]);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student account not found",
      });
    }

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Selected teacher was not found or is inactive",
      });
    }

    const existing = await TeacherFeedback.findOne({
      studentId,
      slotId,
      feedbackDate,
    }).lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `You have already submitted feedback for ${slotInfo.title} on ${feedbackDate}. Only 1 feedback per slot is allowed.`,
      });
    }

    const normalizedQuestionRatings = Array.isArray(questionRatings)
      ? questionRatings.map((qr) => ({
          questionId: String(qr.questionId),
          questionText: String(qr.questionText).trim(),
          rating: Math.min(5, Math.max(1, Number(qr.rating) || 5)),
        }))
      : [];

    const effectiveOverallRating =
      normalizedQuestionRatings.length > 0
        ? Number(
            (
              normalizedQuestionRatings.reduce((sum, qr) => sum + qr.rating, 0) /
              normalizedQuestionRatings.length
            ).toFixed(1)
          )
        : Math.min(5, Math.max(1, Number(req.body.rating) || 5));

    const studentName =
      `${student.firstName || ""} ${student.lastName || ""}`.trim() ||
      student.name ||
      "Student";

    const studentLevel =
      student.currentLevelId?.name && student.currentSubLevelId?.name
        ? `${student.currentLevelId.name} (${student.currentSubLevelId.name})`
        : student.currentLevelId?.name || student.currentSubLevelId?.name || "";

    const created = await TeacherFeedback.create({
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
      subject: String(subject || "").trim(),
      rating: effectiveOverallRating,
      questionRatings: normalizedQuestionRatings,
      feedback: String(feedback || "").trim(),
    });

    const populated = await TeacherFeedback.findById(created._id)
      .populate({
        path: "teacherId",
        select: "name role position profileImage departmentId",
        populate: { path: "departmentId", select: "name code" },
      })
      .lean();

    return res.status(201).json({
      success: true,
      message: `Feedback submitted for ${teacher.name}!`,
      data: populated,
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
    const { slotId, feedbackDate, search } = req.query;

    const filter = { studentId };
    if (slotId && slotId !== "all") {
      filter.slotId = slotId;
    }
    if (feedbackDate === "today") {
      filter.feedbackDate = getTodayDateString();
    } else if (feedbackDate && /^\d{4}-\d{2}-\d{2}$/.test(feedbackDate)) {
      filter.feedbackDate = feedbackDate;
    }

    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [
        { teacherName: regex },
        { subject: regex },
        { slotTitle: regex },
        { feedback: regex },
      ];
    }

    const feedbacks = await TeacherFeedback.find(filter)
      .populate({
        path: "teacherId",
        select: "name role position profileImage departmentId",
        populate: { path: "departmentId", select: "name code" },
      })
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
          "firstName lastName prkey studentId course subDepartmentId currentLevelId currentSubLevelId",
        populate: [
          { path: "subDepartmentId", select: "name" },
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

      return {
        ...fb,
        studentName: computedStudentName || "Student",
        studentPrkey: st?.prkey || st?.studentId || fb.studentPrkey || "",
        studentCourse: st?.course || st?.subDepartmentId?.name || fb.studentCourse || "",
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
