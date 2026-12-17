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
      required: true,
      trim: true,
      maxlength: 60,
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
      required: true,
      trim: true,
      minlength: 2,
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
      default: "",
      trim: true,
      maxlength: 2000,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    editedByEmail: {
      type: String,
      default: "",
      trim: true,
    },
    editedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate feedback by the same student for the same teacher in the same slot & date
teacherFeedbackSchema.index(
  { studentId: 1, teacherId: 1, slotId: 1, feedbackDate: 1 },
  { unique: true }
);
teacherFeedbackSchema.index({ teacherId: 1, feedbackDate: -1 });
teacherFeedbackSchema.index({ feedbackDate: -1, createdAt: -1 });

module.exports = mongoose.model("TeacherFeedback", teacherFeedbackSchema);
