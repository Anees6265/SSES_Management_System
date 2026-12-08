const mongoose = require("mongoose");

const feedbackSlotSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 60,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    // Minutes from midnight (0 - 1439)
    lectureStartMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 1439,
    },
    lectureEndMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 1440,
    },
    // Fixed window during which students can submit feedback for this slot
    feedbackStartMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 1439,
    },
    feedbackEndMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 1440,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

feedbackSlotSchema.index({ order: 1, lectureStartMinutes: 1 });
feedbackSlotSchema.index({ isActive: 1, order: 1 });

module.exports = mongoose.model("FeedbackSlot", feedbackSlotSchema);
