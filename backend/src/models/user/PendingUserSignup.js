const mongoose = require("mongoose");

const PendingUserSignupSchema = new mongoose.Schema(
  {
    verificationId: { type: String, required: true, unique: true, index: true },
    otpHash: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    mobileNo: { type: String, required: true, trim: true },
    adharCard: { type: String, required: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    payload: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      mobileNo: { type: String, required: true },
      adharCard: { type: String, required: true },
      passwordHash: { type: String, required: true },
      department: { type: String, required: true },
      departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
      position: { type: String, required: true },
      role: { type: String, required: true },
      isActive: { type: Boolean, default: true },
      profileImage: { type: String, default: null },
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    resendCount: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Auto-delete expired pending signups
PendingUserSignupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("PendingUserSignup", PendingUserSignupSchema);
