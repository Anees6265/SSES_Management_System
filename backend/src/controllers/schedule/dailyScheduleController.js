const mongoose = require("mongoose");
const DailySchedule = require("../../models/schedule/DailySchedule");
const Department = require("../../models/department/Department");
const User = require("../../models/user/user");
const { logActivity } = require("../../services/activityLoggerService");
const { escapeRegex } = require("../../utils/securityHelpers");

const GLOBAL_ROLES = ["superadmin", "admin"];

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const stripDangerousKeys = (value, depth = 0) => {
  if (depth > 10 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  if (typeof value === "object") {
    if (value instanceof Date || value instanceof mongoose.Types.ObjectId) return value;
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(k) || k.startsWith("$")) continue;
      clean[k] = stripDangerousKeys(v, depth + 1);
    }
    return clean;
  }
  return value;
};

const sendScheduleServerError = (res, fallbackMessage, error) => {
  console.error(fallbackMessage, error?.message || error);
  return res.status(500).json({
    success: false,
    message:
      process.env.NODE_ENV === "development" && error?.message
        ? error.message
        : fallbackMessage,
  });
};

const normalizeRole = (role) => {
  const cleaned = String(role || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  return cleaned === "cordinator" ? "coordinator" : cleaned;
};

const inferTemplateType = (input = "", reportTemplateType = "", allowedCourses = []) => {
  // Specific non-default reportConfig template types take priority
  if (reportTemplateType === "MEG_WEIGHTED") return "MEG";
  if (reportTemplateType === "BEG_CUTOFF") return "BEG";
  if (reportTemplateType === "BTECH_STAGE") return "BTECH";

  const coursesStr = Array.isArray(allowedCourses)
    ? allowedCourses
        .map((c) => (typeof c === "string" ? c : c?.courseName || c?.name || ""))
        .join(" ")
    : "";
  const upper = `${String(input || "")} ${coursesStr}`.toUpperCase().trim();

  if (["ITEG", "MEG", "BEG", "BTECH"].includes(String(input || "").toUpperCase().trim())) {
    return String(input).toUpperCase().trim();
  }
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
    upper.includes("BCOM") ||
    upper.includes("MBA")
  ) {
    return "MEG";
  }
  if (
    upper.includes("BEG") ||
    upper.includes("BIO") ||
    upper.includes("MICRO") ||
    upper.includes("SCIENCE") ||
    upper.includes("BSC") ||
    upper.includes("B.SC")
  ) {
    return "BEG";
  }
  return "ITEG";
};

const getShortDeptName = (templateType, deptDoc) => {
  if (templateType === "MEG") return "MEG";
  if (templateType === "BEG") return "BEG";
  if (templateType === "BTECH") return "B.Tech";
  if (templateType === "ITEG") return "ITEG";
  return deptDoc?.name || "ITEG";
};

const buildLegacyRegexForTemplate = (templateType, deptName = "") => {
  if (templateType === "MEG") return /(MEG|Management|Commerce|BBA|B\.?Com)/i;
  if (templateType === "BEG") return /(BEG|Bio|Science|Micro)/i;
  if (templateType === "BTECH") return /(B\.?Tech|SSEC|Engineering)/i;
  if (templateType === "ITEG") return /^(ITEG|IT)/i;
  return deptName ? new RegExp(escapeRegex(deptName), "i") : null;
};

/**
 * Department-specific official templates matching institute designs
 */
