const mongoose = require("mongoose");

const slotDetailSchema = new mongoose.Schema(
  {
    subject: { type: String, default: "", trim: true },
    faculty: { type: String, default: "", trim: true },
    rawText: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const scheduleRowSchema = new mongoose.Schema(
  {
    sNo: { type: Number, required: true },
    className: { type: String, default: "", trim: true }, // e.g. "ITEG Lab 1", "F01"
    groupName: { type: String, default: "", trim: true }, // e.g. "ITEG 1A (1st-Year)", "FTP"
    strength: { type: Number, default: 0 },
    slot1: { type: slotDetailSchema, default: () => ({}) },
    slot2: { type: slotDetailSchema, default: () => ({}) },
    slot3: { type: slotDetailSchema, default: () => ({}) },
  },
  { _id: false }
);

const dailyScheduleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      default: "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT, SANDALPUR",
      trim: true,
    },
    subTitle: {
      type: String,
      default: "IT Excellence Group",
      trim: true,
    },
    scheduleDate: {
      type: Date,
      required: true,
      index: true,
    },
    formattedDate: {
      type: String,
      required: true,
      trim: true, // e.g. "19-11-2026"
    },
    dayName: {
      type: String,
      required: true,
      trim: true, // e.g. "Thursday"
    },
    dayNumber: {
      type: String,
      default: "",
      trim: true, // e.g. "Day 68" or "Day 02"
    },
    monthYear: {
      type: String,
      required: true,
      trim: true, // e.g. "November 2026"
    },
    department: {
      type: String,
      default: "ITEG",
      trim: true,
    },
    // Timings for slots & breaks
    slot1Time: {
      type: String,
      default: "10:00 AM to 11:20 AM",
      trim: true,
    },
    break1Time: {
      type: String,
      default: "11:20 AM to 12:00 PM",
      trim: true,
    },
    break1Label: {
      type: String,
      default: "Lunch Break",
      trim: true,
    },
    slot2Time: {
      type: String,
      default: "12:00 PM to 01:30 PM",
      trim: true,
    },
    break2Time: {
      type: String,
      default: "1:30 PM to 1:50 PM",
      trim: true,
    },
    break2Label: {
      type: String,
      default: "Tea break",
      trim: true,
    },
    slot3Time: {
      type: String,
      default: "01:50 PM to 03:30 PM",
      trim: true,
    },
    rows: {
      type: [scheduleRowSchema],
      default: [],
    },
    totalStrength: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "published",
      index: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

// Pre-save hook to calculate totalStrength and ensure rawText is populated
dailyScheduleSchema.pre("save", function (next) {
  if (Array.isArray(this.rows)) {
    this.totalStrength = this.rows.reduce(
      (sum, r) => sum + (Number(r.strength) || 0),
      0
    );

    // Sync rawText if subject or faculty exists but rawText is empty
    this.rows.forEach((r) => {
      ["slot1", "slot2", "slot3"].forEach((slotKey) => {
        const slot = r[slotKey];
        if (slot) {
          if (!slot.rawText && (slot.subject || slot.faculty)) {
            const facultyPart = slot.faculty ? ` (${slot.faculty})` : "";
            slot.rawText = `${slot.subject || ""}${facultyPart}`.trim();
          } else if (slot.rawText && (!slot.subject || !slot.faculty)) {
            // Attempt to parse "Subject (Faculty)"
            const match = slot.rawText.match(/^(.*?)(?:\s*\((.*?)\))?$/);
            if (match) {
              if (!slot.subject && match[1]) slot.subject = match[1].trim();
              if (!slot.faculty && match[2]) slot.faculty = match[2].trim();
            }
          }
        }
      });
    });
  }
  next();
});

module.exports = mongoose.model("DailySchedule", dailyScheduleSchema);
