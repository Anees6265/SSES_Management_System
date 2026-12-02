// StudentReportForm.jsx (final - safe updates, deep cloning, functional setState)
import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  useGetAdmittedStudentsByIdQuery,
  useCreateReportCardMutation,
  useGetReportCardForEditQuery,
  useUpdateReportCardMutation,
  useGetStudentTasksQuery,
  useGenerateReportAiFeedbackMutation
} from "../../../redux/api/authApi";
import Header from '../../shared/sidebar/Header';
import Loader from "../../shared/loader/Loader";
import { toast } from "react-toastify";
import { FaLock, FaCheckCircle, FaStar, FaSyncAlt, FaPlus, FaMagic, FaSpinner, FaAward } from "react-icons/fa";
import { MdDelete } from "react-icons/md";
import { taskAPI } from "../../../services/taskService";
import { detectDepartment, DEPARTMENT_CONFIGS } from "./reportCardDepartmentConfig";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";

const deepClone = (obj) => {
  // Use structuredClone when available (preserves types), fallback to JSON
  if (typeof structuredClone === "function") {
    return structuredClone(obj);
  }
  return JSON.parse(JSON.stringify(obj));
};

const SimpleDropdown = ({ label, value, onChange, options, placeholder = "Select Status" }) => {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
          {label}
        </label>
      )}
      <SelectDropdown
        value={value}
        onChange={onChange}
        options={options}
        placeholder={placeholder}
        className="w-full"
        menuClassName="w-full"
        buttonClassName="w-full h-11 flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm border border-slate-200 hover:border-orange-400 bg-white rounded-xl text-slate-800 font-medium transition-all shadow-xs focus:outline-none cursor-pointer"
      />
    </div>
  );
};