const DEPARTMENT_TEMPLATES = {
  ITEG: {
    templateType: "ITEG",
    department: "ITEG",
    title: "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT, SANDALPUR",
    subTitle: "IT Excellence Group",
    academicSession: "2026-27",
    dayNumber: "Day 68",
    footerNotes: "",
    slotsConfig: [
      { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:20 AM" },
      { id: "break_1", type: "break", title: "Lunch Break", time: "11:20 AM to 12:00 PM" },
      { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:00 PM to 01:30 PM" },
      { id: "break_2", type: "break", title: "Tea break", time: "1:30 PM to 1:50 PM" },
      { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:50 PM to 03:30 PM" },
    ],
    rows: [
      {
        sNo: 1,
        className: "ITEG Lab 1",
        groupName: "ITEG 1A (1st-Year)",
        strength: 74,
        slot1: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir )" },
        slot2: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am )" },
        slot3: { subject: "Practice", faculty: "Saheer Sir", rawText: "Practice (Saheer Sir)" },
      },
      {
        sNo: 2,
        className: "F01",
        groupName: "FTP",
        strength: 20,
        slot1: { subject: "DSA", faculty: "Shivalika Ma'am", rawText: "DSA (Shivalika Ma'am)" },
        slot2: { subject: "Doubt Solving", faculty: "Shivalika Ma'am", rawText: "Doubt Solving (Shivalika Ma'am)" },
        slot3: { subject: "Practice", faculty: "Anirudh Sir", rawText: "Practice (Anirudh Sir)" },
      },
      {
        sNo: 3,
        className: "F02",
        groupName: "ITEG 1C - 2B",
        strength: 40,
        slot1: { subject: "Apti. & Reasoning", faculty: "Anees Sir", rawText: "Apti. & Reasoning (Anees Sir)" },
        slot2: { subject: "LinkedIn Check", faculty: "Anees Sir", rawText: "LinkedIn Check (Anees Sir)" },
        slot3: { subject: "Practice", faculty: "Himanshu Sir", rawText: "Practice (Himanshu Sir)" },
      },
      {
        sNo: 4,
        className: "F03",
        groupName: "ITEG 1A (1st-Year)",
        strength: 50,
        slot1: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am)" },
        slot2: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir)" },
        slot3: { subject: "Practice", faculty: "Tanushree Ma'am", rawText: "Practice (Tanushree Ma'am)" },
      },
      {
        sNo: 5,
        className: "F04",
        groupName: "ITEG 1B",
        strength: 43,
        slot1: { subject: "Apti. & Reasoning", faculty: "Himanshu Sir", rawText: "Apti. & Reasoning (Himanshu Sir)" },
        slot2: { subject: "LinkedIn Check", faculty: "Himanshu Sir", rawText: "LinkedIn Check (Himanshu Sir)" },
        slot3: { subject: "Practice", faculty: "Yogendra Sir", rawText: "Practice (Yogendra Sir)" },
      },
      {
        sNo: 6,
        className: "F05",
        groupName: "ITEG 2A",
        strength: 50,
        slot1: { subject: "Number System", faculty: "Anirudh Sir", rawText: "Number System (Anirudh Sir )" },
        slot2: { subject: "Task Checking", faculty: "Anirudh Sir", rawText: "Task Checking (Anirudh Sir)" },
        slot3: { subject: "Practice", faculty: "Shivalika Ma'am", rawText: "Practice (Shivalika Ma'am)" },
      },
      {
        sNo: 7,
        className: "English Lab",
        groupName: "UIUX",
        strength: 20,
        slot1: { subject: "Practice", faculty: "Sanjana Ma'am", rawText: "Practice (Sanjana Ma'am)" },
        slot2: { subject: "Practice", faculty: "", rawText: "Practice" },
        slot3: { subject: "Practice", faculty: "", rawText: "Practice" },
      },
    ],
    presets: [
      {
        id: "standard",
        name: "3 Slots (Standard 10:00 - 03:30)",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:20 AM" },
          { id: "break_1", type: "break", title: "Lunch Break", time: "11:20 AM to 12:00 PM" },
          { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:00 PM to 01:30 PM" },
          { id: "break_2", type: "break", title: "Tea break", time: "1:30 PM to 1:50 PM" },
          { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:50 PM to 03:30 PM" },
        ],
      },
      {
        id: "extended",
        name: "3 Slots (Extended 10:00 - 04:00)",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:40 AM" },
          { id: "break_1", type: "break", title: "Lunch Break", time: "11:40 AM to 12:20 PM" },
          { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:20 PM to 02:00 PM" },
          { id: "break_2", type: "break", title: "Tea break", time: "2:00 PM to 2:15 PM" },
          { id: "slot_3", type: "lecture", title: "Slot 3", time: "02:15 PM to 04:00 PM" },
        ],
      },
    ],
    commonSubjects: [
      "Tuple", "DSA", "Apti. & Reasoning", "Types of Tags", "Number System",
      "Practice", "Doubt Solving", "Task Checking", "LinkedIn Check",
      "Web Development", "Python Programming", "Java Fullstack", "MERN Stack", "Database / SQL",
    ],
    commonRooms: ["ITEG Lab 1", "ITEG Lab 2", "F01", "F02", "F03", "F04", "F05", "English Lab", "Seminar Hall"],
    commonGroups: ["ITEG 1A (1st-Year)", "ITEG 1B", "ITEG 1C - 2B", "ITEG 2A", "ITEG 2B", "FTP", "UIUX"],
  },

  MEG: {
    templateType: "MEG",
    department: "MEG",
    title: "Sant Singaji Institute of Science and Management",
    subTitle: "Management Excellence Group (MEG)",
    academicSession: "2026-27",
    dayNumber: "Day- 83",
    footerNotes: "Kalyani Madam - FTP\nRinki Madam 2ndSlot FTP... Pragya Madam (Co-ordinating with guest)",
    slotsConfig: [
      { id: "slot_1", type: "lecture", title: "SLOT -1", time: "10:00-11:20" },
      { id: "break_1", type: "break", title: "LUNCH BREAK", time: "11:20 AM - 12:00 PM" },
      { id: "slot_2", type: "lecture", title: "SLOT-2", time: "12:00-01:30" },
      { id: "break_2", type: "break", title: "TEA BREAK", time: "1:30 PM - 1:50 PM" },
      { id: "slot_3", type: "lecture", title: "SLOT - 3", time: "01:50-3:30" },
    ],
    megColumns: [
      { id: "col_1", classGroup: "MEG -1", detailLabel: "BBA-1", strength: 60, level: "1A" },
      { id: "col_2", classGroup: "MEG -1", detailLabel: "BBA-2", strength: 60, level: "1A" },
      { id: "col_3", classGroup: "MEG -1", detailLabel: "B.Com", strength: 45, level: "1A" },
      { id: "col_4", classGroup: "MEG-2", detailLabel: "BBA", strength: 117, level: "1A, 1B, 1C" },
      { id: "col_5", classGroup: "MEG-2", detailLabel: "B.Com", strength: 57, level: "1A, 1B, 1C" },
      { id: "col_6", classGroup: "MEG-3", detailLabel: "BBA", strength: 97, level: "1A, 1B, 1C" },
      { id: "col_7", classGroup: "MEG-3", detailLabel: "B.Com", strength: 25, level: "1A, 1B, 1C" },
    ],
    megCells: {
      slot_1: {
        col_1: { rawText: "Retail Management (Priyanshi Madam)", colSpan: 2 },
        col_3: { rawText: "Cost A/c (Poonam Madam)", colSpan: 1 },
        col_4: { rawText: "Financial management (Dinsha madam)", colSpan: 1 },
        col_5: { rawText: "Investment Management (Sameer sir)", colSpan: 1 },
        col_6: { rawText: "Interview Prep. (Asif sir)", colSpan: 2 },
      },
      slot_2: {
        col_1: { rawText: "PPOM (Sameer Sir)", colSpan: 2 },
        col_3: { rawText: "Financial Accounting (Dinsha Madam)", colSpan: 1 },
        col_4: { rawText: "Book Review (Kalyani Madam)", colSpan: 1 },
        col_5: { rawText: "Corporate Law (Poonam Madam)", colSpan: 1 },
        col_6: { rawText: "Retail (Priyanshi madam)", colSpan: 2 },
      },
      slot_3: {
        col_1: { rawText: "CS (Asif sir)", colSpan: 2 },
        col_3: { rawText: "Retail Management (Priyanshi Madam)", colSpan: 1 },
        col_4: { rawText: "Business enviroment (Sameer sir)", colSpan: 1 },
        col_5: { rawText: "Corporate A/C (Dinsha Madam)", colSpan: 1 },
        col_6: { rawText: "Aptitude & Reasoning (Poonam Madam)", colSpan: 2 },
      },
    },
    rows: [],
    presets: [
      {
        id: "meg_standard",
        name: "MEG 3 Slots (10:00 - 3:30)",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "SLOT -1", time: "10:00-11:20" },
          { id: "break_1", type: "break", title: "LUNCH BREAK", time: "11:20 AM - 12:00 PM" },
          { id: "slot_2", type: "lecture", title: "SLOT-2", time: "12:00-01:30" },
          { id: "break_2", type: "break", title: "TEA BREAK", time: "1:30 PM - 1:50 PM" },
          { id: "slot_3", type: "lecture", title: "SLOT - 3", time: "01:50-3:30" },
        ],
      },
    ],
    commonSubjects: [
      "Retail Management", "Cost A/c", "Financial management", "Investment Management",
      "Interview Prep.", "PPOM", "Financial Accounting", "Book Review",
      "Corporate Law", "Retail", "CS", "Business enviroment", "Corporate A/C", "Aptitude & Reasoning",
    ],
    commonRooms: ["MEG -1", "MEG-2", "MEG-3"],
    commonGroups: ["BBA-1", "BBA-2", "BBA", "B.Com"],
  },

  BEG: {
    templateType: "BEG",
    department: "BEG",
    title: "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT",
    subTitle: "Bio Excellence Group (BEG)",
    academicSession: "2026-27",
    dayNumber: "DAY- 82",
    footerNotes: "Spare Faculty - None",
    slotsConfig: [
      { id: "slot_1", type: "lecture", title: "SLOT-1", time: "10:00 AM TO 11:20 AM" },
      { id: "break_1", type: "break", title: "LUNCH BREAK", time: "11:20 TO 12PM" },
      { id: "slot_2", type: "lecture", title: "SLOT-2", time: "12 PM TO 01:30 PM" },
      { id: "break_2", type: "break", title: "TEA BREAK", time: "01:30 TO 1:50PM" },
      { id: "slot_3", type: "lecture", title: "SLOT-3", time: "1:50 PM TO 03:30 PM" },
    ],
    rows: [
      {
        sNo: 1,
        className: "BEG -1",
        netStrengthText: "(BT-45/ Micro-10)=55",
        strength: 55,
        levelBreakdown: [
          { label: "1A-59", strength: 59 },
          { label: "1B-52", strength: 52 },
        ],
        slots: {
          slot_1: { rawText: "Anil Sir- Biotech" },
          slot_2: { rawText: "RD Sir - Computer" },
          slot_3: { rawText: "Poorvi Ma'am - chemistry" },
        },
      },
      {
        sNo: 2,
        className: "BEG-2",
        netStrengthText: "BT-41/Micro-15=58",
        strength: 58,
        levelBreakdown: [
          { label: "1C-15", strength: 15 },
          { label: "2A-26", strength: 26 },
        ],
        slots: {
          slot_1: { rawText: "Rama ma'am-Micro" },
          slot_2: { rawText: "Poorvi Ma'am - chemistry" },
          slot_3: { rawText: "Anil Sir- Biotech" },
        },
      },
      {
        sNo: 3,
        className: "BEG-3",
        netStrengthText: "BT-40/Micro-09=42",
        strength: 42,
        levelBreakdown: [
          { label: "2B-03", strength: 3 },
          { label: "FTP- 06", strength: 6 },
        ],
        slots: {
          slot_1: { rawText: "Poorvi Ma'am - chemistry" },
          slot_2: { rawText: "Anil Sir- Biotech" },
          slot_3: { rawText: "Rama ma'am-Micro" },
        },
      },
    ],
    presets: [
      {
        id: "beg_standard",
        name: "BEG 3 Slots (10:00 AM - 03:30 PM)",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "SLOT-1", time: "10:00 AM TO 11:20 AM" },
          { id: "break_1", type: "break", title: "LUNCH BREAK", time: "11:20 TO 12PM" },
          { id: "slot_2", type: "lecture", title: "SLOT-2", time: "12 PM TO 01:30 PM" },
          { id: "break_2", type: "break", title: "TEA BREAK", time: "01:30 TO 1:50PM" },
          { id: "slot_3", type: "lecture", title: "SLOT-3", time: "1:50 PM TO 03:30 PM" },
        ],
      },
    ],
    commonSubjects: ["Biotech", "Micro", "Chemistry", "Computer", "Botany", "Zoology", "Lab Practical"],
    commonRooms: ["BEG -1", "BEG-2", "BEG-3", "Biotech Lab", "Microbiology Lab", "Chemistry Lab"],
    commonGroups: ["1A", "1B", "1C", "2A", "2B", "FTP"],
  },

  BTECH: {
    templateType: "BTECH",
    department: "B.Tech",
    title: "SANT SINGAJI ENGINEERING COLLEGE",
    subTitle: "B.TECH COMBINED TIME TABLE",
    academicSession: "2026-27",
    dayNumber: "",
    footerNotes: "",
    slotsConfig: [
      { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM – 11:00 AM" },
      { id: "slot_2", type: "lecture", title: "Slot 2", time: "11:00 AM – 12:00 PM" },
      { id: "break_1", type: "break", title: "Lunch Break", time: "12:00 PM – 12:40 PM" },
      { id: "slot_3", type: "lecture", title: "Slot 3", time: "12:40 PM – 01:30 PM" },
      { id: "slot_4", type: "lecture", title: "Slot 4", time: "01:30 PM – 02:30 PM" },
      { id: "break_2", type: "break", title: "Tea Break", time: "02:30 PM – 02:45 PM" },
      { id: "slot_5", type: "lecture", title: "Slot 5", time: "02:45 PM – 03:30 PM" },
    ],
    btechColumns: [
      { id: "col_1", yearLabel: "FIRST YEAR", dayLabel: "Day: 63", branchName: "CSE/IT", classroom: "SF-07", themeColor: "blue" },
      { id: "col_2", yearLabel: "FIRST YEAR", dayLabel: "Day: 63", branchName: "AI/ML", classroom: "SF-06", themeColor: "purple" },
      { id: "col_3", yearLabel: "SECOND YEAR", dayLabel: "Day: 53", branchName: "CSE", classroom: "SF-05", themeColor: "green" },
      { id: "col_4", yearLabel: "SECOND YEAR", dayLabel: "Day: 53", branchName: "AI/ML", classroom: "UI/UX", themeColor: "pink" },
    ],
    btechCells: {
      slot_1: {
        col_1: { rawText: "ED (Akhilesh Sir)", rowSpan: 2 },
        col_2: { rawText: "Civil (Archit Sir)", rowSpan: 1 },
        col_3: { rawText: "Discrete Structure (Shivani Ma'am)", rowSpan: 1 },
        col_4: { rawText: "Practice Session (Amisha Ma'am)", rowSpan: 1 },
      },
      slot_2: {
        col_2: { rawText: "BCE (Amisha Ma'am)", rowSpan: 1 },
        col_3: { rawText: "Digital System (Vinay Sir)", rowSpan: 1 },
        col_4: { rawText: "Probability & Statistics (Shivani Ma'am)", rowSpan: 1 },
      },
      slot_3: {
        col_1: { rawText: "Maths (Girdhar Sir)", rowSpan: 1 },
        col_2: { rawText: "Physics (Shubham Sir)", rowSpan: 1 },
        col_3: { rawText: "EEE (Archit Sir)", rowSpan: 1 },
        col_4: { rawText: "Technical Communication (Kalyani Ma'am)", rowSpan: 1 },
      },
      slot_4: {
        col_1: { rawText: "Chemistry (Shubham Sir)", rowSpan: 1 },
        col_2: { rawText: "Maths (Girdhar Sir)", rowSpan: 1 },
        col_3: { rawText: "Level 1A (Vinay Sir)", rowSpan: 1 },
        col_4: { rawText: "Level 1B (Vikash Sir)", rowSpan: 1 },
      },
      slot_5: {
        col_1: { rawText: "BEEE (Girdhar Sir)", rowSpan: 1 },
        col_2: { rawText: "Mechanical (Archit Sir)", rowSpan: 1 },
        col_3: { rawText: "Level 1A (Vikash Sir)", rowSpan: 1 },
        col_4: { rawText: "Level 1B (Vinay Sir)", rowSpan: 1 },
      },
    },
    rows: [],
    presets: [
      {
        id: "btech_four_slots",
        name: "4 Slots + Lunch",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM – 11:00 AM" },
          { id: "slot_2", type: "lecture", title: "Slot 2", time: "11:00 AM – 12:00 PM" },
          { id: "break_1", type: "break", title: "Lunch Break", time: "12:00 PM – 12:40 PM" },
          { id: "slot_3", type: "lecture", title: "Slot 3", time: "12:40 PM – 01:50 PM" },
          { id: "slot_4", type: "lecture", title: "Slot 4", time: "01:50 PM – 03:00 PM" },
        ],
      },
      {
        id: "btech_combined",
        name: "B.Tech Combined (5 Slots + Lunch & Tea)",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM – 11:00 AM" },
          { id: "slot_2", type: "lecture", title: "Slot 2", time: "11:00 AM – 12:00 PM" },
          { id: "break_1", type: "break", title: "Lunch Break", time: "12:00 PM – 12:40 PM" },
          { id: "slot_3", type: "lecture", title: "Slot 3", time: "12:40 PM – 01:30 PM" },
          { id: "slot_4", type: "lecture", title: "Slot 4", time: "01:30 PM – 02:30 PM" },
          { id: "break_2", type: "break", title: "Tea Break", time: "02:30 PM – 02:45 PM" },
          { id: "slot_5", type: "lecture", title: "Slot 5", time: "02:45 PM – 03:30 PM" },
        ],
      },
    ],
    commonSubjects: [
      "ED", "Civil", "BCE", "Maths", "Physics", "Chemistry", "BEEE", "Mechanical",
      "Discrete Structure", "Digital System", "EEE", "Technical Communication",
      "Probability & Statistics", "Practice Session", "Level 1A", "Level 1B",
    ],
    commonRooms: ["SF-07", "SF-06", "SF-05", "UI/UX", "Engineering Lab"],
    commonGroups: ["CSE/IT", "AI/ML", "CSE", "FIRST YEAR", "SECOND YEAR"],
  },
};

