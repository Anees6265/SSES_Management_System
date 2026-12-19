// StudentReport.jsx
import React, { useMemo, useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useGetAdmittedStudentsByIdQuery, useGetReportCardQuery } from "../../../redux/api/authApi";
import { taskAPI } from '../../../services/taskService';
import Header from '../../shared/sidebar/Header';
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
import {
  MdVerified,
  MdSchool,
  MdSports,
  MdOutlineAssessment,
  MdOutlineTrendingUp,
  MdArrowBack
} from "react-icons/md";
import { RiEdit2Fill, RiDoubleQuotesL } from "react-icons/ri";
import Loader from "../../shared/loader/Loader";
import collegeLogo from '../../../assets/images/logo-ssism.png';
import itegLogo from '../../../assets/images/iteg-logo.png';
import megLogo from '../../../assets/images/meg-logo.png';
import begLogo from '../../../assets/images/beg-logo.png';
import ssecLogo from '../../../assets/images/ssec-logo.png';
import { PDFDownloadLink } from '@react-pdf/renderer';
import StudentReportPDF from './StudentReportPDF';
import InternshipHistorySection from '../../shared/InternshipHistorySection';
import { detectDepartment, DEPARTMENT_CONFIGS, mapInterviewItemName, getDepartmentLogo } from './reportCardDepartmentConfig';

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

const getGradeBadgeStyle = (grade = "") => {
  const g = grade.toUpperCase();
  if (["A+", "A"].includes(g)) {
    return {
      bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      pill: "bg-emerald-500 text-white",
      label: "Outstanding Performance",
      border: "border-emerald-100"
    };
  }
  if (["B+", "B"].includes(g)) {
    return {
      bg: "bg-blue-50 text-blue-700 border-blue-200",
      pill: "bg-blue-500 text-white",
      label: "Very Good Performance",
      border: "border-blue-100"
    };
  }
  if (["C+", "C"].includes(g)) {
    return {
      bg: "bg-amber-50 text-amber-700 border-amber-200",
      pill: "bg-amber-500 text-white",
      label: "Good Performance",
      border: "border-amber-100"
    };
  }
  return {
    bg: "bg-slate-50 text-slate-700 border-slate-200",
    pill: "bg-slate-500 text-white",
    label: "Satisfactory",
    border: "border-slate-100"
  };
};

const StarRating = ({ rating = 4, max = 5, size = "text-sm" }) => {
  const numericRating = typeof rating === "number" ? rating : parseFloat(rating) || 0;
  return (
    <div className={`flex items-center gap-0.5 text-amber-400 ${size}`}>
      {Array.from({ length: max }, (_, i) => {
        const diff = numericRating - i;
        if (diff >= 1) return <FaStar key={i} />;
        if (diff >= 0.5) return <FaStarHalfAlt key={i} />;
        return <FaRegStar key={i} className="text-slate-200" />;
      })}
    </div>
  );
};

