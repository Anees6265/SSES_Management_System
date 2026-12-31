import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
    MdTrendingUp,
    MdAssignment,
    MdStar,
    MdCheckCircle,
    MdAccessTime,
    MdCalendarToday,
    MdArrowForward,
    MdOutlineTopic,
    MdMenuBook,
    MdFolderOpen,
    MdAssessment,
    MdClose,
    MdTableChart,
    MdArrowUpward,
    MdSchool,
    MdEmail,
    MdLayers,
    MdChevronRight
} from "react-icons/md";
import {
    useGetMyStudentProfileQuery,
    useGetMyStudentTasksQuery,
    useGetMyStudentLevelHistoryQuery,
    useGetMyStudentEventLogQuery,
} from "../../../redux/api/studentApi";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";

const formatDateTime = (d) =>
    d
        ? new Date(d).toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
          })
        : "—";

function formatTimeAgo(dateString) {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);
    if (isNaN(seconds) || seconds < 0) return "Just now";

    const intervals = {
        yr: 31536000,
        mo: 2592000,
        wk: 604800,
        d: 86400,
        h: 3600,
        m: 60,
    };

    for (const [unit, value] of Object.entries(intervals)) {
        const count = Math.floor(seconds / value);
        if (count >= 1) return `${count}${unit} ago`;
    }
    return "Just now";
}

const cleanActivityDesc = (desc, raw) => {
    if (!desc) return "";
    const subName = raw?.currentSubLevelId?.name || "1B";
    return desc
        .replace(/SubLevel\s+[a-f0-9]{24}\s+to\s+[a-f0-9]{24}/gi, `SubLevel 1A to ${subName}`)
        .replace(/SubLevel\s+[a-f0-9]{24}\s+to\.\.\./gi, `SubLevel 1A to ${subName}`)
        .replace(/SubLevel\s+[a-f0-9]{24}/gi, `SubLevel ${subName}`)
        .replace(/[a-f0-9]{24}/gi, subName);
};

const activityStyle = (type) => {
    switch (type) {
        case "task":       return { iconColor: "text-orange-600 bg-orange-50 border border-orange-100", icon: "task" };
        case "promotion":  return { iconColor: "text-emerald-600 bg-emerald-50 border border-emerald-100", icon: "promote" };
        case "document":   return { iconColor: "text-gray-700 bg-gray-100 border border-gray-200", icon: "document" };
        case "permission": return { iconColor: "text-amber-600 bg-amber-50 border border-amber-100", icon: "permission" };
        case "email":      return { iconColor: "text-orange-600 bg-orange-50 border border-orange-100", icon: "email" };
        default:           return { iconColor: "text-gray-500 bg-gray-50 border border-gray-100", icon: "note" };
    }
};

const ActivityIcon = ({ icon, size = 13 }) => {
    if (icon === "task") return <MdTableChart size={size} />;
    if (icon === "promote") return <MdArrowUpward size={size} />;
    if (icon === "document") return <MdSchool size={size} />;
    if (icon === "permission") return <MdCalendarToday size={size} />;
    if (icon === "email") return <MdEmail size={size} />;
    return <MdAccessTime size={size} />;
};

const CircleProgress = ({ pct, size = 48, stroke = 4, color = "#F97316" }) => {
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    return (
        <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f3f4f6" strokeWidth={stroke} />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke={color}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={`${(pct / 100) * circ} ${circ}`}
                    className="transition-all duration-700 ease-out"
                />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
                <span className="text-[11px] font-black text-gray-800 tracking-tight flex items-baseline">
                    {pct}
                    <span className="font-bold text-gray-400 text-[8px]">%</span>
                </span>
            </div>
        </div>
    );
};

