/**
 * Department-specific Daily Schedule configurations & official templates
 * for ITEG, MEG, BEG, and B.Tech (SSEC).
 */

export const GLOBAL_SCHEDULE_ROLES = ["superadmin", "admin"];

export const detectScheduleTemplateType = (deptOrSchedule = {}) => {
  if (typeof deptOrSchedule === "string") {
    const upper = deptOrSchedule.toUpperCase().trim();
    if (["ITEG", "MEG", "BEG", "BTECH"].includes(upper)) return upper;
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
  }

  // 1. Explicit schedule templateType saved on DailySchedule document
  const explicit = deptOrSchedule?.templateType;
  if (["ITEG", "MEG", "BEG", "BTECH"].includes(explicit)) return explicit;

  // 2. Specific non-default reportConfig.templateType (ignore "ITEG_STANDARD" because it is the schema default for all depts)
  const reportType = deptOrSchedule?.reportConfig?.templateType || "";
  if (reportType === "MEG_WEIGHTED") return "MEG";
  if (reportType === "BEG_CUTOFF") return "BEG";
  if (reportType === "BTECH_STAGE") return "BTECH";

  // 3. Inspect department name, code, university, and allowedCourses
  const courseNames = Array.isArray(deptOrSchedule?.allowedCourses)
    ? deptOrSchedule.allowedCourses
        .map((c) => (typeof c === "string" ? c : c?.courseName || c?.name || ""))
        .join(" ")
    : "";

  const combined = [
    deptOrSchedule?.department,
    deptOrSchedule?.name,
    deptOrSchedule?.code,
    deptOrSchedule?.universityName,
    deptOrSchedule?.departmentId?.name,
    deptOrSchedule?.departmentId?.code,
    courseNames,
  ]
    .filter(Boolean)
    .join(" ")
    .toUpperCase();

  if (!combined) return "ITEG";

  // Check B.Tech / Engineering / SSEC first (note: B.Tech(IT) has "IT", so check before ITEG)
  if (
    combined.includes("BTECH") ||
    combined.includes("B.TECH") ||
    combined.includes("SSEC") ||
    combined.includes("ENGINEERING") ||
    combined.includes("RGPV") ||
    combined.includes("PROUDYOGIKI")
  ) {
    return "BTECH";
  }

  // Check MEG (Management / Commerce / BBA / B.Com / MBA)
  if (
    combined.includes("MEG") ||
    combined.includes("MANAGEMENT") ||
    combined.includes("COMMERCE") ||
    combined.includes("BBA") ||
    combined.includes("B.COM") ||
    combined.includes("BCOM") ||
    combined.includes("MBA")
  ) {
    return "MEG";
  }

  // Check BEG (Bio / Science / Biotech / Microbiology / B.Sc)
  // Note: "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT" is college name, so skip if it's only universityName;
  // check department name/code/courses cleanly first.
  const deptPrimary = [
    deptOrSchedule?.department,
    deptOrSchedule?.name,
    deptOrSchedule?.code,
    deptOrSchedule?.departmentId?.name,
    deptOrSchedule?.departmentId?.code,
    courseNames,
  ]
    .filter(Boolean)
    .join(" ")
    .toUpperCase();

  if (
    deptPrimary.includes("BEG") ||
    deptPrimary.includes("BIO") ||
    deptPrimary.includes("MICRO") ||
    deptPrimary.includes("SCIENCE") ||
    deptPrimary.includes("BSC") ||
    deptPrimary.includes("B.SC")
  ) {
    return "BEG";
  }

  return "ITEG";
};