/**
 * Resolves Department doc + canonical templateType from request inputs.
 */
async function resolveDepartmentContext({ departmentId, department, templateType } = {}) {
  let deptDoc = null;

  if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
    deptDoc = await Department.findById(departmentId).lean();
  }

  if (!deptDoc && department) {
    const trimmed = String(department).trim();
    const escaped = escapeRegex(trimmed);
    deptDoc = await Department.findOne({
      $or: [
        { name: new RegExp(`^${escaped}$`, "i") },
        { code: new RegExp(`^${escaped}$`, "i") },
        { name: new RegExp(escaped, "i") },
      ],
    }).lean();
  }

  if (!deptDoc && templateType) {
    const typeRegex = buildLegacyRegexForTemplate(templateType);
    if (typeRegex) {
      deptDoc = await Department.findOne({
        $or: [{ name: typeRegex }, { code: typeRegex }],
      }).lean();
    }
  }

  const resolvedTemplateType = inferTemplateType(
    templateType || `${deptDoc?.name || ""} ${deptDoc?.code || ""} ${department || ""}`,
    deptDoc?.reportConfig?.templateType,
    deptDoc?.allowedCourses
  );

  const shortDeptName = getShortDeptName(resolvedTemplateType, deptDoc);

  return {
    departmentId: deptDoc?._id || null,
    department: shortDeptName,
    departmentFullName: deptDoc?.name || shortDeptName,
    templateType: resolvedTemplateType,
  };
}

/**
 * Resolves caller's department scope. Returns null for superadmin/admin.
 */
async function resolveCallerScheduleScope(reqUser) {
  if (!reqUser) return null;
  let effectiveRole = normalizeRole(reqUser?.role);
  let deptId = reqUser.departmentId || null;
  let deptName = reqUser.department || "";

  const userId = reqUser.id || reqUser._id;
  if (userId) {
    const dbUser = await User.findById(userId)
      .select("role isActive department departmentId")
      .lean();
    if (dbUser) {
      if (dbUser.isActive === false) {
        return {
          isDeptScoped: true,
          unassigned: true,
          inactive: true,
          departmentId: null,
          departmentName: "",
          templateType: null,
        };
      }
      if (dbUser.role) effectiveRole = normalizeRole(dbUser.role);
      if (dbUser.departmentId) deptId = dbUser.departmentId;
      if (dbUser.department) deptName = dbUser.department;
    }
  }

  if (GLOBAL_ROLES.includes(effectiveRole)) return null;

  const rawDeptName = String(deptName || "").trim();
  const isUnassignedName =
    !rawDeptName ||
    ["general", "ssism", "none", "null", "undefined"].includes(rawDeptName.toLowerCase());

  if (!deptId && isUnassignedName) {
    return {
      isDeptScoped: true,
      unassigned: true,
      departmentId: null,
      departmentName: "",
      templateType: null,
    };
  }

  const hintedTemplate = !deptId ? inferTemplateType(rawDeptName) : undefined;

  let ctx = await resolveDepartmentContext({
    departmentId: deptId,
    department: rawDeptName,
    templateType: hintedTemplate,
  });

  // Guard against stale departmentId pointing to a different department than user's explicit department name
  if (deptId && rawDeptName && !isUnassignedName) {
    const expectedFromName = inferTemplateType(rawDeptName);
    if (ctx.templateType && expectedFromName && ctx.templateType !== expectedFromName) {
      ctx = await resolveDepartmentContext({
        department: rawDeptName,
        templateType: expectedFromName,
      });
    }
  }

  return {
    isDeptScoped: true,
    unassigned: false,
    departmentId: ctx.departmentId || deptId,
    departmentName: ctx.departmentFullName || rawDeptName || ctx.department,
    templateType: ctx.templateType,
  };
}

function buildDepartmentQueryFilter({ departmentId, department, templateType }) {
  const conditions = [];

  if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
    conditions.push({ departmentId: new mongoose.Types.ObjectId(departmentId) });
  }

  const inferred = templateType || (department ? inferTemplateType(department) : null);
  const legacyRegex = inferred
    ? buildLegacyRegexForTemplate(inferred, department)
    : department
    ? new RegExp(escapeRegex(String(department).trim()), "i")
    : null;

  if (departmentId && legacyRegex) {
    // Also include legacy schedules where departmentId was not yet stamped
    conditions.push({ departmentId: null, department: legacyRegex });
    if (inferred) {
      conditions.push({ departmentId: null, templateType: inferred });
    }
  } else {
    if (department) {
      conditions.push({ department: new RegExp(escapeRegex(String(department).trim()), "i") });
    }
    if (inferred) {
      conditions.push({ templateType: inferred });
    }
  }

  if (conditions.length === 0) return null;
  if (conditions.length === 1) return conditions[0];
  return { $or: conditions };
}

function canAccessSchedule(scope, schedule) {
  if (!scope || !scope.isDeptScoped) return true;
  if (scope.unassigned || !schedule) return false;

  const schedDeptId = schedule.departmentId?._id || schedule.departmentId;
  if (schedDeptId && scope.departmentId) {
    return String(schedDeptId) === String(scope.departmentId);
  }

  // Legacy schedule without departmentId: match by templateType or department name
  const scheduleType = inferTemplateType(schedule.department, "");
  const effectiveScheduleType = schedule.templateType || scheduleType;
  return effectiveScheduleType === scope.templateType;
}

function normalizeDayNumberKey(val) {
  return String(val || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, " ");
}

