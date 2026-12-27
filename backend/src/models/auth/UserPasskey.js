const mongoose = require("mongoose");

const userPasskeySchema = new mongoose.Schema(
  {
    subjectType: {
      type: String,
      enum: ["User", "Student"],
      required: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: "subjectType",
    },
    credentialId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    publicKey: {
      type: String,
      required: true,
    },
    counter: {
      type: Number,
      required: true,
      default: 0,
    },
    transports: {
      type: [String],
      default: [],
    },
    platform: {
      type: String,
      enum: ["web", "android"],
      required: true,
      default: "web",
    },
    deviceName: {
      type: String,
      default: "Web Browser",
      maxlength: 120,
      trim: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userPasskeySchema.index({ subjectType: 1, subjectId: 1, revokedAt: 1 });
userPasskeySchema.index({ credentialId: 1, platform: 1, revokedAt: 1 });

module.exports = mongoose.model("UserPasskey", userPasskeySchema);