export const DEPARTMENT_META = {
  ITEG: {
    key: "ITEG",
    label: "ITEG",
    fullName: "IT Excellence Group (ITEG)",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
    dotClass: "bg-orange-500",
    activeTabClass: "bg-orange-500 text-white border-orange-500 shadow-xs",
  },
  MEG: {
    key: "MEG",
    label: "MEG",
    fullName: "Management Excellence Group (MEG)",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dotClass: "bg-indigo-600",
    activeTabClass: "bg-[#0A2246] text-white border-[#0A2246] shadow-xs",
  },
  BEG: {
    key: "BEG",
    label: "BEG",
    fullName: "Bio Excellence Group (BEG)",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    dotClass: "bg-blue-500",
    activeTabClass: "bg-[#5D87E6] text-white border-[#5D87E6] shadow-xs",
  },
  BTECH: {
    key: "BTECH",
    label: "B.Tech",
    fullName: "Sant Singaji Engineering College (B.Tech)",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    dotClass: "bg-teal-600",
    activeTabClass: "bg-[#15305B] text-white border-[#15305B] shadow-xs",
  },
};

export const BTECH_COLUMN_THEMES = {
  blue: {
    label: "Sky Blue",
    headerBg: "#DCEBF7",
    cellBg: "#EBF4FC",
    yearHeaderBg: "#4486B8",
  },
  purple: {
    label: "Lavender",
    headerBg: "#E1DDF2",
    cellBg: "#EFEBF9",
    yearHeaderBg: "#4486B8",
  },
  green: {
    label: "Mint Green",
    headerBg: "#D4EDDA",
    cellBg: "#E6F5EA",
    yearHeaderBg: "#3B9B74",
  },
  pink: {
    label: "Soft Rose",
    headerBg: "#F6D2D8",
    cellBg: "#FBE9EC",
    yearHeaderBg: "#3B9B74",
  },
  amber: {
    label: "Warm Sand",
    headerBg: "#FDEBD0",
    cellBg: "#FEF5E7",
    yearHeaderBg: "#B9770E",
  },
};

export const FACULTY_SUGGESTIONS_BY_DEPT = {
  ITEG: [
    "Saheer Sir",
    "Tanushree Ma'am",
    "Shivalika Ma'am",
    "Anees Sir",
    "Himanshu Sir",
    "Anirudh Sir",
    "Yogendra Sir",
    "Sanjana Ma'am",
    "Archit Modi",
    "Asif Khan",
  ],
  MEG: [
    "Priyanshi Madam",
    "Poonam Madam",
    "Dinsha Madam",
    "Sameer Sir",
    "Asif Sir",
    "Kalyani Madam",
    "Rinki Madam",
    "Pragya Madam",
  ],
  BEG: [
    "Anil Sir",
    "Rama Ma'am",
    "Poorvi Ma'am",
    "RD Sir",
  ],
  BTECH: [
    "Akhilesh Sir",
    "Archit Sir",
    "Amisha Ma'am",
    "Shivani Ma'am",
    "Vinay Sir",
    "Girdhar Sir",
    "Shubham Sir",
    "Kalyani Ma'am",
    "Vikash Sir",
  ],
};