function getScheduleDateInputString(scheduleDate, formattedDate) {
  if (scheduleDate) {
    const d = new Date(scheduleDate);
    if (!Number.isNaN(d.getTime())) {
      const ist = new Date(d.getTime() + 330 * 60 * 1000);
      const y = ist.getUTCFullYear();
      const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
      const day = String(ist.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
  }
  const f = String(formattedDate || "").trim();
  const ddMmYyyy = f.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (ddMmYyyy) {
    return `${ddMmYyyy[3]}-${ddMmYyyy[2]}-${ddMmYyyy[1]}`;
  }
  return "";
}

/**
 * Checks whether another schedule in the same department already uses the same date or day number.
 */
async function findDuplicateScheduleConflict({
  excludeId = null,
  departmentId = null,
  department = "",
  templateType = "ITEG",
  academicSession = "",
  scheduleDate = null,
  formattedDate = "",
  dayNumber = "",
}) {
  const deptFilter = buildDepartmentQueryFilter({ departmentId, department, templateType });
  const baseAnd = [];
  if (deptFilter) baseAnd.push(deptFilter);
  if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
    baseAnd.push({ _id: { $ne: new mongoose.Types.ObjectId(excludeId) } });
  }

  const orConflicts = [];

  // 1. Same Date check within the department
  const dateKey = getScheduleDateInputString(scheduleDate, formattedDate);
  const formattedNormalized = dateKey
    ? formatDateDDMMYYYY(dateKey)
    : String(formattedDate || "").trim();
  if (dateKey) {
    const dayStart = new Date(`${dateKey}T00:00:00.000+05:30`);
    const dayEnd = new Date(`${dateKey}T23:59:59.999+05:30`);
    orConflicts.push({ scheduleDate: { $gte: dayStart, $lte: dayEnd } });
  }
  if (formattedNormalized) {
    orConflicts.push({ formattedDate: formattedNormalized });
  }

  // 2. Same Academic Day Number check within the department
  const normalizedInputDay = normalizeDayNumberKey(dayNumber);
  if (normalizedInputDay) {
    const trimmedDay = String(dayNumber).trim();
    const digitsMatch = trimmedDay.match(/\d+/);
    if (digitsMatch) {
      orConflicts.push({ dayNumber: new RegExp(escapeRegex(digitsMatch[0]), "i") });
    } else {
      orConflicts.push({ dayNumber: new RegExp(`^${escapeRegex(trimmedDay)}$`, "i") });
    }
  }

  if (orConflicts.length === 0) return null;

  const query =
    baseAnd.length > 0
      ? { $and: [...baseAnd, { $or: orConflicts }] }
      : { $or: orConflicts };

  const candidates = await DailySchedule.find(query)
    .select("_id formattedDate scheduleDate dayNumber academicSession department status")
    .lean();

  const targetDeptLabel = department || templateType || "Department";
  const normalizedSession = String(academicSession || "").trim().toLowerCase();

  for (const existing of candidates) {
    const existingDateKey = getScheduleDateInputString(existing.scheduleDate, existing.formattedDate);
    const isSameDate =
      (dateKey && existingDateKey && dateKey === existingDateKey) ||
      (formattedNormalized &&
        existing.formattedDate &&
        formattedNormalized === String(existing.formattedDate).trim());

    if (isSameDate) {
      return {
        type: "date",
        existing,
        message: `A ${targetDeptLabel} schedule already exists for date ${existing.formattedDate || formattedNormalized}. Duplicate schedule for the same date is not allowed.`,
      };
    }

    if (normalizedInputDay) {
      const existingSession = String(existing.academicSession || "").trim().toLowerCase();
      const sessionsCompatible =
        !normalizedSession || !existingSession || normalizedSession === existingSession;

      const existingDayKey = normalizeDayNumberKey(existing.dayNumber);
      if (sessionsCompatible && existingDayKey && existingDayKey === normalizedInputDay) {
        return {
          type: "dayNumber",
          existing,
          message: `A ${targetDeptLabel} schedule already exists for "${existing.dayNumber}" (${existing.formattedDate || "another date"}). Duplicate schedule for the same day is not allowed.`,
        };
      }
    }
  }

  return null;
}

const IGNORED_FACULTY_TOKENS = new Set([
  "",
  "-",
  "none",
  "na",
  "n/a",
  "tbd",
  "nil",
  "self",
  "practice",
  "free",
]);

function extractFacultyNames(cellOrText, templateType = "ITEG") {
  let rawText = "";
  let explicitFaculty = "";

  if (typeof cellOrText === "string") {
    rawText = cellOrText.trim();
  } else if (cellOrText && typeof cellOrText === "object") {
    rawText = String(cellOrText.rawText || "").trim();
    explicitFaculty = String(cellOrText.faculty || "").trim();
    if (!rawText && explicitFaculty) rawText = explicitFaculty;
  }

  let facultySegment = "";
  const parenMatch = rawText.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) {
    facultySegment = parenMatch[1].trim();
  } else if (explicitFaculty) {
    facultySegment = explicitFaculty;
  } else if (templateType === "BEG" && rawText.includes("-")) {
    const dashParts = rawText.split("-");
    if (dashParts.length >= 2) facultySegment = dashParts[0].trim();
  } else if (rawText.includes("-")) {
    const dashParts = rawText.split("-");
    const honorificRegex = /\b(sir|ma'?am|madam|mam|dr\.?|prof\.?)\b/i;
    const matchedPart = dashParts.find((p) => honorificRegex.test(p));
    if (matchedPart) facultySegment = matchedPart.trim();
  }

  if (!facultySegment) return [];

  const parts = facultySegment
    .split(/[,/&]+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const results = [];
  parts.forEach((display) => {
    const norm = display.toLowerCase();
    if (!IGNORED_FACULTY_TOKENS.has(norm)) {
      results.push({ norm, display });
    }
  });
  return results;
}

function getRowSlotObj(row, slotId) {
  return (
    row?.slots?.[slotId] ||
    (slotId === "slot_1"
      ? row?.slot1
      : slotId === "slot_2"
      ? row?.slot2
      : slotId === "slot_3"
      ? row?.slot3
      : row?.[slotId]) ||
    {}
  );
}

function buildSlotGridCoverage(slots = [], cols = [], cells = {}) {
  const rowCount = slots.length;
  const colCount = cols.length;
  const occupied = Array.from({ length: rowCount }, () => Array(colCount).fill(false));
  const coverage = {};
  slots.forEach((s) => {
    coverage[s.id] = {};
  });

  for (let sIdx = 0; sIdx < rowCount; sIdx++) {
    const slot = slots[sIdx];
    if (!slot || slot.type === "break" || slot.isMerged) continue;
    for (let cIdx = 0; cIdx < colCount; cIdx++) {
      const col = cols[cIdx];
      if (!col || occupied[sIdx][cIdx]) continue;

      const cell = cells?.[slot.id]?.[col.id] || {};
      const reqRow = Math.max(1, Number(cell.rowSpan) || 1);
      const reqCol = Math.max(1, Number(cell.colSpan) || 1);

      let allowedCol = 1;
      for (let c = cIdx + 1; c < colCount && allowedCol < reqCol; c++) {
        if (occupied[sIdx][c]) break;
        allowedCol++;
      }

      let allowedRow = 1;
      for (let r = sIdx + 1; r < rowCount && allowedRow < reqRow; r++) {
        const nextSlot = slots[r];
        if (!nextSlot || nextSlot.type === "break" || nextSlot.isMerged) break;
        let canExtend = true;
        for (let c = cIdx; c < cIdx + allowedCol; c++) {
          if (occupied[r][c]) {
            canExtend = false;
            break;
          }
        }
        if (!canExtend) break;
        allowedRow++;
      }

      const owner = {
        ownerKey: `${slot.id}::col::${col.id}`,
        colSpan: allowedCol,
        rowSpan: allowedRow,
        cell,
      };
      for (let r = sIdx; r < sIdx + allowedRow; r++) {
        for (let c = cIdx; c < cIdx + allowedCol; c++) {
          occupied[r][c] = true;
          coverage[slots[r].id][cols[c].id] = owner;
        }
      }
    }
  }
  return coverage;
}

function buildClassGridCoverage(rows = [], slots = []) {
  const rowCount = rows.length;
  const colCount = slots.length;
  const occupied = Array.from({ length: rowCount }, () => Array(colCount).fill(false));
  const coverage = {};
  slots.forEach((s) => {
    coverage[s.id] = Array(rowCount).fill(null);
  });

  slots.forEach((slot, sIdx) => {
    if (slot.type === "break" || slot.isMerged) {
      for (let r = 0; r < rowCount; r++) occupied[r][sIdx] = true;
    }
  });

  for (let rIdx = 0; rIdx < rowCount; rIdx++) {
    for (let sIdx = 0; sIdx < colCount; sIdx++) {
      const slot = slots[sIdx];
      if (!slot || slot.type === "break" || slot.isMerged || occupied[rIdx][sIdx]) continue;

      const cell = getRowSlotObj(rows[rIdx], slot.id);
      const reqRow = Math.max(1, Number(cell.rowSpan) || 1);
      const reqCol = Math.max(1, Number(cell.colSpan) || 1);

      let allowedCol = 1;
      for (let c = sIdx + 1; c < colCount && allowedCol < reqCol; c++) {
        const nextSlot = slots[c];
        if (!nextSlot || nextSlot.type === "break" || nextSlot.isMerged || occupied[rIdx][c]) break;
        allowedCol++;
      }

      let allowedRow = 1;
      for (let r = rIdx + 1; r < rowCount && allowedRow < reqRow; r++) {
        let canExtend = true;
        for (let c = sIdx; c < sIdx + allowedCol; c++) {
          if (occupied[r][c]) {
            canExtend = false;
            break;
          }
        }
        if (!canExtend) break;
        allowedRow++;
      }

      const owner = {
        ownerKey: `${slot.id}::row::${rIdx}`,
        rowSpan: allowedRow,
        colSpan: allowedCol,
        cell,
      };
      for (let r = rIdx; r < rIdx + allowedRow; r++) {
        for (let c = sIdx; c < sIdx + allowedCol; c++) {
          occupied[r][c] = true;
          coverage[slots[c].id][r] = owner;
        }
      }
    }
  }
  return coverage;
}

function findFacultySlotConflicts({
  templateType = "ITEG",
  slotsConfig = [],
  rows = [],
  megColumns = [],
  megCells = {},
  btechColumns = [],
  btechCells = {},
}) {
  const conflicts = [];
  const slots = Array.isArray(slotsConfig) ? slotsConfig : [];

  if (templateType === "MEG" || templateType === "BTECH") {
    const cols = templateType === "MEG" ? megColumns || [] : btechColumns || [];
    const cells = templateType === "MEG" ? megCells || {} : btechCells || {};
    const coverage = buildSlotGridCoverage(slots, cols, cells);

    slots.forEach((slot) => {
      if (slot.type === "break" || slot.isMerged) return;
      const seen = new Map();
      const processed = new Set();

      cols.forEach((col, cIdx) => {
        const owner = coverage?.[slot.id]?.[col.id];
        if (!owner || processed.has(owner.ownerKey)) return;
        processed.add(owner.ownerKey);

        const label =
          templateType === "MEG"
            ? owner.colSpan > 1
              ? `${col.classGroup || "Class"} (${cols.slice(cIdx, cIdx + owner.colSpan).map((c) => c.detailLabel).join(" + ")})`
              : `${col.classGroup || "Class"} (${col.detailLabel || col.id})`
            : owner.colSpan > 1
            ? cols.slice(cIdx, cIdx + owner.colSpan).map((c) => `${c.yearLabel || ""} - ${c.branchName || c.classroom || c.id}`.replace(/^\s*-\s*/, "")).join(" + ")
            : `${col.yearLabel || ""} - ${col.branchName || col.classroom || col.id}`.replace(/^\s*-\s*/, "");

        extractFacultyNames(owner.cell, templateType).forEach(({ norm, display }) => {
          if (seen.has(norm)) {
            seen.get(norm).classes.push(label);
          } else {
            seen.set(norm, { display, classes: [label] });
          }
        });
      });

      seen.forEach((entry) => {
        if (entry.classes.length > 1) {
          conflicts.push({
            slotId: slot.id,
            slotTitle: slot.title || slot.id,
            facultyName: entry.display,
            classes: entry.classes,
          });
        }
      });
    });
    return conflicts;
  }

  // ITEG & BEG
  const safeRows = Array.isArray(rows) ? rows : [];
  const coverage = buildClassGridCoverage(safeRows, slots);

  slots.forEach((slot) => {
    if (slot.type === "break" || slot.isMerged) return;
    const seen = new Map();
    const processed = new Set();

    safeRows.forEach((row, rIdx) => {
      const owner = coverage?.[slot.id]?.[rIdx];
      if (!owner || processed.has(owner.ownerKey)) return;
      processed.add(owner.ownerKey);

      const label =
        owner.rowSpan > 1
          ? safeRows.slice(rIdx, rIdx + owner.rowSpan).map((r, o) => r.className || r.groupName || `Row ${rIdx + o + 1}`).join(" + ")
          : row.className || row.groupName || `Row ${rIdx + 1}`;
      extractFacultyNames(owner.cell, templateType).forEach(({ norm, display }) => {
        if (seen.has(norm)) {
          seen.get(norm).classes.push(label);
        } else {
          seen.set(norm, { display, classes: [label] });
        }
      });
    });

    seen.forEach((entry) => {
      if (entry.classes.length > 1) {
        conflicts.push({
          slotId: slot.id,
          slotTitle: slot.title || slot.id,
          facultyName: entry.display,
          classes: entry.classes,
        });
      }
    });
  });

  return conflicts;
}

/**
 * 1. CREATE A NEW DAILY SCHEDULE
 */
exports.createSchedule = async (req, res) => {
  try {
    if (normalizeRole(req.user?.role) === "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Daily schedules are created and managed by department faculty. SuperAdmin view is read-only.",
      });
    }

    const {
      title,
      subTitle,
      academicSession,
      scheduleDate,
      formattedDate,
      dayName,
      dayNumber,
      monthYear,
      departmentId,
      department,
      templateType,
      slotsConfig,
      slot1Time,
      break1Time,
      break1Label,
      slot2Time,
      break2Time,
      break2Label,
      slot3Time,
      rows,
      megColumns,
      megCells,
      btechColumns,
      btechCells,
      footerNotes,
      status,
      notes,
    } = req.body;

    if (!scheduleDate || !formattedDate || !dayName || !monthYear) {
      return res.status(400).json({
        success: false,
        message: "Required fields missing: scheduleDate, formattedDate, dayName, monthYear",
      });
    }

    const userId = req.user?.id || req.user?._id;
    const scope = await resolveCallerScheduleScope(req.user);

    // Department-scoped staff can only create schedules for their own department
    if (scope?.isDeptScoped && scope.unassigned) {
      return res.status(403).json({
        success: false,
        message: "Department not assigned to your account. Please contact admin.",
      });
    }

    const deptCtx = scope?.isDeptScoped
      ? await resolveDepartmentContext({
          departmentId: scope.departmentId,
          department: scope.departmentName,
          templateType: scope.templateType,
        })
      : await resolveDepartmentContext({
          departmentId,
          department,
          templateType,
        });

    const parsedScheduleDate = new Date(scheduleDate);
    if (Number.isNaN(parsedScheduleDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid scheduleDate provided",
      });
    }

    const tmplDefaults = DEPARTMENT_TEMPLATES[deptCtx.templateType] || DEPARTMENT_TEMPLATES.ITEG;
    const effectiveSession = academicSession || tmplDefaults.academicSession || "2026-27";
    const effectiveDayNumber =
      dayNumber !== undefined ? String(dayNumber).trim() : String(tmplDefaults.dayNumber || "").trim();

    const duplicateConflict = await findDuplicateScheduleConflict({
      departmentId: deptCtx.departmentId,
      department: deptCtx.department,
      templateType: deptCtx.templateType,
      academicSession: effectiveSession,
      scheduleDate: parsedScheduleDate,
      formattedDate,
      dayNumber: effectiveDayNumber,
    });

    if (duplicateConflict) {
      return res.status(409).json({
        success: false,
        message: duplicateConflict.message,
        conflictType: duplicateConflict.type,
        existingScheduleId: duplicateConflict.existing?._id,
      });
    }

    const sanitizedSlotsConfig = stripDangerousKeys(slotsConfig);
    const sanitizedRows = stripDangerousKeys(rows);
    const sanitizedMegColumns = stripDangerousKeys(megColumns);
    const sanitizedMegCells = stripDangerousKeys(megCells);
    const sanitizedBtechColumns = stripDangerousKeys(btechColumns);
    const sanitizedBtechCells = stripDangerousKeys(btechCells);

    const effectiveSlotsConfig =
      Array.isArray(sanitizedSlotsConfig) && sanitizedSlotsConfig.length > 0
        ? sanitizedSlotsConfig
        : tmplDefaults.slotsConfig;

    const conflicts = findFacultySlotConflicts({
      templateType: deptCtx.templateType,
      slotsConfig: effectiveSlotsConfig,
      rows: Array.isArray(sanitizedRows) ? sanitizedRows : [],
      megColumns: Array.isArray(sanitizedMegColumns) ? sanitizedMegColumns : [],
      megCells: sanitizedMegCells && typeof sanitizedMegCells === "object" ? sanitizedMegCells : {},
      btechColumns: Array.isArray(sanitizedBtechColumns) ? sanitizedBtechColumns : [],
      btechCells:
        sanitizedBtechCells && typeof sanitizedBtechCells === "object" ? sanitizedBtechCells : {},
    });

    if (conflicts.length > 0) {
      const first = conflicts[0];
      return res.status(400).json({
        success: false,
        message: `Duplicate lecture in ${first.slotTitle}: ${first.facultyName} is already assigned to ${first.classes.join(" and ")}. One faculty can take only a single lecture per slot.`,
        conflicts,
      });
    }

    const newSchedule = new DailySchedule({
      title: title || tmplDefaults.title,
      subTitle: subTitle || tmplDefaults.subTitle,
      academicSession: academicSession || tmplDefaults.academicSession || "2026-27",
      scheduleDate: parsedScheduleDate,
      formattedDate,
      dayName,
      dayNumber: dayNumber !== undefined ? dayNumber : tmplDefaults.dayNumber || "",
      monthYear,
      departmentId: deptCtx.departmentId,
      department: deptCtx.department,
      templateType: deptCtx.templateType,
      slotsConfig: effectiveSlotsConfig,
      ...(slot1Time ? { slot1Time } : {}),
      ...(break1Time ? { break1Time } : {}),
      ...(break1Label ? { break1Label } : {}),
      ...(slot2Time ? { slot2Time } : {}),
      ...(break2Time ? { break2Time } : {}),
      ...(break2Label ? { break2Label } : {}),
      ...(slot3Time ? { slot3Time } : {}),
      rows: Array.isArray(sanitizedRows) ? sanitizedRows : [],
      megColumns: Array.isArray(sanitizedMegColumns) ? sanitizedMegColumns : [],
      megCells: sanitizedMegCells && typeof sanitizedMegCells === "object" ? sanitizedMegCells : {},
      btechColumns: Array.isArray(sanitizedBtechColumns) ? sanitizedBtechColumns : [],
      btechCells:
        sanitizedBtechCells && typeof sanitizedBtechCells === "object" ? sanitizedBtechCells : {},
      footerNotes: footerNotes !== undefined ? footerNotes : "",
      status: status || "published",
      isExportPending: true,
      exportedAt: null,
      lastExportType: "",
      notes: notes || "",
      createdBy: userId,
      updatedBy: userId,
    });

    await newSchedule.save();

    const populated = await DailySchedule.findById(newSchedule._id)
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role")
      .populate("departmentId", "name code");

    try {
      if (typeof logActivity === "function") {
        logActivity({
          req,
          user: req.user,
          action: "CREATE",
          module: "Schedule",
          description: `Created ${deptCtx.department} schedule for ${formattedDate} (${dayName}) - ${newSchedule.totalStrength} students scheduled.`,
        });
      }
    } catch (_) {}

    return res.status(201).json({
      success: true,
      message: "Daily schedule created successfully",
      data: populated || newSchedule,
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to create daily schedule", error);
  }
};

/**
 * 2. GET ALL SCHEDULES (department-scoped, with search, pagination & date filtering)
 */
exports.getAllSchedules = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search = "",
      startDate,
      endDate,
      dayName,
      dayNumber,
      status,
      department,
      departmentId,
      templateType,
    } = req.query;

    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const isSuperAdminCaller = normalizeRole(req.user?.role) === "superadmin";
    const scope = await resolveCallerScheduleScope(req.user);
    const andConditions = [];

    if (isSuperAdminCaller) {
      andConditions.push({ status: "published" });
    } else if (status && status !== "all") {
      andConditions.push({ status });
    }

    // Apply department scope
    if (scope?.isDeptScoped) {
      if (scope.unassigned || (!scope.departmentId && !scope.departmentName)) {
        return res.status(403).json({
          success: false,
          message: "Department not assigned to your account.",
        });
      }
      const scopeFilter = buildDepartmentQueryFilter({
        departmentId: scope.departmentId,
        department: scope.departmentName,
        templateType: scope.templateType,
      });
      if (scopeFilter) andConditions.push(scopeFilter);
    } else if (departmentId || department || templateType) {
      const explicitFilter = buildDepartmentQueryFilter({
        departmentId,
        department,
        templateType,
      });
      if (explicitFilter) andConditions.push(explicitFilter);
    }

    if (startDate || endDate) {
      const normalizeQueryDateStr = (val) => {
        if (!val) return "";
        if (val instanceof Date) {
          return Number.isNaN(val.getTime()) ? "" : val.toISOString().slice(0, 10);
        }
        const raw = String(val).trim();
        const yyyyMmDd = raw.match(/^(\d{4}-\d{2}-\d{2})/);
        if (yyyyMmDd) return yyyyMmDd[1];
        const parsed = new Date(raw);
        return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
      };

      const startStr = normalizeQueryDateStr(startDate);
      const endStr = normalizeQueryDateStr(endDate);
      if (startStr && endStr && startStr === endStr && /^\d{4}-\d{2}-\d{2}$/.test(startStr)) {
        const formattedMatch = formatDateDDMMYYYY(startStr);
        const dayStart = new Date(`${startStr}T00:00:00.000+05:30`);
        const dayEnd = new Date(`${startStr}T23:59:59.999+05:30`);
        andConditions.push({
          $or: [
            ...(formattedMatch ? [{ formattedDate: formattedMatch }] : []),
            { scheduleDate: { $gte: dayStart, $lte: dayEnd } },
          ],
        });
      } else {
        const dateQuery = {};
        if (startStr) {
          const start = /^\d{4}-\d{2}-\d{2}$/.test(startStr)
            ? new Date(`${startStr}T00:00:00.000+05:30`)
            : new Date(startStr);
          if (!Number.isNaN(start.getTime())) {
            dateQuery.$gte = start;
          }
        }
        if (endStr) {
          const end = /^\d{4}-\d{2}-\d{2}$/.test(endStr)
            ? new Date(`${endStr}T23:59:59.999+05:30`)
            : new Date(endStr);
          if (!Number.isNaN(end.getTime())) {
            dateQuery.$lte = end;
          }
        }
        if (Object.keys(dateQuery).length > 0) {
          andConditions.push({ scheduleDate: dateQuery });
        }
      }
    }

    if (dayName && dayName.trim() && dayName.trim().toLowerCase() !== "all") {
      andConditions.push({
        dayName: new RegExp(`^${escapeRegex(dayName.trim())}$`, "i"),
      });
    }

    if (dayNumber && dayNumber.trim()) {
      andConditions.push({
        dayNumber: new RegExp(escapeRegex(dayNumber.trim()), "i"),
      });
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");
      andConditions.push({
        $or: [
          { formattedDate: regex },
          { dayName: regex },
          { dayNumber: regex },
          { monthYear: regex },
          { department: regex },
          { templateType: regex },
          { academicSession: regex },
          { footerNotes: regex },
          { "rows.className": regex },
          { "rows.groupName": regex },
          { "rows.netStrengthText": regex },
          { "rows.slot1.subject": regex },
          { "rows.slot1.faculty": regex },
          { "rows.slot2.subject": regex },
          { "rows.slot2.faculty": regex },
          { "rows.slot3.subject": regex },
          { "rows.slot3.faculty": regex },
          { "megColumns.classGroup": regex },
          { "megColumns.detailLabel": regex },
          { "btechColumns.branchName": regex },
          { "btechColumns.classroom": regex },
          { "btechColumns.yearLabel": regex },
        ],
      });
    }

    const query =
      andConditions.length === 0
        ? {}
        : andConditions.length === 1
        ? andConditions[0]
        : { $and: andConditions };

    const skip = (safePage - 1) * safeLimit;

    const [schedules, total] = await Promise.all([
      DailySchedule.find(query)
        .sort({ createdAt: -1, scheduleDate: -1 })
        .skip(skip)
        .limit(safeLimit)
        .populate("createdBy", "name email role")
        .populate("updatedBy", "name email role")
        .populate("departmentId", "name code")
        .lean(),
      DailySchedule.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: schedules,
      scope: scope?.isDeptScoped
        ? {
            isDeptScoped: true,
            departmentId: scope.departmentId,
            departmentName: scope.departmentName,
            templateType: scope.templateType,
          }
        : { isDeptScoped: false },
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
      },
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to fetch schedules", error);
  }
};

