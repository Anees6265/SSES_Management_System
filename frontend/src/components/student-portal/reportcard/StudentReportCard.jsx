import React, { useMemo, useState } from "react";
import {
  MdSchool,
  MdStar,
  MdStarBorder,
  MdWork,
  MdCheckCircle,
  MdEmojiEvents,
  MdBarChart,
  MdPerson,
  MdVerified,
  MdSports
} from "react-icons/md";
import {
  FaDownload,
  FaPrint,
  FaGraduationCap,
  FaLaptopCode,
  FaBrain,
  FaClipboardCheck,
  FaRocket,
  FaTrophy,
  FaCheck,
  FaStar,
  FaStarHalfAlt,
  FaRegStar,
  FaUserTie,
  FaProjectDiagram,
  FaAward
} from "react-icons/fa";
import { RiDoubleQuotesL } from "react-icons/ri";
import { useGetMyReportCardQuery, useGetMyStudentProfileQuery, useGetMyStudentTasksQuery } from "../../../redux/api/studentApi";
import collegeLogo from "../../../assets/images/logo-ssism.png";
import itegLogo from "../../../assets/images/iteg-logo.png";
import megLogo from "../../../assets/images/meg-logo.png";
import begLogo from "../../../assets/images/beg-logo.png";
import ssecLogo from "../../../assets/images/ssec-logo.png";
import { PDFDownloadLink } from "@react-pdf/renderer";
import StudentReportPDF from "../../modules/students/StudentReportPDF";
import { detectDepartment, DEPARTMENT_CONFIGS, mapInterviewItemName, getDepartmentLogo } from "../../modules/students/reportCardDepartmentConfig";
import Loader from "../../shared/loader/Loader";
import InternshipHistorySection from "../../shared/InternshipHistorySection";
import EmptyState from "../../shared/empty-state/EmptyState";
import { useStudentTheme } from "../../../utils/studentTheme";

// ── Helpers ───────────────────────────────────────────────────────────────────

const translateLevelName = (name) => {
  if (!name) return "1st Year";
  const cleaned = name.trim().toLowerCase();
  if (cleaned.includes("level 1") || cleaned.includes("1a") || cleaned.includes("1b") || cleaned.includes("1c")) return "1st Year";
  if (cleaned.includes("level 2") || cleaned.includes("2a") || cleaned.includes("2b") || cleaned.includes("2c")) return "2nd Year";
  if (cleaned.includes("level 3") || cleaned.includes("3a") || cleaned.includes("3b") || cleaned.includes("3c")) return "3rd Year";
  if (cleaned.includes("level 4") || cleaned.includes("4a") || cleaned.includes("4b") || cleaned.includes("4c")) return "4th Year";

  const numMatch = name.match(/\d+/);
  if (numMatch) {
    const num = numMatch[0];
    if (num === "1") return "1st Year";
    if (num === "2") return "2nd Year";
    if (num === "3") return "3rd Year";
    if (num === "4") return "4th Year";
    return `${num}th Year`;
  }
  return name;
};

const gradeColor = (g = "") => {
  const u = g.toUpperCase();
  if (["A+", "A"].includes(u)) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (["B+", "B"].includes(u)) return "bg-orange-50 text-orange-700 border-orange-200";
  if (["C+", "C"].includes(u)) return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
};

const readinessBadge = (s = "") => {
  if (["Ready", "Created", "Updated", "Completed"].includes(s))
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (["In Progress", "Need to improve"].includes(s))
    return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-rose-50 text-rose-600 border-rose-200";
};

const StarRating = ({ rating = 4, max = 5, size = "text-xs" }) => {
  const { isDark } = useStudentTheme();
  const numericRating = typeof rating === "number" ? rating : parseFloat(rating) || 0;
  return (
    <div className={`flex items-center gap-0.5 text-amber-400 ${size}`}>
      {Array.from({ length: max }, (_, i) => {
        const diff = numericRating - i;
        if (diff >= 1) return <FaStar key={i} />;
        if (diff >= 0.5) return <FaStarHalfAlt key={i} />;
        return <FaRegStar key={i} className={isDark ? "text-zinc-600" : "text-slate-200"} />;
      })}
    </div>
  );
};

// ── Connected Level Stepper Component (Mobile Responsive) ─────────────────────