export const DEPARTMENT_TEMPLATE_DEFAULTS = {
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
    presets: [
      {
        id: "standard",
        name: "3 Slots (Standard)",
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
        name: "3 Slots (Extended)",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:40 AM" },
          { id: "break_1", type: "break", title: "Lunch Break", time: "11:40 AM to 12:20 PM" },
          { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:20 PM to 02:00 PM" },
          { id: "break_2", type: "break", title: "Tea break", time: "2:00 PM to 2:15 PM" },
          { id: "slot_3", type: "lecture", title: "Slot 3", time: "02:15 PM to 04:00 PM" },
        ],
      },
      {
        id: "four_slots",
        name: "4 Slots + Lunch",
        slotsConfig: [
          { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:15 AM" },
          { id: "slot_2", type: "lecture", title: "Slot 2", time: "11:15 AM to 12:30 PM" },
          { id: "break_1", type: "break", title: "Lunch Break", time: "12:30 PM to 01:15 PM" },
          { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:15 PM to 02:30 PM" },
          { id: "slot_4", type: "lecture", title: "Slot 4", time: "02:30 PM to 03:45 PM" },
        ],
      },
    ],
    rows: [
      {
        sNo: 1,
        className: "ITEG Lab 1",
        groupName: "ITEG 1A (1st-Year)",
        strength: 74,
        slots: {
          slot_1: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir )" },
          slot_2: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am )" },
          slot_3: { subject: "Practice", faculty: "Saheer Sir", rawText: "Practice (Saheer Sir)" },
        },
      },
      {
        sNo: 2,
        className: "F01",
        groupName: "FTP",
        strength: 20,
        slots: {
          slot_1: { subject: "DSA", faculty: "Shivalika Ma'am", rawText: "DSA (Shivalika Ma'am)" },
          slot_2: { subject: "Doubt Solving", faculty: "Shivalika Ma'am", rawText: "Doubt Solving (Shivalika Ma'am)" },
          slot_3: { subject: "Practice", faculty: "Anirudh Sir", rawText: "Practice (Anirudh Sir)" },
        },
      },
      {
        sNo: 3,
        className: "F02",
        groupName: "ITEG 1C - 2B",
        strength: 40,
        slots: {
          slot_1: { subject: "Apti. & Reasoning", faculty: "Anees Sir", rawText: "Apti. & Reasoning (Anees Sir)" },
          slot_2: { subject: "LinkedIn Check", faculty: "Anees Sir", rawText: "LinkedIn Check (Anees Sir)" },
          slot_3: { subject: "Practice", faculty: "Himanshu Sir", rawText: "Practice (Himanshu Sir)" },
        },
      },
      {
        sNo: 4,
        className: "F03",
        groupName: "ITEG 1A (1st-Year)",
        strength: 50,
        slots: {
          slot_1: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am)" },
          slot_2: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir)" },
          slot_3: { subject: "Practice", faculty: "Tanushree Ma'am", rawText: "Practice (Tanushree Ma'am)" },
        },
      },
      {
        sNo: 5,
        className: "F04",
        groupName: "ITEG 1B",
        strength: 43,
        slots: {
          slot_1: { subject: "Apti. & Reasoning", faculty: "Himanshu Sir", rawText: "Apti. & Reasoning (Himanshu Sir)" },
          slot_2: { subject: "LinkedIn Check", faculty: "Himanshu Sir", rawText: "LinkedIn Check (Himanshu Sir)" },
          slot_3: { subject: "Practice", faculty: "Yogendra Sir", rawText: "Practice (Yogendra Sir)" },
        },
      },
      {
        sNo: 6,
        className: "F05",
        groupName: "ITEG 2A",
        strength: 50,
        slots: {
          slot_1: { subject: "Number System", faculty: "Anirudh Sir", rawText: "Number System (Anirudh Sir )" },
          slot_2: { subject: "Task Checking", faculty: "Anirudh Sir", rawText: "Task Checking (Anirudh Sir)" },
          slot_3: { subject: "Practice", faculty: "Shivalika Ma'am", rawText: "Practice (Shivalika Ma'am)" },
        },
      },
      {
        sNo: 7,
        className: "English Lab",
        groupName: "UIUX",
        strength: 20,
        slots: {
          slot_1: { subject: "Practice", faculty: "Sanjana Ma'am", rawText: "Practice (Sanjana Ma'am)" },
          slot_2: { subject: "Practice", faculty: "", rawText: "Practice" },
          slot_3: { subject: "Practice", faculty: "", rawText: "Practice" },
        },
      },
    ],
    commonRooms: ["ITEG Lab 1", "ITEG Lab 2", "F01", "F02", "F03", "F04", "F05", "English Lab", "Seminar Hall"],
    commonGroups: ["ITEG 1A (1st-Year)", "ITEG 1B", "ITEG 1C - 2B", "ITEG 2A", "FTP", "UIUX"],
    commonSubjects: [
      "Tuple", "DSA", "Types of Tags", "Apti. & Reasoning", "Number System",
      "Doubt Solving", "LinkedIn Check", "Task Checking", "Practice", "UIUX", "Activity Lecture",
    ],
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
    commonRooms: ["MEG -1", "MEG-2", "MEG-3"],
    commonGroups: ["BBA-1", "BBA-2", "BBA", "B.Com"],
    commonSubjects: [
      "Retail Management", "Cost A/c", "Financial management", "Investment Management",
      "Interview Prep.", "PPOM", "Financial Accounting", "Book Review",
      "Corporate Law", "Retail", "CS", "Business enviroment", "Corporate A/C", "Aptitude & Reasoning",
    ],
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
    commonRooms: ["BEG -1", "BEG-2", "BEG-3", "Biotech Lab", "Micro Lab"],
    commonGroups: ["1A", "1B", "1C", "2A", "2B", "FTP"],
    commonSubjects: [
      "Anil Sir- Biotech", "Rama ma'am-Micro", "Poorvi Ma'am - chemistry", "RD Sir - Computer",
      "Biotech", "Micro", "Chemistry", "Computer",
    ],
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
    presets: [
      {
        id: "btech_combined",
        name: "B.Tech Combined (5 Slots)",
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
    commonRooms: ["SF-07", "SF-06", "SF-05", "UI/UX"],
    commonGroups: ["CSE/IT", "AI/ML", "CSE"],
    commonSubjects: [
      "ED", "Civil", "BCE", "Maths", "Physics", "Chemistry", "BEEE", "Mechanical",
      "Discrete Structure", "Digital System", "EEE", "Technical Communication",
      "Probability & Statistics", "Practice Session", "Level 1A", "Level 1B",
    ],
  },
};

