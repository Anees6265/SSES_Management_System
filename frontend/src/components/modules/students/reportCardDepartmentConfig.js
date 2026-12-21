import itegLogo from "../../../assets/images/iteg-logo.png";
import itegLogoDark from "../../../assets/images/iteg-logo-dark.png";
import megLogo from "../../../assets/images/meg-logo.png";
import megLogoDark from "../../../assets/images/meg-logo-dark.png";
import begLogo from "../../../assets/images/beg-logo.png";
import begLogoDark from "../../../assets/images/beg-logo-dark.png";
import ssecLogo from "../../../assets/images/ssec-logo.png";
import ssecLogoDark from "../../../assets/images/ssec-logo-dark.png";

/**
 * Department-specific configuration for Student Report Cards
 * Handles tailored interview readiness, mock assessments, growth areas, and subject defaults
 * for BEG (Bio), MEG (Management), B.Tech (Engineering), and ITEG (IT).
 */

export const getDepartmentLogo = (deptType, isDark = false) => {
  switch (deptType) {
    case "BTECH":
      return isDark ? ssecLogoDark : ssecLogo;
    case "BEG":
      return isDark ? begLogoDark : begLogo;
    case "MEG":
      return isDark ? megLogoDark : megLogo;
    case "ITEG":
    default:
      return isDark ? itegLogoDark : itegLogo;
  }
};

export const detectDepartment = (student = {}, reportCardData = {}) => {
  const templateType = reportCardData?.templateType || "";
  const deptCode = (
    student?.subDepartmentId?.departmentId?.code ||
    student?.departmentId?.code ||
    student?.department ||
    ""
  ).toUpperCase();
  const deptName = (
    student?.subDepartmentId?.departmentId?.name ||
    student?.subDepartmentId?.name ||
    student?.department ||
    ""
  ).toUpperCase();
  const courseUpper = (student?.course || student?.subDepartmentId?.name || "").toUpperCase();

  // 1. BEG (Bio / Biotechnology / Microbiology / Biology / Science)
  if (
    templateType === "BEG_CUTOFF" ||
    deptCode.includes("BEG") ||
    deptName.includes("BEG") ||
    deptName.includes("BIO") ||
    deptName.includes("MICRO") ||
    deptName.includes("SCIENCE") ||
    courseUpper.includes("BIO") ||
    courseUpper.includes("MICRO")
  ) {
    return "BEG";
  }

  // 2. MEG (Management / BBA / MBA / Commerce / B.Com)
  if (
    templateType === "MEG_WEIGHTED" ||
    deptCode.includes("MEG") ||
    deptName.includes("MEG") ||
    deptName.includes("MANAGEMENT") ||
    deptName.includes("COMMERCE") ||
    ["BBA", "BCOM", "MBA", "MCOM"].some(c => courseUpper.includes(c))
  ) {
    return "MEG";
  }

  // 3. B.Tech (Engineering / SSEC / CSE / AIML / IT branches under B.Tech)
  if (
    templateType === "BTECH_STAGE" ||
    deptCode.includes("CSE") ||
    deptCode.includes("BTECH") ||
    deptCode.includes("B-001") ||
    deptCode.includes("SSEC") ||
    deptCode.includes("ENG") ||
    deptName.includes("ENGINEERING") ||
    deptName.includes("B.TECH") ||
    deptName.includes("BTECH") ||
    deptName.includes("SSEC") ||
    courseUpper.includes("B.TECH") ||
    courseUpper.includes("BTECH") ||
    courseUpper.includes("ENGINEERING") ||
    courseUpper === "CSE" ||
    courseUpper.includes("AIML") ||
    courseUpper.includes("AI/ML") ||
    (courseUpper === "IT" && (deptName.includes("BTECH") || deptCode.includes("B-001")))
  ) {
    return "BTECH";
  }

  // 4. Default: ITEG (IT Excellence Group - BCA, Diploma, etc.)
  return "ITEG";
};