/**
 * 3. GET SCHEDULE BY ID
 */
exports.getScheduleById = async (req, res) => {
  try {
    const { id } = req.params;
    const scope = await resolveCallerScheduleScope(req.user);

    const schedule = await DailySchedule.findById(id)
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role")
      .populate("departmentId", "name code");

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    if (!canAccessSchedule(scope, schedule)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: You can only view schedules for your own department.",
      });
    }

    if (normalizeRole(req.user?.role) === "superadmin" && schedule.status !== "published") {
      return res.status(403).json({
        success: false,
        message: "Draft schedules are only visible to department faculty until published.",
      });
    }

    return res.status(200).json({
      success: true,
      data: schedule,
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to fetch schedule", error);
  }
};

/**
 * 4. UPDATE SCHEDULE BY ID
 */
exports.updateSchedule = async (req, res) => {
  try {
    if (normalizeRole(req.user?.role) === "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Daily schedules are created and managed by department faculty. SuperAdmin view is read-only.",
      });
    }
    const { id } = req.params;
    const scope = await resolveCallerScheduleScope(req.user);

    const schedule = await DailySchedule.findById(id);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    if (!canAccessSchedule(scope, schedule)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: You can only edit schedules for your own department.",
      });
    }

    const userId = req.user?.id || req.user?._id;
    const updatableFields = [
      "title",
      "subTitle",
      "academicSession",
      "formattedDate",
      "dayName",
      "dayNumber",
      "monthYear",
      "slotsConfig",
      "slot1Time",
      "break1Time",
      "break1Label",
      "slot2Time",
      "break2Time",
      "break2Label",
      "slot3Time",
      "rows",
      "megColumns",
      "megCells",
      "btechColumns",
      "btechCells",
      "footerNotes",
      "status",
      "notes",
    ];

    const complexSanitizedFields = new Set([
      "slotsConfig",
      "rows",
      "megColumns",
      "megCells",
      "btechColumns",
      "btechCells",
    ]);

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        schedule[field] = complexSanitizedFields.has(field)
          ? stripDangerousKeys(req.body[field])
          : req.body[field];
      }
    });

    if (req.body.scheduleDate) {
      const parsedUpdateDate = new Date(req.body.scheduleDate);
      if (Number.isNaN(parsedUpdateDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid scheduleDate provided",
        });
      }
      schedule.scheduleDate = parsedUpdateDate;
    }

    // Only global roles can reassign department
    if (!scope?.isDeptScoped && (req.body.departmentId || req.body.department || req.body.templateType)) {
      const deptCtx = await resolveDepartmentContext({
        departmentId: req.body.departmentId || schedule.departmentId,
        department: req.body.department || schedule.department,
        templateType: req.body.templateType || schedule.templateType,
      });
      schedule.departmentId = deptCtx.departmentId;
      schedule.department = deptCtx.department;
      schedule.templateType = deptCtx.templateType;
    } else if (!schedule.departmentId) {
      // Backfill departmentId if missing
      const deptCtx = await resolveDepartmentContext({
        department: schedule.department,
        templateType: schedule.templateType,
      });
      if (deptCtx.departmentId) schedule.departmentId = deptCtx.departmentId;
      schedule.templateType = deptCtx.templateType;
    }

    const duplicateConflict = await findDuplicateScheduleConflict({
      excludeId: schedule._id,
      departmentId: schedule.departmentId,
      department: schedule.department,
      templateType: schedule.templateType,
      academicSession: schedule.academicSession,
      scheduleDate: schedule.scheduleDate,
      formattedDate: schedule.formattedDate,
      dayNumber: schedule.dayNumber,
    });

    if (duplicateConflict) {
      return res.status(409).json({
        success: false,
        message: duplicateConflict.message,
        conflictType: duplicateConflict.type,
        existingScheduleId: duplicateConflict.existing?._id,
      });
    }

    schedule.updatedBy = userId;

    // Mark Mixed fields modified so Mongoose persists nested changes
    schedule.markModified("megCells");
    schedule.markModified("btechCells");
    schedule.markModified("rows");

    const conflicts = findFacultySlotConflicts({
      templateType: schedule.templateType,
      slotsConfig: schedule.slotsConfig,
      rows: schedule.rows,
      megColumns: schedule.megColumns,
      megCells: schedule.megCells,
      btechColumns: schedule.btechColumns,
      btechCells: schedule.btechCells,
    });

    if (conflicts.length > 0) {
      const first = conflicts[0];
      return res.status(400).json({
        success: false,
        message: `Duplicate lecture in ${first.slotTitle}: ${first.facultyName} is already assigned to ${first.classes.join(" and ")}. One faculty can take only a single lecture per slot.`,
        conflicts,
      });
    }

    await schedule.save();

    const updated = await DailySchedule.findById(schedule._id)
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role")
      .populate("departmentId", "name code");

    try {
      if (typeof logActivity === "function") {
        logActivity({
          req,
          user: req.user,
          action: "UPDATE",
          module: "Schedule",
          description: `Updated ${updated.department} schedule for ${updated.formattedDate} (${updated.dayName}).`,
        });
      }
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: "Schedule updated successfully",
      data: updated,
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to update schedule", error);
  }
};