export const getCurrentStaffContext = (authState = {}, departments = []) => {
  let storedUser = {};
  try {
    storedUser = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    storedUser = {};
  }

  const user = authState?.user || storedUser || {};
  const rawRole = authState?.role || user?.role || localStorage.getItem("role") || "";
  const normalizedRole = String(rawRole).toLowerCase().trim().replace(/[\s-]+/g, "_");
  const role = normalizedRole === "cordinator" ? "coordinator" : normalizedRole;
  const isGlobalRole = GLOBAL_SCHEDULE_ROLES.includes(role);

  const userDeptId = user?.departmentId?._id || user?.departmentId || "";
  const userDeptName = user?.department || "";

  let matchedDept = null;
  if (Array.isArray(departments) && departments.length > 0) {
    if (userDeptId) {
      matchedDept = departments.find((d) => String(d._id) === String(userDeptId));
    }
    if (!matchedDept && userDeptName) {
      const targetType = detectScheduleTemplateType(userDeptName);
      matchedDept =
        departments.find((d) => String(d.name || "").toLowerCase() === String(userDeptName).toLowerCase()) ||
        departments.find((d) => detectScheduleTemplateType(d) === targetType);
    }
  }

  const templateType = detectScheduleTemplateType(matchedDept || { department: userDeptName });

  return {
    role,
    isGlobalRole,
    departmentId: matchedDept?._id || userDeptId || "",
    departmentName: matchedDept?.name || userDeptName || DEPARTMENT_META[templateType]?.label || "ITEG",
    templateType,
    matchedDept,
  };
};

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

/**
 * Extracts normalized faculty names from a cell's text (or slot object).
 * Supports both "Subject (Faculty)" and BEG "Faculty - Subject" formats.
 */
