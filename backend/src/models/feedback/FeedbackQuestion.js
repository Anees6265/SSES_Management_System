const mongoose = require("mongoose");

const feedbackQuestionSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    departments: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Department",
        },
      ],
      default: [],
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

feedbackQuestionSchema.index({ order: 1, createdAt: 1 });
feedbackQuestionSchema.index({ isActive: 1, order: 1 });
feedbackQuestionSchema.index({ isActive: 1, departments: 1, order: 1 });

module.exports = mongoose.model("FeedbackQuestion", feedbackQuestionSchema);