// ── Level Stepper Component ───────────────────────────────────────────────────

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
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-7 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
            <h3 className="text-sm sm:text-base font-bold text-slate-800">Academic Level Progression</h3>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
            Current Position: <span className="font-bold text-orange-600">Level {currentLevel}</span> · SSISM Milestone Tracker
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200">
            {Math.round(fillPercent)}% Journey Complete
          </span>
        </div>
      </div>

      {/* Horizontal scroll wrapper on mobile with touch-pan */}
      <div className="overflow-x-auto pb-2 pt-6 sm:pt-8 scrollbar-none touch-pan-x -mx-1 px-1">
        <div className="min-w-[480px] sm:min-w-0 px-2 sm:px-6">
          <div className="relative flex items-center justify-between">
            {/* Track Background */}
            <div className="absolute left-5 right-5 top-1/2 -translate-y-1/2 h-1.5 bg-slate-100 rounded-full z-0" />

            {/* Filled Progress Line */}
            <div
              className="absolute left-5 top-1/2 -translate-y-1/2 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-orange-500 rounded-full transition-all duration-700 z-0"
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
                    className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center font-bold text-xs sm:text-sm transition-all duration-300 shadow-sm ${isPassed
                      ? "bg-emerald-500 text-white shadow-emerald-200 shadow-md"
                      : isCurrent
                        ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white ring-4 ring-orange-100 shadow-md scale-105"
                        : "bg-white text-slate-400 border border-slate-200"
                      }`}
                  >
                    {isPassed ? <FaCheck className="text-xs" /> : lvl}
                  </div>

                  <div className="flex flex-col items-center mt-2">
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
                      <span className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.2 rounded bg-orange-100 text-orange-700 mt-0.5">
                        Current
                      </span>
                    )}
                    {isUpcoming && (
                      <span className="text-[8px] sm:text-[9px] text-slate-300 mt-0.5">—</span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Final Placement Goal */}
            <div className="flex flex-col items-center relative z-10">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-200">
                <FaTrophy className="text-xs sm:text-sm" />
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-amber-600 mt-2">Goal</span>
              <span className="text-[8px] sm:text-[9px] font-medium text-slate-400 mt-0.5">Placed</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main StudentReport Component ──────────────────────────────────────────────

export default function StudentReport() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [taskPerformance, setTaskPerformance] = useState(null);
  const [taskLoading, setTaskLoading] = useState(true);

  const { data: studentResponse, isLoading, isError } = useGetAdmittedStudentsByIdQuery(id);
  const studentData = studentResponse?.data?.data || studentResponse?.data || studentResponse || {};
  const { data: reportCardResponse, isLoading: reportLoading } = useGetReportCardQuery(id, {
    refetchOnMountOrArgChange: true,
  });
  const reportCardData = reportCardResponse?.data;

  // Fetch task performance
  useEffect(() => {
    const fetchTaskPerformance = async () => {
      if (id) {
        try {
          const result = await taskAPI.getStudentTaskPerformance(id);
          setTaskPerformance(result.performance);
        } catch (error) {
          console.error('Error fetching task performance:', error);
        } finally {
          setTaskLoading(false);
        }
      }
    };

    fetchTaskPerformance();
  }, [id]);

  const fullName = `${studentData.firstName || ""} ${studentData.lastName || ""}`.trim() || "Student";
  const initials = fullName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() || "ST";
  const prkey = studentData.admissionNo || studentData.enrollmentNo || studentData.prkey || "N/A";
  const currentSubLevel = studentData.currentSubLevelId?.name || studentData.currentLevel || "1A";
  const currentYear = studentData.year || studentData?.data?.year || translateLevelName(studentData.currentLevelId?.name || studentData.currentLevel);
  const deptType = detectDepartment(studentData, reportCardData);
  const deptConfig = DEPARTMENT_CONFIGS[deptType] || DEPARTMENT_CONFIGS.ITEG;
  const isMeg = deptType === "MEG";
  const isBeg = deptType === "BEG";
  const isBTech = deptType === "BTECH";
  const departmentName = studentData.subDepartmentId?.departmentId?.name || studentData.subDepartmentId?.departmentId?.code || deptConfig.name;
  const departmentLogo = getDepartmentLogo(deptType);
  const collegeName = isBTech ? "Sant Singaji Engineering College" : "Sant Singaji Institute of Science & Management";
  const batchYear = reportCardData?.batchYear || studentData.batchYear || studentData.sessionId?.name || "2025–26";
  const overallGrade = reportCardData?.overallGrade || "—";
  const gradeStyle = getGradeBadgeStyle(overallGrade);

  // Fallbacks & dynamic sections extractor
  const dynamicSections = reportCardData?.dynamicSections || [];
  const getSection = (type) => dynamicSections.find(s => s.sectionType === type);

  const levelProgressSection = getSection("LevelProgressTable");
  const subjectPerformanceSection = getSection("SubjectPerformanceTable");
  const softSkillsSection = useMemo(() => {
    const fromRC = getSection("SoftSkillsRating");
    if (fromRC?.hasSyllabusTasks || fromRC?.items?.some(i => i.isFromSyllabus || i.completedTasks !== undefined)) {
      return fromRC;
    }
    if (taskPerformance?.softSkills?.hasSyllabusTasks && taskPerformance.softSkills.items?.length > 0) {
      return taskPerformance.softSkills;
    }
    return fromRC;
  }, [dynamicSections, taskPerformance]);
  const interviewSection = useMemo(() => {
    const matches = dynamicSections.filter(
      s => s?.sectionType === "InterviewRating" || (s?.sectionName || "").toLowerCase().includes("interview")
    );
    return matches.find(s => Array.isArray(s.items) && s.items.length > 0) || matches[0] || null;
  }, [dynamicSections]);
  const careerReadinessSection = getSection("CareerStatus");
  const attendanceDisciplineSection = getSection("AttendanceDiscipline");
  const strengthsImprovementSection = getSection("StrengthsImprovement");
  const overallPerformanceSection = getSection("OverallPerformanceSummary");

  // Check if student profile has resume attached
  const hasResumeInProfile = useMemo(() => {
    return Boolean(
      studentData?.placement?.resumeURL ||
      studentData?.resumeURL ||
      studentData?.resume ||
      studentData?.resumeUrl ||
      studentData?.resume_url ||
      studentData?.studentPlacement?.resumeURL ||
      studentData?.documents?.some(d => (d?.title || "").toLowerCase().includes("resume") && (d?.fileURL || d?.url))
    );
  }, [studentData]);

  // Dynamic Career / Placement Readiness Check (Defaults to "Not Ready" unless placed/cleared)
  const isCareerReady = useMemo(() => {
    // 1. Direct placementReady from reportCardData
    const pr = (reportCardData?.careerReadiness?.placementReady || "").trim();
    if (["Ready", "Ready for Placement", "Ready for Interview", "Ready for Drive"].includes(pr)) {
      return true;
    }

    // 2. Direct readiness from student object
    const studentPR = (studentData?.placement?.readinessStatus || "").trim();
    if (["Ready", "Ready for Placement", "Ready for Interview", "Ready for Drive"].includes(studentPR)) {
      return true;
    }
    if (studentData?.isReadyForPlacement) {
      return true;
    }

    // 3. From CareerStatus dynamic section items if present
    const items = careerReadinessSection?.items || [];
    const placementItem = items.find((it) => (it.itemName || "").toLowerCase().includes("placement"));
    if (placementItem && ["ready", "completed", "cleared"].includes((placementItem.value || "").toLowerCase().trim())) {
      return true;
    }

    // 4. Check if aptitude AND resume are ready:
    const resumeItem = items.find((it) => (it.itemName || "").toLowerCase().includes("resume"));
    const resumeVal = (resumeItem?.value || reportCardData?.careerReadiness?.resumeStatus || "").toLowerCase().trim();
    const hasResumeReady =
      hasResumeInProfile ||
      ["created", "uploaded", "updated", "ready", "completed"].includes(resumeVal);

    const aptitudeItem = items.find((it) => (it.itemName || "").toLowerCase().includes("aptitude"));
    const aptitudeVal = (
      aptitudeItem?.value ||
      reportCardData?.careerReadiness?.aptitudeStatus ||
      studentData?.placement?.aptitudeStatus ||
      ""
    ).toLowerCase().trim();
    const hasAptitudeReady = ["done", "completed", "cleared", "passed", "ready"].includes(aptitudeVal);

    if (hasResumeReady && hasAptitudeReady) {
      return true;
    }

    return false;
  }, [reportCardData, studentData, careerReadinessSection, hasResumeInProfile]);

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

  // Academic SGPA & CGPA calculation (Dynamic & clean 0.00 fallback when not evaluated)
  const sgpaList = useMemo(() => {
    const list = reportCardData?.academicPerformance?.yearWiseSGPA;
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
  }, [reportCardData]);

  // B.Tech semester list (Sem 1 to Sem 8)
  const btechSemesterList = useMemo(() => {
    if (!isBTech) return [];
    const rawSems = reportCardData?.academicPerformance?.semesterWiseSGPA;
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
  }, [isBTech, reportCardData]);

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
    const rawCgpa = reportCardData?.academicPerformance?.cgpa;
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
  }, [reportCardData, sgpaList, isBTech, btechSemesterList]);

  const cgpaNumber = parseFloat(cgpaValue) || 0;
  const classificationLabel = useMemo(() => {
    if (cgpaNumber >= 7.5) return "Distinction Class";
    if (cgpaNumber >= 6.0) return "First Class";
    if (cgpaNumber >= 5.0) return "Second Class";
    if (cgpaNumber > 0) return "Pass Class";
    return "Not Evaluated";
  }, [cgpaNumber]);

  // Real-time Overall Task / Performance Rating for Placement Recommendation
  const placementRating = useMemo(() => {
    // 1. Evaluate from actual completed tasks with marks across all levels
    const allTasks = taskPerformance?.tasks || [];
    const gradedTasks = allTasks.filter(
      (t) => t.status === "completed" && typeof t.marks === "number" && !isNaN(t.marks) && t.marks >= 0
    );

    if (gradedTasks.length > 0) {
      const sum = gradedTasks.reduce((acc, t) => {
        const max = t.maxMarks && t.maxMarks > 0 ? t.maxMarks : 5;
        return acc + (t.marks / max) * 5;
      }, 0);
      return Number((sum / gradedTasks.length).toFixed(1));
    }

    // 2. Evaluate from technicalSkills ratings in taskPerformance
    const techSkills = taskPerformance?.technicalSkills || [];
    const validTech = techSkills.filter(
      (s) => typeof s.rating === "number" && !isNaN(s.rating) && s.rating > 0
    );
    if (validTech.length > 0) {
      const avgTech = validTech.reduce((acc, s) => acc + s.rating, 0) / validTech.length;
      return Number(avgTech.toFixed(1));
    }

    // 3. Evaluate from subjectPerformanceSection & softSkillsSection in dynamicSections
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

    // 4. From overallPerformanceSection if saved with real (non-dummy) value
    const overallItem = overallPerformanceSection?.items?.find(
      (i) => (i.itemName || "").toLowerCase().includes("overall rating")
    );
    const overallVal = parseFloat(overallItem?.value);
    if (!isNaN(overallVal) && overallVal > 0 && overallVal !== 4.02) {
      return Number(overallVal.toFixed(1));
    }

    // 5. From overall task completion percentage if tasks exist without marks
    if (taskPerformance?.totalTasks > 0 && taskPerformance?.completedTasks > 0) {
      const rate = taskPerformance.completionRate || Math.round((taskPerformance.completedTasks / taskPerformance.totalTasks) * 100);
      return Number(((rate / 100) * 5).toFixed(1));
    }

    return 0;
  }, [taskPerformance, subjectPerformanceSection, softSkillsSection, interviewSection, overallPerformanceSection]);

  if (isLoading || reportLoading || taskLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader />
      </div>
    );
  }

  if (isError || !studentData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mb-4 text-2xl font-bold">
          ⚠️
        </div>
        <h2 className="text-xl font-bold text-slate-800">Student Record Not Found</h2>
        <p className="text-sm text-slate-500 mt-1 max-w-md">
          Unable to retrieve student details. Please verify the student ID or check your network connection.
        </p>
        <button
          onClick={() => navigate(-1)}
          className="mt-5 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
        >
          Return Back
        </button>
      </div>
    );
  }

  return (
    <>
      {/* ── Top App Header (Hidden during Print / PDF Export) ── */}
      <Header
        title="Student Performance Report"
        showBack={true}
        onBack={() => {
          navigate(-1);
        }}
        breadcrumbs={[
          { label: 'Academics', path: '/student-detail-table' },
          { label: 'Student Progress', path: '/student-detail-table' },
          { label: `${studentData.firstName || 'Student'} Profile`, path: `/student-profile/${id}` },
          { label: 'Report Card' }
        ]}
      >
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Print Button */}
          <button
            onClick={() => window.print()}
            title="Print Report"
            className="p-2 sm:p-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 hover:text-slate-900 transition-all shadow-xs"
          >
            <FaPrint size={14} />
          </button>

          {/* Download PDF Button */}
          <PDFDownloadLink
            document={<StudentReportPDF studentData={studentData} reportCardData={reportCardData} />}
            fileName={`${studentData.firstName || 'Student'}_${studentData.lastName || 'Report'}_Report_Card.pdf`}
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-xs shadow-emerald-200"
          >
            {({ loading }) =>
              loading ? (
                <span className="flex items-center gap-1">
                  <span className="animate-spin text-xs">⏳</span> <span className="hidden sm:inline">Preparing...</span>
                </span>
              ) : (
                <>
                  <FaDownload size={12} />
                  <span className="hidden sm:inline">Download</span> PDF
                </>
              )
            }
          </PDFDownloadLink>

          {/* Edit Button */}
          <button
            onClick={() => navigate(`/student/${id}/report/edit`)}
            title="Edit Report Card"
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white rounded-xl text-xs font-bold tracking-wider uppercase transition-all duration-200 active:scale-[0.97] shadow-xs hover:shadow-md cursor-pointer"
          >
            <RiEdit2Fill size={14} />
            <span className="hidden sm:inline">Edit Report</span>
            <span className="sm:hidden">Edit</span>
          </button>
        </div>
      </Header>

      <div className="min-h-screen bg-slate-50/50 pb-16 print:min-h-0 print:bg-white print:p-0 print:m-0 print:pb-0">
        {/* ── Report Card Body Container ── */}
        <div className="w-full px-3 sm:px-6 lg:px-8 pt-2 sm:pt-4 space-y-3.5 sm:space-y-6 print:max-w-none print:p-0 print:m-0 print:space-y-4 max-w-[1600px] mx-auto">

        {/* ── Hero Dossier Card ── */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-orange-400 via-orange-500 to-amber-500" />

          <div className="p-3.5 sm:p-6 lg:p-8">
            {/* Institute Header Watermark & Brand */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4 pb-4 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center gap-2.5 sm:gap-4">
                {/* College Logo */}
                <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-white border border-slate-200/80 p-1 sm:p-1.5 flex items-center justify-center shrink-0 shadow-2xs" title="SSISM College Logo">
                  <img src={collegeLogo} alt="SSISM Logo" className="w-full h-full object-contain" />
                </div>

                {/* Department Logo */}
                <div className="h-10 px-2 sm:h-14 sm:px-3 rounded-xl sm:rounded-2xl bg-white border border-slate-200/80 p-1 sm:p-1.5 flex items-center justify-center shrink-0 shadow-2xs" title="Department Logo">
                  <img src={departmentLogo} alt="Department Logo" className="h-full w-auto max-w-[70px] sm:max-w-[110px] object-contain" />
                </div>

                <div className="min-w-0">
                  <h1 className="text-xs sm:text-base lg:text-lg font-black tracking-tight text-slate-900 uppercase truncate sm:whitespace-normal">
                    {collegeName}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-blue-500" /> Batch: {studentData.batchYear || reportCardData?.batchYear || batchYear}
                </span>
                <span className={`text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full ${gradeStyle.bg} flex items-center gap-1.5`}>
                  <MdVerified size={13} /> {reportCardData?.isFinalReport ? "Official Final Evaluation" : "Level Progress Report"}
                </span>
              </div>
            </div>

            {/* Student Persona Grid */}
            <div className="mt-4 sm:mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
              <div className="flex items-start sm:items-center gap-3.5 sm:gap-5">
                {studentData.image ? (
                  <img
                    src={studentData.image}
                    alt={fullName}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-md shadow-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center text-xl sm:text-2xl font-black shadow-md shadow-orange-100 border-2 border-white shrink-0">
                    {initials}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{fullName}</h2>
                    <span className="text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200 shrink-0">
                      Level {currentSubLevel}
                    </span>
                  </div>

                  <p className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5 sm:mt-1 truncate">
                    {studentData.course || "BCA"} · {departmentName} · {currentYear}
                  </p>

                  <div className="flex items-center gap-1.5 sm:gap-2 mt-2 flex-wrap">
                    {studentData.enrollmentNo && (
                      <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-slate-50 text-slate-600 border border-slate-100">
                        Enrollment: <strong className="text-slate-800">{studentData.enrollmentNo}</strong>
                      </span>
                    )}
                    {studentData.fatherName && (
                      <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-slate-50 text-slate-600 border border-slate-100">
                        Father: <strong className="text-slate-800">{studentData.fatherName}</strong>
                      </span>
                    )}
                    {studentData.motherName && (
                      <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-slate-50 text-slate-600 border border-slate-100">
                        Mother: <strong className="text-slate-800">{studentData.motherName}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Authority & Generation Stamps */}
              <div className="bg-slate-50/80 rounded-2xl p-3.5 sm:p-4 border border-slate-100/80 flex flex-col justify-center w-full lg:w-auto lg:min-w-[260px]">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                  <span>Evaluated By</span>
                  <span className="font-bold text-slate-800">
                    {reportCardData?.generatedByName && reportCardData.generatedByName.toLowerCase() !== "system"
                      ? (reportCardData.generatedByName.startsWith("Prof.") ? reportCardData.generatedByName : `Prof. ${reportCardData.generatedByName}`)
                      : "Faculty Evaluator"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                  <span>Evaluation Date</span>
                  <span className="font-bold text-slate-800">
                    {(reportCardData?.evaluatedAt || reportCardData?.createdAt)
                      ? new Date(reportCardData.evaluatedAt || reportCardData.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
                      : new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Status</span>
                  <span className="font-extrabold text-emerald-600 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Verified & Approved
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Executive KPI Metric Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
          {/* Metric 1: Overall Grade */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-1 relative overflow-hidden group hover:border-orange-200 transition">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">OVERALL GRADE</p>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center shrink-0">
                <FaTrophy size={13} />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 group-hover:text-orange-600 transition">
                {overallGrade}
              </h3>
              <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full ${gradeStyle.bg} truncate`}>
                {gradeStyle.label}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
              Performance Index: Outstanding
            </p>
          </div>

          {/* Metric 2: CGPA */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-1 relative overflow-hidden group hover:border-blue-200 transition">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CUMULATIVE CGPA</p>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-blue-50 text-blue-500 border border-blue-100 flex items-center justify-center shrink-0">
                <FaGraduationCap size={13} />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 group-hover:text-blue-600 transition">
                {cgpaValue}
              </h3>
              <span className="text-xs font-bold text-slate-400">/ 10.0</span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
              Academic aggregate across years
            </p>
          </div>

          {/* Metric 3: Attendance & Discipline */}
          {/* <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-1 relative overflow-hidden group hover:border-emerald-200 transition">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">ATTENDANCE RATE</p>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-50 text-emerald-500 border border-emerald-100 flex items-center justify-center shrink-0">
                <FaClipboardCheck size={13} />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 sm:gap-2">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 group-hover:text-emerald-600 transition">
                {studentData.attendanceRate ? `${studentData.attendanceRate}%` : "92%"}
              </h3>
              <span className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                Active
              </span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
              Regular classroom attendance
            </p>
          </div> */}

          {/* Metric 4: Placement Readiness */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-1 relative overflow-hidden group hover:border-violet-200 transition">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CAREER READINESS</p>
              <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl ${isCareerReady ? "bg-violet-50 text-violet-500 border-violet-100" : "bg-slate-100 text-slate-500 border-slate-200"} border flex items-center justify-center shrink-0`}>
                <FaRocket size={13} />
              </div>
            </div>
            <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
              <h3 className={`text-2xl sm:text-3xl font-black ${isCareerReady ? "text-slate-900 group-hover:text-violet-600" : "text-slate-700"} transition`}>
                {isCareerReady ? "Ready" : "Not Ready"}
              </h3>
              <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full border truncate ${
                isCareerReady 
                  ? "bg-violet-50 text-violet-700 border-violet-100" 
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}>
                {isCareerReady ? "Interview Eligible" : "In Preparation"}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-400 pt-0.5 truncate">
              {isCareerReady ? "Resume & Aptitude Cleared" : "Resume & Aptitude Required"}
            </p>
          </div>
        </div>

        {/* ── Connected Level Stepper ── */}
        <LevelJourneyStepper
          levels={['1A', '1B', '1C', '2A', '2B', '2C']}
          currentLevel={currentSubLevel}
        />

        {/* ── Subject-Wise Performance (Desktop Table + Mobile Responsive Cards) ── */}
        {(subjectPerformanceSection || taskPerformance?.technicalSkills) && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-4 sm:p-6 lg:p-7 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shadow-xs shrink-0">
                  {isMeg ? <FaGraduationCap size={17} /> : <FaLaptopCode size={17} />}
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-800">
                    {isMeg ? "Subject-Wise Performance & Academic Excellence" : "Subject-Wise Performance & Technical Mastery"}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    {isMeg
                      ? "Continuous task evaluations, case studies and practical ratings"
                      : "Continuous task evaluations, lab assessments and practical ratings"}
                  </p>
                </div>
              </div>
              <span className="text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200 self-start sm:self-auto shrink-0">
                Evaluated by Faculty Panel
              </span>
            </div>

            {/* Desktop Table View (hidden on mobile) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-3.5 px-6">Subject / Module</th>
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
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : level === "Good"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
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
                                <span className="text-xs font-medium text-slate-400">—</span>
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
                  ) : taskPerformance?.technicalSkills?.length > 0 ? (
                    taskPerformance.technicalSkills.map((tech, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 transition">
                        <td className="py-4 px-6 font-bold text-slate-800">{tech.skillName}</td>
                        <td className="py-4 px-4 text-center font-bold text-slate-700">
                          {tech.completedTasks || 0} / {tech.totalTasks || 0} tasks
                        </td>
                        <td className="py-4 px-4 text-center font-bold text-slate-800">
                          {tech.totalPercentage}%
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {tech.remark || "Good"}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-xs text-slate-400 font-medium">
                        No subject performance records available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View (Visible only on mobile devices) */}
            <div className="block md:hidden p-3.5 space-y-3">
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
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : level === "Good"
                          ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                          : level === "Average"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : level === "Needs Improvement"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-slate-50 text-slate-500 border-slate-200";

                  return (
                    <div key={idx} className="bg-slate-50/60 rounded-2xl p-3.5 border border-slate-100 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {item.itemName.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="font-bold text-slate-800 text-xs sm:text-sm truncate">{item.itemName}</span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${levelColor}`}>
                          {level}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 font-medium">Tasks Completion</span>
                          <span className="font-bold text-slate-700">{evaluated} / {total} tasks ({pct}%)</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-orange-400 to-orange-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-500 font-medium">Faculty Rating</span>
                        <div className="flex items-center gap-1.5">
                          {hasRating ? (
                            <>
                              <StarRating rating={rating} size="text-[10px]" />
                              <span className="font-black text-slate-800">{rating.toFixed(1)} / 5.0</span>
                            </>
                          ) : (
                            <span className="text-slate-400 font-medium">—</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : taskPerformance?.technicalSkills?.length > 0 ? (
                taskPerformance.technicalSkills.map((tech, idx) => (
                  <div key={idx} className="bg-slate-50/60 rounded-2xl p-3.5 border border-slate-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 text-xs truncate">{tech.skillName}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        {tech.remark || "Good"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Completed Tasks</span>
                      <span className="font-bold text-slate-700">{tech.completedTasks || 0} / {tech.totalTasks || 0} ({tech.totalPercentage}%)</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-slate-400 font-medium">
                  No subject performance records available.
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Academic Performance & SGPA Matrix ── */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6 lg:p-7">
          <div className="flex items-center justify-between pb-4 sm:pb-5 border-b border-slate-100 mb-4 sm:mb-6">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shadow-xs shrink-0">
                <FaGraduationCap size={17} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-800">
                  {isBTech ? "Academic Semester SGPA & Year-Wise CGPA Breakdown" : "Academic SGPA & CGPA Breakdown"}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  {isBTech
                    ? "4-Year Bachelor of Technology semester performance evaluation (2 semesters per year)"
                    : "University semester performance evaluation"}
                </p>
              </div>
            </div>
            <span className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
              {isBTech ? "4-Year / 8 Semesters" : "Grading: 10.0"}
            </span>
          </div>

          {isBTech ? (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-3.5 sm:gap-4 items-stretch">
              {/* 4 Years (2 Semesters Each) */}
              <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5">
                {btechYearList.map((yItem, idx) => (
                  <div key={idx} className="bg-slate-50/70 border border-slate-100 rounded-2xl p-3.5 sm:p-4 hover:bg-slate-50 transition flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 mb-2.5">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">{yItem.year}</span>
                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100/80 text-blue-800">
                          CGPA: {yItem.yearCgpa}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {yItem.semesters.map((sem, sIdx) => (
                          <div key={sIdx} className="bg-white rounded-xl p-2.5 border border-slate-100 flex items-center justify-between shadow-2xs">
                            <span className="text-xs font-semibold text-slate-500">{sem.semester}</span>
                            <div className="flex items-baseline gap-1">
                              <span className="text-sm font-black text-slate-800">{sem.sgpa}</span>
                              <span className="text-[10px] font-bold text-slate-400">SGPA</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-200/50">
                      <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-1.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                          style={{ width: `${(parseFloat(yItem.yearCgpa) || 0) * 10}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Overall CGPA Highlight Box */}
              <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-4 sm:p-6 text-center shadow-md relative overflow-hidden flex flex-col justify-center items-center">
                <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/10 rounded-full blur-xl pointer-events-none" />
                <p className="text-[10px] sm:text-[11px] uppercase font-bold tracking-widest text-slate-400">CUMULATIVE CGPA</p>
                <p className="text-3xl sm:text-4xl font-black text-white mt-1 tracking-tight">{cgpaValue}</p>
                <div className="mt-2 inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-orange-400 bg-white/10 px-2.5 py-0.5 rounded-full">
                  <span>{classificationLabel}</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-2 font-medium">Across all 4 Years (8 Sems)</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 sm:gap-4 items-center">
              {/* Year Wise Cards */}
              <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {sgpaList.map((item, idx) => {
                  const yearTitle = item.year === "FY" ? "First Year (FY)" : item.year === "SY" ? "Second Year (SY)" : item.year === "TY" ? "Third Year (TY)" : item.year;
                  const score = item.sgpa || "0.00";
                  return (
                    <div key={idx} className="bg-slate-50/70 border border-slate-100 rounded-2xl p-3.5 sm:p-4 hover:bg-slate-50 transition">
                      <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">{yearTitle}</p>
                      <div className="flex items-baseline justify-between mt-1.5 sm:mt-2">
                        <span className="text-xl sm:text-2xl font-black text-slate-800">{score}</span>
                        <span className="text-xs font-bold text-slate-400">SGPA</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2.5 sm:mt-3 overflow-hidden">
                        <div
                          className="h-1.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                          style={{ width: `${(parseFloat(score) || 0) * 10}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Overall CGPA Highlight Box */}
              <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-4 sm:p-6 text-center shadow-md relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/10 rounded-full blur-xl pointer-events-none" />
                <p className="text-[10px] sm:text-[11px] uppercase font-bold tracking-widest text-slate-400">CUMULATIVE CGPA</p>
                <p className="text-3xl sm:text-4xl font-black text-white mt-1 tracking-tight">{cgpaValue}</p>
                <div className="mt-2 inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-orange-400 bg-white/10 px-2.5 py-0.5 rounded-full">
                  <span>{classificationLabel}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Soft Skills & Interview Evaluations ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Section 1: Soft Skills & Behavioural Assessment */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-violet-50 text-violet-600 border border-violet-100 flex items-center justify-center shadow-xs shrink-0">
                  <FaBrain size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-slate-800">Soft Skills & Behavioural Assessment</h3>
                    {(softSkillsSection?.hasSyllabusTasks || softSkillsSection?.items?.some(i => i.isFromSyllabus || i.completedTasks !== undefined)) && (
                      <span className="text-[10px] sm:text-xs font-black px-2.5 py-0.5 rounded-full bg-violet-100/70 text-violet-800 border border-violet-200">
                        Subject: {softSkillsSection.subjectName || "Soft Skills"}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    {(softSkillsSection?.hasSyllabusTasks || softSkillsSection?.items?.some(i => i.isFromSyllabus || i.completedTasks !== undefined))
                      ? "Topic-wise syllabus progress & task completion review"
                      : "Interpersonal, teamwork and presentation evaluations"}
                  </p>
                </div>
              </div>
              <span className="text-[11px] sm:text-xs font-bold px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-100 shrink-0">
                Max 5.0
              </span>
            </div>

            <div className="space-y-2.5 sm:space-y-3.5">
              {(softSkillsSection?.items?.length > 0
                ? softSkillsSection.items
                : [
                  { itemName: "Communication Skills", value: 0 },
                  { itemName: "Team Collaboration", value: 0 },
                  { itemName: "Problem Solving", value: 0 },
                  { itemName: "Presentation Clarity", value: 0 },
                  { itemName: "Professional Punctuality", value: 0 }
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
                  <div key={idx} className="bg-slate-50/70 rounded-xl sm:rounded-2xl p-3 sm:p-3.5 border border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between mb-1 gap-2 flex-wrap sm:flex-nowrap">
                      <div className="flex items-center gap-2 min-w-0">
                        {isSyllabus && (
                          <span className="w-1.5 h-1.5 rounded-full bg-violet-600 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-700 truncate" title={item.itemName}>
                          {item.itemName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isSyllabus && item.completedTasks !== undefined && (
                          <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {item.completedTasks}/{item.totalTasks} Tasks ({pct}%)
                          </span>
                        )}
                        {isSyllabus && item.totalMaxMarks > 0 && (
                          <span className="text-[10px] sm:text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            Marks: {item.obtainedMarks}/{item.totalMaxMarks}
                          </span>
                        )}
                        {item.remark && (
                          <span className="text-[10px] sm:text-[11px] font-bold text-violet-700 bg-violet-50 px-2 py-0.5 rounded border border-violet-200/80">
                            {item.remark}
                          </span>
                        )}
                        <div className="flex items-center gap-1.5">
                          <StarRating rating={score} size="text-[10px] sm:text-[11px]" />
                          <span className="text-xs font-black text-slate-800">
                            {score.toFixed(1)} <span className="text-slate-400 font-normal">/ {max}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                    {/* Progress bar according to task completion */}
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mt-1.5">
                      <div
                        className={`h-2 rounded-full ${isSyllabus ? "bg-gradient-to-r from-violet-600 to-indigo-600" : "bg-violet-600"} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Interview Evaluation */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shadow-xs shrink-0">
                  <FaUserTie size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-800 truncate">
                    {(interviewSection?.sectionName || deptConfig.interviewSectionTitle || "Interview Readiness & Mock Assessment").replace(/^\d+\.\s*/, "")}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-400 line-clamp-1">
                    {deptConfig.interviewSubtitle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80 shadow-2xs whitespace-nowrap">
                  <FaStar className="text-amber-500 text-[10px]" />
                  Panel Rating
                  {avgInterviewScore && (
                    <span className="bg-orange-200/70 text-orange-900 px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ml-0.5">
                      {avgInterviewScore} / 5
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 sm:space-y-3.5">
              {interviewItemsList.map((item, idx) => {
                const score = parseFloat(item.value) || 0;
                const max = item.maxMarks || 5;
                const pct = Math.min(Math.round((score / max) * 100), 100);
                const displayName = mapInterviewItemName(item.itemName, deptType);

                return (
                  <div key={idx} className="bg-slate-50/70 hover:bg-slate-50 rounded-xl sm:rounded-2xl p-3 sm:p-3.5 border border-slate-100 transition">
                    <div className="flex items-center justify-between mb-1.5 gap-2">
                      <span className="text-xs font-bold text-slate-700 truncate min-w-0 flex-1" title={displayName}>{displayName}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {score > 0 ? (
                          <>
                            <StarRating rating={score} size="text-[10px] sm:text-[11px]" />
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

        {/* ── Career Readiness & Placement Milestones ── */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6 lg:p-7">
          <div className="flex items-center justify-between pb-4 sm:pb-5 border-b border-slate-100 mb-4 sm:mb-6">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-xs shrink-0">
                <FaRocket size={16} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-800">Placement & Career Readiness Milestones</h3>
                <p className="text-[11px] sm:text-xs text-slate-400">Industry onboarding and hiring drive preparedness status</p>
              </div>
            </div>
            <span className="text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
              T&P Cell
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
            {(careerReadinessSection?.items?.length > 0
              ? careerReadinessSection.items
              : [
                { itemName: "Resume", value: hasResumeInProfile ? "Created" : (reportCardData?.careerReadiness?.resumeStatus || "Not created") },
                { itemName: "LinkedIn Profile", value: reportCardData?.careerReadiness?.linkedinStatus || "Not created" },
                { itemName: "Aptitude Score", value: reportCardData?.careerReadiness?.aptitudeStatus || "Not Started" },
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
              const isInProgress = ["In Progress", "In-progress", "Need to improve"].includes(val);

              const badgeColor = isReady
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : isInProgress
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-red-50 text-red-700 border-red-200";

              return (
                <div key={idx} className="bg-slate-50/70 rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-slate-100 text-center hover:bg-slate-50 transition">
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 sm:mb-2 truncate">
                    {item.itemName}
                  </p>
                  <span className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold border ${badgeColor} max-w-full truncate`}>
                    {isReady ? <FaCheck size={9} /> : <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />}
                    <span className="truncate">{val}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Co-Curricular & Achievements (Attendance & Discipline commented out as per request) ── */}
        {/* Conduct & Discipline Card - Commented out (values can be tracked in soft skills instead; can be re-enabled if needed)
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6 lg:p-7 space-y-3.5 sm:space-y-4">
          <div className="flex items-center gap-2.5 sm:gap-3 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <FaClipboardCheck size={15} />
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-800">Conduct & Discipline</h4>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {(attendanceDisciplineSection?.items?.length > 0
              ? attendanceDisciplineSection.items
              : [
                // { itemName: "Attendance", value: "92%" },
                { itemName: "Punctuality", value: "Good" },
                { itemName: "Discipline", value: "Excellent" },
                { itemName: "Class Conduct", value: "Active" }
              ]
            ).filter(item => !/attendance/i.test(item.itemName)).map((item, idx) => (
              <div key={idx} className="bg-slate-50/70 rounded-xl p-2.5 sm:p-3 border border-slate-100 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">{item.itemName}</p>
                <p className="text-sm sm:text-base font-black text-slate-800 mt-0.5 sm:mt-1 truncate">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
        */}

        {/* Certifications */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6 lg:p-7 space-y-3.5 sm:space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <FaAward size={15} />
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-800">Certifications</h4>
            </div>
            <span className="text-[11px] sm:text-xs font-semibold text-slate-400">
              {reportCardData?.coCurricular?.length || 0} Certifications
            </span>
          </div>

          {reportCardData?.coCurricular && reportCardData.coCurricular.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
              {reportCardData.coCurricular.map((act, idx) => (
                <div key={idx} className="bg-slate-50/70 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 border border-slate-100 flex items-start gap-2.5 sm:gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    {act.category?.toLowerCase().includes("sport") ? <MdSports size={15} /> : <FaAward size={14} className="text-amber-500" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{act.title}</p>
                    <p className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">{act.category ? `${act.category}` : "Certification"}{act.remark ? ` · ${act.remark}` : ""}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-slate-400 font-medium bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              No certifications added yet.
            </div>
          )}
        </div>

        {/* ── Strengths & Growth Areas ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Strengths Card */}
          <div className="bg-emerald-50/40 rounded-2xl sm:rounded-3xl border border-emerald-100 p-4 sm:p-6 lg:p-7 space-y-2.5 sm:space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-bold shrink-0">
                💪
              </span>
              <h4 className="text-sm sm:text-base font-bold text-emerald-950">Demonstrated Strengths</h4>
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-700/80">Key student traits observed by course faculties</p>

            <ul className="space-y-2 pt-1 sm:pt-2">
              {(() => {
                const rawStrengths = strengthsImprovementSection?.items?.find(i => i.itemName.toLowerCase().includes("strength"))?.value;
                const points = (() => {
                  if (!rawStrengths || typeof rawStrengths !== "string" || !rawStrengths.trim()) {
                    return [
                      "Strong programming foundations and algorithmic logic",
                      "Consistent task submission and active lab participation",
                      "Effective team communication and peer guidance",
                      "Curiosity towards emerging technologies and frameworks"
                    ];
                  }
                  if (rawStrengths.includes("\n")) {
                    const lines = rawStrengths.split("\n").map(p => p.replace(/^[-•*✓\d.]+\s*/, "").trim()).filter(Boolean);
                    if (lines.length > 0) return lines;
                  }
                  return rawStrengths.split(",").map(p => p.trim()).filter(Boolean);
                })();

                return points.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs font-semibold text-emerald-900">
                    <FaCheck className="text-emerald-500 text-xs mt-0.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ));
              })()}
            </ul>
          </div>

          {/* Areas for Improvement Card */}
          <div className="bg-amber-50/40 rounded-2xl sm:rounded-3xl border border-amber-100 p-4 sm:p-6 lg:p-7 space-y-2.5 sm:space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-sm font-bold shrink-0">
                🎯
              </span>
              <h4 className="text-sm sm:text-base font-bold text-amber-950">Areas for Focused Growth</h4>
            </div>
            <p className="text-[11px] sm:text-xs text-amber-700/80">Target development areas prior to final recruitment</p>

            <ul className="space-y-2 pt-1 sm:pt-2">
              {(() => {
                const rawAreas = strengthsImprovementSection?.items?.find(i => i.itemName.toLowerCase().includes("improve") || i.itemName.toLowerCase().includes("growth"))?.value;
                const points = (() => {
                  if (!rawAreas || typeof rawAreas !== "string" || !rawAreas.trim()) {
                    return deptConfig.mockGrowthAreas;
                  }
                  if (rawAreas.includes("\n")) {
                    const lines = rawAreas.split("\n").map(p => p.replace(/^[-•*✓\d.]+\s*/, "").trim()).filter(Boolean);
                    if (lines.length > 0) return lines;
                  }
                  return rawAreas.split(/[.,]\s+/).map(p => p.trim()).filter(Boolean);
                })();

                return points.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs font-semibold text-amber-900">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ));
              })()}
            </ul>
          </div>
        </div>

        {/* ── Internship History Block ── */}
        <InternshipHistorySection
          student={studentData}
          secondaryStudent={reportCardData?.studentRef}
          className="rounded-2xl sm:rounded-3xl shadow-sm"
        />

        {/* ── Faculty / Mentor Feedback Block ── */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6 lg:p-8 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-slate-100 mb-4 sm:mb-5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center shrink-0">
                <RiDoubleQuotesL size={18} />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-slate-800">Faculty Mentorship & Recommendation</h4>
                <p className="text-[11px] sm:text-xs text-slate-400">Formal observation recorded by Academic Evaluator</p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <StarRating rating={placementRating} />
              <span className="text-xs font-bold text-slate-700">
                {placementRating > 0 ? `${placementRating.toFixed(1)} / 5.0 · Recommended for Placement` : "Recommended for Placement"}
              </span>
            </div>
          </div>

          <div className="bg-slate-50/80 rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-slate-100/80 relative">
            <p className="text-slate-700 text-xs sm:text-sm italic leading-relaxed">
              "{reportCardData?.facultyRemark ||
                `${studentData.firstName || 'The student'} exhibits strong conceptual understanding, high academic discipline, and proactive engagement across both coursework and project assignments. Continuously exceeding benchmarks in technical tasks.`}"
            </p>

            <div className="mt-3.5 sm:mt-4 pt-3.5 sm:pt-4 border-t border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-orange-500 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                  {(reportCardData?.generatedByName || "FA").slice(0, 2).toUpperCase()}
                </div>
                <span className="text-slate-800 font-bold">
                  {reportCardData?.generatedByName && reportCardData.generatedByName.toLowerCase() !== "system"
                    ? (reportCardData.generatedByName.startsWith("Prof.") ? reportCardData.generatedByName : `Prof. ${reportCardData.generatedByName}`)
                    : "Faculty Evaluator"}
                </span>
                <span className="text-slate-400">· Senior Faculty Mentor</span>
              </div>
              <span className="text-slate-400 text-[11px] sm:text-xs">Official {isBTech ? "SSEC" : "SSISM"} Evaluation</span>
            </div>
          </div>
        </div>

        {/* ── Footer Branding & Verification Stamp ── */}
        <div className="pt-4 sm:pt-6 pb-4 border-t border-slate-200/60 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-[11px] sm:text-xs text-slate-400 text-center sm:text-left">
          <p>© {new Date().getFullYear()} {collegeName}. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <span>Official Academic Document</span>
          </div>
        </div>

        </div>
      </div>
    </>
  );
}