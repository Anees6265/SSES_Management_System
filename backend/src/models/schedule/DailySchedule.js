const mongoose = require("mongoose");

const slotDetailSchema = new mongoose.Schema(
  {
    subject: { type: String, default: "", trim: true },
    faculty: { type: String, default: "", trim: true },
    rawText: { type: String, default: "", trim: true },
    rowSpan: { type: Number, default: 1 },
    colSpan: { type: Number, default: 1 },
  },
  { _id: false }
);

const slotConfigSchema = new mongoose.Schema(
  {
    id: { type: String, required: true }, // e.g. "slot_1", "break_1", "slot_2", "break_2", "slot_3", "slot_4"
    type: { type: String, enum: ["lecture", "break"], default: "lecture" }, // "lecture" (class-specific) or "break" (merged)
    title: { type: String, default: "", trim: true }, // e.g. "Slot 1", "Lunch Break", "Tea break", "Slot 4"
    time: { type: String, default: "", trim: true }, // e.g. "10:00 AM to 11:20 AM"
    isMerged: { type: Boolean, default: false }, // If true, this slot is merged across all rows (e.g. Activity / Seminar)
    mergedText: { type: String, default: "", trim: true }, // Common text across merged rows
  },
  { _id: false }
);

const levelBreakdownSchema = new mongoose.Schema(
  {
    label: { type: String, default: "", trim: true }, // e.g. "1A-59", "1B-52", "FTP- 06"
    strength: { type: Number, default: 0 },
  },
  { _id: false }
);

const scheduleRowSchema = new mongoose.Schema(
  {
    sNo: { type: Number, required: true },
    className: { type: String, default: "", trim: true }, // e.g. "ITEG Lab 1", "F01", "BEG -1"
    groupName: { type: String, default: "", trim: true }, // e.g. "ITEG 1A (1st-Year)", "FTP"
    netStrengthText: { type: String, default: "", trim: true }, // e.g. "(BT-45/ Micro-10)=55" for BEG
    levelBreakdown: { type: [levelBreakdownSchema], default: [] }, // e.g. [{ label: "1A-59", strength: 59 }, { label: "1B-52", strength: 52 }]
    strength: { type: Number, default: 0 },
    slot1: { type: slotDetailSchema, default: () => ({}) },
    slot2: { type: slotDetailSchema, default: () => ({}) },
    slot3: { type: slotDetailSchema, default: () => ({}) },
    // Dynamic slots mapping: { [slotId]: { subject, faculty, rawText, rowSpan, colSpan } }
    slots: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  { _id: false, strict: false }
);

const megColumnSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    classGroup: { type: String, default: "", trim: true }, // e.g. "MEG -1", "MEG-2", "MEG-3"
    detailLabel: { type: String, default: "", trim: true }, // e.g. "BBA-1", "BBA-2", "B.Com"
    strength: { type: Number, default: 0 },
    level: { type: String, default: "", trim: true }, // e.g. "1A", "1A, 1B, 1C"
  },
  { _id: false }
);

const btechColumnSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    yearLabel: { type: String, default: "", trim: true }, // e.g. "FIRST YEAR", "SECOND YEAR"
    dayLabel: { type: String, default: "", trim: true }, // e.g. "Day: 63", "Day: 53"
    branchName: { type: String, default: "", trim: true }, // e.g. "CSE/IT", "AI/ML", "CSE"
    classroom: { type: String, default: "", trim: true }, // e.g. "SF-07", "SF-06", "SF-05", "UI/UX"
    themeColor: { type: String, default: "blue", trim: true }, // "blue" | "purple" | "green" | "pink" | "amber"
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
    academicSession: {
      type: String,
      default: "2026-27",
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
      trim: true, // e.g. "Day 68" or "Day- 83"
    },
    monthYear: {
      type: String,
      required: true,
      trim: true, // e.g. "November 2026"
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
      index: true,
    },
    department: {
      type: String,
      default: "ITEG",
      trim: true,
      index: true,
    },
    templateType: {
      type: String,
      enum: ["ITEG", "MEG", "BEG", "BTECH"],
      default: "ITEG",
      index: true,
    },
    // Dynamic Slots & Breaks configuration
    slotsConfig: {
      type: [slotConfigSchema],
      default: () => [
        { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:20 AM" },
        { id: "break_1", type: "break", title: "Lunch Break", time: "11:20 AM to 12:00 PM" },
        { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:00 PM to 01:30 PM" },
        { id: "break_2", type: "break", title: "Tea break", time: "1:30 PM to 1:50 PM" },
        { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:50 PM to 03:30 PM" },
      ],
    },
    // Legacy timings for slots & breaks for backwards compatibility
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
    // Used by ITEG and BEG (row-oriented templates)
    rows: {
      type: [scheduleRowSchema],
      default: [],
    },
    // Used by MEG (column-by-class/course template)
    megColumns: {
      type: [megColumnSchema],
      default: [],
    },
    megCells: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    // Used by B.Tech (time-on-Y, year+branch-on-X template)
    btechColumns: {
      type: [btechColumnSchema],
      default: [],
    },
    btechCells: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    totalStrength: {
      type: Number,
      default: 0,
    },
    footerNotes: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "published",
      index: true,
    },
    isExportPending: {
      type: Boolean,
      default: false,
    },
    exportedAt: {
      type: Date,
      default: null,
    },
    lastExportType: {
      type: String,
      enum: ["", "download", "copy"],
      default: "",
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

dailyScheduleSchema.index({ createdAt: -1, scheduleDate: -1 });
dailyScheduleSchema.index({ departmentId: 1, scheduleDate: -1 });
dailyScheduleSchema.index({ department: 1, scheduleDate: -1 });
dailyScheduleSchema.index({ templateType: 1, scheduleDate: -1 });

// Infer templateType if not explicitly provided
const inferTemplateType = (deptStr = "", explicitType = "") => {
  if (["MEG", "BEG", "BTECH"].includes(explicitType)) return explicitType;
  const upper = String(deptStr || "").toUpperCase();
  if (
    upper.includes("BTECH") ||
    upper.includes("B.TECH") ||
    upper.includes("SSEC") ||
    upper.includes("ENGINEERING") ||
    upper.includes("RGPV")
  ) {
    return "BTECH";
  }
  if (
    upper.includes("MEG") ||
    upper.includes("MANAGEMENT") ||
    upper.includes("COMMERCE") ||
    upper.includes("BBA") ||
    upper.includes("B.COM") ||
    upper.includes("BCOM")
  ) {
    return "MEG";
  }
  if (
    upper.includes("BEG") ||
    upper.includes("BIO") ||
    upper.includes("MICRO") ||
    upper.includes("SCIENCE") ||
    upper.includes("BSC")
  ) {
    return "BEG";
  }
  if (explicitType === "ITEG") return "ITEG";
  return "ITEG";
};

// Pre-save hook to calculate totalStrength and ensure rawText and legacy fields are synced
dailyScheduleSchema.pre("save", function (next) {
  this.templateType = inferTemplateType(this.department, this.templateType);

  const parseSlot = (slot) => {
    if (!slot || typeof slot !== "object") return;
    if (!slot.rawText && (slot.subject || slot.faculty)) {
      const facultyPart = slot.faculty ? ` (${slot.faculty})` : "";
      slot.rawText = `${slot.subject || ""}${facultyPart}`.trim();
    } else if (slot.rawText && (!slot.subject || !slot.faculty)) {
      const match = slot.rawText.match(/^(.*?)(?:\s*\((.*?)\))?$/);
      if (match) {
        if (!slot.subject && match[1]) slot.subject = match[1].trim();
        if (!slot.faculty && match[2]) slot.faculty = match[2].trim();
      }
    }
  };

  if (this.templateType === "MEG" && Array.isArray(this.megColumns) && this.megColumns.length > 0) {
    this.totalStrength = this.megColumns.reduce(
      (sum, c) => sum + (Number(c.strength) || 0),
      0
    );
  } else if (Array.isArray(this.rows)) {
    this.totalStrength = this.rows.reduce(
      (sum, r) => sum + (Number(r.strength) || 0),
      0
    );
  }

  if (Array.isArray(this.rows)) {
    // Sync legacy slot1, slot2, slot3 and dynamic slots
    this.rows.forEach((r) => {
      ["slot1", "slot2", "slot3"].forEach((slotKey) => {
        parseSlot(r[slotKey]);
      });

      if (r.slots && typeof r.slots === "object") {
        Object.keys(r.slots).forEach((key) => {
          parseSlot(r.slots[key]);
        });
      }
    });
  }

  // Sync legacy timings and merged slot texts from slotsConfig if present
  if (Array.isArray(this.slotsConfig) && this.slotsConfig.length > 0) {
    const lectureSlots = this.slotsConfig.filter((s) => s.type === "lecture");
    const breakSlots = this.slotsConfig.filter((s) => s.type === "break");

    let breakIdx = 0;
    this.slotsConfig.forEach((s) => {
      if (s.type === "break") {
        breakIdx++;
        if (!s.title || !s.title.trim()) {
          s.title =
            breakIdx === 1
              ? this.break1Label || "Lunch Break"
              : this.break2Label || "Tea break";
        }
      }
    });

    if (lectureSlots[0]) this.slot1Time = lectureSlots[0].time;
    if (lectureSlots[1]) this.slot2Time = lectureSlots[1].time;
    if (lectureSlots[2]) this.slot3Time = lectureSlots[2].time;

    if (breakSlots[0]) {
      this.break1Time = breakSlots[0].time;
      this.break1Label = breakSlots[0].title || "Lunch Break";
    }
    if (breakSlots[1]) {
      this.break2Time = breakSlots[1].time;
      this.break2Label = breakSlots[1].title || "Tea break";
    }

    if (Array.isArray(this.rows)) {
      this.slotsConfig.forEach((slot) => {
        if (slot.isMerged && slot.mergedText) {
          this.rows.forEach((r) => {
            if (!r.slots) r.slots = {};
            if (!r.slots[slot.id] || !r.slots[slot.id].rawText) {
              r.slots[slot.id] = { rawText: slot.mergedText };
              parseSlot(r.slots[slot.id]);
            }
          });
        }
      });
    }
  }

  next();
});

module.exports = mongoose.model("DailySchedule", dailyScheduleSchema);