function LevelJourneyStepper({ levels = ['1A', '1B', '1C', '2A', '2B', '2C'], currentLevel = '1A' }) {
  const currentIndex = useMemo(() => {
    const idx = levels.indexOf(currentLevel);
    return idx === -1 ? 0 : idx;
  }, [levels, currentLevel]);

  const fillPercent = useMemo(() => {
    if (levels.length <= 1) return 0;
    return (currentIndex / (levels.length - 1)) * 100;
  }, [levels.length, currentIndex]);

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-3.5 sm:p-7 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-slate-800">Academic Progression</h3>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
            Current: <span className="font-bold text-orange-600">Level {currentLevel}</span> · SSISM Milestone Tracker
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <span className="text-[11px] sm:text-xs font-semibold px-2.5 py-0.5 sm:py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200 tabular-nums whitespace-nowrap">
            {Math.round(fillPercent)}% Completed
          </span>
          <span className="sm:hidden text-[10px] font-semibold text-slate-400 whitespace-nowrap">
            Swipe →
          </span>
        </div>
      </div>

      {/* Horizontal Scroll wrapper on small mobile */}
      <div className="overflow-x-auto pb-2 pt-6 sm:pt-8 scrollbar-none touch-pan-x -mx-1 px-1">
        <div className="min-w-[440px] sm:min-w-0 px-2 sm:px-6">
          <div className="relative flex items-center justify-between">
            {/* Track Background */}
            <div className="absolute left-5 right-5 top-1/2 -translate-y-1/2 h-1.5 bg-slate-100 rounded-full z-0" />

            {/* Filled Progress Line */}
            <div
              className="absolute left-5 top-1/2 -translate-y-1/2 h-1.5 bg-gradient-to-r from-emerald-500 via-amber-500 to-orange-500 rounded-full transition-all duration-700 z-0"
              style={{ width: `calc((100% - 40px) * ${fillPercent / 100})` }}
            />

            {/* Stepper Nodes */}
            {levels.map((lvl, i) => {
              const isPassed = i < currentIndex;
              const isCurrent = i === currentIndex;
              const isUpcoming = i > currentIndex;

              return (
                <div key={lvl} className="flex flex-col items-center relative z-10">
                  <div
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center font-bold text-xs sm:text-sm transition-all duration-300 shadow-xs ${isPassed
                        ? "bg-emerald-500 text-white shadow-emerald-200 shadow-sm"
                        : isCurrent
                          ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white ring-4 ring-orange-100 shadow-md scale-105"
                          : "bg-white text-slate-400 border border-slate-200"
                      }`}
                  >
                    {isPassed ? <FaCheck className="text-[10px] sm:text-xs" /> : lvl}
                  </div>

                  <div className="flex flex-col items-center mt-1.5">
                    <span
                      className={`text-[10px] sm:text-[11px] font-bold ${isCurrent
                          ? "text-orange-600"
                          : isPassed
                            ? "text-emerald-700"
                            : "text-slate-400"
                        }`}
                    >
                      {lvl}
                    </span>

                    {isPassed && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-0.5" />
                    )}
                    {isCurrent && (
                      <span className="text-[8px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 mt-0.5 leading-none">
                        Now
                      </span>
                    )}
                    {isUpcoming && (
                      <span className="text-[8px] text-slate-300 mt-0.5">—</span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Final Placement Goal */}
            <div className="flex flex-col items-center relative z-10">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm shadow-amber-200">
                <FaTrophy className="text-xs sm:text-sm" />
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-amber-600 mt-1.5">Goal</span>
              <span className="text-[8px] font-medium text-slate-400 mt-0.5">Placed</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


// ── Main StudentReportCard Component ──────────────────────────────────────────

export default function StudentReportCard() {
  const [mobileTab, setMobileTab] = useState("all"); // "all" | "overview" | "subjects" | "skills" | "feedback"

  const { data: rcData, isLoading: rcLoading } = useGetMyReportCardQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: profileData, isLoading: profileLoading } = useGetMyStudentProfileQuery();
  const { data: tasksData } = useGetMyStudentTasksQuery();


  const { isDark } = useStudentTheme();
  const isLoading = rcLoading || profileLoading;

  const raw = profileData?.data?.data || profileData?.data || profileData || {};
  const rc = rcData?.data?.data || rcData?.data || null;
  const name = `${raw.firstName || ""} ${raw.lastName || ""}`.trim() || "Student";
  const initials = name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() || "ST";
  const currentSubLevel = raw.currentSubLevelId?.name || raw.currentLevel || "1A";
  const currentYear = raw.year || raw?.data?.year || translateLevelName(raw.currentLevelId?.name || raw.currentLevel);
  const deptType = detectDepartment(raw, rc);
  const deptConfig = DEPARTMENT_CONFIGS[deptType] || DEPARTMENT_CONFIGS.ITEG;
  const isMeg = deptType === "MEG";
  const isBeg = deptType === "BEG";
  const isBTech = deptType === "BTECH";
  const departmentName = raw.subDepartmentId?.departmentId?.name || raw.subDepartmentId?.departmentId?.code || deptConfig.name;
  const departmentLogo = getDepartmentLogo(deptType, isDark);
  const collegeName = isBTech ? "Sant Singaji Engineering College" : "Sant Singaji Institute of Science & Management";
  const batchYear = rc?.batchYear || raw.batchYear || raw.sessionId?.name || "2025–26";
  const overallGrade = rc?.overallGrade || "—";

  // Parse Dynamic Sections if available
  const dynamicSections = rc?.dynamicSections || [];
  const getSection = (type) => dynamicSections.find(s => s.sectionType === type);

  const subjectPerformanceSection = getSection("SubjectPerformanceTable");
  const softSkillsSection = getSection("SoftSkillsRating");
  const interviewSection = useMemo(() => {
    const matches = dynamicSections.filter(
      s => s?.sectionType === "InterviewRating" || (s?.sectionName || "").toLowerCase().includes("interview")
    );
    return matches.find(s => Array.isArray(s.items) && s.items.length > 0) || matches[0] || null;
  }, [dynamicSections]);
  const careerReadinessSection = getSection("CareerStatus");
  const strengthsImprovementSection = getSection("StrengthsImprovement");

  // Check if student profile has resume attached
  const hasResumeInProfile = useMemo(() => {
    return Boolean(
      raw?.placement?.resumeURL ||
      raw?.resumeURL ||
      raw?.resume ||
      raw?.resumeUrl ||
      raw?.resume_url ||
      raw?.studentPlacement?.resumeURL ||
      raw?.documents?.some(d => (d?.title || "").toLowerCase().includes("resume") && (d?.fileURL || d?.url))
    );
  }, [raw]);

  // Dynamic Career / Placement Readiness Check (Defaults to "Not Ready")
  const isCareerReady = useMemo(() => {
    const pr = (rc?.careerReadiness?.placementReady || "").trim();
    if (["Ready", "Ready for Placement", "Ready for Interview", "Ready for Drive"].includes(pr)) {
      return true;
    }

    const items = careerReadinessSection?.items || [];
    const placementItem = items.find((it) => (it.itemName || "").toLowerCase().includes("placement"));
    if (placementItem && ["ready", "completed", "cleared"].includes((placementItem.value || "").toLowerCase().trim())) {
      return true;
    }

    const resumeItem = items.find((it) => (it.itemName || "").toLowerCase().includes("resume"));
    const resumeVal = (resumeItem?.value || rc?.careerReadiness?.resumeStatus || "").toLowerCase().trim();
    const hasResumeReady = hasResumeInProfile || ["created", "uploaded", "updated", "ready", "completed"].includes(resumeVal);

    const aptitudeItem = items.find((it) => (it.itemName || "").toLowerCase().includes("aptitude"));
    const aptitudeVal = (aptitudeItem?.value || rc?.careerReadiness?.aptitudeStatus || "").toLowerCase().trim();
    const hasAptitudeReady = ["done", "completed", "cleared", "passed", "ready"].includes(aptitudeVal);

    if (hasResumeReady && hasAptitudeReady) {
      return true;
    }

    return false;
  }, [rc, careerReadinessSection, hasResumeInProfile]);

  const interviewItemsList = useMemo(() => {
    return (interviewSection?.items?.length > 0 ? interviewSection.items : deptConfig.interviewItems) || [];
  }, [interviewSection, deptConfig]);

  const avgInterviewScore = useMemo(() => {
    if (!interviewItemsList.length) return null;
    const scored = interviewItemsList.filter(it => {
      const v = parseFloat(it.value);
      return !isNaN(v) && v > 0;
    });
    if (!scored.length) return null;
    const total = scored.reduce((acc, it) => acc + (parseFloat(it.value) || 0), 0);
    return (total / scored.length).toFixed(1);
  }, [interviewItemsList]);

  const allStudentTasks = useMemo(() => {
    const subjectGroups = tasksData?.groupedBySubject || {};
    return Object.values(subjectGroups).flatMap(g => g.tasks || []);
  }, [tasksData]);

  // Real-time Overall Task / Performance Rating for Placement Recommendation
  const placementRating = useMemo(() => {
    // 1. Evaluate from actual completed tasks with marks across all levels
    const gradedTasks = allStudentTasks.filter(
      (t) => t.status === "completed" && typeof t.marks === "number" && !isNaN(t.marks) && t.marks >= 0
    );

    if (gradedTasks.length > 0) {
      const sum = gradedTasks.reduce((acc, t) => {
        const max = t.maxMarks && t.maxMarks > 0 ? t.maxMarks : 5;
        return acc + (t.marks / max) * 5;
      }, 0);
      return Number((sum / gradedTasks.length).toFixed(1));
    }

    // 2. Evaluate from subjectPerformanceSection & softSkillsSection in dynamicSections
    const subjectItems = subjectPerformanceSection?.items || [];
    const gradedSubjects = subjectItems
      .map((s) => parseFloat(s.remark))
      .filter((v) => !isNaN(v) && v > 0);

    const softItems = softSkillsSection?.items || [];
    const gradedSoft = softItems
      .map((s) => parseFloat(s.value))
      .filter((v) => !isNaN(v) && v > 0);

    const interviewItems = interviewSection?.items || [];
    const gradedInterview = interviewItems
      .map((s) => parseFloat(s.value))
      .filter((v) => !isNaN(v) && v > 0);

    const components = [...gradedSubjects, ...gradedSoft, ...gradedInterview];
    if (components.length > 0) {
      const avg = components.reduce((acc, v) => acc + v, 0) / components.length;
      return Number(avg.toFixed(1));
    }

    // 3. From overallPerformanceSection if saved with real (non-dummy) value
    const overallItem = dynamicSections
      .find((s) => s.sectionType === "OverallPerformanceSummary")
      ?.items?.find((i) => (i.itemName || "").toLowerCase().includes("overall rating"));
    const overallVal = parseFloat(overallItem?.value);
    if (!isNaN(overallVal) && overallVal > 0 && overallVal !== 4.02) {
      return Number(overallVal.toFixed(1));
    }

    // 4. From overall task completion percentage if tasks exist without marks
    if (allStudentTasks.length > 0) {
      const completed = allStudentTasks.filter((t) => t.status === "completed").length;
      if (completed > 0) {
        return Number(((completed / allStudentTasks.length) * 5).toFixed(1));
      }
    }

    return 0;
  }, [allStudentTasks, subjectPerformanceSection, softSkillsSection, interviewSection, dynamicSections]);

  // Academic SGPA & CGPA
  const sgpaList = useMemo(() => {
    const list = rc?.academicPerformance?.yearWiseSGPA;
    if (Array.isArray(list) && list.length > 0) {
      return list.map((item) => {
        const val = typeof item.sgpa === "number" ? item.sgpa : parseFloat(item.sgpa);
        return {
          year: item.year,
          sgpa: !isNaN(val) && val > 0 ? val.toFixed(2) : "0.00",
        };
      });
    }
    return [
      { year: "FY", sgpa: "0.00" },
      { year: "SY", sgpa: "0.00" },
      { year: "TY", sgpa: "0.00" },
    ];
  }, [rc]);

  // B.Tech semester list (Sem 1 to Sem 8)
  const btechSemesterList = useMemo(() => {
    if (!isBTech) return [];
    const rawSems = rc?.academicPerformance?.semesterWiseSGPA;
    const defaultSems = [
      { semester: "Sem 1", year: "1st Year" },
      { semester: "Sem 2", year: "1st Year" },
      { semester: "Sem 3", year: "2nd Year" },
      { semester: "Sem 4", year: "2nd Year" },
      { semester: "Sem 5", year: "3rd Year" },
      { semester: "Sem 6", year: "3rd Year" },
      { semester: "Sem 7", year: "4th Year" },
      { semester: "Sem 8", year: "4th Year" },
    ];

    return defaultSems.map((def, idx) => {
      const found = Array.isArray(rawSems) ? rawSems.find(s => s.semester === def.semester) : null;
      const rawVal = found ? found.sgpa : (Array.isArray(rawSems) && rawSems[idx] ? rawSems[idx].sgpa : 0);
      const val = typeof rawVal === "number" ? rawVal : parseFloat(rawVal);
      return {
        semester: def.semester,
        year: def.year,
        sgpa: !isNaN(val) && val > 0 ? val.toFixed(2) : "0.00",
        numericSgpa: !isNaN(val) && val > 0 ? val : 0,
      };
    });
  }, [isBTech, rc]);

  // Group B.Tech semesters into 4 years with calculated Year CGPA
  const btechYearList = useMemo(() => {
    if (!isBTech) return [];
    const yearsConfig = [
      { year: "1st Year", sems: ["Sem 1", "Sem 2"] },
      { year: "2nd Year", sems: ["Sem 3", "Sem 4"] },
      { year: "3rd Year", sems: ["Sem 5", "Sem 6"] },
      { year: "4th Year", sems: ["Sem 7", "Sem 8"] },
    ];

    return yearsConfig.map(({ year, sems }) => {
      const yearSems = btechSemesterList.filter(s => sems.includes(s.semester));
      const activeSems = yearSems.filter(s => s.numericSgpa > 0);
      const yearCgpa = activeSems.length > 0
        ? (activeSems.reduce((acc, s) => acc + s.numericSgpa, 0) / activeSems.length).toFixed(2)
        : "0.00";
      return {
        year,
        yearCgpa,
        semesters: yearSems,
      };
    });
  }, [isBTech, btechSemesterList]);

  const cgpaValue = useMemo(() => {
    const rawCgpa = rc?.academicPerformance?.cgpa;
    const parsed = typeof rawCgpa === "number" ? rawCgpa : parseFloat(rawCgpa);
    if (!isNaN(parsed) && parsed > 0) {
      return parsed.toFixed(2);
    }
    if (isBTech) {
      const activeSems = btechSemesterList.filter(s => s.numericSgpa > 0);
      if (activeSems.length > 0) {
        return (activeSems.reduce((acc, s) => acc + s.numericSgpa, 0) / activeSems.length).toFixed(2);
      }
      return "0.00";
    }
    const activeSgpas = sgpaList
      .map((s) => parseFloat(s.sgpa))
      .filter((val) => !isNaN(val) && val > 0);
    if (activeSgpas.length > 0) {
      return (activeSgpas.reduce((acc, v) => acc + v, 0) / activeSgpas.length).toFixed(2);
    }
    return "0.00";
  }, [rc, sgpaList, isBTech, btechSemesterList]);

  const cgpaNumber = parseFloat(cgpaValue) || 0;
  const classificationLabel = useMemo(() => {
    if (cgpaNumber >= 7.5) return "Distinction Class";
    if (cgpaNumber >= 6.0) return "First Class";
    if (cgpaNumber >= 5.0) return "Second Class";
    if (cgpaNumber > 0) return "Pass Class";
    return "Not Evaluated";
  }, [cgpaNumber]);

  if (isLoading) {
    return <Loader page />;
  }

  return (
    <div className="space-y-3 sm:space-y-5 pb-6 sm:pb-10">

      {/* ── Header Card (All logos, badges, metadata preserved & arranged cleanly for mobile) ── */}
      <div className="bg-white border border-slate-100 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
        <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-400 via-orange-500 to-amber-500" />

        <div className="p-3.5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3 sm:pb-4 border-b border-slate-100">
            {/* Row 1 (Top): Logos + College Name right at the top */}
            <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
              {/* College Logo */}
              <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-white border border-slate-200/80 p-1 flex items-center justify-center shrink-0 shadow-2xs" title="SSISM College Logo">
                <img src={collegeLogo} alt="SSISM Logo" className="w-full h-full object-contain" />
              </div>

              {/* Department Logo */}
              <div className="h-9 px-1.5 sm:h-12 sm:px-2.5 rounded-xl sm:rounded-2xl bg-white border border-slate-200/80 p-1 flex items-center justify-center shrink-0 shadow-2xs" title="Department Logo">
                <img src={departmentLogo} alt="Department Logo" className="h-full w-auto max-w-[64px] sm:max-w-[95px] object-contain" />
              </div>

              <div className="min-w-0 flex-1">
                <h1 className="text-[12px] sm:text-base font-black text-slate-900 uppercase tracking-tight leading-snug sm:truncate">
                  {collegeName}
                </h1>
                <p className="text-[10px] sm:text-xs font-semibold text-orange-500 uppercase tracking-wider leading-snug mt-0.5 sm:truncate">
                  {departmentName} · Report Card · Session {raw.sessionId?.name || "AY 2025-26"}{batchYear ? ` (${batchYear})` : ""}
                </p>
              </div>
            </div>

            {/* Row 2 (Mobile) / Right (Desktop): Badges + Compact Download PDF Button */}
            <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {rc?.overallGrade && (
                  <span className={`text-[10px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full border whitespace-nowrap ${gradeColor(rc.overallGrade)}`}>
                    Grade: {rc.overallGrade}
                  </span>
                )}
                {rc?.isFinalReport ? (
                  <span className="text-[10px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 whitespace-nowrap">
                    <MdVerified size={11} /> Final
                  </span>
                ) : (
                  <span className="text-[10px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200 flex items-center gap-1 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400" /> Evaluation
                  </span>
                )}
              </div>

              {rc && (
                <PDFDownloadLink
                  document={<StudentReportPDF studentData={raw} reportCardData={rc} />}
                  fileName={`${raw.firstName || 'Student'}_${raw.lastName || 'Report'}_Report_Card.pdf`}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {({ loading }) =>
                    loading ? (
                      <span className="text-[11px] sm:text-xs">⏳ Loading...</span>
                    ) : (
                      <>
                        <FaDownload size={10} />
                        <span>Download PDF</span>
                      </>
                    )
                  }
                </PDFDownloadLink>
              )}
            </div>
          </div>

          {/* Student Info Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mt-3 sm:mt-4">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              {raw.image ? (
                <img
                  src={raw.image}
                  alt={name}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-white shadow-xs shrink-0 ring-2 ring-orange-100"
                />
              ) : (
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center text-base sm:text-lg font-black shadow-xs border-2 border-white shrink-0 ring-2 ring-orange-100">
                  {initials}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-sm sm:text-base font-black text-slate-900 leading-snug break-words">{name}</h2>
                  <MdVerified size={14} className="text-orange-500 shrink-0" />
                  <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200 shrink-0 whitespace-nowrap">
                    Lvl {currentSubLevel}
                  </span>
                </div>

                <p className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5 leading-snug break-words">
                  {raw.course || "BCA"} · {departmentName} · {currentYear}
                </p>

                {(raw.fatherName || raw.motherName) && (
                  <div className="flex items-center gap-x-1.5 gap-y-0.5 mt-1 flex-wrap text-[10px] sm:text-[11px] text-slate-500">
                    {raw.fatherName && (
                      <span className="break-words">Father: <strong className="text-slate-800 font-semibold">{raw.fatherName}</strong></span>
                    )}
                    {raw.fatherName && raw.motherName && <span className="text-slate-300">·</span>}
                    {raw.motherName && (
                      <span className="break-words">Mother: <strong className="text-slate-800 font-semibold">{raw.motherName}</strong></span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-50/90 rounded-xl p-2.5 sm:p-3 border border-slate-100 flex items-start sm:items-end justify-between sm:flex-col gap-3 sm:gap-0 w-full sm:w-auto sm:min-w-[170px] shrink-0">
              <div className="text-left sm:text-right shrink-0">
                <span className="text-[9px] uppercase font-bold text-slate-400 block">Evaluation Date</span>
                <p className="text-xs font-bold text-slate-800 mt-0.5 tabular-nums whitespace-nowrap">
                  {(rc?.evaluatedAt || rc?.createdAt)
                    ? new Date(rc.evaluatedAt || rc.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
                    : new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
              {rc?.generatedByName && (
                <div className="text-right min-w-0 sm:mt-1">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block sm:hidden">Evaluator</span>
                  <span className="text-[10.5px] sm:text-[10px] text-slate-500 block break-words">
                    By: <strong className="text-slate-700">{rc.generatedByName}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── No Report Card Fallback ── */}
      {!rc ? (
        <div className="bg-white border border-slate-100 rounded-2xl sm:rounded-3xl shadow-xs">
          <EmptyState
            icon={MdSchool}
            title="Report Card Not Available Yet"
            subtitle="Your official evaluation report card will appear here once finalized by your department faculties."
          />
        </div>
      ) : (
        <>
          {/* ── Executive Scorecard KPI Strip ── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {/* Metric 1: Overall Grade */}
            <div className="min-w-0 bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3 sm:p-5 shadow-xs space-y-1 relative overflow-hidden group">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">GRADE</span>
                <div className="w-7 h-7 rounded-lg sm:rounded-xl bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center shrink-0">
                  <FaTrophy size={12} />
                </div>
              </div>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 group-hover:text-orange-600 transition leading-tight">
                  {overallGrade}
                </h3>
                {overallGrade && overallGrade !== "—" && (
                  <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap ${gradeColor(overallGrade)}`}>
                    {overallGrade === "A+" || overallGrade === "A" ? "Top" : "Grade"}
                  </span>
                )}
              </div>
              <p className="text-[10px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
                Overall Evaluation
              </p>
            </div>

            {/* Metric 2: CGPA */}
            <div className="min-w-0 bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3 sm:p-5 shadow-xs space-y-1 relative overflow-hidden group">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">CGPA</span>
                <div className="w-7 h-7 rounded-lg sm:rounded-xl bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center shrink-0">
                  <FaGraduationCap size={12} />
                </div>
              </div>
              <div className="flex items-baseline gap-1">
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 group-hover:text-orange-600 transition tabular-nums leading-tight">
                  {cgpaValue}
                </h3>
                <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">/ 10</span>
              </div>
              <p className="text-[10px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
                University Scale
              </p>
            </div>

            {/* Metric 3: Discipline */}
            <div className="min-w-0 bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3 sm:p-5 shadow-xs space-y-1 relative overflow-hidden group">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">DISCIPLINE</span>
                <div className="w-7 h-7 rounded-lg sm:rounded-xl bg-emerald-50 text-emerald-500 border border-emerald-100 flex items-center justify-center shrink-0">
                  <FaClipboardCheck size={12} />
                </div>
              </div>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 group-hover:text-emerald-600 transition tabular-nums leading-tight">
                  {rc.discipline?.totalDisciplineMarks !== undefined && rc.discipline?.totalDisciplineMarks !== null ? rc.discipline.totalDisciplineMarks : "—"}
                </h3>
                {rc.discipline?.totalDisciplineMarks !== undefined && rc.discipline?.totalDisciplineMarks !== null && (
                  <span className="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                    Good
                  </span>
                )}
              </div>
              <p className="text-[10px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
                Conduct & Discipline
              </p>
            </div>

            {/* Metric 4: Placement Ready */}
            <div className="min-w-0 bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3 sm:p-5 shadow-xs space-y-1 relative overflow-hidden group">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">READINESS</span>
                <div className={`w-7 h-7 rounded-lg sm:rounded-xl ${isCareerReady ? "bg-emerald-50 text-emerald-500 border-emerald-100" : "bg-slate-100 text-slate-500 border-slate-200"} border flex items-center justify-center shrink-0`}>
                  <FaRocket size={12} />
                </div>
              </div>
              <div className="flex items-baseline gap-1.5">
                <h3 className={`text-lg sm:text-2xl font-black ${isCareerReady ? "text-slate-900 group-hover:text-emerald-600" : "text-slate-700"} transition leading-tight`}>
                  {isCareerReady ? "Ready" : "Not Ready"}
                </h3>
              </div>
              <p className="text-[10px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
                {isCareerReady ? "Drive Eligible" : "Drive Ineligible"}
              </p>
            </div>
          </div>

          {/* ── Mobile Segmented Tabs (`md:hidden`) ── */}
          <div className="md:hidden bg-slate-100/90 p-1 rounded-xl flex items-center gap-1 text-xs font-bold overflow-x-auto scrollbar-none touch-pan-x">
            {[
              { id: "all", label: "All Details", icon: MdBarChart },
              { id: "overview", label: "Overview", icon: FaGraduationCap },
              { id: "subjects", label: "Subjects", icon: FaLaptopCode },
              { id: "skills", label: "Skills & Mock", icon: FaBrain },
              { id: "feedback", label: "Feedback", icon: RiDoubleQuotesL },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = mobileTab === tab.id;
              return (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => setMobileTab(tab.id)}
                  className={`min-h-[36px] py-1.5 px-3 rounded-lg transition-all active:scale-95 text-center flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer text-[11px] font-bold ${
                    isActive
                      ? "bg-white text-orange-600 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon size={12} className={isActive ? "text-orange-500" : "text-slate-400"} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ── Mobile Tab 1: Overview ── */}
          <div className={`space-y-3.5 md:hidden ${(mobileTab === "all" || mobileTab === "overview") ? "block" : "hidden"}`}>
            
            {/* Level Stepper */}
            <LevelJourneyStepper
              levels={['1A', '1B', '1C', '2A', '2B', '2C']}
              currentLevel={currentSubLevel}
            />

            {/* SGPA & CGPA Cards */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
              <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-100 flex items-start justify-between gap-2 bg-orange-50/20">
                <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shrink-0 mt-0.5">
                    <FaGraduationCap size={14} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                      {isBTech ? "Academic Semester SGPA & CGPA" : "Academic SGPA & CGPA Summary"}
                    </h3>
                    <p className="text-[10px] sm:text-[11px] text-slate-400">University evaluation on 10.0 scale</p>
                  </div>
                </div>
                <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shrink-0 whitespace-nowrap">
                  Scale: 10.0
                </span>
              </div>

              <div className="p-3.5 sm:p-5 space-y-3">
                {/* Cumulative CGPA Hero Card on Mobile */}
                <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-xl sm:rounded-2xl p-3.5 shadow-xs relative overflow-hidden flex items-center justify-between gap-3 flex-wrap">
                  <div className="text-left">
                    <span className="text-[9px] uppercase font-bold tracking-widest text-slate-400 block">CUMULATIVE CGPA</span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">{cgpaValue}</span>
                      <span className="text-xs text-slate-400 font-medium">/ 10.0</span>
                    </div>
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold text-orange-400 bg-white/10 px-2.5 py-1 rounded-full border border-white/10 whitespace-nowrap shrink-0">
                    {classificationLabel}
                  </span>
                </div>

                {isBTech ? (
                  <div className="grid grid-cols-2 gap-2">
                    {btechYearList.map((yItem, idx) => (
                      <div key={idx} className="min-w-0 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                        <div className="flex items-center justify-between gap-1 flex-wrap mb-1.5 pb-1 border-b border-slate-200/50">
                          <span className="text-[10px] font-bold text-slate-700">{yItem.year}</span>
                          <span className="text-[10px] font-black text-orange-700 tabular-nums">CGPA: {yItem.yearCgpa}</span>
                        </div>
                        <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between gap-0.5 text-[10.5px] text-slate-600 tabular-nums">
                          {yItem.semesters.map((s, sIdx) => (
                            <span key={sIdx} className="whitespace-nowrap">
                              {s.semester}: <strong className="text-slate-800 font-bold">{s.sgpa}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {sgpaList.map((item, idx) => {
                      const val = parseFloat(item.sgpa) || 0;
                      const pct = Math.min(val * 10, 100);
                      return (
                        <div key={idx} className="bg-slate-50/80 p-2.5 rounded-xl border border-slate-100 text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{item.year}</span>
                          <span className="text-base font-black text-slate-800 mt-0.5 block">{item.sgpa || "—"}</span>
                          <span className="text-[9px] text-slate-400 block">SGPA</span>
                          <div className="w-full bg-slate-200 rounded-full h-1 mt-1.5 overflow-hidden">
                            <div className="h-1 rounded-full bg-orange-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Career Milestones */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
              <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between bg-emerald-50/20">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
                    <FaRocket size={14} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                      Placement & Career Milestones
                    </h3>
                    <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">Recruitment preparedness</p>
                  </div>
                </div>
                <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  T&P Cell
                </span>
              </div>

              <div className="p-3.5 sm:p-5">
                <div className="grid grid-cols-2 gap-2">
                  {(careerReadinessSection?.items?.length > 0
                    ? careerReadinessSection.items
                    : [
                      { itemName: "Resume", value: hasResumeInProfile ? "Created" : (rc?.careerReadiness?.resumeStatus || "Not created") },
                      { itemName: "LinkedIn", value: rc?.careerReadiness?.linkedinStatus || "Not created" },
                      { itemName: "Aptitude", value: rc?.careerReadiness?.aptitudeStatus || "Not Started" },
                      { itemName: "Placement Ready", value: isCareerReady ? "Ready" : "Not Ready" }
                    ]
                  ).map((item, idx) => {
                    const isPlacementItem = (item.itemName || "").toLowerCase().includes("placement");
                    const isResumeItem = (item.itemName || "").toLowerCase().includes("resume");
                    let val = item.value || "Not Started";
                    if (isPlacementItem) {
                      val = isCareerReady ? "Ready" : "Not Ready";
                    } else if (isResumeItem && hasResumeInProfile) {
                      val = "Created";
                    }
                    const isReady = ["Created", "Updated", "Ready", "Completed", "Done"].includes(val);
                    return (
                      <div key={idx} className="min-w-0 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100 text-center flex flex-col items-center justify-center">
                        <span className="text-[10px] text-slate-400 block font-semibold leading-snug break-words max-w-full">{item.itemName}</span>
                        <span className={`text-[10px] font-bold mt-1.5 inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-full border max-w-full leading-tight break-words ${readinessBadge(val)}`}>
                          {isReady ? <FaCheck size={9} className="shrink-0" /> : <span className="w-1 h-1 rounded-full bg-current shrink-0" />}
                          <span>{val}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

          </div>

          {/* ── Mobile Tab 2: Subjects ── */}
          <div className={`space-y-3 md:hidden ${(mobileTab === "all" || mobileTab === "subjects") ? "block" : "hidden"}`}>
            {(subjectPerformanceSection?.items?.length > 0 || rc.technicalSkills?.length > 0) && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-100 flex items-start justify-between gap-2 bg-orange-50/20">
                  <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                      {isMeg ? <FaGraduationCap size={14} /> : <FaLaptopCode size={14} />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                        {isMeg ? "Subject-Wise Academic Excellence" : "Subject-Wise Performance & Technical Mastery"}
                      </h3>
                      <p className="text-[10px] sm:text-[11px] text-slate-400">Task completion & practical evaluations</p>
                    </div>
                  </div>
                  <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-white text-orange-700 border border-orange-200 shrink-0 whitespace-nowrap">
                    Continuous Tasks
                  </span>
                </div>

                <div className="p-3 sm:p-4 space-y-2.5">
                  {subjectPerformanceSection?.items?.length > 0 ? (
                    subjectPerformanceSection.items.map((item, idx) => {
                      const evaluated = item.score ?? 0;
                      const total = item.maxMarks || 100;
                      const pct = total > 0 ? Math.round((evaluated / total) * 100) : 0;
                      const parsedRating = parseFloat(item.remark);
                      const hasRating = evaluated > 0 && !isNaN(parsedRating) && parsedRating > 0;
                      const rating = hasRating ? parsedRating : 0;
                      const level = evaluated === 0 ? "Not Started" : (item.value || "Good");

                      const levelColor =
                        level === "Outstanding" || level === "Excellent"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : level === "Very Good"
                            ? "bg-orange-50 text-orange-700 border-orange-200"
                            : level === "Good"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : level === "Average"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : level === "Needs Improvement"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-slate-50 text-slate-500 border-slate-200";

                      return (
                        <div key={idx} className="bg-slate-50/60 hover:bg-slate-50 rounded-xl sm:rounded-2xl border border-slate-100 p-3 sm:p-3.5 space-y-2.5 transition">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <div className="w-7 h-7 rounded-lg bg-orange-100/70 text-orange-700 font-bold text-xs flex items-center justify-center shrink-0">
                                {item.itemName.slice(0, 2).toUpperCase()}
                              </div>
                              <span className="font-bold text-xs text-slate-900 leading-snug break-words pt-1">{item.itemName}</span>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap mt-0.5 ${levelColor}`}>
                              {level}
                            </span>
                          </div>

                          {/* Task progress */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-slate-400 font-medium">Task Completion</span>
                              <span className="font-bold text-slate-700 tabular-nums whitespace-nowrap">{evaluated} / {total} tasks ({pct}%)</span>
                            </div>
                            <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                              <div
                                className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {/* Rating */}
                          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-200/60 text-xs">
                            <span className="text-slate-400 text-[11px] font-medium">Average Rating</span>
                            <div className="flex items-center gap-1.5 tabular-nums">
                              {hasRating ? (
                                <>
                                  <StarRating rating={rating} size="text-[11px]" />
                                  <span className="font-black text-slate-800 whitespace-nowrap">{rating.toFixed(1)} <span className="text-slate-400 font-normal">/ 5.0</span></span>
                                </>
                              ) : (
                                <span className="font-bold text-slate-400 text-xs">—</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    rc.technicalSkills.map((skill, idx) => (
                      <div key={idx} className="bg-slate-50/60 rounded-xl border border-slate-100 p-3 shadow-xs flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-xs text-slate-800 break-words">{skill.skillName}</h4>
                          <span className="text-[11px] text-slate-400">Theory: {skill.theoryMarks}★ · Practical: {skill.practicalMarks}★</span>
                        </div>
                        <span className="text-xs font-bold text-emerald-600 shrink-0 tabular-nums">{skill.totalPercentage}%</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ── Mobile Tab 3: Skills & Mock ── */}
          <div className={`space-y-3.5 md:hidden ${(mobileTab === "all" || mobileTab === "skills") ? "block" : "hidden"}`}>
            
            {/* Soft Skills */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
              <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-100 flex items-start justify-between gap-2 bg-orange-50/20">
                <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shrink-0 mt-0.5">
                    <FaBrain size={14} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                      Soft Skills & Behavioural Evaluation
                    </h3>
                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                      <p className="text-[10px] sm:text-[11px] text-slate-400">Communication & team mastery</p>
                      {(softSkillsSection?.hasSyllabusTasks || softSkillsSection?.items?.some(i => i.isFromSyllabus || i.completedTasks !== undefined)) && (
                        <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 whitespace-nowrap">
                          {softSkillsSection.subjectName || "Soft Skills"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shrink-0 whitespace-nowrap">
                  Max 5.0
                </span>
              </div>

              <div className="p-3.5 sm:p-5 space-y-2.5">
                {(softSkillsSection?.items?.length > 0
                  ? softSkillsSection.items
                  : [
                    { itemName: "Communication Skills", value: 0 },
                    { itemName: "Team Collaboration", value: 0 },
                    { itemName: "Presentation Clarity", value: 0 },
                    { itemName: "Time Management", value: 0 }
                  ]
                ).map((item, idx) => {
                  const isSyllabus = item.isFromSyllabus || item.completedTasks !== undefined || softSkillsSection?.hasSyllabusTasks;
                  const score = parseFloat(item.value) || 0;
                  const max = item.maxMarks || 5;
                  const completed = item.completedTasks ?? item.score;
                  const total = item.totalTasks ?? max;
                  const pct = item.completionPercentage !== undefined
                    ? item.completionPercentage
                    : (isSyllabus && total > 0 ? Math.min(Math.round((completed / total) * 100), 100) : Math.min(Math.round((score / max) * 100), 100));

                  return (
                    <div key={idx} className="p-3 rounded-xl sm:rounded-2xl bg-slate-50/80 border border-slate-100 space-y-2">
                      <div className="flex items-start justify-between text-xs gap-2 flex-wrap">
                        <div className="flex items-start gap-1.5 min-w-0 flex-1">
                          {isSyllabus && <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0 mt-1.5" />}
                          <span className="font-bold text-slate-800 leading-snug break-words">{item.itemName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end tabular-nums">
                          {isSyllabus && item.completedTasks !== undefined && (
                            <span className="text-[10px] font-bold text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200 whitespace-nowrap">
                              {item.completedTasks}/{item.totalTasks}
                            </span>
                          )}
                          {item.remark && (
                            <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded border border-orange-200 whitespace-nowrap">
                              {item.remark}
                            </span>
                          )}
                          {score > 0 ? (
                            <span className="font-black text-slate-900 whitespace-nowrap">{score.toFixed(1)} <span className="text-[10px] text-slate-400 font-normal">/ {max}</span></span>
                          ) : (
                            <span className="font-bold text-slate-400 text-xs">—</span>
                          )}
                        </div>
                      </div>
                      <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                        <div className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interview Mock Assessment */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
              <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-100 flex items-start justify-between bg-orange-50/20 gap-2">
                <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                    <FaUserTie size={14} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                      Interview Mock Ratings
                    </h3>
                    <p className="text-[10px] sm:text-[11px] text-slate-400">Panel evaluation & feedback</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shrink-0 whitespace-nowrap tabular-nums">
                  <FaStar className="text-amber-500 text-[9px]" />
                  Rating {avgInterviewScore ? `(${avgInterviewScore})` : ""}
                </span>
              </div>

              <div className="p-3.5 sm:p-5 space-y-2.5">
                {interviewItemsList.map((item, idx) => {
                  const score = parseFloat(item.value) || 0;
                  const displayName = mapInterviewItemName(item.itemName, deptType);
                  return (
                    <div key={idx} className="p-3 rounded-xl sm:rounded-2xl bg-slate-50/80 border border-slate-100 space-y-2">
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800 leading-snug break-words min-w-0 flex-1">{displayName}</span>
                        <div className="flex items-center gap-1.5 shrink-0 tabular-nums pt-0.5">
                          {score > 0 ? (
                            <>
                              <StarRating rating={score} size="text-[10px]" />
                              <span className="font-black text-slate-900">{score.toFixed(1)}</span>
                            </>
                          ) : (
                            <span className="font-bold text-slate-400 text-xs">—</span>
                          )}
                        </div>
                      </div>
                      <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                        <div className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500" style={{ width: `${Math.min(Math.round((score / 5) * 100), 100)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* ── Mobile Tab 4: Feedback & Mentorship ── */}
          <div className={`space-y-3.5 md:hidden ${(mobileTab === "all" || mobileTab === "feedback") ? "block" : "hidden"}`}>
            
            {/* Strengths & Improvement Cards */}
            <div className="bg-emerald-50/50 rounded-2xl border border-emerald-100 p-3.5 space-y-2">
              <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                <span>💪</span> Demonstrated Strengths
              </h4>
              <ul className="space-y-1.5 text-xs text-emerald-900 font-medium">
                {(() => {
                  const rawStrengths = strengthsImprovementSection?.items?.find(i => i.itemName.toLowerCase().includes("strength"))?.value;
                  const points = rawStrengths
                    ? rawStrengths.split(/[.,]\s+/).filter(Boolean)
                    : (isMeg
                      ? [
                        "Demonstrated business acumen, case analysis & presentation excellence",
                        "Consistent assignment completion & active seminar participation"
                      ]
                      : [
                        "Consistent task completion & laboratory participation",
                        "Sound programming fundamentals and problem solving"
                      ]
                    );
                  return points.map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <FaCheck className="text-emerald-500 text-[10px] mt-0.5 shrink-0" />
                      <span className="break-words min-w-0">{p}</span>
                    </li>
                  ));
                })()}
              </ul>
            </div>

            <div className="bg-amber-50/50 rounded-2xl border border-amber-100 p-3.5 space-y-2">
              <h4 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                <span>🎯</span> Growth Focus Areas
              </h4>
              <ul className="space-y-1.5 text-xs text-amber-900 font-medium">
                {(() => {
                  const rawAreas = strengthsImprovementSection?.items?.find(i => i.itemName.toLowerCase().includes("improve") || i.itemName.toLowerCase().includes("growth"))?.value;
                  const points = rawAreas
                    ? rawAreas.split(/[.,]\s+/).filter(Boolean)
                    : (isMeg
                      ? [
                        "Financial modeling, data analytics & spreadsheet simulation practice",
                        "Executive mock interview composure and structured case answering"
                      ]
                      : [
                        "Advanced competitive coding and timed test practice",
                        "Mock interview composure and technical answering"
                      ]
                    );
                  return points.map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1 shrink-0" />
                      <span className="break-words min-w-0">{p}</span>
                    </li>
                  ));
                })()}
              </ul>
            </div>

            {/* Certifications */}
            {rc.coCurricular?.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between bg-amber-50/20">
                  <div className="flex items-center gap-2">
                    <FaAward className="text-amber-600 shrink-0" size={15} />
                    <h4 className="text-xs sm:text-sm font-bold text-slate-800">
                      Certifications ({rc.coCurricular.length})
                    </h4>
                  </div>
                </div>
                <div className="p-3 sm:p-4 space-y-2">
                  {rc.coCurricular.map((item, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100 text-xs flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                        <FaAward size={12} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-800 break-words">{item.title}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5 break-words">
                          {item.category || "Certification"}{item.remark ? ` · ${item.remark}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <InternshipHistorySection
              student={raw}
              secondaryStudent={rc?.studentRef}
            />

            {/* Faculty Remark Card (Always at the bottom) */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
              <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between bg-orange-50/20">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                    <RiDoubleQuotesL size={15} />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-800">Faculty Mentorship Note</h4>
                    <p className="text-[10px] sm:text-[11px] text-slate-400">Official observation & comments</p>
                  </div>
                </div>
              </div>

              <div className="p-3.5 sm:p-5 space-y-3">
                <p className="text-xs italic text-slate-700 leading-relaxed bg-slate-50/90 p-3.5 rounded-xl sm:rounded-2xl border border-slate-100 break-words">
                  &ldquo;{rc.facultyRemark || `${name} exhibits strong conceptual understanding, high academic discipline, and proactive engagement.`}&rdquo;
                </p>
                <div className="text-[11px] text-slate-500 font-semibold flex items-center justify-between gap-2 flex-wrap pt-1">
                  <span className="break-words">By: <strong className="text-slate-700">{rc.generatedByName || "Faculty Mentor"}</strong></span>
                  <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                    <StarRating rating={placementRating} size="text-[10px]" />
                    <span className="text-emerald-600 font-bold whitespace-nowrap">
                      {placementRating > 0 ? `${placementRating.toFixed(1)} / 5.0` : "Recommended"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* ── Desktop View (`hidden md:block space-y-6`) ── */}
          <div className="hidden md:block space-y-6">

            {/* Connected Level Journey Stepper */}
            <LevelJourneyStepper
              levels={['1A', '1B', '1C', '2A', '2B', '2C']}
              currentLevel={currentSubLevel}
            />

            {/* Academic SGPA & CGPA Breakdown */}
            {/* Academic SGPA & CGPA Breakdown */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-7">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shadow-sm">
                    <FaGraduationCap size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">
                      {isBTech ? "Academic Semester SGPA & Year-Wise CGPA Breakdown" : "Academic SGPA & CGPA Breakdown"}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {isBTech
                        ? "4-Year Bachelor of Technology semester performance evaluation (2 semesters per year)"
                        : "Yearly semester performance on 10.0 scale"}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                  {isBTech ? "4-Year / 8 Semesters" : "Scale: 10.0"}
                </span>
              </div>

              {isBTech ? (
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-stretch">
                  <div className="md:col-span-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {btechYearList.map((yItem, idx) => (
                      <div key={idx} className="bg-slate-50/70 border border-slate-100 rounded-2xl p-4 hover:bg-slate-50 transition flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 mb-2">
                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">{yItem.year}</span>
                            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-orange-100/80 text-orange-800">
                              CGPA: {yItem.yearCgpa}
                            </span>
                          </div>
                          <div className="space-y-1.5">
                            {yItem.semesters.map((sem, sIdx) => (
                              <div key={sIdx} className="bg-white rounded-lg p-2 border border-slate-100 flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-500">{sem.semester}</span>
                                <div className="flex items-baseline gap-1">
                                  <span className="font-black text-slate-800">{sem.sgpa}</span>
                                  <span className="text-[10px] font-bold text-slate-400">SGPA</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 mt-3 overflow-hidden">
                          <div
                            className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-500"
                            style={{ width: `${(parseFloat(yItem.yearCgpa) || 0) * 10}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-5 text-center shadow-md relative overflow-hidden flex flex-col justify-center items-center">
                    <p className="text-[11px] uppercase font-bold tracking-widest text-slate-400">CUMULATIVE CGPA</p>
                    <p className="text-3xl font-black text-white mt-1">{cgpaValue}</p>
                    <div className="mt-2 text-xs font-bold text-orange-400 bg-white/10 px-3 py-1 rounded-full">
                      {classificationLabel}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                  <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {sgpaList.map((item, idx) => {
                      const yearTitle = item.year === "FY" ? "First Year (FY)" : item.year === "SY" ? "Second Year (SY)" : item.year === "TY" ? "Third Year (TY)" : item.year;
                      const score = item.sgpa || "N/A";
                      return (
                        <div key={idx} className="bg-slate-50/70 border border-slate-100 rounded-2xl p-4 hover:bg-slate-50 transition">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{yearTitle}</p>
                          <div className="flex items-baseline justify-between mt-2">
                            <span className="text-2xl font-black text-slate-800">{score}</span>
                            <span className="text-xs font-bold text-slate-400">SGPA</span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 mt-3 overflow-hidden">
                            <div
                              className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-500"
                              style={{ width: `${(parseFloat(score) || 0) * 10}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-6 text-center shadow-md relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/10 rounded-full blur-xl pointer-events-none" />
                    <p className="text-[11px] uppercase font-bold tracking-widest text-slate-400">CUMULATIVE CGPA</p>
                    <p className="text-4xl font-black text-white mt-1.5 tracking-tight">{cgpaValue}</p>
                    <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-orange-400 bg-white/10 px-2.5 py-0.5 rounded-full">
                      <span>{classificationLabel}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Subject-Wise Performance Matrix */}
            {(subjectPerformanceSection?.items?.length > 0 || rc.technicalSkills?.length > 0) && (
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-5 sm:p-7 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shadow-sm">
                      {isMeg ? <FaGraduationCap size={18} /> : <FaLaptopCode size={18} />}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-800">
                        {isMeg ? "Subject-Wise Performance & Academic Excellence" : "Subject-Wise Performance & Technical Mastery"}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {isMeg ? "Curriculum task completion, case studies & domain evaluations" : "Task completion, practical evaluations & subject ratings"}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200 self-start sm:self-auto">
                    Evaluated Continuous Tasks
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="py-3.5 px-6">Subject / Skill</th>
                        <th className="py-3.5 px-4 text-center">Tasks Completion</th>
                        <th className="py-3.5 px-4 text-center">Average Rating</th>
                        <th className="py-3.5 px-6 text-center">Proficiency Level</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/80">
                      {subjectPerformanceSection?.items?.length > 0 ? (
                        subjectPerformanceSection.items.map((item, idx) => {
                          const evaluated = item.score ?? 0;
                          const total = item.maxMarks || 100;
                          const pct = total > 0 ? Math.round((evaluated / total) * 100) : 0;
                          const parsedRating = parseFloat(item.remark);
                          const hasRating = evaluated > 0 && !isNaN(parsedRating) && parsedRating > 0;
                          const rating = hasRating ? parsedRating : 0;
                          const level = evaluated === 0 ? "Not Started" : (item.value || "Good");

                          const levelColor =
                            level === "Outstanding" || level === "Excellent"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : level === "Very Good"
                                ? "bg-orange-50 text-orange-700 border-orange-200"
                                : level === "Good"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : level === "Average"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : level === "Needs Improvement"
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : "bg-slate-50 text-slate-500 border-slate-200";

                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 transition">
                              <td className="py-4 px-6">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center">
                                    {item.itemName.slice(0, 2).toUpperCase()}
                                  </div>
                                  <span className="font-bold text-slate-800">{item.itemName}</span>
                                </div>
                              </td>

                              <td className="py-4 px-4 text-center">
                                <div className="inline-flex flex-col items-center">
                                  <span className="text-xs font-bold text-slate-700">
                                    {evaluated} / {total} tasks
                                  </span>
                                  <div className="w-24 bg-slate-100 rounded-full h-1.5 mt-1.5">
                                    <div
                                      className="h-1.5 rounded-full bg-orange-500"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              </td>

                              <td className="py-4 px-4 text-center">
                                <div className="inline-flex flex-col items-center">
                                  {hasRating ? (
                                    <>
                                      <StarRating rating={rating} size="text-xs" />
                                      <span className="text-xs font-bold text-slate-800 mt-1">
                                        {rating.toFixed(2)} <span className="text-slate-400 font-normal">/ 5.0</span>
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-xs font-bold text-slate-400">—</span>
                                  )}
                                </div>
                              </td>

                              <td className="py-4 px-6 text-center">
                                <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full border ${levelColor}`}>
                                  {level}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        rc.technicalSkills.map((skill, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50 transition">
                            <td className="py-4 px-6 font-bold text-slate-800">{skill.skillName}</td>
                            <td className="py-4 px-4 text-center font-bold text-slate-700">
                              Theory: {skill.theoryMarks}★ · Practical: {skill.practicalMarks}★
                            </td>
                            <td className="py-4 px-4 text-center font-bold text-slate-800">
                              {skill.totalPercentage}%
                            </td>
                            <td className="py-4 px-6 text-center">
                              <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {skill.remark || "Good"}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Soft Skills & Interview Assessment */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Soft Skills */}
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-7 space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center">
                      <FaBrain size={17} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-800">Soft Skills & Behavioural Evaluation</h3>
                        {(softSkillsSection?.hasSyllabusTasks || softSkillsSection?.items?.some(i => i.isFromSyllabus || i.completedTasks !== undefined)) && (
                          <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                            Subject: {softSkillsSection.subjectName || "Soft Skills"}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {(softSkillsSection?.hasSyllabusTasks || softSkillsSection?.items?.some(i => i.isFromSyllabus || i.completedTasks !== undefined))
                          ? "Topic-wise syllabus progress & task completion review"
                          : "Interpersonal and communication mastery"}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-100">
                    Max 5.0
                  </span>
                </div>

                <div className="space-y-4">
                  {(softSkillsSection?.items?.length > 0
                    ? softSkillsSection.items
                    : [
                      { itemName: "Communication Skills", value: 0 },
                      { itemName: "Team Collaboration", value: 0 },
                      { itemName: "Presentation Clarity", value: 0 },
                      { itemName: "Time Management", value: 0 }
                    ]
                  ).map((item, idx) => {
                    const isSyllabus = item.isFromSyllabus || item.completedTasks !== undefined || softSkillsSection?.hasSyllabusTasks;
                    const score = parseFloat(item.value) || 0;
                    const max = item.maxMarks || 5;
                    const completed = item.completedTasks ?? item.score;
                    const total = item.totalTasks ?? max;
                    const pct = item.completionPercentage !== undefined
                      ? item.completionPercentage
                      : (isSyllabus && total > 0 ? Math.min(Math.round((completed / total) * 100), 100) : Math.min(Math.round((score / max) * 100), 100));

                    return (
                      <div key={idx} className="bg-slate-50/70 rounded-2xl p-3.5 border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between mb-1 gap-2 flex-wrap sm:flex-nowrap">
                          <div className="flex items-center gap-2 min-w-0">
                            {isSyllabus && <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />}
                            <span className="text-xs font-bold text-slate-700 truncate" title={item.itemName}>{item.itemName}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {isSyllabus && item.completedTasks !== undefined && (
                              <span className="text-[11px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                                {item.completedTasks}/{item.totalTasks} Tasks ({pct}%)
                              </span>
                            )}
                            {item.remark && (
                              <span className="text-[11px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                                {item.remark}
                              </span>
                            )}
                            <div className="flex items-center gap-2">
                              {score > 0 ? (
                                <>
                                  <StarRating rating={score} size="text-[11px]" />
                                  <span className="text-xs font-black text-slate-800">
                                    {score.toFixed(1)} <span className="text-slate-400 font-normal">/ {max}</span>
                                  </span>
                                </>
                              ) : (
                                <span className="text-xs font-bold text-slate-400">—</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interview Assessment */}
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 sm:p-7 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shadow-xs shrink-0">
                      <FaUserTie size={17} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-800 truncate">
                        {(interviewSection?.sectionName || deptConfig.interviewSectionTitle || "Interview Readiness & Mock Assessment").replace(/^\d+\.\s*/, "")}
                      </h3>
                      <p className="text-xs text-slate-400 line-clamp-1">
                        {deptConfig.interviewSubtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shadow-2xs whitespace-nowrap">
                      <FaStar className="text-amber-500 text-[10px]" />
                      Panel Rating
                      {avgInterviewScore && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ml-0.5 ${
                            isDark
                              ? "bg-orange-500/25 text-orange-100 border border-orange-400/30"
                              : "bg-orange-200/70 text-orange-900"
                          }`}
                        >
                          {avgInterviewScore} / 5
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="space-y-3.5">
                  {interviewItemsList.map((item, idx) => {
                    const score = parseFloat(item.value) || 0;
                    const max = item.maxMarks || 5;
                    const pct = Math.min(Math.round((score / max) * 100), 100);
                    const displayName = mapInterviewItemName(item.itemName, deptType);

                    return (
                      <div key={idx} className="bg-slate-50/70 hover:bg-slate-50 rounded-2xl p-3.5 border border-slate-100 transition">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold text-slate-700 truncate min-w-0 flex-1" title={displayName}>
                            {displayName}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {score > 0 ? (
                              <>
                                <StarRating rating={score} size="text-[11px]" />
                                <span className="text-xs font-black text-slate-800">
                                  {score.toFixed(1)} <span className="text-slate-400 font-normal">/ {max}</span>
                                </span>
                              </>
                            ) : (
                              <span className="text-xs font-bold text-slate-400">—</span>
                            )}
                          </div>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Career Readiness Milestones */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-7">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-sm">
                    <FaRocket size={17} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">Placement & Career Readiness Milestones</h3>
                    <p className="text-xs text-slate-400">Profile verification & recruitment preparedness</p>
                  </div>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  T&P Cell
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(careerReadinessSection?.items?.length > 0
                  ? careerReadinessSection.items
                  : [
                    { itemName: "Resume", value: hasResumeInProfile ? "Created" : (rc?.careerReadiness?.resumeStatus || "Not created") },
                    { itemName: "LinkedIn Profile", value: rc?.careerReadiness?.linkedinStatus || "Not created" },
                    { itemName: "Aptitude Score", value: rc?.careerReadiness?.aptitudeStatus || "Not Started" },
                    { itemName: "Placement Ready", value: isCareerReady ? "Ready" : "Not Ready" }
                  ]
                ).map((item, idx) => {
                  const isPlacementItem = (item.itemName || "").toLowerCase().includes("placement");
                  const isResumeItem = (item.itemName || "").toLowerCase().includes("resume");
                  let val = item.value || "Not Started";
                  if (isPlacementItem) {
                    val = isCareerReady ? "Ready" : "Not Ready";
                  } else if (isResumeItem && hasResumeInProfile) {
                    val = "Created";
                  }
                  const isReady = ["Created", "Updated", "Ready", "Completed", "Done"].includes(val);

                  return (
                    <div key={idx} className="bg-slate-50/70 rounded-2xl p-4 border border-slate-100 text-center hover:bg-slate-50 transition">
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                        {item.itemName}
                      </p>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${readinessBadge(val)}`}>
                        {isReady ? <FaCheck size={10} /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                        {val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Strengths & Improvement Areas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-emerald-50/40 rounded-3xl border border-emerald-100 p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-bold">
                    💪
                  </span>
                  <h4 className="text-base font-bold text-emerald-950">Demonstrated Strengths</h4>
                </div>
                <p className="text-xs text-emerald-700/80">Key positive student traits observed by faculties</p>

                <ul className="space-y-2 pt-2">
                  {(() => {
                    const rawStrengths = strengthsImprovementSection?.items?.find(i => i.itemName.toLowerCase().includes("strength"))?.value;
                    const points = rawStrengths
                      ? rawStrengths.split(/[.,]\s+/).filter(Boolean)
                      : (isMeg
                        ? [
                          "Demonstrated business acumen, case analysis & presentation excellence",
                          "Consistent assignment completion & active seminar participation",
                          "Constructive team peer coordination and managerial leadership"
                        ]
                        : [
                          "Consistent task completion and active laboratory participation",
                          "Sound programming fundamentals and algorithmic problem solving",
                          "Constructive team peer coordination and leadership"
                        ]
                      );
                    return points.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs font-semibold text-emerald-900">
                        <FaCheck className="text-emerald-500 text-xs mt-0.5 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ));
                  })()}
                </ul>
              </div>

              <div className="bg-amber-50/40 rounded-3xl border border-amber-100 p-6 sm:p-7 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-sm font-bold">
                    🎯
                  </span>
                  <h4 className="text-base font-bold text-amber-950">Areas for Focused Growth</h4>
                </div>
                <p className="text-xs text-amber-700/80">Target developmental areas prior to final drives</p>

                <ul className="space-y-2 pt-2">
                  {(() => {
                    const rawAreas = strengthsImprovementSection?.items?.find(i => i.itemName.toLowerCase().includes("improve") || i.itemName.toLowerCase().includes("growth"))?.value;
                    const points = rawAreas
                      ? rawAreas.split(/[.,]\s+/).filter(Boolean)
                      : deptConfig.mockGrowthAreas;
                    return points.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs font-semibold text-amber-900">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ));
                  })()}
                </ul>
              </div>
            </div>

            {/* Certifications */}
            {rc.coCurricular?.length > 0 && (
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-7 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <FaAward size={16} />
                    </div>
                    <h4 className="text-sm font-bold text-slate-800">Certifications</h4>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">
                    {rc.coCurricular.length} Certifications Recorded
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {rc.coCurricular.map((item, i) => (
                    <div key={i} className="bg-slate-50/70 rounded-2xl p-4 border border-slate-100 flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                        {item.category?.toLowerCase().includes("sport") ? <MdSports size={16} /> : <FaAward size={15} className="text-amber-500" />}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">{item.title}</p>
                        <p className="text-[11px] font-medium text-slate-500 mt-0.5">{item.category ? `${item.category}` : "Certification"}{item.remark ? ` · ${item.remark}` : ""}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <InternshipHistorySection
              student={raw}
              secondaryStudent={rc?.studentRef}
              className="rounded-3xl shadow-sm"
            />

            {/* Faculty / Mentor Feedback (Always at the bottom) */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-7 relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center">
                    <RiDoubleQuotesL size={20} />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-slate-800">Faculty Mentorship & Recommendation</h4>
                    <p className="text-xs text-slate-400">Formal observation recorded by Academic Evaluator</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <StarRating rating={placementRating} />
                  <span className="text-xs font-bold text-slate-700">
                    {placementRating > 0 ? `${placementRating.toFixed(1)} / 5.0 · Recommended for Placement` : "Recommended for Placement"}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50/80 rounded-2xl p-5 border border-slate-100/80 relative">
                <p className="text-slate-700 text-sm italic leading-relaxed">
                  &ldquo;{rc.facultyRemark ||
                    `${name} exhibits strong conceptual understanding, high academic discipline, and proactive engagement across both coursework and project assignments.`}&rdquo;
                </p>

                <div className="mt-4 pt-3.5 border-t border-slate-200/60 flex items-center justify-between text-xs font-semibold text-slate-500">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-orange-500 text-white font-bold text-[10px] flex items-center justify-center">
                      {(rc.generatedByName || "FA").slice(0, 2).toUpperCase()}
                    </div>
                    <span className="text-slate-800 font-bold">
                      {rc.generatedByName && rc.generatedByName.toLowerCase() !== "system"
                        ? (rc.generatedByName.startsWith("Prof.") ? rc.generatedByName : `Prof. ${rc.generatedByName}`)
                        : "Faculty Evaluator"}
                    </span>
                    <span className="text-slate-400">· Senior Faculty Mentor</span>
                  </div>
                  <span className="text-slate-400">Official {isBTech ? "SSEC" : "SSISM"} Evaluation</span>
                </div>
              </div>
            </div>

          </div>

        </>
      )}
    </div>
  );
}