export const DEPARTMENT_CONFIGS = {
  BEG: {
    name: "Bio Excellence Group (BEG)",
    shortName: "BEG",
    interviewSubtitle: "Laboratory methodology, biosafety standards, scientific articulation & research viva composure",
    interviewSectionTitle: "7. Bio-Sciences Interview & Lab Viva Evaluation",
    interviewItems: [
      { itemName: "Laboratory Protocol & Technique Depth", value: 0, maxMarks: 5 },
      { itemName: "Scientific Communication & Articulation", value: 0, maxMarks: 5 },
      { itemName: "Biosafety, QC & Laboratory Compliance", value: 0, maxMarks: 5 },
      { itemName: "Experimental Analysis & Problem Solving", value: 0, maxMarks: 5 },
      { itemName: "Technical Viva & Research Defense", value: 0, maxMarks: 5 },
      { itemName: "Overall Bio-Science Recommendation", value: 0, maxMarks: 5 }
    ],
    mockGrowthAreas: [
      "Advanced instrumental analysis (HPLC & Spectrophotometry) & biochemical assay troubleshooting",
      "Pharma/QC regulatory mock interview composure and standard operating procedure (SOP) articulation",
      "Scientific research viva confidence and protocol methodology defense under time constraints"
    ],
    strengths: "Aseptic laboratory techniques, Biochemical analysis, Scientific documentation, Strict protocol adherence",
    defaultSubjects: []
  },
  MEG: {
    name: "Management Excellence Group (MEG)",
    shortName: "MEG",
    interviewSubtitle: "Business acumen, domain depth, corporate communication & executive composure",
    interviewSectionTitle: "7. Management Interview & Mock Assessment",
    interviewItems: [
      { itemName: "Business & Domain Knowledge", value: 0, maxMarks: 5 },
      { itemName: "Business Communication & Articulation", value: 0, maxMarks: 5 },
      { itemName: "Confidence & Executive Presence", value: 0, maxMarks: 5 },
      { itemName: "Case Analysis & Problem Solving", value: 0, maxMarks: 5 },
      { itemName: "Commercial Acumen & Practical Logic", value: 0, maxMarks: 5 },
      { itemName: "Overall Managerial Recommendation", value: 0, maxMarks: 5 }
    ],
    mockGrowthAreas: [
      "Financial modeling, data analytics & spreadsheet simulation practice",
      "Executive mock interview composure and structured case answering (STAR framework)",
      "Strategic marketing & corporate case competition readiness"
    ],
    strengths: "Strategic business thinking, Case analysis, Professional networking, Team leadership",
    defaultSubjects: []
  },
  BTECH: {
    name: "Sant Singaji Engineering College (B.Tech)",
    shortName: "B.Tech",
    interviewSubtitle: "Engineering fundamentals, system architecture, technical viva & problem-solving under pressure",
    interviewSectionTitle: "7. Engineering Viva & Mock Assessment",
    interviewItems: [
      { itemName: "Engineering Fundamentals & Core Concepts", value: 0, maxMarks: 5 },
      { itemName: "System Design & Technical Architecture", value: 0, maxMarks: 5 },
      { itemName: "Analytical Problem Solving & Troubleshooting", value: 0, maxMarks: 5 },
      { itemName: "Technical Viva & Project Defense", value: 0, maxMarks: 5 },
      { itemName: "Engineering Practical & Tool Proficiency", value: 0, maxMarks: 5 },
      { itemName: "Overall Engineering Recommendation", value: 0, maxMarks: 5 }
    ],
    mockGrowthAreas: [
      "Complex system architecture, circuit/load analysis & design calculations",
      "Technical viva confidence and rapid engineering troubleshooting under pressure",
      "Capstone engineering prototype demonstration and technical defense"
    ],
    strengths: "Engineering fundamentals, Mathematical modeling, Technical design & CAD, System troubleshooting",
    defaultSubjects: []
  },
  ITEG: {
    name: "Information Technology & Emerging Growth (ITEG)",
    shortName: "ITEG",
    interviewSubtitle: "Technical depth, data structures, coding fluency, articulate communication & live coding composure",
    interviewSectionTitle: "7. Technical Interview & Mock Assessment",
    interviewItems: [
      { itemName: "Core CS & Technical Knowledge", value: 0, maxMarks: 5 },
      { itemName: "Data Structures & Problem Solving", value: 0, maxMarks: 5 },
      { itemName: "Technical Communication & Articulation", value: 0, maxMarks: 5 },
      { itemName: "Confidence & Live Coding Composure", value: 0, maxMarks: 5 },
      { itemName: "Answer Quality & Architectural Precision", value: 0, maxMarks: 5 },
      { itemName: "Overall Technical Recommendation", value: 0, maxMarks: 5 }
    ],
    mockGrowthAreas: [
      "Advanced system design and complex algorithmic interview practice (LeetCode / HackerRank)",
      "Live coding mock interview confidence and structured answering under time limits",
      "Deep-dive portfolio projects demonstrating end-to-end architectures"
    ],
    strengths: "Problem solving, Full stack development, Clean code structuring, Logical thinking",
    defaultSubjects: []
  }
};

export const mapInterviewItemName = (itemName, deptType) => {
  if (!itemName) return "";
  if (itemName === "Technical Knowledge") {
    if (deptType === "MEG") return "Business & Domain Knowledge";
    if (deptType === "BEG") return "Laboratory Protocol & Technique Depth";
    if (deptType === "BTECH") return "Engineering Fundamentals & Core Concepts";
    return "Core CS & Technical Knowledge";
  }
  if (itemName === "Problem Solving") {
    if (deptType === "MEG") return "Case Analysis & Problem Solving";
    if (deptType === "BEG") return "Experimental Analysis & Problem Solving";
    if (deptType === "BTECH") return "Analytical Problem Solving & Troubleshooting";
    return "Data Structures & Problem Solving";
  }
  if (itemName === "Communication") {
    if (deptType === "MEG") return "Business Communication & Articulation";
    if (deptType === "BEG") return "Scientific Communication & Articulation";
    return "Technical Communication & Articulation";
  }
  if (itemName === "Overall Interview Rating" || itemName === "Overall Interview Recommendation") {
    if (deptType === "MEG") return "Overall Managerial Recommendation";
    if (deptType === "BEG") return "Overall Bio-Science Recommendation";
    if (deptType === "BTECH") return "Overall Engineering Recommendation";
    return "Overall Technical Recommendation";
  }
  return itemName;
};
