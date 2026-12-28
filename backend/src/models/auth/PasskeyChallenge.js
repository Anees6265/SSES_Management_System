const mongoose = require("mongoose");

const passkeyChallengeSchema = new mongoose.Schema(
  {
    challenge: {
      type: String,
      required: true,
      unique: true,
    },
    subjectType: {
      type: String,
      enum: ["User", "Student"],
      default: null,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    flow: {
      type: String,
      enum: ["web_register", "web_login"],
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

passkeyChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passkeyChallengeSchema.index({ challenge: 1, flow: 1 });

module.exports = mongoose.model("PasskeyChallenge", passkeyChallengeSchema);
