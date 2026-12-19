const mongoose = require("mongoose");

const feedbackReminderLogSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    slotId: {
      type: String,
      required: true,
      trim: true,
    },
    slotTitle: {
      type: String,
      default: "",
      trim: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },
    reminderDate: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      default: "",
      trim: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

feedbackReminderLogSchema.index(
  { studentId: 1, slotId: 1, reminderDate: 1 },
  { unique: true }
);
feedbackReminderLogSchema.index({ reminderDate: 1 });

module.exports = mongoose.model("FeedbackReminderLog", feedbackReminderLogSchema);