/**
 * 5. DELETE SCHEDULE BY ID
 */
exports.deleteSchedule = async (req, res) => {
  try {
    if (normalizeRole(req.user?.role) === "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Daily schedules are created and managed by department faculty. SuperAdmin view is read-only.",
      });
    }
    const { id } = req.params;
    const scope = await resolveCallerScheduleScope(req.user);

    const schedule = await DailySchedule.findById(id);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    if (!canAccessSchedule(scope, schedule)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: You can only delete schedules for your own department.",
      });
    }

    await DailySchedule.findByIdAndDelete(id);

    try {
      if (typeof logActivity === "function") {
        logActivity({
          req,
          user: req.user,
          action: "DELETE",
          module: "Schedule",
          description: `Deleted ${schedule.department} schedule for ${schedule.formattedDate} (${schedule.dayName}).`,
        });
      }
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: "Schedule deleted successfully",
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to delete schedule", error);
  }
};

/**
 * 6. DUPLICATE SCHEDULE (Clone for a new date within the same department)
 */
exports.duplicateSchedule = async (req, res) => {
  try {
    if (normalizeRole(req.user?.role) === "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Daily schedules are created and managed by department faculty. SuperAdmin view is read-only.",
      });
    }
    const { id } = req.params;
    const { targetDate, formattedDate, dayName, dayNumber, monthYear } = req.body;
    const scope = await resolveCallerScheduleScope(req.user);

    const original = await DailySchedule.findById(id).lean();
    if (!original) {
      return res.status(404).json({
        success: false,
        message: "Source schedule not found",
      });
    }

    if (!canAccessSchedule(scope, original)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: You can only duplicate schedules for your own department.",
      });
    }

    const userId = req.user?.id || req.user?._id;
    const parsedTargetDate = targetDate ? new Date(targetDate) : new Date();
    if (Number.isNaN(parsedTargetDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid targetDate provided",
      });
    }

    const targetFormattedDate = formattedDate || original.formattedDate;
    const targetDayNumber = dayNumber !== undefined ? String(dayNumber).trim() : String(original.dayNumber || "").trim();

    const duplicateConflict = await findDuplicateScheduleConflict({
      departmentId: original.departmentId,
      department: original.department,
      templateType: original.templateType,
      academicSession: original.academicSession,
      scheduleDate: parsedTargetDate,
      formattedDate: targetFormattedDate,
      dayNumber: targetDayNumber,
    });

    if (duplicateConflict) {
      return res.status(409).json({
        success: false,
        message: duplicateConflict.message,
        conflictType: duplicateConflict.type,
        existingScheduleId: duplicateConflict.existing?._id,
      });
    }

    const newSchedule = new DailySchedule({
      title: original.title,
      subTitle: original.subTitle,
      academicSession: original.academicSession,
      departmentId: original.departmentId,
      department: original.department,
      templateType: original.templateType,
      slotsConfig: stripDangerousKeys(original.slotsConfig || []),
      slot1Time: original.slot1Time,
      break1Time: original.break1Time,
      break1Label: original.break1Label,
      slot2Time: original.slot2Time,
      break2Time: original.break2Time,
      break2Label: original.break2Label,
      slot3Time: original.slot3Time,
      rows: stripDangerousKeys(original.rows || []),
      megColumns: stripDangerousKeys(original.megColumns || []),
      megCells: stripDangerousKeys(original.megCells || {}),
      btechColumns: stripDangerousKeys(original.btechColumns || []),
      btechCells: stripDangerousKeys(original.btechCells || {}),
      footerNotes: original.footerNotes || "",
      notes: original.notes || "",
      scheduleDate: parsedTargetDate,
      formattedDate: formattedDate || original.formattedDate,
      dayName: dayName || original.dayName,
      dayNumber: dayNumber !== undefined ? dayNumber : original.dayNumber,
      monthYear: monthYear || original.monthYear,
      status: "draft",
      isExportPending: true,
      exportedAt: null,
      lastExportType: "",
      createdBy: userId,
      updatedBy: userId,
    });

    await newSchedule.save();

    return res.status(201).json({
      success: true,
      message: "Schedule duplicated successfully",
      data: newSchedule,
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to duplicate schedule", error);
  }
};