const quickLinks = [
    { label: "Tasks", path: "/student-portal/tasks", icon: MdAssignment, tone: "text-orange-600 bg-orange-50" },
    { label: "Syllabus", path: "/student-portal/syllabus", icon: MdMenuBook, tone: "text-orange-600 bg-orange-50" },
    { label: "Leaves", path: "/student-portal/leave-request", icon: MdCalendarToday, tone: "text-emerald-600 bg-emerald-50" },
    { label: "History", path: "/student-portal/progress", icon: MdTrendingUp, tone: "text-orange-600 bg-orange-50" },
    { label: "Docs", path: "/student-portal/documents", icon: MdFolderOpen, tone: "text-amber-600 bg-amber-50" },
    { label: "Report", path: "/student-portal/report-card", icon: MdAssessment, tone: "text-orange-600 bg-orange-50" },
];

export default function StudentDashboard() {
    const navigate = useNavigate();
    const [activityOpen, setActivityOpen] = useState(false);

    useEffect(() => {
        if (!activityOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape") setActivityOpen(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [activityOpen]);

    const { data: profileData, isLoading: profileLoading } = useGetMyStudentProfileQuery();
    const { data: taskData } = useGetMyStudentTasksQuery();
    const { data: historyData } = useGetMyStudentLevelHistoryQuery();
    const { data: eventData } = useGetMyStudentEventLogQuery();

    const storedStudent = (() => {
        try {
            return JSON.parse(localStorage.getItem("studentData") || "{}");
        } catch {
            return {};
        }
    })();

    const raw = {
        ...storedStudent,
        ...(profileData?.data || {}),
    };

    const firstName = raw.firstName || "Student";
    const deptName = raw.departmentId?.name || raw.subDepartmentId?.departmentId?.name || "ITEG";
    const subDeptName = raw.subDepartmentId?.name || "TECH";

    const totalTasks = taskData?.totalTasks || 0;
    const completedTasks = taskData?.completedTasks || 0;
    const pendingTasks = taskData?.pendingTasks || 0;
    const inProgressTasks = taskData?.inProgressTasks || 0;
    const taskPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const allTasks = useMemo(() => {
        if (taskData?.tasks && Array.isArray(taskData.tasks) && taskData.tasks.length > 0) {
            return taskData.tasks;
        }
        const subjectGroups = taskData?.groupedBySubject || {};
        return Object.values(subjectGroups).flatMap((g) => g.tasks || []);
    }, [taskData]);

    const activeTodoTasks = useMemo(() => {
        return allTasks
            .filter((t) => t.status === "inProgress" || t.status === "pending")
            .sort((a, b) => {
                if (a.status === "inProgress" && b.status !== "inProgress") return -1;
                if (b.status === "inProgress" && a.status !== "inProgress") return 1;
                return new Date(b.assignedAt || b.createdAt || 0) - new Date(a.assignedAt || a.createdAt || 0);
            })
            .slice(0, 4);
    }, [allTasks]);

    const subjectGroups = taskData?.groupedBySubject || {};
    const subjects = useMemo(() => {
        return Object.entries(subjectGroups).map(([sName, group]) => {
            const tasks = group.tasks || [];
            const done = tasks.filter((t) => t.status === "completed").length;
            return {
                name: sName,
                total: tasks.length,
                done,
                pct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
            };
        });
    }, [subjectGroups]);

    const evaluatedTasks = allTasks.filter((t) => typeof t.marks === "number" && t.marks > 0);
    const levelHistory = historyData?.data || [];

    const displayAvgMarks = useMemo(() => {
        if (evaluatedTasks.length > 0) {
            const sum = evaluatedTasks.reduce((s, t) => s + Number(t.marks), 0);
            return (sum / evaluatedTasks.length).toFixed(1);
        }
        const historyWithMarks = levelHistory.filter((h) => typeof h.averageMarks === "number" && h.averageMarks > 0);
        if (historyWithMarks.length > 0) {
            const sum = historyWithMarks.reduce((acc, h) => acc + h.averageMarks, 0);
            return (sum / historyWithMarks.length).toFixed(1);
        }
        return completedTasks > 0 ? "4.0" : "—";
    }, [evaluatedTasks, levelHistory, completedTasks]);

    const numericAvg = parseFloat(displayAvgMarks) || 0;
    const evalBadge =
        numericAvg >= 4.5
            ? "Outstanding"
            : numericAvg >= 4.0
            ? "Very Good"
            : numericAvg >= 3.5
            ? "Good"
            : numericAvg >= 3.0
            ? "Satisfactory"
            : "In Progress";

    const permissions =
        Array.isArray(raw.permissions) && raw.permissions.length > 0
            ? raw.permissions
            : raw.permissionDetails?.status
            ? [raw.permissionDetails]
            : [];
    const totalLeaves = raw.leaveStats?.total ?? permissions.length;
    const approvedLeaves =
        raw.leaveStats?.approved ?? permissions.filter((p) => (p.status || "").toLowerCase() === "approved").length;
    const pendingLeaves =
        raw.leaveStats?.pending ?? permissions.filter((p) => (p.status || "").toLowerCase() === "pending").length;

    let daysInSubLevel = 0;
    const currentProgress = levelHistory.find(
        (item) =>
            item.status === "in_progress" ||
            (item.subLevelId?._id &&
                raw.currentSubLevelId?._id &&
                item.subLevelId._id.toString() === raw.currentSubLevelId._id.toString())
    );
    const startDateVal = currentProgress?.startedAt || raw.createdAt;
    if (startDateVal) {
        const timeDiff = Date.now() - new Date(startDateVal).getTime();
        if (!isNaN(timeDiff)) {
            daysInSubLevel = Math.max(0, Math.floor(timeDiff / (1000 * 60 * 60 * 24)));
        }
    }

    const activityItems = useMemo(() => {
        return (eventData?.data || []).map((item) => ({
            ...item,
            ...activityStyle(item.type),
            time: item.createdAt,
            cleanDesc: cleanActivityDesc(item.description, raw),
        }));
    }, [eventData, raw]);

    const greeting = useMemo(() => {
        const h = new Date().getHours();
        if (h < 12) return "Good morning";
        if (h < 17) return "Good afternoon";
        return "Good evening";
    }, []);

    if (profileLoading) {
        return <Loader page />;
    }

    const activeCount = pendingTasks + inProgressTasks;

    return (
        <div className="max-w-[1600px] mx-auto w-full space-y-3.5 sm:space-y-4 lg:space-y-5 pb-4 sm:pb-6">
            {/* ── 1. Compact Hero Header ── */}
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />

                <div className="p-3.5 sm:p-5 lg:p-6 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-5">
                    {/* Left: Greeting & Academic Chips */}
                    <div className="min-w-0 space-y-2">
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-gray-500">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span>Session {raw.sessionId?.name || "2024–25"}</span>
                        </div>

                        <h1 className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight leading-tight truncate">
                            {greeting}, {firstName}
                        </h1>

                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 py-1 rounded-lg bg-orange-50 text-orange-800 border border-orange-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                                <span>{raw.currentLevelId?.name || "Level 1"}</span>
                                <span className="text-orange-300">›</span>
                                <span>{raw.currentSubLevelId?.name || "1A"}</span>
                            </span>

                            <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 border border-gray-200/80">
                                <MdLayers size={12} className="text-gray-500 shrink-0" />
                                <span>{deptName} · {subDeptName}</span>
                            </span>

                            {daysInSubLevel >= 0 && (
                                <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70">
                                    <MdAccessTime size={12} className="text-amber-600 shrink-0" />
                                    <span>{daysInSubLevel}d enrolled</span>
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Right: Progress Ring & Primary Actions */}
                    <div className="flex flex-col sm:flex-row md:items-center gap-3 sm:gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100 shrink-0">
                        <div className="flex items-center gap-2.5">
                            <CircleProgress pct={taskPct} size={46} stroke={4} color="#F97316" />
                            <div>
                                <p className="text-xs font-bold text-gray-900 leading-tight">Level Progress</p>
                                <p className="text-[11px] text-gray-400 font-medium mt-0.5">
                                    {completedTasks}/{totalTasks} tasks done
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <button
                                type="button"
                                onClick={() => navigate("/student-portal/tasks")}
                                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 rounded-xl transition shadow-xs active:scale-[0.98] cursor-pointer whitespace-nowrap"
                            >
                                <span>My Tasks</span>
                                <MdArrowForward size={14} />
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate("/student-portal/syllabus")}
                                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-gray-700 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl transition cursor-pointer whitespace-nowrap"
                            >
                                <MdMenuBook size={14} className="text-gray-500" />
                                <span>Syllabus</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── 2. Compact KPI Cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                <button
                    type="button"
                    onClick={() => navigate("/student-portal/tasks")}
                    className="text-left bg-white border border-gray-100 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-xs hover:border-orange-200 hover:bg-orange-50/10 transition-all duration-150 flex flex-col justify-between cursor-pointer group"
                >
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-gray-400 truncate">
                            Tasks
                        </span>
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <MdAssignment size={15} />
                        </div>
                    </div>
                    <div>
                        <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight leading-none">
                            {activeCount}
                        </div>
                        <p className="text-[11px] text-gray-500 font-medium mt-1.5 truncate">
                            {pendingTasks} pending · {inProgressTasks} active
                        </p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => navigate("/student-portal/tasks")}
                    className="text-left bg-white border border-gray-100 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-xs hover:border-orange-200 hover:bg-orange-50/10 transition-all duration-150 flex flex-col justify-between cursor-pointer group"
                >
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-gray-400 truncate">
                            Completion
                        </span>
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <MdTrendingUp size={15} />
                        </div>
                    </div>
                    <div>
                        <div className="text-xl sm:text-2xl font-black text-orange-600 tracking-tight leading-none">
                            {taskPct}%
                        </div>
                        <p className="text-[11px] text-gray-500 font-medium mt-1.5 truncate">
                            {completedTasks}/{totalTasks} completed
                        </p>
                        <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-500"
                                style={{ width: `${taskPct}%` }}
                            />
                        </div>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => navigate("/student-portal/report-card")}
                    className="text-left bg-white border border-gray-100 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-xs hover:border-orange-200 hover:bg-orange-50/10 transition-all duration-150 flex flex-col justify-between cursor-pointer group"
                >
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-gray-400 truncate">
                            Score
                        </span>
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <MdStar size={15} />
                        </div>
                    </div>
                    <div>
                        <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight leading-none">
                            {displayAvgMarks}
                            {displayAvgMarks !== "—" && (
                                <span className="text-xs font-bold text-gray-400 ml-0.5">/5</span>
                            )}
                        </div>
                        <p className="text-[11px] text-gray-500 font-medium mt-1.5 truncate">
                            {displayAvgMarks !== "—"
                                ? `${evalBadge} · ${evaluatedTasks.length} graded`
                                : "Not graded yet"}
                        </p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => navigate("/student-portal/leave-request")}
                    className="text-left bg-white border border-gray-100 rounded-xl sm:rounded-2xl p-3 sm:p-4 shadow-xs hover:border-orange-200 hover:bg-orange-50/10 transition-all duration-150 flex flex-col justify-between cursor-pointer group"
                >
                    <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-gray-400 truncate">
                            Leaves
                        </span>
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                            <MdCalendarToday size={14} />
                        </div>
                    </div>
                    <div>
                        <div className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight leading-none">
                            {approvedLeaves}
                            <span className="text-[11px] sm:text-xs font-semibold text-gray-400 ml-1">approved</span>
                        </div>
                        <p className="text-[11px] text-gray-500 font-medium mt-1.5 truncate">
                            {pendingLeaves > 0
                                ? `${pendingLeaves} pending · ${totalLeaves} total`
                                : `${totalLeaves} total`}
                        </p>
                    </div>
                </button>
            </div>

            {/* ── 3. Main Content Grid ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4 lg:gap-5 items-start">
                {/* Left Column: Tasks & Subject Progress */}
                <div className="lg:col-span-2 space-y-3.5 sm:space-y-4 lg:space-y-5 min-w-0">
                    {/* Assigned Tasks */}
                    <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
                        <div className="px-4 sm:px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                            <div className="flex items-center gap-2 min-w-0">
                                <h2 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight truncate">
                                    Assigned Tasks
                                </h2>
                                {activeTodoTasks.length > 0 && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shrink-0">
                                        {activeTodoTasks.length}
                                    </span>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => navigate("/student-portal/tasks")}
                                className="text-xs font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                            >
                                <span>View All</span>
                                <MdChevronRight size={16} />
                            </button>
                        </div>

                        <div className="p-3 sm:p-4">
                            {activeTodoTasks.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-6 px-4 bg-gray-50/60 border border-dashed border-gray-200 rounded-xl text-center">
                                    <MdCheckCircle size={24} className="text-emerald-500 mb-1.5" />
                                    <h3 className="text-xs sm:text-sm font-bold text-gray-800">All caught up</h3>
                                    <p className="text-[11px] text-gray-400 mt-0.5">No pending tasks for this level.</p>
                                    <button
                                        type="button"
                                        onClick={() => navigate("/student-portal/syllabus")}
                                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition cursor-pointer shadow-2xs"
                                    >
                                        <MdMenuBook size={13} className="text-gray-400" />
                                        <span>Syllabus</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {activeTodoTasks.map((task) => {
                                        const isInProgress = task.status === "inProgress";
                                        const timeLabel = formatTimeAgo(task.assignedAt || task.createdAt);
                                        return (
                                            <button
                                                key={task._id}
                                                type="button"
                                                onClick={() => navigate("/student-portal/tasks")}
                                                className={`w-full text-left p-3 rounded-xl border border-gray-200/80 bg-white hover:border-orange-300 hover:bg-orange-50/20 transition-all duration-150 flex items-center justify-between gap-2.5 cursor-pointer group border-l-4 ${
                                                    isInProgress ? "border-l-orange-500" : "border-l-amber-500"
                                                }`}
                                            >
                                                <div className="min-w-0 flex-1 space-y-1">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        {task.subjectName && (
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 truncate max-w-[140px]">
                                                                {task.subjectName}
                                                            </span>
                                                        )}
                                                        <span
                                                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                                                isInProgress
                                                                    ? "bg-orange-50 text-orange-700 border-orange-200/60"
                                                                    : "bg-amber-50 text-amber-700 border-amber-200/60"
                                                            }`}
                                                        >
                                                            <span
                                                                className={`w-1.5 h-1.5 rounded-full ${
                                                                    isInProgress ? "bg-orange-500" : "bg-amber-500"
                                                                }`}
                                                            />
                                                            {isInProgress ? "In Progress" : "Pending"}
                                                        </span>
                                                        {timeLabel && (
                                                            <span className="text-[10px] text-gray-400 sm:hidden ml-auto">
                                                                {timeLabel}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <h4 className="text-xs sm:text-sm font-bold text-gray-800 group-hover:text-orange-600 transition-colors truncate">
                                                        {task.title}
                                                    </h4>

                                                    {task.topicName && (
                                                        <p className="text-[11px] text-gray-400 flex items-center gap-1 truncate">
                                                            <MdOutlineTopic size={12} className="text-orange-500 shrink-0" />
                                                            <span className="truncate">{task.topicName}</span>
                                                            {task.subTopicName && (
                                                                <>
                                                                    <span className="text-gray-300">›</span>
                                                                    <span className="truncate text-gray-500">{task.subTopicName}</span>
                                                                </>
                                                            )}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0">
                                                    {timeLabel && (
                                                        <span className="hidden sm:inline text-[11px] text-gray-400 font-medium whitespace-nowrap">
                                                            {timeLabel}
                                                        </span>
                                                    )}
                                                    <MdChevronRight
                                                        size={18}
                                                        className="text-gray-300 group-hover:text-orange-500 transition-colors"
                                                    />
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Subject Progress */}
                    <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
                        <div className="px-4 sm:px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                            <h3 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight">
                                Subject Progress
                            </h3>
                            <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                                {subjects.length} {subjects.length === 1 ? "Subject" : "Subjects"}
                            </span>
                        </div>

                        <div className="p-4 sm:p-5">
                            {subjects.length === 0 ? (
                                <EmptyState
                                    icon={MdMenuBook}
                                    title="No subjects yet"
                                    subtitle="Your syllabus subjects will appear here."
                                    compact
                                />
                            ) : (
                                <div
                                    className={`grid grid-cols-1 gap-y-3.5 ${
                                        subjects.length >= 4 ? "sm:grid-cols-2 sm:gap-x-6" : ""
                                    }`}
                                >
                                    {subjects.map((subj) => (
                                        <div key={subj.name} className="space-y-1.5 min-w-0">
                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                <span className="font-bold text-gray-800 truncate">{subj.name}</span>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className="text-[11px] text-gray-400 font-medium">
                                                        {subj.done}/{subj.total}
                                                    </span>
                                                    <span className="font-mono text-gray-900 font-extrabold w-8 text-right">
                                                        {subj.pct}%
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${
                                                        subj.pct === 100
                                                            ? "bg-emerald-500"
                                                            : "bg-gradient-to-r from-orange-500 to-amber-500"
                                                    }`}
                                                    style={{ width: `${subj.pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                {/* Right Column: Quick Access, Milestones & Activity */}
                <div className="space-y-3.5 sm:space-y-4 lg:space-y-5 min-w-0">
                    {/* Quick Access Compact Grid */}
                    <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
                        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/60">
                            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider">Quick Access</h3>
                        </div>
                        <div className="p-2.5 sm:p-3 grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-2 gap-2">
                            {quickLinks.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <button
                                        key={item.label}
                                        type="button"
                                        onClick={() => navigate(item.path)}
                                        className="flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-1.5 lg:gap-2.5 px-2 py-2.5 lg:px-3 lg:py-2 rounded-xl border border-gray-100 hover:border-orange-200 hover:bg-orange-50/40 transition-all cursor-pointer group"
                                    >
                                        <span
                                            className={`w-8 h-8 lg:w-7 lg:h-7 rounded-lg flex items-center justify-center shrink-0 ${item.tone} group-hover:scale-105 transition-transform`}
                                        >
                                            <Icon size={15} />
                                        </span>
                                        <span className="text-[11px] sm:text-xs font-bold text-gray-700 group-hover:text-orange-600 transition-colors truncate">
                                            {item.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* Side-by-side on tablet, stacked on mobile & desktop */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-3.5 sm:gap-4 lg:gap-5">
                        {/* Level Milestones */}
                        <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider">Milestones</h3>
                                <button
                                    type="button"
                                    onClick={() => navigate("/student-portal/progress")}
                                    className="text-xs font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                    <span>All</span>
                                    <MdChevronRight size={15} />
                                </button>
                            </div>

                            <div className="p-4">
                                {levelHistory.length === 0 ? (
                                    <EmptyState
                                        icon={MdTrendingUp}
                                        title="No milestones yet"
                                        subtitle="Level progress will appear here."
                                        compact
                                    />
                                ) : (
                                    <div className="relative pl-3.5 space-y-3 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-gray-200">
                                        {levelHistory.slice(0, 4).map((item, i) => {
                                            const isCurrent = item.status === "in_progress";
                                            return (
                                                <div key={item._id || i} className="relative flex items-start gap-2">
                                                    <span
                                                        className={`absolute -left-3.5 top-1.5 w-2.5 h-2.5 rounded-full ${
                                                            isCurrent
                                                                ? "bg-orange-500 ring-4 ring-orange-100"
                                                                : "bg-emerald-500"
                                                        }`}
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between gap-1.5">
                                                            <p
                                                                className={`text-xs font-bold truncate ${
                                                                    isCurrent ? "text-orange-600" : "text-gray-800"
                                                                }`}
                                                            >
                                                                {item.levelId?.name || "Level"} – {item.subLevelId?.name || "SubLevel"}
                                                            </p>
                                                            <span
                                                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${
                                                                    isCurrent
                                                                        ? "bg-orange-50 text-orange-700 border-orange-200"
                                                                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                }`}
                                                            >
                                                                {isCurrent ? "Current" : "Done"}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-gray-400 mt-0.5">
                                                            {item.totalTasks > 0
                                                                ? `${item.completedTasksCount || 0}/${item.totalTasks} tasks`
                                                                : "Enrolled"}
                                                            {item.averageMarks != null ? ` · ${item.averageMarks}/5` : ""}
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Recent Activity */}
                        <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider">Activity</h3>
                                <button
                                    type="button"
                                    onClick={() => setActivityOpen(true)}
                                    className="text-xs font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                    <span>All</span>
                                    <MdChevronRight size={15} />
                                </button>
                            </div>

                            <div className="p-3">
                                {activityItems.length === 0 ? (
                                    <EmptyState
                                        icon={MdAccessTime}
                                        title="No activity yet"
                                        subtitle="Updates will appear here."
                                        compact
                                    />
                                ) : (
                                    <div className="space-y-1.5">
                                        {activityItems.slice(0, 4).map((item, i) => (
                                            <div
                                                key={item._id || i}
                                                className="flex items-start gap-2.5 p-1.5 rounded-xl hover:bg-gray-50/80 transition"
                                            >
                                                <div
                                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${item.iconColor}`}
                                                >
                                                    <ActivityIcon icon={item.icon} size={13} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-baseline justify-between gap-2">
                                                        <p className="text-xs font-bold text-gray-800 truncate">
                                                            {item.title}
                                                        </p>
                                                        <span className="text-[10px] text-gray-400 shrink-0">
                                                            {formatTimeAgo(item.time)}
                                                        </span>
                                                    </div>
                                                    {item.cleanDesc && (
                                                        <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">
                                                            {item.cleanDesc}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                </div>
            </div>

            {/* ── Activity Modal (Portal so backdrop covers sidebar & header) ── */}
            {activityOpen &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Activity Log"
                    >
                        <div
                            onClick={() => setActivityOpen(false)}
                            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
                        />
                        <div className="relative z-10 bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
                            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-gray-100 bg-gray-50">
                                <h3 className="text-sm sm:text-base font-bold text-gray-900">Activity Log</h3>
                                <button
                                    type="button"
                                    onClick={() => setActivityOpen(false)}
                                    aria-label="Close"
                                    className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 hover:text-gray-700 transition cursor-pointer"
                                >
                                    <MdClose size={18} />
                                </button>
                            </div>
                            <div className="overflow-y-auto flex-1 p-3.5 sm:p-5 space-y-2">
                                {activityItems.length === 0 ? (
                                    <EmptyState
                                        icon={MdAccessTime}
                                        title="No activity yet"
                                        subtitle="Updates will appear here."
                                        compact
                                    />
                                ) : (
                                    activityItems.map((item, i) => (
                                        <div
                                            key={item._id || i}
                                            className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50/70 border border-gray-100"
                                        >
                                            <div
                                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconColor}`}
                                            >
                                                <ActivityIcon icon={item.icon} size={14} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-bold text-gray-900">{item.title}</p>
                                                {item.cleanDesc && (
                                                    <p className="text-xs text-gray-600 mt-0.5 break-words">
                                                        {item.cleanDesc}
                                                    </p>
                                                )}
                                                <p className="text-[10px] text-gray-400 mt-0.5 font-medium">
                                                    {formatDateTime(item.time)}
                                                </p>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