export const extractFacultyNames = (cellOrText, templateType = "ITEG") => {
  let rawText = "";
  let explicitFaculty = "";

  if (typeof cellOrText === "string") {
    rawText = cellOrText.trim();
  } else if (cellOrText && typeof cellOrText === "object") {
    rawText = String(cellOrText.rawText || "").trim();
    explicitFaculty = String(cellOrText.faculty || "").trim();
    if (!rawText && explicitFaculty) {
      rawText = explicitFaculty;
    }
  }

  let facultySegment = "";
  const parenMatch = rawText.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) {
    facultySegment = parenMatch[1].trim();
  } else if (explicitFaculty) {
    facultySegment = explicitFaculty;
  } else if (templateType === "BEG" && rawText.includes("-")) {
    // BEG format: "Anil Sir- Biotech" or "Poorvi Ma'am - chemistry"
    const dashParts = rawText.split("-");
    if (dashParts.length >= 2) {
      facultySegment = dashParts[0].trim();
    }
  } else if (rawText.includes("-")) {
    const dashParts = rawText.split("-");
    const honorificRegex = /\b(sir|ma'?am|madam|mam|dr\.?|prof\.?)\b/i;
    const matchedPart = dashParts.find((p) => honorificRegex.test(p));
    if (matchedPart) {
      facultySegment = matchedPart.trim();
    }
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
};

const getRowSlotData = (row, slotId) =>
  row?.slots?.[slotId] ||
  (slotId === "slot_1"
    ? row?.slot1
    : slotId === "slot_2"
    ? row?.slot2
    : slotId === "slot_3"
    ? row?.slot3
    : row?.[slotId]) ||
  {};

/**
 * Computes 2D rowSpan + colSpan occupancy for row-oriented templates (ITEG & BEG).
 * rows = Y axis, slotsConfig = X axis.
 */
export const buildClassGridSpanMap = (rows = [], slotsConfig = []) => {
  const rowCount = Array.isArray(rows) ? rows.length : 0;
  const colCount = Array.isArray(slotsConfig) ? slotsConfig.length : 0;
  const occupied = Array.from({ length: rowCount }, () => Array(colCount).fill(false));
  const map = {};
  const coverage = {};

  slotsConfig.forEach((slot) => {
    map[slot.id] = Array.from({ length: rowCount }, () => ({
      isRendered: false,
      rowSpan: 1,
      colSpan: 1,
    }));
    coverage[slot.id] = Array(rowCount).fill(null);
  });

  if (rowCount === 0 || colCount === 0) {
    return { map, coverage };
  }

  slotsConfig.forEach((slot, sIdx) => {
    if (slot.type === "break" || slot.isMerged) {
      map[slot.id][0] = { isRendered: true, rowSpan: rowCount, colSpan: 1 };
      for (let rIdx = 0; rIdx < rowCount; rIdx++) {
        occupied[rIdx][sIdx] = true;
        if (rIdx > 0) {
          map[slot.id][rIdx] = { isRendered: false, rowSpan: 1, colSpan: 1 };
        }
      }
    }
  });

  for (let rIdx = 0; rIdx < rowCount; rIdx++) {
    for (let sIdx = 0; sIdx < colCount; sIdx++) {
      const slot = slotsConfig[sIdx];
      if (!slot || slot.type === "break" || slot.isMerged || occupied[rIdx][sIdx]) continue;

      const cell = getRowSlotData(rows[rIdx], slot.id);
      const reqRow = Math.max(1, Number(cell.rowSpan) || 1);
      const reqCol = Math.max(1, Number(cell.colSpan) || 1);

      let allowedCol = 1;
      for (let c = sIdx + 1; c < colCount && allowedCol < reqCol; c++) {
        const nextSlot = slotsConfig[c];
        if (!nextSlot || nextSlot.type === "break" || nextSlot.isMerged || occupied[rIdx][c]) {
          break;
        }
        allowedCol++;
      }

      let allowedRow = 1;
      for (let r = rIdx + 1; r < rowCount && allowedRow < reqRow; r++) {
        let canExtendRow = true;
        for (let c = sIdx; c < sIdx + allowedCol; c++) {
          if (occupied[r][c]) {
            canExtendRow = false;
            break;
          }
        }
        if (!canExtendRow) break;
        allowedRow++;
      }

      const owner = {
        startRowIdx: rIdx,
        startSlotId: slot.id,
        startSlotIdx: sIdx,
        rowSpan: allowedRow,
        colSpan: allowedCol,
        cell,
      };

      for (let r = rIdx; r < rIdx + allowedRow; r++) {
        for (let c = sIdx; c < sIdx + allowedCol; c++) {
          occupied[r][c] = true;
          coverage[slotsConfig[c].id][r] = owner;
        }
      }

      map[slot.id][rIdx] = {
        isRendered: true,
        rowSpan: allowedRow,
        colSpan: allowedCol,
      };
    }
  }

  return { map, coverage };
};

/**
 * Computes 2D rowSpan + colSpan occupancy for slot-on-row templates (MEG & BTECH).
 * slotsConfig = Y axis, cols = X axis.
 */
export const buildSlotGridSpanMap = (slotsConfig = [], cols = [], cells = {}) => {
  const rowCount = Array.isArray(slotsConfig) ? slotsConfig.length : 0;
  const colCount = Array.isArray(cols) ? cols.length : 0;
  const occupied = Array.from({ length: rowCount }, () => Array(colCount).fill(false));
  const map = {};
  const coverage = {};

  slotsConfig.forEach((slot) => {
    map[slot.id] = {};
    coverage[slot.id] = {};
    cols.forEach((col) => {
      map[slot.id][col.id] = { isRendered: false, rowSpan: 1, colSpan: 1 };
      coverage[slot.id][col.id] = null;
    });
  });

  for (let sIdx = 0; sIdx < rowCount; sIdx++) {
    const slot = slotsConfig[sIdx];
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
        const nextSlot = slotsConfig[r];
        if (!nextSlot || nextSlot.type === "break" || nextSlot.isMerged) break;
        let canExtendRow = true;
        for (let c = cIdx; c < cIdx + allowedCol; c++) {
          if (occupied[r][c]) {
            canExtendRow = false;
            break;
          }
        }
        if (!canExtendRow) break;
        allowedRow++;
      }

      const owner = {
        startSlotIdx: sIdx,
        startSlotId: slot.id,
        startColIdx: cIdx,
        startColId: col.id,
        rowSpan: allowedRow,
        colSpan: allowedCol,
        cell,
      };

      for (let r = sIdx; r < sIdx + allowedRow; r++) {
        for (let c = cIdx; c < cIdx + allowedCol; c++) {
          occupied[r][c] = true;
          coverage[slotsConfig[r].id][cols[c].id] = owner;
        }
      }

      map[slot.id][col.id] = {
        isRendered: true,
        rowSpan: allowedRow,
        colSpan: allowedCol,
      };
    }
  }

  return { map, coverage };
};

