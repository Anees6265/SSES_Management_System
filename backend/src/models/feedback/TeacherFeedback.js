const mongoose = require("mongoose");

const questionRatingSchema = new mongoose.Schema(
  {
    questionId: {
      type: String,
      required: true,
      trim: true,
    },
    questionText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
  },
  { _id: false }
);

const teacherFeedbackSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      default: "",
      trim: true,
    },
    studentPrkey: {
      type: String,
      default: "",
      trim: true,
    },
    studentCourse: {
      type: String,
      default: "",
      trim: true,
    },
    studentLevel: {
      type: String,
      default: "",
      trim: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    teacherName: {
      type: String,
      required: true,
      trim: true,
    },
    teacherRole: {
      type: String,
      default: "",
      trim: true,
    },
    teacherPosition: {
      type: String,
      default: "",
      trim: true,
    },
    teacherDepartment: {
      type: String,
      default: "",
      trim: true,
    },
    teacherDepartmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },
    slotId: {
      type: String,
      enum: ["slot_1", "slot_2", "slot_3"],
      required: true,
    },
    slotTitle: {
      type: String,
      required: true,
      trim: true,
    },
    slotTime: {
      type: String,
      default: "",
      trim: true,
    },
    feedbackDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    subject: {
      type: String,
      default: "",
      trim: true,
      maxlength: 150,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    questionRatings: {
      type: [questionRatingSchema],
      default: [],
    },
    feedback: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 2000,
    },
  },
  { timestamps: true }
);

// Prevent duplicate feedback by the same student in the same slot & date (max 1 feedback per slot per day)
teacherFeedbackSchema.index(
  { studentId: 1, slotId: 1, feedbackDate: 1 },
  { unique: true }
);
teacherFeedbackSchema.index({ teacherId: 1, feedbackDate: -1 });
teacherFeedbackSchema.index({ feedbackDate: -1, createdAt: -1 });

module.exports = mongoose.model("TeacherFeedback", teacherFeedbackSchema);