/**
 * 6b. MARK SCHEDULE AS EXPORTED (clears new-row highlight after download/copy)
 */
exports.markScheduleExported = async (req, res) => {
  try {
    const { id } = req.params;
    const mode = req.body?.mode === "copy" ? "copy" : "download";
    const scope = await resolveCallerScheduleScope(req.user);

    const schedule = await DailySchedule.findById(id);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    if (!canAccessSchedule(scope, schedule)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: You can only access schedules for your own department.",
      });
    }

    if (schedule.status !== "published") {
      return res.status(400).json({
        success: false,
        message: "Schedule must be published before exporting.",
      });
    }

    schedule.isExportPending = false;
    schedule.exportedAt = new Date();
    schedule.lastExportType = mode;
    await schedule.save();

    return res.status(200).json({
      success: true,
      data: {
        _id: schedule._id,
        isExportPending: schedule.isExportPending,
        exportedAt: schedule.exportedAt,
        lastExportType: schedule.lastExportType,
      },
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to mark schedule exported", error);
  }
};

/**
 * 7. GET FACULTY LIST (filtered by department if scoped or requested)
 */
exports.getFacultyList = async (req, res) => {
  try {
    const staffRoles = [
      "faculty",
      "admin",
      "superadmin",
      "hod",
      "coordinator",
      "cordinator",
      "placement_officer",
    ];

    const scope = await resolveCallerScheduleScope(req.user);
    if (scope?.isDeptScoped && scope.unassigned) {
      return res.status(200).json({ success: true, data: [] });
    }

    const { departmentId, department } = req.query;

    const query = {
      isActive: true,
      role: { $in: staffRoles },
    };

    const targetDeptId = scope?.isDeptScoped ? scope.departmentId : departmentId;
    const targetDeptName = scope?.isDeptScoped ? scope.departmentName : department;

    if (targetDeptId || targetDeptName) {
      const orClauses = [];
      if (targetDeptId && mongoose.Types.ObjectId.isValid(targetDeptId)) {
        orClauses.push({ departmentId: new mongoose.Types.ObjectId(targetDeptId) });
      }
      if (targetDeptName) {
        const tmplType = inferTemplateType(targetDeptName);
        const regex = buildLegacyRegexForTemplate(tmplType, targetDeptName);
        if (regex) orClauses.push({ department: regex });
      }
      if (orClauses.length > 0) {
        query.$or = orClauses;
      }
    }

    const users = await User.find(query)
      .select("name role position department departmentId")
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to fetch faculty list", error);
  }
};

/**
 * 8. GET DEFAULT TEMPLATE & PRESETS (department-aware)
 */
exports.getDefaultTemplate = async (req, res) => {
  try {
    const scope = await resolveCallerScheduleScope(req.user);
    if (scope?.isDeptScoped && scope.unassigned) {
      return res.status(403).json({
        success: false,
        message: "Department not assigned to your account.",
      });
    }

    const { departmentId, department, templateType } = req.query;

    const deptCtx = scope?.isDeptScoped
      ? await resolveDepartmentContext({
          departmentId: scope.departmentId,
          department: scope.departmentName,
          templateType: scope.templateType,
        })
      : await resolveDepartmentContext({
          departmentId,
          department,
          templateType,
        });

    const tmpl = DEPARTMENT_TEMPLATES[deptCtx.templateType] || DEPARTMENT_TEMPLATES.ITEG;

    return res.status(200).json({
      success: true,
      departmentContext: deptCtx,
      data: tmpl,
      presets: tmpl.presets || [],
      commonSubjects: tmpl.commonSubjects || [],
      commonRooms: tmpl.commonRooms || [],
      commonGroups: tmpl.commonGroups || [],
      allTemplates: DEPARTMENT_TEMPLATES,
    });
  } catch (error) {
    return sendScheduleServerError(res, "Failed to get template", error);
  }
};