/**
 * Validates that no faculty is assigned to more than one class/batch in the same lecture slot.
 * Returns { conflicts: [...], conflictingCellKeys: Set<string> }.
 * Cell key formats:
 * - ITEG/BEG: `${slotId}::row::${rowIdx}`
 * - MEG: `${slotId}::col::${colId}`
 * - BTECH: `${slotId}::col::${colId}`
 */
export const findFacultySlotConflicts = (schedule = {}) => {
  const templateType = detectScheduleTemplateType(schedule);
  const slotsConfig = Array.isArray(schedule.slotsConfig) ? schedule.slotsConfig : [];
  const rows = Array.isArray(schedule.rows) ? schedule.rows : [];
  const megColumns = Array.isArray(schedule.megColumns) ? schedule.megColumns : [];
  const megCells = schedule.megCells || {};
  const btechColumns = Array.isArray(schedule.btechColumns) ? schedule.btechColumns : [];
  const btechCells = schedule.btechCells || {};

  const conflicts = [];
  const conflictingCellKeys = new Set();

  if (templateType === "MEG" || templateType === "BTECH") {
    const cols = templateType === "MEG" ? megColumns : btechColumns;
    const cells = templateType === "MEG" ? megCells : btechCells;
    const { coverage } = buildSlotGridSpanMap(slotsConfig, cols, cells);

    slotsConfig.forEach((slot) => {
      if (slot.type === "break" || slot.isMerged) return;
      const seen = new Map();
      const processedOwners = new Set();

      cols.forEach((col, cIdx) => {
        const owner = coverage?.[slot.id]?.[col.id];
        if (!owner) return;

        const ownerKey = `${owner.startSlotId}::col::${owner.startColId}`;
        if (processedOwners.has(ownerKey)) return;
        processedOwners.add(ownerKey);

        const label =
          templateType === "MEG"
            ? owner.colSpan > 1
              ? `${col.classGroup || "Class"} (${cols
                  .slice(cIdx, cIdx + owner.colSpan)
                  .map((c) => c.detailLabel)
                  .join(" + ")})`
              : `${col.classGroup || "Class"} (${col.detailLabel || col.id})`
            : owner.colSpan > 1
            ? cols
                .slice(cIdx, cIdx + owner.colSpan)
                .map((c) => `${c.yearLabel || ""} - ${c.branchName || c.classroom || c.id}`.replace(/^\s*-\s*/, ""))
                .join(" + ")
            : `${col.yearLabel || ""} - ${col.branchName || col.classroom || col.id}`.replace(/^\s*-\s*/, "");

        const faculties = extractFacultyNames(owner.cell, templateType);
        faculties.forEach(({ norm, display }) => {
          if (seen.has(norm)) {
            const entry = seen.get(norm);
            entry.locations.push(label);
            entry.cellKeys.push(ownerKey);
          } else {
            seen.set(norm, { display, locations: [label], cellKeys: [ownerKey] });
          }
        });
      });

      seen.forEach((entry) => {
        if (entry.locations.length > 1) {
          entry.cellKeys.forEach((k) => conflictingCellKeys.add(k));
          conflicts.push({
            slotId: slot.id,
            slotTitle: slot.title || slot.id,
            slotTime: slot.time || "",
            facultyName: entry.display,
            classes: entry.locations,
          });
        }
      });
    });

    return { conflicts, conflictingCellKeys };
  }

  // ITEG & BEG (row-oriented)
  const { coverage } = buildClassGridSpanMap(rows, slotsConfig);

  slotsConfig.forEach((slot) => {
    if (slot.type === "break" || slot.isMerged) return;
    const seen = new Map();
    const processedOwners = new Set();

    rows.forEach((row, rIdx) => {
      const owner = coverage?.[slot.id]?.[rIdx];
      if (!owner) return;

      const ownerKey = `${owner.startSlotId}::row::${owner.startRowIdx}`;
      if (processedOwners.has(ownerKey)) return;
      processedOwners.add(ownerKey);

      const label =
        owner.rowSpan > 1
          ? rows
              .slice(rIdx, rIdx + owner.rowSpan)
              .map((r, offset) => r.className || r.groupName || `Row ${rIdx + offset + 1}`)
              .join(" + ")
          : row.className || row.groupName || `Row ${rIdx + 1}`;

      const faculties = extractFacultyNames(owner.cell, templateType);
      faculties.forEach(({ norm, display }) => {
        if (seen.has(norm)) {
          const entry = seen.get(norm);
          entry.locations.push(label);
          entry.cellKeys.push(ownerKey);
        } else {
          seen.set(norm, { display, locations: [label], cellKeys: [ownerKey] });
        }
      });
    });

    seen.forEach((entry) => {
      if (entry.locations.length > 1) {
        entry.cellKeys.forEach((k) => conflictingCellKeys.add(k));
        conflicts.push({
          slotId: slot.id,
          slotTitle: slot.title || slot.id,
          slotTime: slot.time || "",
          facultyName: entry.display,
          classes: entry.locations,
        });
      }
    });
  });

  return { conflicts, conflictingCellKeys };
};