export default function StudentReportForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: studentData, isLoading, isError } = useGetAdmittedStudentsByIdQuery(id);
  const { data: existingReportData, isLoading: reportLoading, error: reportError } = useGetReportCardForEditQuery(id, {
    refetchOnMountOrArgChange: true,
  });
  const { data: tasksData, isLoading: tasksLoading } = useGetStudentTasksQuery(id);
  const [createReportCard, { isLoading: isCreating, error: mutationError }] = useCreateReportCardMutation();
  const [updateReportCard, { isLoading: isUpdating }] = useUpdateReportCardMutation();
  const [generateReportAiFeedback, { isLoading: isGeneratingAi }] = useGenerateReportAiFeedbackMutation();
  const loggedInUser = JSON.parse(localStorage.getItem('user') || '{}');
  const [taskPerformance, setTaskPerformance] = useState(null);
  const hydratedReportKeyRef = useRef(null);
  const dirtyDynamicRef = useRef(false);

  const deptType = useMemo(() => {
    return detectDepartment(studentData?.data, existingReportData?.data);
  }, [studentData, existingReportData]);
  const isBTech = deptType === "BTECH";

  useEffect(() => {
    let isMounted = true;
    const fetchPerformance = async () => {
      if (id) {
        try {
          const res = await taskAPI.getStudentTaskPerformance(id);
          if (isMounted && res?.performance) {
            setTaskPerformance(res.performance);
          }
        } catch (err) {
          console.error("Error fetching task performance in form:", err);
        }
      }
    };
    fetchPerformance();
    return () => { isMounted = false; };
  }, [id]);

  const [formData, setFormData] = useState({
    batchYear: "",
    generatedByName: loggedInUser?.name || "",
    templateType: "ITEG_STANDARD",
    dynamicSections: [],
    softSkills: {
      sectionTitle: "Soft Skills Evaluation (50 Marks)",
      totalSoftSkillMarks: 0,
      categories: [
        {
          title: "Presentation Skills",
          maxMarks: 10,
          score: 0,
          subcategories: [
            { name: "Content & Structure", value: false },
            { name: "Confidence & Clarity", value: false },
            { name: "Body Language", value: false },
            { name: "Engagement with Audience", value: false },
            { name: "Voice Modulation", value: false }
          ]
        },
        {
          title: "Team Collaboration",
          maxMarks: 10,
          score: 0,
          subcategories: [
            { name: "Active Participation", value: false },
            { name: "Cooperation", value: false },
            { name: "Leadership", value: false },
            { name: "Task Contribution", value: false },
            { name: "Conflict Resolution", value: false }
          ]
        },
        {
          title: "Time Management",
          maxMarks: 10,
          score: 0,
          subcategories: [
            { name: "Punctuality", value: false },
            { name: "Deadline Handling", value: false },
            { name: "Task Prioritization", value: false },
            { name: "Consistency", value: false },
            { name: "Efficiency", value: false }
          ]
        }
      ]
    },
    discipline: {
      sectionTitle: "Discipline Evaluation (30 Marks)",
      totalDisciplineMarks: 0,
      categories: [
        {
          title: "Attendance",
          maxMarks: 10,
          score: 0,
          subcategories: [
            { name: "Regular Attendance", value: false },
            { name: "Leaves with Permission", value: false },
            { name: "Class Participation", value: false },
            { name: "Punctual Entry", value: false },
            { name: "Active Listening", value: false }
          ]
        },
        {
          title: "Behaviour",
          maxMarks: 10,
          score: 0,
          subcategories: [
            { name: "Politeness", value: false },
            { name: "Respect for Faculty", value: false },
            { name: "Team Behaviour", value: false },
            { name: "Classroom Conduct", value: false },
            { name: "Responsibility", value: false }
          ]
        },
        {
          title: "Professionalism",
          maxMarks: 10,
          score: 0,
          subcategories: [
            { name: "Dress Code", value: false },
            { name: "Communication Etiquette", value: false },
            { name: "Task Ownership", value: false },
            { name: "Timely Submission", value: false },
            { name: "Accountability", value: false }
          ]
        }
      ]
    },
    technicalSkills: [
      {
        skillName: "",
        theoryMarks: 0,
        practicalMarks: 0,
        totalPercentage: 0,
        remark: ""
      }
    ],
    careerReadiness: {
      resumeStatus: "",
      linkedinStatus: "",
      aptitudeStatus: "",
      placementReady: ""
    },
    academicPerformance: {
      yearWiseSGPA: [
        { year: "FY", sgpa: 0 },
        { year: "SY", sgpa: 0 },
        { year: "TY", sgpa: 0 }
      ],
      semesterWiseSGPA: [
        { semester: "Sem 1", sgpa: 0, year: "1st Year" },
        { semester: "Sem 2", sgpa: 0, year: "1st Year" },
        { semester: "Sem 3", sgpa: 0, year: "2nd Year" },
        { semester: "Sem 4", sgpa: 0, year: "2nd Year" },
        { semester: "Sem 5", sgpa: 0, year: "3rd Year" },
        { semester: "Sem 6", sgpa: 0, year: "3rd Year" },
        { semester: "Sem 7", sgpa: 0, year: "4th Year" },
        { semester: "Sem 8", sgpa: 0, year: "4th Year" }
      ],
      cgpa: 0
    },
    coCurricular: [
      {
        category: "",
        title: "",
        remark: ""
      }
    ],
    overallGrade: "",
    facultyRemark: "",
    isFinalReport: false
  });

  // Helper to detect if a subject is related to Soft Skills
  const isSoftSkillSubject = (name = "") => {
    if (!name || typeof name !== "string") return false;
    const clean = name.toLowerCase().replace(/[^a-z0-9]/g, "");
    return (
      clean.includes("softskill") ||
      clean.includes("communicationskill") ||
      clean.includes("personalitydevelopment") ||
      clean === "softskills" ||
      clean === "softskill"
    );
  };

  // Helper to extract Soft Skills syllabus topics & task completion progress
  const extractSoftSkillsSyllabus = (tasksInput) => {
    if (!tasksInput) return null;

    let softSkillSubjectName = null;
    let allSoftTasks = [];

    // 1. Check groupedBySubject
    if (tasksInput.groupedBySubject) {
      for (const key of Object.keys(tasksInput.groupedBySubject)) {
        if (isSoftSkillSubject(key)) {
          softSkillSubjectName = key;
          const subjTasks = tasksInput.groupedBySubject[key]?.tasks || [];
          allSoftTasks.push(...subjTasks);
        }
      }
    }

    // 2. Check raw tasks array
    const rawList = Array.isArray(tasksInput) ? tasksInput : (Array.isArray(tasksInput.tasks) ? tasksInput.tasks : []);
    if (allSoftTasks.length === 0 && rawList.length > 0) {
      rawList.forEach(t => {
        if (isSoftSkillSubject(t.subjectName)) {
          if (!softSkillSubjectName) softSkillSubjectName = t.subjectName;
          allSoftTasks.push(t);
        }
      });
    }

    if (allSoftTasks.length === 0) return null;

    // Group tasks by topic
    const topicMap = {};
    allSoftTasks.forEach(t => {
      const topic = (t.topicName || "General Topics").trim();
      if (!topicMap[topic]) topicMap[topic] = [];
      topicMap[topic].push(t);
    });

    const topicKeys = Object.keys(topicMap);
    if (topicKeys.length === 0) return null;

    const items = topicKeys.map(topicName => {
      const tTasks = topicMap[topicName];
      const total = tTasks.length;
      const completed = tTasks.filter(t => t.status === "completed").length;
      const inProgress = tTasks.filter(t => t.status === "inProgress").length;
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

      let scoreSum = 0;
      let gradedCount = 0;
      tTasks.forEach(t => {
        if (t.status === "completed" && typeof t.marks === "number" && t.marks >= 0) {
          const max = t.maxMarks || 5;
          scoreSum += (t.marks / max) * 5;
          gradedCount++;
        }
      });

      let rating = 4.0;
      if (gradedCount > 0) {
        rating = Number((scoreSum / gradedCount).toFixed(1));
      } else if (completed > 0) {
        rating = Number(Math.min(5, Math.max(1, 2.5 + ((completed / total) * 2.5))).toFixed(1));
      } else if (inProgress > 0) {
        rating = 2.5;
      } else {
        rating = 0;
      }

      let remark = "Needs Improvement";
      if (rating >= 4.5 || pct >= 90) remark = "Outstanding";
      else if (rating >= 4.0 || pct >= 75) remark = "Excellent";
      else if (rating >= 3.5 || pct >= 60) remark = "Very Good";
      else if (rating >= 3.0 || pct >= 50) remark = "Good";
      else if (completed > 0) remark = "Average";

      return {
        itemName: topicName,
        value: rating,
        maxMarks: 5,
        score: completed,
        totalTasks: total,
        completedTasks: completed,
        completionPercentage: pct,
        remark: remark,
        isFromSyllabus: true
      };
    });

    return {
      subjectName: softSkillSubjectName ? softSkillSubjectName.split("(")[0].trim() : "Soft Skills",
      items
    };
  };

  const generateDynamicSections = (templateType, student, tasks, taskPerf = null) => {
    const hasResume = Boolean(
      student?.placement?.resumeURL ||
      student?.resumeURL ||
      student?.resume ||
      student?.resumeUrl ||
      student?.resume_url ||
      student?.studentPlacement?.resumeURL ||
      student?.documents?.some(d => (d?.title || "").toLowerCase().includes("resume") && (d?.fileURL || d?.url))
    );
    const resumeStatus = hasResume ? "Created" : "Not created";
    const aptitudeVal = (student?.placement?.aptitudeStatus || "").toLowerCase().trim();
    const hasAptitudeReady = ["done", "completed", "cleared", "passed", "ready"].includes(aptitudeVal);
    
    let placementReady = "Not Ready";
    if (student?.placement?.readinessStatus) {
      const rs = student.placement.readinessStatus;
      if (["Ready", "Ready for Interview", "Ready for Placement", "Ready for Drive"].includes(rs)) {
        placementReady = "Ready";
      } else if (rs === "In Progress") {
        placementReady = "In Progress";
      } else {
        placementReady = "Not Ready";
      }
    } else if (hasResume && hasAptitudeReady) {
      placementReady = "Ready";
    }

    const LEVEL_STEPS = ["1A", "1B", "1C", "2A", "2B", "2C"];
    const currentSubLevel = student?.currentSubLevelId?.name || student?.currentLevel || "1A";
    const currentIdx = LEVEL_STEPS.indexOf(currentSubLevel);

    // 1. Level Progress Table (Automatic / Read-Only)
    const levelProgressSection = {
      sectionName: "Level Progress",
      sectionType: "LevelProgressTable",
      items: LEVEL_STEPS.map(lvl => {
        let status = "Upcoming";
        let completion = 0;
        let ratingStr = "—";
        const idx = LEVEL_STEPS.indexOf(lvl);
        if (idx < currentIdx) {
          status = "Completed";
          completion = 100;
          ratingStr = "—";
        } else if (idx === currentIdx) {
          status = "Current";
          if (taskPerf?.completionRate !== undefined && taskPerf.completionRate > 0) {
            completion = taskPerf.completionRate;
          } else if (tasks?.totalTasks > 0) {
            completion = Math.round((tasks.completedTasks / tasks.totalTasks) * 100);
          } else {
            completion = 0;
          }
          ratingStr = "—";
        }
        return {
          itemName: lvl,
          value: status,
          score: completion,
          remark: ratingStr,
          maxMarks: lvl.startsWith("1") ? 1 : 2
        };
      })
    };

    // 2. Subject-wise Performance Table (Automatic / Read-Only from live tasks)
    const deptType = detectDepartment(student, { templateType });
    const deptConfig = DEPARTMENT_CONFIGS[deptType] || DEPARTMENT_CONFIGS.ITEG;
    const isMeg = deptType === "MEG";

    const softSkillsSyllabus = extractSoftSkillsSyllabus(tasks) || (taskPerf?.softSkills?.hasSyllabusTasks ? taskPerf.softSkills : null);
    const subjectItems = [];

    // Prioritize taskPerf from /tasks/student/:id/performance if available
    if (taskPerf?.technicalSkills && taskPerf.technicalSkills.length > 0) {
      taskPerf.technicalSkills.forEach(skill => {
        if (softSkillsSyllabus && isSoftSkillSubject(skill.skillName)) return;
        const comp = skill.completedTasks || 0;
        const ratingVal = skill.rating && skill.rating > 0 ? Number(skill.rating).toFixed(2) : "—";
        let lvl = skill.remark || (comp === 0 ? "Not Started" : "Good");
        if (comp === 0) lvl = "Not Started";
        subjectItems.push({
          itemName: skill.skillName,
          value: lvl,
          score: comp,
          maxMarks: skill.totalTasks || 0,
          remark: ratingVal
        });
      });
    } else if (tasks?.groupedBySubject) {
      Object.keys(tasks.groupedBySubject).forEach(subjectName => {
        if (subjectName.trim() === "" || subjectName.toLowerCase() === "other") return;
        if (softSkillsSyllabus && isSoftSkillSubject(subjectName)) return;
        const subjTasks = tasks.groupedBySubject[subjectName].tasks || [];
        const total = subjTasks.length;
        const evaluated = subjTasks.filter(t => t.status === "completed").length;
        
        let scoreSum = 0;
        let gradedCount = 0;
        subjTasks.forEach(t => {
          if (t.status === "completed" && typeof t.marks === "number" && t.marks >= 0) {
            const max = t.maxMarks || 5;
            scoreSum += (t.marks / max) * 5;
            gradedCount++;
          }
        });
        const rating = gradedCount > 0 ? (scoreSum / gradedCount).toFixed(2) : "—";
        const pct = total > 0 ? Math.round((evaluated / total) * 100) : 0;
        let level = "Not Started";
        if (evaluated === 0) {
          level = "Not Started";
        } else if (gradedCount === 0) {
          level = "Pending Evaluation";
        } else if (pct >= 85) {
          level = "Outstanding";
        } else if (pct >= 70) {
          level = "Excellent";
        } else if (pct >= 50) {
          level = "Very Good";
        } else if (pct >= 35) {
          level = "Good";
        } else {
          level = "Needs Improvement";
        }

        subjectItems.push({
          itemName: subjectName,
          value: level,
          score: evaluated,
          maxMarks: total,
          remark: rating
        });
      });
    }

    const subjectPerformanceSection = {
      sectionName: "Subject-wise Performance",
      sectionType: "SubjectPerformanceTable",
      items: subjectItems
    };

    // 3. Soft Skills & Behavioural Evaluation (Auto from Soft Skills Syllabus if available, else clean default)
    const softSkillsSection = {
      sectionName: "Soft Skills & Behavioural Evaluation",
      sectionType: "SoftSkillsRating",
      subjectName: softSkillsSyllabus?.subjectName || "Soft Skills",
      hasSyllabusTasks: !!softSkillsSyllabus,
      items: softSkillsSyllabus ? softSkillsSyllabus.items : [
        { itemName: "Communication Skills", value: 0, maxMarks: 5 },
        { itemName: "Team Collaboration", value: 0, maxMarks: 5 },
        { itemName: "Problem Solving", value: 0, maxMarks: 5 },
        { itemName: "Presentation Clarity", value: 0, maxMarks: 5 },
        { itemName: "Professional Punctuality", value: 0, maxMarks: 5 }
      ]
    };

    // 4. Interview Evaluation (Department-specific defaults, fully editable, initial score 0)
    const interviewItems = (deptConfig.interviewItems || []).map(item => ({ ...item, value: 0 }));

    const interviewSection = {
      sectionName: deptConfig.interviewSectionTitle || "Interview Evaluation",
      sectionType: "InterviewRating",
      items: interviewItems
    };

    // 5. Career Readiness
    const hasLinkedin = !!(student?.placement?.linkedinURL || student?.linkedinURL);
    const careerSection = {
      sectionName: "Career Readiness",
      sectionType: "CareerStatus",
      items: [
        { itemName: "Resume", value: resumeStatus },
        { itemName: "LinkedIn", value: hasLinkedin ? "Created" : "Not created" },
        { itemName: "Aptitude", value: student?.placement?.aptitudeStatus || "Not Started" },
        { itemName: "Placement Ready", value: placementReady }
      ]
    };

    // 6. Attendance & Discipline (Commented out as per request; can be re-enabled if needed)
    /*
    const attendanceVal = student?.attendanceRate ? `${student.attendanceRate}%` : "—";
    const attendanceDisciplineSection = {
      sectionName: "Attendance & Discipline",
      sectionType: "AttendanceDiscipline",
      items: [
        { itemName: "Attendance", value: attendanceVal },
        { itemName: "Punctuality", value: "—" },
        { itemName: "Discipline", value: "—" },
        { itemName: "Professional Behaviour", value: "—" }
      ]
    };
    */

    // 7. Strengths & Areas for Improvement (Department-tailored)
    const strengthsItems = [
      { itemName: "Strengths", value: deptConfig.strengths },
      { itemName: "Areas for Improvement", value: (deptConfig.mockGrowthAreas || []).join(", ") }
    ];

    const strengthsSection = {
      sectionName: "Strengths & Areas for Improvement",
      sectionType: "StrengthsImprovement",
      items: strengthsItems
    };

    // 8. Overall Performance - Dynamically calculated from actual sections without dummy numbers
    const gradedSubjs = subjectItems.filter(s => s.remark && s.remark !== "—" && !isNaN(parseFloat(s.remark)) && parseFloat(s.remark) > 0);
    const avgSubjScore = gradedSubjs.length > 0 ? Number((gradedSubjs.reduce((a, b) => a + parseFloat(b.remark), 0) / gradedSubjs.length).toFixed(2)) : 0;

    const gradedSoft = (softSkillsSection.items || []).filter(s => s.value && !isNaN(parseFloat(s.value)) && parseFloat(s.value) > 0);
    const avgSoftScore = gradedSoft.length > 0 ? Number((gradedSoft.reduce((a, b) => a + parseFloat(b.value), 0) / gradedSoft.length).toFixed(2)) : 0;

    const gradedInterview = interviewItems.filter(s => s.value && !isNaN(parseFloat(s.value)) && parseFloat(s.value) > 0);
    const avgInterviewScore = gradedInterview.length > 0 ? Number((gradedInterview.reduce((a, b) => a + parseFloat(b.value), 0) / gradedInterview.length).toFixed(2)) : 0;

    const components = [avgSubjScore, avgSoftScore, avgInterviewScore].filter(v => v > 0);
    const calculatedOverall = components.length > 0 ? Number((components.reduce((a, b) => a + b, 0) / components.length).toFixed(2)) : 0;

    let overallRemark = "Pending Evaluation";
    if (calculatedOverall >= 4.5) overallRemark = "Outstanding";
    else if (calculatedOverall >= 4.0) overallRemark = "Excellent";
    else if (calculatedOverall >= 3.5) overallRemark = "Very Good";
    else if (calculatedOverall >= 3.0) overallRemark = "Good";
    else if (calculatedOverall > 0) overallRemark = "Average";

    const overallPerformanceSection = {
      sectionName: "Overall Performance",
      sectionType: "OverallPerformanceSummary",
      items: [
        { itemName: "Subject Performance", value: avgSubjScore, maxMarks: 5 },
        { itemName: "Soft Skills", value: avgSoftScore, maxMarks: 5 },
        { itemName: "Interview", value: avgInterviewScore, maxMarks: 5 },
        { itemName: "Discipline", value: 0, maxMarks: 5 },
        { itemName: "Overall Rating", value: calculatedOverall, maxMarks: 5, remark: overallRemark }
      ]
    };

    return [
      levelProgressSection,
      subjectPerformanceSection,
      softSkillsSection,
      interviewSection,
      careerSection,
      // attendanceDisciplineSection, // Commented out - attendance & discipline can be tracked under soft skills
      strengthsSection,
      overallPerformanceSection
    ];
  };

  const autoPopulateFromData = (student, tasks, templateType = "ITEG_STANDARD", taskPerf = null) => {
    if (!student) return {};

    const batchYear = student.batchYear || student.sessionId?.name || "";
    const dynamicSections = generateDynamicSections(templateType, student, tasks, taskPerf);

    const hasResume = Boolean(
      student?.placement?.resumeURL ||
      student?.resumeURL ||
      student?.resume ||
      student?.resumeUrl ||
      student?.resume_url ||
      student?.studentPlacement?.resumeURL ||
      student?.documents?.some(d => (d?.title || "").toLowerCase().includes("resume") && (d?.fileURL || d?.url))
    );
    const resumeStatus = hasResume ? "Created" : "Not created";

    let placementReady = "Not Ready";
    const aptitudeVal = (student.placement?.aptitudeStatus || "").toLowerCase().trim();
    const hasAptitudeReady = ["done", "completed", "cleared", "passed", "ready"].includes(aptitudeVal);

    if (student.placement?.readinessStatus) {
      const rs = student.placement.readinessStatus;
      if (["Ready", "Ready for Interview", "Ready for Placement", "Ready for Drive"].includes(rs)) {
        placementReady = "Ready";
      } else if (rs === "In Progress") {
        placementReady = "In-process";
      } else {
        placementReady = "Not Ready";
      }
    } else if (hasResume && hasAptitudeReady) {
      placementReady = "Ready";
    }

    const isBTechStudent = deptType === "BTECH";
    let semesterWiseSGPA = [];
    let yearWiseSGPA = [];
    let cgpa = 0;

    if (isBTechStudent) {
      semesterWiseSGPA = [
        { semester: "Sem 1", sgpa: 0, year: "1st Year" },
        { semester: "Sem 2", sgpa: 0, year: "1st Year" },
        { semester: "Sem 3", sgpa: 0, year: "2nd Year" },
        { semester: "Sem 4", sgpa: 0, year: "2nd Year" },
        { semester: "Sem 5", sgpa: 0, year: "3rd Year" },
        { semester: "Sem 6", sgpa: 0, year: "3rd Year" },
        { semester: "Sem 7", sgpa: 0, year: "4th Year" },
        { semester: "Sem 8", sgpa: 0, year: "4th Year" }
      ];

      if (student.academicHistory && student.academicHistory.length > 0) {
        student.academicHistory.forEach(h => {
          const name = (h.yearName || "").toLowerCase();
          for (let s = 1; s <= 8; s++) {
            if (name.includes(`sem ${s}`) || name.includes(`semester ${s}`) || name.includes(`sem-${s}`) || name.includes(`sem${s}`)) {
              if (h.percentage) {
                semesterWiseSGPA[s - 1].sgpa = parseFloat((h.percentage / 10).toFixed(2));
              }
            }
          }
        });
      }

      const calcYearCgpa = (semA, semB) => {
        const valA = parseFloat(semA?.sgpa) || 0;
        const valB = parseFloat(semB?.sgpa) || 0;
        const active = [valA, valB].filter(v => v > 0);
        return active.length > 0 ? parseFloat((active.reduce((a, b) => a + b, 0) / active.length).toFixed(2)) : 0;
      };

      yearWiseSGPA = [
        { year: "1st Year", sgpa: calcYearCgpa(semesterWiseSGPA[0], semesterWiseSGPA[1]) },
        { year: "2nd Year", sgpa: calcYearCgpa(semesterWiseSGPA[2], semesterWiseSGPA[3]) },
        { year: "3rd Year", sgpa: calcYearCgpa(semesterWiseSGPA[4], semesterWiseSGPA[5]) },
        { year: "4th Year", sgpa: calcYearCgpa(semesterWiseSGPA[6], semesterWiseSGPA[7]) }
      ];

      const activeSems = semesterWiseSGPA.filter(s => (parseFloat(s.sgpa) || 0) > 0);
      cgpa = activeSems.length > 0
        ? parseFloat((activeSems.reduce((sum, s) => sum + (parseFloat(s.sgpa) || 0), 0) / activeSems.length).toFixed(2))
        : 0;
    } else {
      yearWiseSGPA = [
        { year: "FY", sgpa: 0 },
        { year: "SY", sgpa: 0 },
        { year: "TY", sgpa: 0 }
      ];
      if (student.academicHistory && student.academicHistory.length > 0) {
        student.academicHistory.forEach(h => {
          const name = (h.yearName || "").toLowerCase();
          let index = -1;
          if (name.includes("1st") || name.includes("fy") || name.includes("first")) {
            index = 0;
          } else if (name.includes("2nd") || name.includes("sy") || name.includes("second")) {
            index = 1;
          } else if (name.includes("3rd") || name.includes("ty") || name.includes("third")) {
            index = 2;
          }
          if (index !== -1 && h.percentage) {
            yearWiseSGPA[index].sgpa = parseFloat((h.percentage / 10).toFixed(2));
          }
        });
      }
      const totalSgpa = yearWiseSGPA.reduce((sum, y) => sum + y.sgpa, 0);
      const activeCount = yearWiseSGPA.filter(y => y.sgpa > 0).length;
      cgpa = activeCount > 0 ? parseFloat((totalSgpa / activeCount).toFixed(2)) : 0;
    }

    let technicalSkills = [];
    if (tasks && tasks.groupedBySubject) {
      Object.keys(tasks.groupedBySubject).forEach(subjectName => {
        if (subjectName.trim() === "" || subjectName.toLowerCase() === "other") return;
        const subjData = tasks.groupedBySubject[subjectName];
        const subjectTasks = subjData.tasks || [];
        const totalTasks = subjectTasks.length;
        if (totalTasks === 0) return;

        const completedTasks = subjectTasks.filter(t => t.status === "completed");
        const completedCount = completedTasks.length;
        const theoryMarks = Math.round((completedCount / totalTasks) * 10);

        const gradedTasks = completedTasks.filter(t => t.marks !== null && t.marks !== undefined);
        const avgMarks = gradedTasks.length > 0
          ? gradedTasks.reduce((sum, t) => sum + t.marks, 0) / gradedTasks.length
          : 0;
        const practicalMarks = Math.round(avgMarks * 2);

        const totalPercentage = Math.round(((theoryMarks + practicalMarks) / 20) * 100);

        let remark = "Poor";
        if (totalPercentage >= 90) remark = "Excellent";
        else if (totalPercentage >= 80) remark = "Very Good";
        else if (totalPercentage >= 70) remark = "Good";
        else if (totalPercentage >= 60) remark = "Average";
        else if (totalPercentage >= 50) remark = "Below Average";

        technicalSkills.push({
          skillName: subjectName,
          theoryMarks,
          practicalMarks,
          totalPercentage,
          remark
        });
      });
    }

    if (technicalSkills.length === 0) {
      technicalSkills = [{ skillName: "", theoryMarks: 0, practicalMarks: 0, totalPercentage: 0, remark: "" }];
    }

    return {
      batchYear,
      templateType,
      dynamicSections,
      careerReadiness: {
        resumeStatus,
        linkedinStatus: (student.placement?.linkedinURL || student.linkedinURL) ? "Created" : "Not created",
        aptitudeStatus: student.placement?.aptitudeStatus || "Not Started",
        placementReady
      },
      academicPerformance: {
        yearWiseSGPA,
        semesterWiseSGPA,
        cgpa
      },
      technicalSkills
    };
  };

  // Auto-populate form when creating new report card and data is loaded
  useEffect(() => {
    if (studentData?.data && !existingReportData?.data) {
      const templateType = studentData.data.subDepartmentId?.departmentId?.reportConfig?.templateType || "ITEG_STANDARD";
      const populated = autoPopulateFromData(studentData.data, tasksData, templateType, taskPerformance);
      setFormData(prev => ({
        ...prev,
        ...populated
      }));
    }
  }, [studentData, tasksData, taskPerformance, existingReportData]);

  const handleAutoPopulate = () => {
    if (!studentData?.data) {
      toast.error("Student profile data is not loaded yet");
      return;
    }
    const templateType = studentData.data.subDepartmentId?.departmentId?.reportConfig?.templateType || "ITEG_STANDARD";
    const populated = autoPopulateFromData(studentData.data, tasksData, templateType, taskPerformance);

    setFormData(prev => ({
      ...prev,
      ...populated
    }));
    toast.success("Auto-filled from student profile & task record!");
  };

  const handleGenerateAiFeedback = async () => {
    try {
      const student = studentData?.data || {};
      const studentName = `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Student";
      const departmentName = student.subDepartmentId?.departmentId?.name || student.departmentName || "";
      const course = student.course || "";

      const getSection = (type) => (formData.dynamicSections || []).find(s => s.sectionType === type);

      const levelSec = getSection("LevelProgressTable");
      const subjSec = getSection("SubjectPerformanceTable");
      const softSec = getSection("SoftSkillsRating");
      const intSec = getSection("InterviewRating");
      const careerSec = getSection("CareerStatus");
      const overallSec = getSection("OverallPerformanceSummary");

      // 1. Level Progress (Exact current level & completion)
      const levelItems = levelSec?.items || [];
      const currentLevelItem = levelItems.find(i => i.value === "Current") ||
        levelItems.find(i => i.itemName === (student?.currentSubLevelId?.name || student?.currentLevel)) ||
        levelItems[0];
      const currentLevelName = currentLevelItem?.itemName || student?.currentSubLevelId?.name || student?.currentLevel || "1A";
      const currentLevelCompletion = currentLevelItem?.score ?? (taskPerformance?.completionRate ?? 0);
      const cleanLevelProgress = {
        currentLevel: currentLevelName,
        completionPercentage: currentLevelCompletion,
        levels: levelItems.map(l => ({
          level: l.itemName,
          status: l.value,
          score: l.score ?? 0
        }))
      };

      // 2. Subject-wise Performance (Explicit names, marks, evaluated/total tasks & ratings)
      const cleanSubjectPerformance = (subjSec?.items || []).map(s => ({
        subjectName: s.itemName,
        performanceLevel: s.value || "Good",
        evaluatedTasks: s.score || 0,
        totalTasks: s.maxMarks || 0,
        averageRating: (s.remark && s.remark !== "—") ? s.remark : (s.score && s.maxMarks ? ((s.score / s.maxMarks) * 5).toFixed(2) : null)
      }));

      // 3. Soft Skills & Behavioural Evaluation (Scores out of 5)
      const cleanSoftSkills = (softSec?.items || []).map(s => ({
        skillName: s.itemName,
        scoreOutOf5: Number(s.value) || 0,
        ratingRemark: s.remark || (Number(s.value) >= 4 ? "Excellent" : Number(s.value) >= 3 ? "Good" : "Needs Improvement")
      }));

      // 4. Technical Interview & Mock Assessment
      const cleanInterviewRatings = (intSec?.items || []).map(i => ({
        parameterName: i.itemName,
        scoreOutOf5: Number(i.value) || 0
      }));

      // 5. Career Readiness
      const cleanCareerReadiness = (careerSec?.items || []).reduce((acc, it) => {
        acc[it.itemName] = it.value;
        return acc;
      }, {});

      // 6. Overall Performance
      const overallItems = overallSec?.items || [];
      const getOverallVal = (keyword) => {
        const item = overallItems.find(i => (i.itemName || "").toLowerCase().includes(keyword.toLowerCase()));
        return item ? item.value : null;
      };
      const overallRatingItem = overallItems.find(i => (i.itemName || "").toLowerCase().includes("overall"));
      const cleanOverallPerformance = {
        subjectScore: getOverallVal("subject"),
        softSkillsScore: getOverallVal("soft"),
        interviewScore: getOverallVal("interview"),
        overallRating: overallRatingItem?.value ?? null,
        overallRemark: overallRatingItem?.remark || "Good"
      };

      const payload = {
        studentName,
        departmentName,
        course,
        levelProgress: cleanLevelProgress,
        subjectPerformance: cleanSubjectPerformance,
        softSkills: cleanSoftSkills,
        interviewRatings: cleanInterviewRatings,
        careerReadiness: cleanCareerReadiness,
        overallPerformance: cleanOverallPerformance
      };

      toast.info("Analyzing student's 6 evaluation cards with Gemini AI...", { autoClose: 2000 });
      const res = await generateReportAiFeedback(payload).unwrap();
      if (res?.data) {
        const { strengths, growthAreas } = res.data;
        const strengthsStr = Array.isArray(strengths) ? strengths.join("\n") : (strengths || "");
        const growthStr = Array.isArray(growthAreas) ? growthAreas.join("\n") : (growthAreas || "");

        setFormData(prev => {
          const sIdx = (prev.dynamicSections || []).findIndex(s => s.sectionType === "StrengthsImprovement");
          if (sIdx === -1) return prev;

          const updatedSecs = [...prev.dynamicSections];
          const sec = { ...updatedSecs[sIdx], items: [...updatedSecs[sIdx].items] };

          const strIdx = sec.items.findIndex(i => (i.itemName || "").toLowerCase().includes("strength"));
          if (strIdx !== -1) {
            sec.items[strIdx] = { ...sec.items[strIdx], value: strengthsStr };
          }

          const growIdx = sec.items.findIndex(i => (i.itemName || "").toLowerCase().includes("improve") || (i.itemName || "").toLowerCase().includes("growth"));
          if (growIdx !== -1) {
            sec.items[growIdx] = { ...sec.items[growIdx], value: growthStr };
          }

          updatedSecs[sIdx] = sec;
          return { ...prev, dynamicSections: updatedSecs };
        });

        toast.success("✨ Demonstrated Strengths & Focused Growth areas generated successfully using Gemini AI!");
      }
    } catch (err) {
      console.error("AI Generation error:", err);
      toast.error(err?.data?.message || err?.message || "Failed to generate AI feedback");
    }
  };

  const addDynamicItem = (sectionIndex, defaultItem = { itemName: "New Parameter", value: 0, maxMarks: 5 }) => {
    dirtyDynamicRef.current = true;
    setFormData(prev => {
      const next = deepClone(prev);
      const section = next.dynamicSections[sectionIndex];
      if (!section || section.sectionType === "LevelProgressTable" || section.sectionType === "SubjectPerformanceTable") {
        return prev;
      }
      section.items.push(defaultItem);
      return next;
    });
  };

  const removeDynamicItem = (sectionIndex, itemIndex) => {
    dirtyDynamicRef.current = true;
    setFormData(prev => {
      const next = deepClone(prev);
      const section = next.dynamicSections[sectionIndex];
      if (!section || section.sectionType === "LevelProgressTable" || section.sectionType === "SubjectPerformanceTable") {
        return prev;
      }
      section.items.splice(itemIndex, 1);
      return next;
    });
  };

  const setDynamicItemField = (sectionIndex, itemIndex, field, val) => {
    dirtyDynamicRef.current = true;
    setFormData(prev => {
      const next = deepClone(prev);
      const section = next.dynamicSections[sectionIndex];
      // Disallow manual edits to automated sections
      if (section.sectionType === "LevelProgressTable" || section.sectionType === "SubjectPerformanceTable") {
        return prev;
      }
      const item = section.items[itemIndex];
      item[field] = val;
      return next;
    });
  };

  // Populate form with existing data when available (safe merge, no stale closure)
  useEffect(() => {
    if (existingReportData?.data) {
      const reportData = existingReportData.data;
      const reportKey = `${reportData._id || id}:${reportData.updatedAt || ""}`;
      if (dirtyDynamicRef.current && hydratedReportKeyRef.current === reportKey) {
        return;
      }
      hydratedReportKeyRef.current = reportKey;
      dirtyDynamicRef.current = false;
      const studentObj = studentData?.data;
      const hasResumeInProfile = Boolean(
        studentObj?.placement?.resumeURL ||
        studentObj?.resumeURL ||
        studentObj?.resume ||
        studentObj?.resumeUrl ||
        studentObj?.resume_url ||
        studentObj?.studentPlacement?.resumeURL ||
        studentObj?.documents?.some(d => (d?.title || "").toLowerCase().includes("resume") && (d?.fileURL || d?.url))
      );
      const templateType = studentData?.data?.subDepartmentId?.departmentId?.reportConfig?.templateType || reportData.templateType || "ITEG_STANDARD";

      // Always auto-fill LevelProgressTable, SubjectPerformanceTable, and SoftSkills (if syllabus exists)
      const autoSections = generateDynamicSections(templateType, studentData?.data, tasksData, taskPerformance);
      const autoLevelProgress = autoSections.find(s => s.sectionType === "LevelProgressTable");
      const autoSubjectPerf = autoSections.find(s => s.sectionType === "SubjectPerformanceTable");
      const autoSoftSkills = autoSections.find(s => s.sectionType === "SoftSkillsRating");

      let resolvedDynamicSections = [];
      if (reportData.dynamicSections && reportData.dynamicSections.length > 0) {
        const existingSectionMap = new Map();
        reportData.dynamicSections.forEach(sec => {
          const secType =
            sec?.sectionType ||
            ((sec?.sectionName || "").toLowerCase().includes("interview") ? "InterviewRating" : "");
          if (secType) {
            const prevSec = existingSectionMap.get(secType);
            if (!prevSec || (Array.isArray(sec.items) && sec.items.length > 0)) {
              existingSectionMap.set(secType, { ...sec, sectionType: secType });
            }
          }
        });

        // Ensure all canonical sections from autoSections are present and properly resolved
        resolvedDynamicSections = autoSections.map(autoSec => {
          const existingSec = existingSectionMap.get(autoSec.sectionType);

          // If section is not present in existing reportCard or has empty items, populate from autoSections with fallbacks
          if (!existingSec || !Array.isArray(existingSec.items) || existingSec.items.length === 0) {
            if (autoSec.sectionType === "CareerStatus" && reportData.careerReadiness) {
              const cr = reportData.careerReadiness;
              const mappedItems = (autoSec.items || []).map(item => {
                const nameLower = (item.itemName || "").toLowerCase();
                let val = item.value;
                if (nameLower.includes("resume")) {
                  if (hasResumeInProfile) {
                    val = "Created";
                  } else if (cr.resumeStatus) {
                    val = (cr.resumeStatus === "Uploaded" || cr.resumeStatus === "Created") ? "Created" : (cr.resumeStatus === "Not Uploaded" ? "Not created" : cr.resumeStatus);
                  }
                } else if (nameLower.includes("linkedin") && cr.linkedinStatus) {
                  val = (cr.linkedinStatus === "Up-to-date" || cr.linkedinStatus === "Created") ? "Created" : (cr.linkedinStatus === "Need Improvement" ? "In Progress" : "Not created");
                } else if (nameLower.includes("aptitude") && cr.aptitudeStatus) {
                  val = (cr.aptitudeStatus === "Done" || cr.aptitudeStatus === "Ready") ? "Ready" : "In Progress";
                } else if (nameLower.includes("placement") && cr.placementReady) {
                  val = cr.placementReady;
                }
                return { ...item, value: val };
              });
              return { ...autoSec, items: mappedItems };
            }
            return autoSec;
          }

          // If existingSec exists, apply live updates where appropriate:
          if (existingSec.sectionType === "LevelProgressTable") {
            return autoLevelProgress || existingSec;
          }
          if (existingSec.sectionType === "SubjectPerformanceTable") {
            return autoSubjectPerf || existingSec;
          }
          if (existingSec.sectionType === "SoftSkillsRating" && autoSoftSkills?.hasSyllabusTasks) {
            return autoSoftSkills;
          }
          if (existingSec.sectionType === "CareerStatus") {
            const mappedItems = (existingSec.items || []).map(item => {
              const nameLower = (item.itemName || "").toLowerCase();
              if (nameLower.includes("resume") && hasResumeInProfile) {
                return { ...item, value: "Created" };
              }
              return item;
            });
            return { ...existingSec, items: mappedItems };
          }
          if (existingSec.sectionType === "OverallPerformanceSummary") {
            const hasDummyValues = existingSec.items?.some(i => 
              (i.itemName === "Overall Rating" && (i.value === 4.02 || i.value === "4.02")) ||
              (i.itemName === "Subject Performance" && (i.value === 4.1 || i.value === "4.10" || i.value === 4.10))
            );
            if (hasDummyValues) {
              const autoOverall = autoSections.find(s => s.sectionType === "OverallPerformanceSummary");
              if (autoOverall) return autoOverall;
            }
          }

          return existingSec;
        });

        // Also preserve any custom dynamic sections in reportData that are not part of standard autoSections
        reportData.dynamicSections.forEach(sec => {
          if (sec?.sectionType && !autoSections.some(as => as.sectionType === sec.sectionType)) {
            resolvedDynamicSections.push(sec);
          }
        });
      } else {
        resolvedDynamicSections = autoSections;
      }

      setFormData(prev => {
        const merged = deepClone(prev);
        if (reportData.batchYear) merged.batchYear = reportData.batchYear;
        if (loggedInUser?.name && loggedInUser.name.toLowerCase() !== "system") {
          merged.generatedByName = loggedInUser.name;
        } else if (reportData.generatedByName && reportData.generatedByName.toLowerCase() !== "system") {
          merged.generatedByName = reportData.generatedByName;
        } else {
          merged.generatedByName = "Faculty Evaluator";
        }
        if (reportData.templateType) merged.templateType = reportData.templateType;
        if (resolvedDynamicSections && resolvedDynamicSections.length > 0) {
          merged.dynamicSections = resolvedDynamicSections;
        }
        if (reportData.softSkills) {
          merged.softSkills = {
            sectionTitle: reportData.softSkills.sectionTitle || merged.softSkills?.sectionTitle || "Soft Skills Evaluation (50 Marks)",
            totalSoftSkillMarks: Number(reportData.softSkills.totalSoftSkillMarks) || 0,
            categories: (Array.isArray(reportData.softSkills.categories) && reportData.softSkills.categories.length > 0)
              ? reportData.softSkills.categories
              : (merged.softSkills?.categories || [])
          };
        }
        if (reportData.discipline) {
          merged.discipline = {
            sectionTitle: reportData.discipline.sectionTitle || merged.discipline?.sectionTitle || "Discipline Evaluation (30 Marks)",
            totalDisciplineMarks: Number(reportData.discipline.totalDisciplineMarks) || 0,
            categories: (Array.isArray(reportData.discipline.categories) && reportData.discipline.categories.length > 0)
              ? reportData.discipline.categories
              : (merged.discipline?.categories || [])
          };
        }
        if (Array.isArray(reportData.technicalSkills) && reportData.technicalSkills.length > 0) {
          merged.technicalSkills = [...reportData.technicalSkills];
        }
        if (reportData.careerReadiness) {
          merged.careerReadiness = { ...(merged.careerReadiness || {}), ...reportData.careerReadiness };
        }
        if (hasResumeInProfile) {
          merged.careerReadiness = {
            ...(merged.careerReadiness || {}),
            resumeStatus: "Created"
          };
        }
        if (reportData.academicPerformance) {
          const ap = reportData.academicPerformance;
          let loadedSemesters = Array.isArray(ap.semesterWiseSGPA) && ap.semesterWiseSGPA.length > 0
            ? [...ap.semesterWiseSGPA]
            : [];

          if (isBTech && loadedSemesters.length < 8) {
            const defaultSems = [
              { semester: "Sem 1", sgpa: 0, year: "1st Year" },
              { semester: "Sem 2", sgpa: 0, year: "1st Year" },
              { semester: "Sem 3", sgpa: 0, year: "2nd Year" },
              { semester: "Sem 4", sgpa: 0, year: "2nd Year" },
              { semester: "Sem 5", sgpa: 0, year: "3rd Year" },
              { semester: "Sem 6", sgpa: 0, year: "3rd Year" },
              { semester: "Sem 7", sgpa: 0, year: "4th Year" },
              { semester: "Sem 8", sgpa: 0, year: "4th Year" }
            ];
            loadedSemesters = defaultSems.map(ds => {
              const ex = loadedSemesters.find(ls => ls.semester === ds.semester);
              return ex ? { ...ds, sgpa: ex.sgpa } : ds;
            });
          }

          let loadedYears = Array.isArray(ap.yearWiseSGPA) && ap.yearWiseSGPA.length > 0
            ? [...ap.yearWiseSGPA]
            : (isBTech ? [
                { year: "1st Year", sgpa: 0 },
                { year: "2nd Year", sgpa: 0 },
                { year: "3rd Year", sgpa: 0 },
                { year: "4th Year", sgpa: 0 }
              ] : [
                { year: "FY", sgpa: 0 },
                { year: "SY", sgpa: 0 },
                { year: "TY", sgpa: 0 }
              ]);

          merged.academicPerformance = {
            yearWiseSGPA: loadedYears,
            semesterWiseSGPA: loadedSemesters,
            cgpa: typeof ap.cgpa === "number" ? ap.cgpa : (parseFloat(ap.cgpa) || 0)
          };
        }
        if (Array.isArray(reportData.coCurricular) && reportData.coCurricular.length > 0) {
          merged.coCurricular = [...reportData.coCurricular];
        }
        if (reportData.overallGrade) merged.overallGrade = reportData.overallGrade;
        if (reportData.facultyRemark) merged.facultyRemark = reportData.facultyRemark;
        if (typeof reportData.isFinalReport === 'boolean') merged.isFinalReport = reportData.isFinalReport;

        return merged;
      });
    } else {
      // no report found - keep defaults, loggedInUser name, and seed uploaded certificates from Documents
      const docCerts = (studentData?.data?.documents || [])
        .filter((d) => /certif/i.test(d?.title || ""))
        .map((d) => ({
          category: "Certification",
          title: String(d.title).trim(),
          remark: (d.remark || "").trim(),
        }));
      setFormData((prev) => ({
        ...prev,
        generatedByName: loggedInUser?.name || prev.generatedByName,
        ...(docCerts.length > 0 && (!prev.coCurricular || prev.coCurricular.length === 0)
          ? { coCurricular: docCerts }
          : {}),
      }));
    }
  }, [existingReportData, studentData, tasksData, taskPerformance, loggedInUser?.name]);

  // Keep LevelProgress, SubjectPerformance and SoftSkills synchronized with live student & task performance
  useEffect(() => {
    if (studentData?.data && (tasksData || taskPerformance)) {
      const templateType = studentData.data.subDepartmentId?.departmentId?.reportConfig?.templateType || formData.templateType || "ITEG_STANDARD";
      const freshAuto = generateDynamicSections(templateType, studentData.data, tasksData, taskPerformance);
      const freshLevel = freshAuto.find(s => s.sectionType === "LevelProgressTable");
      const freshSubject = freshAuto.find(s => s.sectionType === "SubjectPerformanceTable");
      const freshSoftSkills = freshAuto.find(s => s.sectionType === "SoftSkillsRating");

      setFormData(prev => {
        if (!prev.dynamicSections || prev.dynamicSections.length === 0) return prev;
        const currentTypes = new Set(prev.dynamicSections.map(s => s.sectionType));
        const updated = prev.dynamicSections.map(sec => {
          if (sec.sectionType === "LevelProgressTable" && freshLevel) return freshLevel;
          if (sec.sectionType === "SubjectPerformanceTable" && freshSubject) return freshSubject;
          if (sec.sectionType === "SoftSkillsRating" && freshSoftSkills?.hasSyllabusTasks) return freshSoftSkills;
          return sec;
        });
        freshAuto.forEach(freshSec => {
          if (!currentTypes.has(freshSec.sectionType)) {
            updated.push(freshSec);
          }
        });
        return { ...prev, dynamicSections: updated };
      });
    }
  }, [studentData, tasksData, taskPerformance]);

  const validateForm = () => {
    if (!formData.batchYear || !formData.batchYear.trim()) {
      toast.error('Please enter batch year');
      return false;
    }
    if (!formData.generatedByName || !formData.generatedByName.trim()) {
      toast.error('Please enter faculty name');
      return false;
    }
    if (!formData.overallGrade) {
      toast.error('Please select overall grade');
      return false;
    }
    return true;
  };

  const buildReportPayload = () => {
    const softSkillCats = Array.isArray(formData.softSkills?.categories) ? formData.softSkills.categories : [];
    const discCats = Array.isArray(formData.discipline?.categories) ? formData.discipline.categories : [];
    const techSkills = Array.isArray(formData.technicalSkills) ? formData.technicalSkills : [];
    const coCurr = Array.isArray(formData.coCurricular) ? formData.coCurricular : [];

    // Keep root careerReadiness object in sync with CareerStatus dynamic section items
    const careerSection = (formData.dynamicSections || []).find(s => s.sectionType === "CareerStatus");
    let resolvedCareerReadiness = { ...(formData.careerReadiness || {}) };
    if (careerSection && Array.isArray(careerSection.items)) {
      careerSection.items.forEach(it => {
        const name = (it.itemName || "").toLowerCase();
        if (name.includes("resume")) resolvedCareerReadiness.resumeStatus = it.value;
        else if (name.includes("linkedin")) resolvedCareerReadiness.linkedinStatus = it.value;
        else if (name.includes("aptitude")) resolvedCareerReadiness.aptitudeStatus = it.value;
        else if (name.includes("placement")) resolvedCareerReadiness.placementReady = it.value;
      });
    }

    // Normalize dynamicSections and sync Interview summary score cleanly before saving
    const rawSections = Array.isArray(formData.dynamicSections) ? formData.dynamicSections : [];
    const seenTypes = new Set();
    const cleanedSections = [];
    rawSections.forEach(sec => {
      if (!sec?.sectionType || seenTypes.has(sec.sectionType)) return;
      seenTypes.add(sec.sectionType);

      if (sec.sectionType === "InterviewRating") {
        const cleanItems = (sec.items || [])
          .filter(it => String(it?.itemName || "").trim() !== "")
          .map(it => ({
            ...it,
            itemName: String(it.itemName).trim(),
            value: Math.min(5, Math.max(0, Number(parseFloat(it.value)) || 0)),
            maxMarks: Number(it.maxMarks) || 5,
          }));
        cleanedSections.push({ ...sec, items: cleanItems });
      } else {
        cleanedSections.push(sec);
      }
    });

    const interviewSec = cleanedSections.find(s => s.sectionType === "InterviewRating");
    const overallSecIdx = cleanedSections.findIndex(s => s.sectionType === "OverallPerformanceSummary");
    if (interviewSec && overallSecIdx !== -1 && Array.isArray(cleanedSections[overallSecIdx].items)) {
      const scoredInterview = (interviewSec.items || [])
        .map(it => parseFloat(it.value))
        .filter(v => !isNaN(v) && v > 0);
      const avgInterview = scoredInterview.length > 0
        ? Number((scoredInterview.reduce((sum, v) => sum + v, 0) / scoredInterview.length).toFixed(2))
        : 0;
      cleanedSections[overallSecIdx] = {
        ...cleanedSections[overallSecIdx],
        items: cleanedSections[overallSecIdx].items.map(it => {
          const nameLower = (it.itemName || "").toLowerCase();
          if (nameLower === "interview") {
            return { ...it, value: avgInterview };
          }
          return it;
        }),
      };
    }

    return {
      studentRef: id,
      batchYear: (formData.batchYear || "").trim(),
      generatedByName: (formData.generatedByName || loggedInUser?.name || "Faculty Evaluator").replace(/^Prof\.\s*/i, "").trim(),
      templateType: formData.templateType || "ITEG_STANDARD",
      dynamicSections: cleanedSections,
      softSkills: {
        sectionTitle: formData.softSkills?.sectionTitle || "Soft Skills Evaluation (50 Marks)",
        totalSoftSkillMarks: softSkillCats.reduce((sum, cat) => sum + (Number(cat?.score) || 0), 0),
        categories: softSkillCats.map(cat => ({
          title: cat?.title || "",
          maxMarks: Number(cat?.maxMarks) || 10,
          score: Number(cat?.score) || 0,
          subcategories: Array.isArray(cat?.subcategories) ? cat.subcategories : []
        }))
      },
      discipline: {
        sectionTitle: formData.discipline?.sectionTitle || "Discipline Evaluation (30 Marks)",
        totalDisciplineMarks: discCats.reduce((sum, cat) => sum + (Number(cat?.score) || 0), 0),
        categories: discCats.map(cat => ({
          title: cat?.title || "",
          maxMarks: Number(cat?.maxMarks) || 10,
          score: Number(cat?.score) || 0,
          subcategories: Array.isArray(cat?.subcategories) ? cat.subcategories : []
        }))
      },
      technicalSkills: techSkills
        .filter(skill => skill?.skillName && skill.skillName.trim() !== "" && (Number(skill.theoryMarks) > 0 || Number(skill.practicalMarks) > 0))
        .map(skill => ({
          skillName: skill.skillName.trim(),
          theoryMarks: Number(skill.theoryMarks) || 0,
          practicalMarks: Number(skill.practicalMarks) || 0,
          totalPercentage: Number(skill.totalPercentage) || 0,
          remark: skill?.remark?.trim() || "No remarks"
        })),
      careerReadiness: resolvedCareerReadiness,
      academicPerformance: formData.academicPerformance || {},
      coCurricular: coCurr
        .filter(item => item?.title && item.title.trim() !== "")
        .map(item => ({
          title: item.title.trim(),
          category: (item.category && item.category.trim()) || "Certification",
          remark: item.remark?.trim() || ""
        })),
      overallGrade: formData.overallGrade || "",
      facultyRemark: (formData.facultyRemark || "").trim() || "No specific remarks",
      isFinalReport: Boolean(formData.isFinalReport)
    };
  };

  const handleUpdate = async () => {
    if (!validateForm()) return;

    try {
      const reportData = buildReportPayload();
      const reportId = existingReportData?.data?._id;
      if (!reportId) {
        toast.error('Report card ID missing');
        return;
      }
      await updateReportCard({ id: reportId, ...reportData }).unwrap();
      toast.success('Report card updated successfully!');
      navigate(`/student/${id}/report`);
    } catch (error) {
      console.error('Update Error:', error);
      let errorMsg = 'Failed to update report card';
      if (error?.data?.message) {
        errorMsg = error.data.message;
      }
      toast.error(errorMsg);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const reportData = buildReportPayload();
      if (existingReportData?.data?._id) {
        await updateReportCard({ id: existingReportData.data._id, ...reportData }).unwrap();
        toast.success('Report card updated successfully!');
      } else {
        await createReportCard(reportData).unwrap();
        toast.success('Report card created successfully!');
      }
      navigate(`/student/${id}/report`);
    } catch (error) {
      console.error('Submit Error:', error);
      let errorMsg = 'Failed to save report card';
      if (error?.status === 400) {
        errorMsg = 'Invalid data format. Please check all fields.';
      } else if (error?.status === 500) {
        errorMsg = 'Server error. Please try again later.';
      } else if (error?.data?.message) {
        errorMsg = error.data.message;
      }
      toast.error(errorMsg);
    }
  };

  // Safe update helpers using functional set and deepClone
  const updateSoftSkillSubcategory = (categoryIndex, subcategoryIndex, value) => {
    setFormData(prev => {
      const next = deepClone(prev);
      if (!next.softSkills?.categories?.[categoryIndex]?.subcategories?.[subcategoryIndex]) return prev;
      next.softSkills.categories[categoryIndex].subcategories[subcategoryIndex].value = !!value;
      const subcats = next.softSkills.categories[categoryIndex].subcategories || [];
      const checkedCount = subcats.filter(s => s.value).length;
      next.softSkills.categories[categoryIndex].score = checkedCount * 2;
      return next;
    });
  };

  const updateDisciplineSubcategory = (categoryIndex, subcategoryIndex, value) => {
    setFormData(prev => {
      const next = deepClone(prev);
      if (!next.discipline?.categories?.[categoryIndex]?.subcategories?.[subcategoryIndex]) return prev;
      next.discipline.categories[categoryIndex].subcategories[subcategoryIndex].value = !!value;
      const subcats = next.discipline.categories[categoryIndex].subcategories || [];
      const checkedCount = subcats.filter(s => s.value).length;
      next.discipline.categories[categoryIndex].score = checkedCount * 2;
      return next;
    });
  };

  // Generic single-field setter for nested keys (path-based could be added). Using specific handlers in UI below.
  const setTechnicalSkillField = (index, field, rawValue) => {
    setFormData(prev => {
      const next = deepClone(prev);
      const newSkills = next.technicalSkills || [];
      // ensure slot exists
      while (newSkills.length <= index) newSkills.push({ skillName: "", theoryMarks: 0, practicalMarks: 0, totalPercentage: 0, remark: "" });
      const skill = newSkills[index];
      if (field === "theoryMarks" || field === "practicalMarks") {
        const val = Math.min(parseInt(rawValue || 0, 10) || 0, 10);
        skill[field] = val;
        const totalMarks = (skill.theoryMarks || 0) + (skill.practicalMarks || 0);
        const percentage = Math.round((totalMarks / 20) * 100);
        skill.totalPercentage = percentage;
        // set remark
        if (percentage >= 90) skill.remark = "Excellent";
        else if (percentage >= 80) skill.remark = "Very Good";
        else if (percentage >= 70) skill.remark = "Good";
        else if (percentage >= 60) skill.remark = "Average";
        else if (percentage >= 50) skill.remark = "Below Average";
        else skill.remark = "Poor";
      } else if (field === "skillName" || field === "remark") {
        skill[field] = String(rawValue || "");
      } else if (field === "totalPercentage") {
        skill.totalPercentage = Math.max(0, Math.min(parseInt(rawValue || 0, 10) || 0, 100));
      }
      next.technicalSkills = newSkills;
      return next;
    });
  };

  const addTechnicalSkill = () => {
    setFormData(prev => {
      const next = deepClone(prev);
      next.technicalSkills = next.technicalSkills || [];
      next.technicalSkills.push({ skillName: "", theoryMarks: 0, practicalMarks: 0, totalPercentage: 0, remark: "" });
      return next;
    });
  };

  const addCoCurricular = () => {
    setFormData(prev => {
      const next = deepClone(prev);
      next.coCurricular = next.coCurricular || [];
      next.coCurricular.push({ category: "Certification", title: "", remark: "" });
      return next;
    });
  };

  const removeCoCurricular = (index) => {
    setFormData(prev => {
      const next = deepClone(prev);
      next.coCurricular = (next.coCurricular || []).filter((_, i) => i !== index);
      return next;
    });
  };

  const setCoCurricularField = (index, field, value) => {
    setFormData(prev => {
      const next = deepClone(prev);
      next.coCurricular = next.coCurricular || [];
      while (next.coCurricular.length <= index) next.coCurricular.push({ category: "Certification", title: "", remark: "" });
      next.coCurricular[index][field] = value;
      return next;
    });
  };

  // Academic semester SGPA change for B.Tech (handles Year CGPA and Cumulative CGPA recalc)
  const setSemesterSGPA = (index, rawValue) => {
    setFormData(prev => {
      const next = deepClone(prev);
      const val = parseFloat(rawValue) || 0;
      let sems = next.academicPerformance?.semesterWiseSGPA || [];
      if (!Array.isArray(sems) || sems.length < 8) {
        sems = [
          { semester: "Sem 1", sgpa: 0, year: "1st Year" },
          { semester: "Sem 2", sgpa: 0, year: "1st Year" },
          { semester: "Sem 3", sgpa: 0, year: "2nd Year" },
          { semester: "Sem 4", sgpa: 0, year: "2nd Year" },
          { semester: "Sem 5", sgpa: 0, year: "3rd Year" },
          { semester: "Sem 6", sgpa: 0, year: "3rd Year" },
          { semester: "Sem 7", sgpa: 0, year: "4th Year" },
          { semester: "Sem 8", sgpa: 0, year: "4th Year" }
        ];
      }
      sems[index] = { ...sems[index], sgpa: val };
      next.academicPerformance.semesterWiseSGPA = sems;

      // Recalculate year-wise CGPA
      const calcYearCgpa = (semA, semB) => {
        const valA = parseFloat(semA?.sgpa) || 0;
        const valB = parseFloat(semB?.sgpa) || 0;
        const active = [valA, valB].filter(v => v > 0);
        return active.length > 0 ? parseFloat((active.reduce((a, b) => a + b, 0) / active.length).toFixed(2)) : 0;
      };

      next.academicPerformance.yearWiseSGPA = [
        { year: "1st Year", sgpa: calcYearCgpa(sems[0], sems[1]) },
        { year: "2nd Year", sgpa: calcYearCgpa(sems[2], sems[3]) },
        { year: "3rd Year", sgpa: calcYearCgpa(sems[4], sems[5]) },
        { year: "4th Year", sgpa: calcYearCgpa(sems[6], sems[7]) }
      ];

      // Overall cumulative CGPA across all active semesters
      const activeSems = sems.filter(s => (parseFloat(s.sgpa) || 0) > 0);
      next.academicPerformance.cgpa = activeSems.length > 0
        ? parseFloat((activeSems.reduce((sum, s) => sum + (parseFloat(s.sgpa) || 0), 0) / activeSems.length).toFixed(2))
        : 0;

      return next;
    });
  };

  // Academic sgpa change for non-BTech (handles CGPA recalc)
  const setYearSGPA = (index, rawValue) => {
    setFormData(prev => {
      const next = deepClone(prev);
      const val = parseFloat(rawValue) || 0;
      next.academicPerformance = next.academicPerformance || { yearWiseSGPA: [{ year: "FY", sgpa: 0 }, { year: "SY", sgpa: 0 }, { year: "TY", sgpa: 0 }], cgpa: 0 };
      next.academicPerformance.yearWiseSGPA[index].sgpa = val;
      const total = next.academicPerformance.yearWiseSGPA.reduce((s, y) => s + (parseFloat(y.sgpa) || 0), 0);
      const count = next.academicPerformance.yearWiseSGPA.filter(y => (parseFloat(y.sgpa) || 0) > 0).length || 0;
      next.academicPerformance.cgpa = count > 0 ? parseFloat((total / count).toFixed(2)) : 0;
      return next;
    });
  };

  if (isLoading || reportLoading || tasksLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader />
      </div>
    );
  }

  if (isError || !studentData) {
    return <div className="p-4 text-red-500">Error loading student data.</div>;
  }

  return (
    <>
      <Header
        title={existingReportData?.data ? 'Edit Student Report' : 'Create Student Report'}
        showBack={true}
        onBack={() => navigate(-1)}
        breadcrumbs={[
          { label: 'Academics', path: '/student-detail-table' },
          { label: 'Student Progress', path: '/student-detail-table' },
          { label: 'Profile', path: `/student-profile/${id}` },
          { label: existingReportData?.data ? 'Edit' : 'Create' }
        ]}
      />

      <div className="min-h-screen py-2 sm:py-4 bg-slate-50/50">
        <div className="w-full px-3 sm:px-6 lg:px-8 pt-2 sm:pt-4 max-w-[1600px] mx-auto">
          <form onSubmit={handleSubmit} className="w-full space-y-4 sm:space-y-6">
          {/* Basic Info */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-800">Basic Information</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoPopulate}
                  title="Re-fetch and synchronize level and task metrics"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-[11px] sm:text-xs font-semibold transition cursor-pointer"
                >
                  <FaSyncAlt className="text-[10px]" /> Re-sync Live Data
                </button>
                <span className="text-[11px] sm:text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  Academic Session
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                  Batch Year <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.batchYear}
                  onChange={(e) => setFormData(prev => ({ ...prev, batchYear: e.target.value }))}
                  placeholder="e.g., 2025 - 2029"
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                  Evaluated By <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={(() => {
                    const raw = (formData.generatedByName || loggedInUser?.name || "Faculty Evaluator").replace(/^Prof\.\s*/i, "");
                    return `Prof. ${raw}`;
                  })()}
                  disabled
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-700 cursor-not-allowed text-xs sm:text-sm font-bold"
                />
              </div>
            </div>
          </div>

          {/* Academic Performance */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-800">
                  {isBTech
                    ? "Academic Performance — Semester-Wise SGPA & Year-Wise CGPA (B.Tech 4-Year Scheme)"
                    : "Academic Performance (SGPA & CGPA)"}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  {isBTech
                    ? "Enter SGPA for each semester (2 semesters per year). Year CGPA & Cumulative CGPA calculate automatically."
                    : "Enter yearly SGPA (FY, SY, TY). Cumulative CGPA calculates automatically."}
                </p>
              </div>
              <span className="text-[11px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                {isBTech ? "4 Years · 8 Semesters" : "10.0 Scale"}
              </span>
            </div>

            {isBTech ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
                  {[
                    { year: "1st Year", sems: [0, 1], labels: ["Sem 1", "Sem 2"] },
                    { year: "2nd Year", sems: [2, 3], labels: ["Sem 3", "Sem 4"] },
                    { year: "3rd Year", sems: [4, 5], labels: ["Sem 5", "Sem 6"] },
                    { year: "4th Year", sems: [6, 7], labels: ["Sem 7", "Sem 8"] },
                  ].map((yr, yIdx) => {
                    const sems = formData.academicPerformance?.semesterWiseSGPA || [];
                    const semA = sems[yr.sems[0]]?.sgpa || 0;
                    const semB = sems[yr.sems[1]]?.sgpa || 0;
                    const activeYearSems = [parseFloat(semA) || 0, parseFloat(semB) || 0].filter(v => v > 0);
                    const yearCgpa = activeYearSems.length > 0
                      ? (activeYearSems.reduce((a, b) => a + b, 0) / activeYearSems.length).toFixed(2)
                      : "0.00";

                    return (
                      <div key={yIdx} className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/80 flex flex-col justify-between space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                          <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">{yr.year}</span>
                          <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                            CGPA: {yearCgpa}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                              {yr.labels[0]} SGPA
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max="10"
                              value={sems[yr.sems[0]]?.sgpa ?? ""}
                              onChange={(e) => setSemesterSGPA(yr.sems[0], e.target.value)}
                              placeholder="0.00"
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs sm:text-sm font-bold bg-white text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                              {yr.labels[1]} SGPA
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max="10"
                              value={sems[yr.sems[1]]?.sgpa ?? ""}
                              onChange={(e) => setSemesterSGPA(yr.sems[1], e.target.value)}
                              placeholder="0.00"
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs sm:text-sm font-bold bg-white text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-orange-50/60 p-3.5 sm:p-4 rounded-xl border border-orange-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-orange-900">4-Year Cumulative CGPA</h4>
                    <p className="text-[11px] text-orange-700">Calculated automatically across evaluated semesters (Sem 1 to Sem 8).</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-orange-800">Cumulative CGPA:</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      value={formData.academicPerformance?.cgpa ?? 0}
                      onChange={(e) => setFormData(prev => {
                        const next = deepClone(prev);
                        next.academicPerformance = next.academicPerformance || {};
                        next.academicPerformance.cgpa = parseFloat(e.target.value) || 0;
                        return next;
                      })}
                      placeholder="0.00"
                      className="w-24 sm:w-28 px-3 py-1.5 border border-orange-300 rounded-lg text-sm sm:text-base font-black bg-white text-orange-700 focus:outline-none focus:border-orange-500 text-center"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
                {(formData.academicPerformance?.yearWiseSGPA || []).map((year, index) => (
                  <div key={index} className="bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                    <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      {year.year} SGPA
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={year.sgpa}
                      onChange={(e) => setYearSGPA(index, e.target.value)}
                      placeholder="0.00"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs sm:text-sm font-bold bg-white text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                ))}
                <div className="bg-orange-50/50 p-3 rounded-xl border border-orange-200/60">
                  <label className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-orange-700 mb-1">
                    Cumulative CGPA
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.academicPerformance?.cgpa ?? 0}
                    onChange={(e) => setFormData(prev => {
                      const next = deepClone(prev);
                      next.academicPerformance = next.academicPerformance || {};
                      next.academicPerformance.cgpa = parseFloat(e.target.value) || 0;
                      return next;
                    })}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 border border-orange-300 rounded-lg text-xs sm:text-sm font-black bg-white text-orange-700 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>
            )}
          </div>

          {formData.dynamicSections && formData.dynamicSections.length > 0 ? (
            <div className="space-y-4 sm:space-y-6">
              {formData.dynamicSections.map((section, sIdx) => {
                // Skip Attendance & Discipline as per request
                if (section.sectionType === "AttendanceDiscipline") return null;
                return (
                <div key={sIdx} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-3.5">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-orange-600">{section.sectionName}</h3>
                    </div>
                    {section.sectionType === "StrengthsImprovement" ? (
                      <button
                        type="button"
                        onClick={handleGenerateAiFeedback}
                        disabled={isGeneratingAi}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xs hover:shadow-md transition active:scale-95 cursor-pointer disabled:opacity-60"
                        title="Auto-generate Strengths & Growth Areas using Gemini AI based on the 6 assessment cards"
                      >
                        {isGeneratingAi ? (
                          <>
                            <FaSpinner className="animate-spin text-xs" />
                            <span>Analyzing with AI...</span>
                          </>
                        ) : (
                          <>
                            <FaMagic className="text-xs" />
                            <span>Auto-Generate with AI</span>
                          </>
                        )}
                      </button>
                    ) : (section.sectionType === "LevelProgressTable" || section.sectionType === "SubjectPerformanceTable") ? (
                      <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <FaLock className="text-[10px]" /> Auto-Filled (Read-Only)
                      </span>
                    ) : (
                      <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200">
                        Editable Section
                      </span>
                    )}
                  </div>

                  {section.sectionType === "LevelProgressTable" && (
                    <div className="space-y-3">
                      {/* Read-Only Notice Banner */}
                      <div className="flex items-center gap-2 p-2.5 sm:p-3 bg-emerald-50/70 border border-emerald-200/70 rounded-xl text-emerald-800 text-xs">
                        <FaLock className="shrink-0 text-emerald-600 text-xs sm:text-sm" />
                        <span>
                          <strong>Auto-Calculated from Level Tracking:</strong> Sublevel progression, completion percentages, and ratings are automatically generated from student records and cannot be edited.
                        </span>
                      </div>

                      {/* Desktop Table View */}
                      <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/30">
                        <div className="grid grid-cols-4 gap-4 px-4 py-3 bg-slate-100/70 font-bold text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200/80">
                          <div>Sub-Level</div>
                          <div>Status</div>
                          <div>Completion %</div>
                          <div className="text-right">Average Rating / 5</div>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {section.items.map((item, idx) => {
                            const isCompleted = item.value === "Completed";
                            const isCurrent = item.value === "Current";
                            return (
                              <div key={idx} className="grid grid-cols-4 gap-4 items-center px-4 py-3 bg-white hover:bg-slate-50/50 transition">
                                <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
                                  <span className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 font-black text-xs flex items-center justify-center shrink-0">
                                    {item.itemName}
                                  </span>
                                  <span>{item.maxMarks === 1 ? "Level 1" : "Level 2"} - {item.itemName}</span>
                                </div>
                                <div>
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                                    isCompleted ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                    isCurrent ? "bg-blue-50 text-blue-700 border-blue-200" :
                                    "bg-slate-100 text-slate-500 border-slate-200"
                                  }`}>
                                    {isCompleted && <FaCheckCircle className="text-[10px]" />}
                                    {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
                                    {item.value || "Upcoming"}
                                  </span>
                                </div>
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                                    <span>{item.score || 0}%</span>
                                  </div>
                                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        isCompleted ? "bg-emerald-500" : isCurrent ? "bg-blue-500" : "bg-slate-300"
                                      }`}
                                      style={{ width: `${Math.min(item.score || 0, 100)}%` }}
                                    />
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span className="inline-flex items-center gap-1 font-bold text-sm text-slate-800 bg-amber-50 text-amber-800 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                                    <FaStar className="text-amber-500 text-xs" />
                                    {item.remark || "—"}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Mobile Responsive Cards */}
                      <div className="block md:hidden space-y-2.5">
                        {section.items.map((item, idx) => {
                          const isCompleted = item.value === "Completed";
                          const isCurrent = item.value === "Current";
                          return (
                            <div key={idx} className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-3 shadow-2xs">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 font-black text-xs flex items-center justify-center shrink-0">
                                    {item.itemName}
                                  </span>
                                  <span className="font-bold text-xs text-slate-800">
                                    {item.maxMarks === 1 ? "Level 1" : "Level 2"} - {item.itemName}
                                  </span>
                                </div>
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  isCompleted ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                  isCurrent ? "bg-blue-50 text-blue-700 border-blue-200" :
                                  "bg-slate-100 text-slate-500 border-slate-200"
                                }`}>
                                  {isCompleted && <FaCheckCircle className="text-[9px]" />}
                                  {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />}
                                  {item.value || "Upcoming"}
                                </span>
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                                  <span>Completion</span>
                                  <span className="font-bold text-slate-800">{item.score || 0}%</span>
                                </div>
                                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      isCompleted ? "bg-emerald-500" : isCurrent ? "bg-blue-500" : "bg-slate-300"
                                    }`}
                                    style={{ width: `${Math.min(item.score || 0, 100)}%` }}
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                                <span className="text-slate-500 font-medium">Faculty Rating</span>
                                <span className="inline-flex items-center gap-1 font-bold text-slate-800 bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded-md text-[11px]">
                                  <FaStar className="text-amber-500 text-[10px]" />
                                  {item.remark || "—"} / 5.0
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {section.sectionType === "SubjectPerformanceTable" && (
                    <div className="space-y-3">
                      {/* Read-Only Notice Banner */}
                      <div className="flex items-center gap-2 p-2.5 sm:p-3 bg-emerald-50/70 border border-emerald-200/70 rounded-xl text-emerald-800 text-xs">
                        <FaLock className="shrink-0 text-emerald-600 text-xs sm:text-sm" />
                        <span>
                          <strong>Auto-Calculated from Task Evaluations:</strong> Total tasks, evaluated tasks, average ratings, and performance levels are automatically computed from live student task records and cannot be edited.
                        </span>
                      </div>

                      {/* Desktop Table View */}
                      <div className="hidden md:block overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/30">
                        <div className="grid grid-cols-5 gap-4 px-4 py-3 bg-slate-100/70 font-bold text-slate-700 text-xs uppercase tracking-wider border-b border-slate-200/80">
                          <div>Subject</div>
                          <div className="text-center">Total Tasks</div>
                          <div className="text-center">Evaluated</div>
                          <div className="text-center">Avg Rating / 5</div>
                          <div className="text-right">Performance Level</div>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {section.items.map((item, idx) => {
                            const perf = item.value || "Good";
                            return (
                              <div key={idx} className="grid grid-cols-5 gap-4 items-center px-4 py-3 bg-white hover:bg-slate-50/50 transition">
                                <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                                  <span>{item.itemName}</span>
                                </div>
                                <div className="text-center font-bold text-sm text-slate-700">
                                  {item.maxMarks || 0}
                                </div>
                                <div className="text-center">
                                  <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                    {item.score || 0}
                                  </span>
                                </div>
                                <div className="text-center">
                                  <span className="inline-flex items-center gap-1 font-bold text-sm text-amber-700 bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 rounded-lg">
                                    <FaStar className="text-amber-500 text-xs" />
                                    {item.remark || "—"}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border ${
                                    perf === "Outstanding" ? "bg-purple-50 text-purple-700 border-purple-200" :
                                    perf === "Excellent" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                    perf === "Very Good" ? "bg-blue-50 text-blue-700 border-blue-200" :
                                    perf === "Good" ? "bg-amber-50 text-amber-700 border-amber-200" :
                                    "bg-slate-100 text-slate-600 border-slate-200"
                                  }`}>
                                    {perf}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Mobile Responsive Cards */}
                      <div className="block md:hidden space-y-2.5">
                        {section.items.map((item, idx) => {
                          const perf = item.value || "Good";
                          return (
                            <div key={idx} className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-2.5 shadow-2xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                                  {item.itemName}
                                </span>
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                  perf === "Outstanding" ? "bg-purple-50 text-purple-700 border-purple-200" :
                                  perf === "Excellent" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                  perf === "Very Good" ? "bg-blue-50 text-blue-700 border-blue-200" :
                                  perf === "Good" ? "bg-amber-50 text-amber-700 border-amber-200" :
                                  "bg-slate-100 text-slate-600 border-slate-200"
                                }`}>
                                  {perf}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
                                <div className="bg-slate-50/80 p-2 rounded-lg border border-slate-100">
                                  <span className="text-[10px] text-slate-500 block font-medium">Tasks Completed</span>
                                  <span className="font-bold text-slate-800 text-xs">
                                    {item.score || 0} / {item.maxMarks || 0}
                                  </span>
                                </div>
                                <div className="bg-amber-50/60 p-2 rounded-lg border border-amber-100">
                                  <span className="text-[10px] text-amber-700 block font-medium">Avg Rating</span>
                                  <span className="font-bold text-amber-800 text-xs flex items-center gap-1">
                                    <FaStar className="text-amber-500 text-[10px]" />
                                    {item.remark || "—"} / 5.0
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {section.sectionType === "SoftSkillsRating" && (
                    <div className="space-y-3">
                      {(section.hasSyllabusTasks || section.items?.some(i => i.isFromSyllabus || i.completedTasks !== undefined)) ? (
                        <div className="space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-black text-violet-700 uppercase tracking-wider bg-violet-50 px-2.5 py-0.5 rounded-full border border-violet-200">
                                  Subject: {section.subjectName || "Soft Skills"}
                                </span>
                                <span className="text-[11px] text-amber-700 font-bold bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 flex items-center gap-1">
                                  <FaLock size={10} /> Live Syllabus Driven (Non-Editable)
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-1">
                                Syllabus topics, marks, and progress bars are automatically driven by student task completion and cannot be edited manually.
                              </p>
                            </div>
                          </div>

                          {/* Topics list with bullet points and progress bars */}
                          <div className="space-y-2.5">
                            {section.items.map((item, idx) => {
                              const completed = item.completedTasks ?? item.score ?? 0;
                              const total = item.totalTasks ?? item.maxMarks ?? 0;
                              const pct = item.completionPercentage ?? (total > 0 ? Math.round((completed / total) * 100) : 0);
                              const rating = Number(item.value) || 0;

                              return (
                                <div key={idx} className="bg-slate-50/90 rounded-xl border border-slate-200/80 p-3 hover:border-slate-300 transition space-y-2">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="w-2 h-2 rounded-full bg-violet-600 shrink-0" />
                                      <span className="font-bold text-xs sm:text-sm text-slate-800 truncate" title={item.itemName}>
                                        {item.itemName}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                                      <span className="text-[11px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                        {completed} / {total} Tasks ({pct}%)
                                      </span>
                                      {item.totalMaxMarks > 0 && (
                                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                          Marks: {item.obtainedMarks}/{item.totalMaxMarks}
                                        </span>
                                      )}
                                      <span className="text-[11px] font-black text-violet-700 bg-violet-50 px-2 py-0.5 rounded-md border border-violet-200">
                                        {item.remark || "Good"}
                                      </span>
                                      <span className="text-xs font-bold text-violet-800 bg-violet-100/70 px-2.5 py-0.5 rounded-lg border border-violet-200 shadow-2xs">
                                        {rating.toFixed(1)} <span className="text-slate-400 font-normal">/ 5</span>
                                      </span>
                                    </div>
                                  </div>
                                  {/* Progress bar based on task completion */}
                                  <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                                    <div
                                      className="h-2 rounded-full bg-gradient-to-r from-violet-500 to-indigo-600 transition-all duration-500"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-100">
                            <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
                              Customize, rename or add behavioural & soft skill metrics:
                            </span>
                            <button
                              type="button"
                              onClick={() => addDynamicItem(sIdx, { itemName: "New Soft Skill", value: 0, maxMarks: 5 })}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200/70 px-2.5 py-1 rounded-lg transition cursor-pointer self-start sm:self-auto"
                            >
                              <FaPlus size={10} /> Add Skill Metric
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 mt-2.5">
                            {section.items.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between p-2 sm:p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/80 hover:border-slate-300 transition gap-2">
                                <input
                                  type="text"
                                  value={item.itemName || ""}
                                  onChange={(e) => setDynamicItemField(sIdx, idx, "itemName", e.target.value)}
                                  placeholder="Parameter Name"
                                  className="font-semibold text-slate-800 text-xs sm:text-sm bg-white border border-slate-200 focus:border-orange-400 rounded-lg px-2.5 py-1 outline-none transition flex-1 min-w-0"
                                  title="Click to rename this metric"
                                />
                                <div className="flex items-center gap-1 shrink-0">
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="5"
                                    value={item.value ?? 0}
                                    onChange={(e) => setDynamicItemField(sIdx, idx, "value", parseFloat(e.target.value) || 0)}
                                    className="w-14 sm:w-16 px-1.5 py-1 border border-slate-300 rounded-lg text-center text-xs sm:text-sm font-bold bg-white text-slate-800"
                                  />
                                  <span className="text-slate-400 text-xs font-medium">/ 5</span>
                                  <button
                                    type="button"
                                    onClick={() => removeDynamicItem(sIdx, idx)}
                                    className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition cursor-pointer ml-1"
                                    title="Delete metric"
                                  >
                                    <MdDelete size={16} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {section.sectionType === "InterviewRating" && (
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-100">
                        <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
                          Customize interview parameters according to department (e.g. Domain Knowledge, Problem Solving):
                        </span>
                        <button
                          type="button"
                          onClick={() => addDynamicItem(sIdx, { itemName: "New Evaluation Parameter", value: 0, maxMarks: 5 })}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200/70 px-2.5 py-1 rounded-lg transition cursor-pointer self-start sm:self-auto"
                        >
                          <FaPlus size={10} /> Add Interview Metric
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
                        {section.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between p-2 sm:p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/80 hover:border-slate-300 transition gap-2">
                            <input
                              type="text"
                              value={item.itemName || ""}
                              onChange={(e) => setDynamicItemField(sIdx, idx, "itemName", e.target.value)}
                              placeholder="Parameter Name"
                              className="font-semibold text-slate-800 text-xs sm:text-sm bg-white border border-slate-200 focus:border-orange-400 rounded-lg px-2.5 py-1 outline-none transition flex-1 min-w-0"
                              title="Click to rename this interview parameter"
                            />
                            <div className="flex items-center gap-1 shrink-0">
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="5"
                                value={item.value === "" ? "" : (item.value ?? 0)}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === "") {
                                    setDynamicItemField(sIdx, idx, "value", "");
                                    return;
                                  }
                                  const parsed = parseFloat(raw);
                                  if (!isNaN(parsed)) {
                                    setDynamicItemField(sIdx, idx, "value", Math.min(5, Math.max(0, parsed)));
                                  }
                                }}
                                onBlur={(e) => {
                                  const parsed = parseFloat(e.target.value);
                                  const clamped = isNaN(parsed) ? 0 : Math.min(5, Math.max(0, parsed));
                                  if (item.value !== clamped) {
                                    setDynamicItemField(sIdx, idx, "value", clamped);
                                  }
                                }}
                                className="w-14 sm:w-16 px-1.5 py-1 border border-slate-300 rounded-lg text-center text-xs sm:text-sm font-bold bg-white text-slate-800"
                              />
                              <span className="text-slate-400 text-xs font-medium">/ 5</span>
                              <button
                                type="button"
                                onClick={() => removeDynamicItem(sIdx, idx)}
                                className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition cursor-pointer ml-1"
                                title="Delete metric"
                              >
                                <MdDelete size={16} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {section.sectionType === "CareerStatus" && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                      {section.items.map((item, idx) => (
                        <div key={idx} className="flex flex-col gap-1.5 p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                          <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">{item.itemName}</label>
                          <SelectDropdown
                            value={item.value || "Not Ready"}
                            onChange={(val) => setDynamicItemField(sIdx, idx, "value", val)}
                            options={[
                              { value: "Created", label: "Created" },
                              { value: "Not created", label: "Not created" },
                              { value: "In Progress", label: "In Progress" },
                              { value: "Not Ready", label: "Not Ready" },
                              { value: "Ready", label: "Ready" },
                            ]}
                            placeholder="Select Status"
                            className="w-full"
                            menuClassName="w-full"
                            buttonClassName="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 border border-slate-200 hover:border-orange-400 rounded-lg text-xs bg-white font-bold text-slate-700 transition cursor-pointer shadow-2xs"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Attendance & Discipline - commented out as per request (can be re-enabled if needed)
                  {section.sectionType === "AttendanceDiscipline" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      {section.items.filter(item => !item.itemName.toLowerCase().includes('attendance')).map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                          <span className="font-semibold text-slate-700 text-xs sm:text-sm truncate pr-2">{item.itemName}</span>
                          <input
                            type="text"
                            value={item.value || ""}
                            onChange={(e) => setDynamicItemField(sIdx, idx, "value", e.target.value)}
                            className="w-28 sm:w-32 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs sm:text-sm font-bold text-center bg-white"
                            placeholder="e.g. Good or Regular"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  */}

                  {section.sectionType === "StrengthsImprovement" && (
                    <div className="space-y-3 sm:space-y-4">
                      {/* AI Assistant Info Banner */}
                      <div className="flex items-center gap-2.5 p-2.5 sm:p-3 bg-gradient-to-r from-amber-50 to-orange-50/50 border border-amber-200/80 rounded-xl text-amber-950 text-xs">
                        <span className="p-1 bg-amber-100 text-amber-700 rounded-lg text-xs shrink-0">✨</span>
                        <span>
                          <strong>AI Smart Analysis:</strong> Uses Gemini AI to review the student&apos;s Level Progress, Subjects, Soft Skills, Mock Interviews, and Career Readiness to generate personalized Strengths and Growth Areas.
                        </span>
                      </div>

                      {section.items.map((item, idx) => (
                        <div key={idx} className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs sm:text-sm font-bold text-slate-700">{item.itemName}</label>
                            <span className="text-[11px] font-normal text-slate-400">Lines or comma-separated remarks</span>
                          </div>
                          <textarea
                            rows={3}
                            value={item.value || ""}
                            onChange={(e) => setDynamicItemField(sIdx, idx, "value", e.target.value)}
                            placeholder={`Enter ${item.itemName} (e.g. bullet points or comma separated remarks)...`}
                            className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {section.sectionType === "OverallPerformanceSummary" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                        <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
                          Overall aggregate performance scores:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const subjSec = formData.dynamicSections.find(s => s.sectionType === "SubjectPerformanceTable");
                            const softSec = formData.dynamicSections.find(s => s.sectionType === "SoftSkillsRating");
                            const intSec = formData.dynamicSections.find(s => s.sectionType === "InterviewRating");

                            const gradedSubjs = (subjSec?.items || []).filter(s => s.remark && s.remark !== "—" && !isNaN(parseFloat(s.remark)) && parseFloat(s.remark) > 0);
                            const avgSubj = gradedSubjs.length > 0 ? Number((gradedSubjs.reduce((a, b) => a + parseFloat(b.remark), 0) / gradedSubjs.length).toFixed(2)) : 0;

                            const gradedSoft = (softSec?.items || []).filter(s => s.value && !isNaN(parseFloat(s.value)) && parseFloat(s.value) > 0);
                            const avgSoft = gradedSoft.length > 0 ? Number((gradedSoft.reduce((a, b) => a + parseFloat(b.value), 0) / gradedSoft.length).toFixed(2)) : 0;

                            const gradedInt = (intSec?.items || []).filter(s => s.value && !isNaN(parseFloat(s.value)) && parseFloat(s.value) > 0);
                            const avgInt = gradedInt.length > 0 ? Number((gradedInt.reduce((a, b) => a + parseFloat(b.value), 0) / gradedInt.length).toFixed(2)) : 0;

                            const components = [avgSubj, avgSoft, avgInt].filter(v => v > 0);
                            const overallScore = components.length > 0 ? Number((components.reduce((a, b) => a + b, 0) / components.length).toFixed(2)) : 0;

                            let remark = "Pending Evaluation";
                            if (overallScore >= 4.5) remark = "Outstanding";
                            else if (overallScore >= 4.0) remark = "Excellent";
                            else if (overallScore >= 3.5) remark = "Very Good";
                            else if (overallScore >= 3.0) remark = "Good";
                            else if (overallScore > 0) remark = "Average";

                            setFormData(prev => {
                              const next = deepClone(prev);
                              const targetSec = next.dynamicSections[sIdx];
                              if (targetSec) {
                                targetSec.items = [
                                  { itemName: "Subject Performance", value: avgSubj, maxMarks: 5 },
                                  { itemName: "Soft Skills", value: avgSoft, maxMarks: 5 },
                                  { itemName: "Interview", value: avgInt, maxMarks: 5 },
                                  { itemName: "Discipline", value: 0, maxMarks: 5 },
                                  { itemName: "Overall Rating", value: overallScore, maxMarks: 5, remark }
                                ];
                              }
                              return next;
                            });
                            toast.success("Overall summary recalculated from current sections!");
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200/70 px-2.5 py-1 rounded-lg transition cursor-pointer"
                        >
                          <FaSyncAlt size={10} /> Auto-Calculate Summary
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
                        {section.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                            <span className="font-semibold text-slate-700 text-xs sm:text-sm truncate pr-2">{item.itemName}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              {item.itemName === "Overall Rating" && (
                                <SelectDropdown
                                  value={item.remark || "Excellent"}
                                  onChange={(val) => setDynamicItemField(sIdx, idx, "remark", val)}
                                  options={[
                                    { value: "Outstanding", label: "Outstanding" },
                                    { value: "Excellent", label: "Excellent" },
                                    { value: "Very Good", label: "Very Good" },
                                    { value: "Good", label: "Good" },
                                    { value: "Average", label: "Average" },
                                  ]}
                                  placeholder="Select Rating"
                                  className="w-36"
                                  menuClassName="w-36"
                                  buttonClassName="w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 border border-slate-200 hover:border-orange-400 rounded-lg text-xs bg-white font-semibold text-slate-700 transition cursor-pointer shadow-2xs"
                                />
                              )}
                              {item.itemName !== "Performance Level" ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="5"
                                    value={item.value || 0}
                                    onChange={(e) => setDynamicItemField(sIdx, idx, "value", parseFloat(e.target.value) || 0)}
                                    className="w-16 sm:w-20 px-2 py-1 border border-slate-300 rounded-lg text-center text-xs sm:text-sm font-bold bg-white"
                                  />
                                  <span className="text-slate-400 text-xs">/ 5</span>
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  value={item.value || ""}
                                  onChange={(e) => setDynamicItemField(sIdx, idx, "value", e.target.value)}
                                  className="w-28 sm:w-32 px-2 py-1 border border-slate-300 rounded-lg text-center text-xs sm:text-sm font-bold bg-white"
                                  placeholder="e.g. Excellent"
                                />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ); })}
            </div>
          ) : (
            <>
              {/* Career Readiness (Legacy fallback) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-3.5">
                <h3 className="text-sm sm:text-base font-bold text-slate-800 pb-2 border-b border-slate-100">Career Readiness</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <SimpleDropdown
                      label="Resume Status"
                      value={formData.careerReadiness.resumeStatus}
                      onChange={(value) => setFormData(prev => {
                        const next = deepClone(prev);
                        next.careerReadiness.resumeStatus = value;
                        return next;
                      })}
                      options={[
                        { value: "", label: "Select Status" },
                        { value: "Not created", label: "Not created" },
                        { value: "Need to improve", label: "Need to improve" },
                        { value: "Updated", label: "Updated" }
                      ]}
                    />
                  </div>
                  <div>
                    <SimpleDropdown
                      label="LinkedIn Status"
                      value={formData.careerReadiness.linkedinStatus}
                      onChange={(value) => setFormData(prev => {
                        const next = deepClone(prev);
                        next.careerReadiness.linkedinStatus = value;
                        return next;
                      })}
                      options={[
                        { value: "", label: "Select Status" },
                        { value: "Not created", label: "Not created" },
                        { value: "Need to improve", label: "Need to improve" },
                        { value: "Updated", label: "Updated" }
                      ]}
                    />
                  </div>
                  <div>
                    <SimpleDropdown
                      label="Aptitude Status"
                      value={formData.careerReadiness.aptitudeStatus}
                      onChange={(value) => setFormData(prev => {
                        const next = deepClone(prev);
                        next.careerReadiness.aptitudeStatus = value;
                        return next;
                      })}
                      options={[
                        { value: "", label: "Select Status" },
                        { value: "In-Progress", label: "In-Progress" },
                        { value: "Not Started", label: "Not Started" }
                      ]}
                    />
                  </div>
                  <div>
                    <SimpleDropdown
                      label="Placement Ready"
                      value={formData.careerReadiness.placementReady}
                      onChange={(value) => setFormData(prev => {
                        const next = deepClone(prev);
                        next.careerReadiness.placementReady = value;
                        return next;
                      })}
                      options={[
                        { value: "", label: "Select Status" },
                        { value: "Ready", label: "Ready" },
                        { value: "In-process", label: "In-process" },
                        { value: "Not Ready", label: "Not Ready" }
                      ]}
                    />
                  </div>
                </div>
              </div>


              {/* Soft Skills (Legacy fallback) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-3.5">
                <h3 className="text-sm sm:text-base font-bold text-slate-800 pb-2 border-b border-slate-100">Soft Skills Evaluation</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {(formData.softSkills?.categories || []).map((category, categoryIndex) => (
                    <div key={categoryIndex} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2.5">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 pb-1 border-b border-slate-200/60">{category.title}</h4>
                      <div className="space-y-1.5">
                        {(category.subcategories || []).map((sub, subIndex) => (
                          <label key={subIndex} className="flex items-center gap-2.5 cursor-pointer py-0.5">
                            <input
                              type="checkbox"
                              checked={!!sub.value}
                              onChange={(e) => updateSoftSkillSubcategory(categoryIndex, subIndex, e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-orange-500 focus:ring-orange-400"
                            />
                            <span className="text-xs text-slate-700">{sub.name}</span>
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
                        <span className="font-semibold text-slate-600">Score:</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            value={category.score}
                            onChange={(e) => {
                              const v = parseInt(e.target.value || 0, 10) || 0;
                              setFormData(prev => {
                                const next = deepClone(prev);
                                if (next.softSkills?.categories?.[categoryIndex]) {
                                  next.softSkills.categories[categoryIndex].score = v;
                                }
                                return next;
                              });
                            }}
                            className="w-16 px-2 py-1 border border-slate-300 rounded-lg text-center font-bold bg-white"
                          />
                          <span className="text-slate-400">/ {category.maxMarks}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Discipline (Legacy fallback) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-3.5">
                <h3 className="text-sm sm:text-base font-bold text-slate-800 pb-2 border-b border-slate-100">Discipline Evaluation</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {(formData.discipline?.categories || []).map((category, categoryIndex) => (
                    <div key={categoryIndex} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2.5">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 pb-1 border-b border-slate-200/60">{category.title}</h4>
                      <div className="space-y-1.5">
                        {(category.subcategories || []).map((sub, subIndex) => (
                          <label key={subIndex} className="flex items-center gap-2.5 cursor-pointer py-0.5">
                            <input
                              type="checkbox"
                              checked={!!sub.value}
                              onChange={(e) => updateDisciplineSubcategory(categoryIndex, subIndex, e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-orange-500 focus:ring-orange-400"
                            />
                            <span className="text-xs text-slate-700">{sub.name}</span>
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
                        <span className="font-semibold text-slate-600">Score:</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            value={category.score}
                            onChange={(e) => {
                              const v = parseInt(e.target.value || 0, 10) || 0;
                              setFormData(prev => {
                                const next = deepClone(prev);
                                if (next.discipline?.categories?.[categoryIndex]) {
                                  next.discipline.categories[categoryIndex].score = v;
                                }
                                return next;
                              });
                            }}
                            className="w-16 px-2 py-1 border border-slate-300 rounded-lg text-center font-bold bg-white"
                          />
                          <span className="text-slate-400">/ {category.maxMarks}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Technical Skills (Legacy fallback) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-sm sm:text-base font-bold text-slate-800">Technical Skills</h3>
                  <button
                    type="button"
                    onClick={addTechnicalSkill}
                    className="px-3 py-1 bg-orange-500 text-white text-xs font-bold rounded-lg hover:bg-orange-600 transition"
                  >
                    + Add Skill
                  </button>
                </div>
                {(formData.technicalSkills || []).map((skill, index) => (
                  <div key={index} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3 p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-xl">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Skill Name</label>
                      <input
                        type="text"
                        value={skill.skillName}
                        onChange={(e) => setTechnicalSkillField(index, 'skillName', e.target.value)}
                        placeholder="e.g., HTML & CSS"
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Theory (Max 10)</label>
                      <input
                        type="number"
                        max="10"
                        value={skill.theoryMarks}
                        onChange={(e) => setTechnicalSkillField(index, 'theoryMarks', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-center font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Practical (Max 10)</label>
                      <input
                        type="number"
                        max="10"
                        value={skill.practicalMarks}
                        onChange={(e) => setTechnicalSkillField(index, 'practicalMarks', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-center font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Percentage</label>
                      <input
                        type="number"
                        value={skill.totalPercentage}
                        onChange={(e) => setTechnicalSkillField(index, 'totalPercentage', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-center font-bold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Remark</label>
                      <input
                        type="text"
                        value={skill.remark}
                        onChange={(e) => setTechnicalSkillField(index, 'remark', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                        placeholder="e.g. Good"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ── Certifications Section ── */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <FaAward size={16} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-800">Certifications</h3>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    Add student certifications, course completions & credentials
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addCoCurricular}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer self-start sm:self-auto"
              >
                <FaPlus size={10} /> Add Certificate
              </button>
            </div>

            {(!formData.coCurricular || formData.coCurricular.length === 0) ? (
              <div className="py-6 sm:py-8 text-center text-xs text-slate-400 font-medium bg-slate-50/60 rounded-xl border border-dashed border-slate-200 flex flex-col items-center justify-center gap-2">
                <FaAward size={24} className="text-slate-300" />
                <p>No certifications added yet.</p>
                <button
                  type="button"
                  onClick={addCoCurricular}
                  className="mt-1 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 px-3 py-1.5 rounded-lg transition cursor-pointer"
                >
                  + Add First Certificate
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {formData.coCurricular.map((cert, index) => (
                  <div
                    key={index}
                    className="p-3.5 sm:p-4 bg-slate-50/80 rounded-xl border border-slate-200/80 hover:border-slate-300 transition space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 text-[10px] font-extrabold flex items-center justify-center">
                          {index + 1}
                        </span>
                        Certificate #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCoCurricular(index)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded-lg transition cursor-pointer"
                        title="Delete certificate"
                      >
                        <MdDelete size={14} /> Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Certificate Name / Title <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={cert.title || ""}
                          onChange={(e) => setCoCurricularField(index, "title", e.target.value)}
                          placeholder="e.g. AWS Certified Cloud Practitioner / React JS"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Issuing Authority / Domain
                        </label>
                        <input
                          type="text"
                          value={cert.category || ""}
                          onChange={(e) => setCoCurricularField(index, "category", e.target.value)}
                          placeholder="e.g. Coursera, HackerRank, Google, Udemy"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Remarks / Credential ID / Score
                        </label>
                        <input
                          type="text"
                          value={cert.remark || ""}
                          onChange={(e) => setCoCurricularField(index, "remark", e.target.value)}
                          placeholder="e.g. Completed with 92% / Credential ID: ABC123"
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-medium"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Final Section */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm sm:text-base font-bold text-slate-800">Final Assessment & Remarks</h3>
              <span className="text-[11px] sm:text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Evaluation Summary
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                  Overall Grade <span className="text-rose-500">*</span>
                </label>
                <SelectDropdown
                  value={formData.overallGrade}
                  onChange={(val) => setFormData(prev => ({ ...prev, overallGrade: val }))}
                  options={[
                    { value: "A+", label: "A+" },
                    { value: "A", label: "A" },
                    { value: "B+", label: "B+" },
                    { value: "B", label: "B" },
                    { value: "C", label: "C" },
                  ]}
                  placeholder="Select Grade"
                  className="w-full"
                  menuClassName="w-full"
                  buttonClassName="w-full h-11 flex items-center justify-between gap-2 px-3.5 py-2.5 border border-slate-200 hover:border-orange-400 rounded-xl text-xs sm:text-sm font-bold bg-white text-slate-800 transition cursor-pointer shadow-xs"
                />
              </div>
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">Faculty Remark</label>
                <textarea
                  value={formData.facultyRemark}
                  onChange={(e) => setFormData(prev => ({ ...prev, facultyRemark: e.target.value }))}
                  rows={3}
                  placeholder="Enter faculty remarks about student performance..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-white"
                />
              </div>
            </div>
          </div>

          {/* Submit Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-2 pb-6">
            <button
              type="button"
              onClick={() => navigate(`/student-profile/${id}`)}
              className="w-full sm:w-auto px-6 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-400 font-bold tracking-wider uppercase rounded-xl transition-all duration-200 active:scale-[0.97] shadow-2xs hover:shadow-xs cursor-pointer text-xs sm:text-sm text-center"
            >
              Cancel
            </button>

            {/* Show Submit button only when no existing data */}
            {!existingReportData?.data && (
              <button
                type="submit"
                disabled={isCreating}
                className="w-full sm:w-auto px-6 py-2.5 bg-orange-500 text-white rounded-xl hover:bg-orange-600 font-bold text-xs sm:text-sm disabled:opacity-50 shadow-xs shadow-orange-200 transition inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <FaCheckCircle size={15} />
                <span>{isCreating ? 'Submitting...' : 'Submit Report'}</span>
              </button>
            )}

            {/* Show Update button only when existing data is found */}
            {existingReportData?.data && (
              <button
                type="button"
                onClick={handleUpdate}
                disabled={isUpdating}
                className="w-full sm:w-auto px-6 py-2.5 bg-orange-500 text-white rounded-xl hover:bg-orange-600 font-bold text-xs sm:text-sm disabled:opacity-50 shadow-xs shadow-orange-200 transition inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <FaCheckCircle size={15} />
                <span>{isUpdating ? 'Updating...' : 'Update Report'}</span>
              </button>
            )}
          </div>
        </form>
        </div>
      </div>
    </>
  );
}