const parseScheduleTimeEndpoint = (raw = "") => {
  const cleaned = String(raw || "")
    .trim()
    .replace(/\./g, "")
    .replace(/\s+/g, " ");
  const match = cleaned.match(/^(\d{1,2})(?::(\d{1,2}))?\s*(am|pm)?$/i);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridiem = match[3] ? match[3].toLowerCase() : null;

  if (!Number.isFinite(hour) || !Number.isFinite(minute) || minute < 0 || minute >= 60) {
    return null;
  }

  if (meridiem === "am") {
    if (hour < 1 || hour > 12) return null;
    hour = hour === 12 ? 0 : hour;
  } else if (meridiem === "pm") {
    if (hour < 1 || hour > 12) return null;
    hour = hour === 12 ? 12 : hour + 12;
  } else {
    if (hour > 23) return null;
    if (hour === 12) {
      hour = 12;
    } else if (hour >= 1 && hour <= 7) {
      hour += 12;
    }
  }

  return Math.min(1440, Math.max(0, hour * 60 + minute));
};

const parseScheduleTimeRange = (timeStr = "") => {
  const raw = String(timeStr || "").trim();
  if (!raw) return null;

  const parts = raw
    .split(/\s+(?:to|[-–—])\s+|\s*[-–—]\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length < 2) return null;

  const startPart = parts[0];
  const endPart = parts[parts.length - 1];
  let startMinutes = parseScheduleTimeEndpoint(startPart);
  let endMinutes = parseScheduleTimeEndpoint(endPart);

  if (startMinutes === null || endMinutes === null) return null;

  // If a morning slot starts before 8 AM without AM/PM (e.g. "07:30 - 09:00"),
  // keep start in morning when paired with a morning end hour (8..11 without AM/PM).
  const startHasMeridiem = /\b(am|pm)\b/i.test(startPart);
  const endHasMeridiem = /\b(am|pm)\b/i.test(endPart);
  const endHourMatch = endPart.match(/^(\d{1,2})/);
  const endRawHour = endHourMatch ? Number(endHourMatch[1]) : null;
  if (
    !startHasMeridiem &&
    !endHasMeridiem &&
    startMinutes >= 18 * 60 &&
    startMinutes < 20 * 60 &&
    endRawHour !== null &&
    endRawHour >= 8 &&
    endRawHour <= 11
  ) {
    startMinutes -= 12 * 60;
  }

  if (endMinutes <= startMinutes && endMinutes + 12 * 60 <= 1440) {
    endMinutes += 12 * 60;
  }

  if (endMinutes <= startMinutes) return null;

  return {
    lectureStartMinutes: Math.min(1439, startMinutes),
    lectureEndMinutes: Math.min(1440, endMinutes),
  };
};

const formatDateDDMMYYYY = (yyyyMmDd = "") => {
  const parts = String(yyyyMmDd || "").split("-");
  if (parts.length !== 3) return "";
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
};

const extractLectureSlotsFromScheduleConfig = (slotsConfig = [], legacySchedule = null) => {
  let rawSlots = Array.isArray(slotsConfig) ? slotsConfig : [];

  if (rawSlots.length === 0 && legacySchedule) {
    const legacy = [];
    if (legacySchedule.slot1Time) {
      legacy.push({ id: "slot_1", type: "lecture", title: "Slot 1", time: legacySchedule.slot1Time });
    }
    if (legacySchedule.slot2Time) {
      legacy.push({ id: "slot_2", type: "lecture", title: "Slot 2", time: legacySchedule.slot2Time });
    }
    if (legacySchedule.slot3Time) {
      legacy.push({ id: "slot_3", type: "lecture", title: "Slot 3", time: legacySchedule.slot3Time });
    }
    rawSlots = legacy;
  }

  const lectureEntries = rawSlots.filter((s) => s && s.type !== "break");

  const parsedLectures = [];
  lectureEntries.forEach((entry, idx) => {
    const key = String(entry.id || `slot_${idx + 1}`).trim();
    const title = String(entry.title || `Slot ${idx + 1}`).trim();
    const timeStr = String(entry.time || "").trim();
    const range = parseScheduleTimeRange(timeStr);

    if (!range) return;

    parsedLectures.push({
      key,
      id: key,
      title,
      scheduleTime: timeStr,
      lectureStartMinutes: range.lectureStartMinutes,
      lectureEndMinutes: range.lectureEndMinutes,
      order: idx,
    });
  });

  parsedLectures.sort((a, b) => a.lectureStartMinutes - b.lectureStartMinutes || a.order - b.order);

  // Every day's feedback opens once the 1st lecture slot ends and remains open until 11:59 PM (end of day).
  const firstSlotEndMinutes =
    parsedLectures.length > 0 ? Math.min(1438, parsedLectures[0].lectureEndMinutes) : 680;
  const dayEndMinutes = 1439; // 11:59 PM (resets at 00:00 next day until next day's 1st slot ends)

  return parsedLectures.map((slot, index) => ({
    ...slot,
    order: index,
    feedbackStartMinutes: firstSlotEndMinutes,
    feedbackEndMinutes: dayEndMinutes,
    isActive: true,
  }));
};

const resolveDepartmentScheduleSlots = async (departmentDoc, todayDateYYYYMMDD) => {
  const templateType = inferTemplateType(
    `${departmentDoc?.name || ""} ${departmentDoc?.code || ""}`,
    departmentDoc?.reportConfig?.templateType || "",
    departmentDoc?.allowedCourses || []
  );
  const deptName = departmentDoc?.name || templateType;
  const legacyRegex = buildLegacyRegexForTemplate(templateType, deptName);
  const formattedToday = formatDateDDMMYYYY(todayDateYYYYMMDD);

  const deptConditions = [];
  if (departmentDoc?._id) {
    deptConditions.push({ departmentId: departmentDoc._id });
  }
  if (legacyRegex) {
    deptConditions.push({ departmentId: null, department: legacyRegex });
  }
  deptConditions.push({ departmentId: null, templateType });

  const deptScopeQuery = deptConditions.length === 1 ? deptConditions[0] : { $or: deptConditions };

  // Include both IST midnight (+05:30) and UTC midnight boundaries cleanly
  const todayStart = new Date(`${todayDateYYYYMMDD}T00:00:00.000+05:30`);
  const todayEnd = new Date(`${todayDateYYYYMMDD}T23:59:59.999Z`);

  const dateMatch = {
    $or: [
      ...(formattedToday ? [{ formattedDate: formattedToday }] : []),
      { scheduleDate: { $gte: todayStart, $lte: todayEnd } },
    ],
  };

  const selectFields =
    "department departmentId templateType formattedDate scheduleDate status slotsConfig slot1Time slot2Time slot3Time";

  let scheduleDoc = await DailySchedule.findOne({
    $and: [deptScopeQuery, dateMatch, { status: "published" }],
  })
    .select(selectFields)
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean();

  let scheduleSource = "today_schedule";

  if (!scheduleDoc) {
    scheduleDoc = await DailySchedule.findOne({
      $and: [deptScopeQuery, dateMatch],
    })
      .select(selectFields)
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();
  }

  if (!scheduleDoc) {
    scheduleDoc = await DailySchedule.findOne({
      $and: [deptScopeQuery, { status: "published" }],
    })
      .select(selectFields)
      .sort({ scheduleDate: -1, updatedAt: -1, createdAt: -1 })
      .lean();
    if (scheduleDoc) {
      scheduleSource = "latest_schedule";
    }
  }

  if (!scheduleDoc) {
    scheduleDoc = await DailySchedule.findOne(deptScopeQuery)
      .select(selectFields)
      .sort({ scheduleDate: -1, updatedAt: -1, createdAt: -1 })
      .lean();
    if (scheduleDoc) {
      scheduleSource = "latest_schedule";
    }
  }

  let baseSlots = [];
  if (scheduleDoc) {
    baseSlots = extractLectureSlotsFromScheduleConfig(scheduleDoc.slotsConfig, scheduleDoc);
  }

  if (baseSlots.length === 0) {
    const templateObj = DEPARTMENT_TEMPLATES[templateType] || DEPARTMENT_TEMPLATES.ITEG;
    const defaultBtechPreset =
      templateType === "BTECH"
        ? templateObj?.presets?.find((p) => p.id === "btech_four_slots")?.slotsConfig
        : null;
    const fallbackConfig = defaultBtechPreset || templateObj?.slotsConfig || [];
    baseSlots = extractLectureSlotsFromScheduleConfig(fallbackConfig, null);
    scheduleSource = "department_template";
  }

  return {
    templateType,
    scheduleSource,
    scheduleId: scheduleDoc?._id ? String(scheduleDoc._id) : null,
    scheduleDateFormatted: scheduleDoc?.formattedDate || formattedToday || "",
    slots: baseSlots,
  };
};

exports.resolveDepartmentScheduleSlots = resolveDepartmentScheduleSlots;
exports.parseScheduleTimeRange = parseScheduleTimeRange;
exports.extractLectureSlotsFromScheduleConfig = extractLectureSlotsFromScheduleConfig;
exports.DEPARTMENT_TEMPLATES = DEPARTMENT_TEMPLATES;
exports.inferTemplateType = inferTemplateType;
exports.buildLegacyRegexForTemplate = buildLegacyRegexForTemplate;
