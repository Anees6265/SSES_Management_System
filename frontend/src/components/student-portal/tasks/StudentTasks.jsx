import { useState, useMemo, useEffect } from "react";
import { useGetMyStudentTasksQuery, useUpdateMyStudentTaskStatusMutation } from "../../../redux/api/studentApi";
import { 
    MdStar, 
    MdStarBorder, 
    MdAssignment, 
    MdCheckCircle, 
    MdAccessTime, 
    MdSearch, 
    MdArrowForward,
    MdClose, 
    MdRefresh, 
    MdPerson, 
    MdOutlineCalendarToday, 
    MdOutlineTopic, 
    MdHistory, 
    MdLock, 
    MdPlayArrow,
    MdUndo
} from "react-icons/md";
import { RotateCcw } from "lucide-react";
import { toast } from "react-toastify";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import { sortTasksAscending } from "../../../utils/taskOrderHelpers";

const STATUS_COLS = [
    { 
        key: "pending",    
        label: "Pending",     
        subtitle: "To be started",
        dot: "bg-amber-500",  
        colBg: "bg-amber-50/30",  
        border: "border-amber-200/70", 
        badge: "bg-amber-100/90 text-amber-800 border border-amber-200/80",   
        emptyIcon: "text-amber-300",
        icon: MdAccessTime
    },
    { 
        key: "inProgress", 
        label: "In Progress", 
        subtitle: "Currently working on",
        dot: "bg-orange-500",   
        colBg: "bg-orange-50/30",   
        border: "border-orange-200/70",  
        badge: "bg-orange-100/90 text-orange-800 border border-orange-200/80",     
        emptyIcon: "text-orange-300",
        icon: MdRefresh
    },
    { 
        key: "completed",  
        label: "Completed",   
        subtitle: "Evaluated by faculty",
        dot: "bg-emerald-500",
        colBg: "bg-emerald-50/30",
        border: "border-emerald-200/70",
        badge: "bg-emerald-100/90 text-emerald-800 border border-emerald-200/80",
        emptyIcon: "text-emerald-300",
        icon: MdCheckCircle
    },
];

// Circular progress component for modern hero stats
const TaskProgressRing = ({ pct = 0, size = 64, stroke = 6, color = "#F97316" }) => {
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    return (
        <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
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
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
                <span className="text-xs font-black text-slate-800 tracking-tight leading-none">
                    {pct}<span className="text-[10px] font-bold text-slate-400 ml-0.5">%</span>
                </span>
            </div>
        </div>
    );
};

export default function StudentTasks() {
    const { data: taskData, isLoading, refetch } = useGetMyStudentTasksQuery(undefined, {
        refetchOnMountOrArgChange: true,
    });
    const [updateTaskStatus] = useUpdateMyStudentTaskStatusMutation();
    const [selectedLevelTab, setSelectedLevelTab] = useState("current"); // "current" | "previous"
    const [selectedPrevIndex, setSelectedPrevIndex] = useState(0);
    const [search, setSearch] = useState("");
    const [activeSubject, setActiveSubject] = useState("All");
    const [dragOverCol, setDragOverCol] = useState(null);
    const [mobileTab, setMobileTab] = useState("all");
    const [selectedTask, setSelectedTask] = useState(null);

    const isPreviousMode = selectedLevelTab === "previous";
    const previousLevels = useMemo(
        () => taskData?.previousLevels || [],
        [taskData?.previousLevels]
    );
    const activePrevLevel = previousLevels[selectedPrevIndex] || previousLevels[0] || null;

    const totalPreviousTasksCount = useMemo(() => {
        return previousLevels.reduce((sum, pl) => sum + (pl.totalTasks || pl.tasks?.length || 0), 0);
    }, [previousLevels]);

    // Active tasks to display based on level tab
    const activeLevelTasks = useMemo(() => {
        if (isPreviousMode) {
            return activePrevLevel?.tasks || [];
        }
        if (taskData?.tasks && Array.isArray(taskData.tasks) && taskData.tasks.length > 0) {
            return taskData.tasks;
        }
        const subjectGroups = taskData?.groupedBySubject || {};
        return Object.values(subjectGroups).flatMap(g => g.tasks || []);
    }, [isPreviousMode, activePrevLevel, taskData]);

    const activeSubjectGroups = useMemo(() => {
        if (isPreviousMode) {
            return activePrevLevel?.groupedBySubject || {};
        }
        return taskData?.groupedBySubject || {};
    }, [isPreviousMode, activePrevLevel, taskData]);

    const allSubjects = useMemo(() => {
        const fromGroups = Object.keys(activeSubjectGroups);
        if (fromGroups.length > 0) return fromGroups;
        const unique = [...new Set((activeLevelTasks || []).map(t => (t.subjectName || "Other").trim()))];
        return unique.filter(Boolean);
    }, [activeSubjectGroups, activeLevelTasks]);

    useEffect(() => {
        if (activeSubject !== "All" && allSubjects.length > 0 && !allSubjects.includes(activeSubject)) {
            setActiveSubject("All");
        }
    }, [allSubjects, activeSubject]);

    // Sort active tasks in ascending upload / assignment order (first row = #1)
    const sortedTasks = useMemo(() => {
        return sortTasksAscending(activeLevelTasks);
    }, [activeLevelTasks]);

    // Assign sequential serial numbers in ascending Excel / creation order
    const tasksWithSno = useMemo(() => {
        return sortedTasks.map((t, idx) => ({
            ...t,
            sno: idx + 1
        }));
    }, [sortedTasks]);

    const filtered = tasksWithSno.filter(t => {
        const matchSearch = t.title?.toLowerCase().includes(search.toLowerCase()) ||
                            t.subjectName?.toLowerCase().includes(search.toLowerCase()) ||
                            t.topicName?.toLowerCase().includes(search.toLowerCase());
        const taskSubj = (t.subjectName || "").trim().toLowerCase();
        const matchSubject = activeSubject === "All" || taskSubj === activeSubject.trim().toLowerCase();
        return matchSearch && matchSubject;
    });

    // Subject task counts for dropdown labels
    const subjectCounts = useMemo(() => {
        const counts = { All: tasksWithSno.length };
        tasksWithSno.forEach(t => {
            const subj = (t.subjectName || "Other").trim();
            counts[subj] = (counts[subj] || 0) + 1;
        });
        return counts;
    }, [tasksWithSno]);

    const levelScopeOptions = useMemo(() => [
        { value: "current", label: `Current Level (${taskData?.totalTasks || 0})` },
        { value: "previous", label: `Previous Levels (${totalPreviousTasksCount})` },
    ], [taskData?.totalTasks, totalPreviousTasksCount]);

    const prevLevelOptions = useMemo(() =>
        previousLevels.map((pl, idx) => ({
            value: String(idx),
            label: `${pl.levelName} – ${pl.subLevelName} (${pl.totalTasks})`,
        })),
    [previousLevels]);

    const subjectFilterOptions = useMemo(() => [
        { value: "All", label: `All Subjects (${subjectCounts.All || 0})` },
        ...allSubjects.map((subj) => ({
            value: subj,
            label: `${subj} (${subjectCounts[subj] || 0})`,
        })),
    ], [allSubjects, subjectCounts]);

    const hasActiveFilters = activeSubject !== "All" || Boolean(search.trim());

    const activeTaskChips = useMemo(() => {
        const chips = [];
        if (activeSubject !== "All") {
            chips.push({
                key: "subject",
                label: "Subject",
                value: activeSubject,
                displayValue: activeSubject,
                onRemove: () => setActiveSubject("All"),
            });
        }
        if (search.trim()) {
            chips.push({
                key: "search",
                label: "Search",
                value: search,
                displayValue: `"${search}"`,
                onRemove: () => setSearch(""),
            });
        }
        return chips;
    }, [activeSubject, search]);

    const byStatus = {
        pending:    filtered.filter(t => t.status === "pending"),
        inProgress: filtered.filter(t => t.status === "inProgress"),
        completed:  filtered.filter(t => t.status === "completed"),
    };

    const totalTasks     = isPreviousMode 
        ? (activePrevLevel?.totalTasks || activeLevelTasks.length) 
        : (taskData?.totalTasks || activeLevelTasks.length);
    const completedTasks = isPreviousMode 
        ? (activePrevLevel?.completedTasks || activeLevelTasks.filter(t => t.status === "completed").length) 
        : (taskData?.completedTasks || 0);
    const pendingTasks   = isPreviousMode 
        ? (activePrevLevel?.pendingTasks || activeLevelTasks.filter(t => t.status === "pending").length) 
        : (taskData?.pendingTasks || 0);
    const inProgressTasks = isPreviousMode
        ? activeLevelTasks.filter(t => t.status === "inProgress").length
        : (taskData?.inProgressTasks || activeLevelTasks.filter(t => t.status === "inProgress").length || 0);

    const taskPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const evaluated = activeLevelTasks.filter(t => typeof t.marks === "number");
    const avgMarks  = evaluated.length > 0
        ? (evaluated.reduce((s, t) => s + t.marks, 0) / evaluated.length).toFixed(1)
        : null;

    const handleStatusChange = async (taskId, newStatus) => {
        if (isPreviousMode) {
            toast.info("Previous level tasks are locked in read-only mode.");
            return;
        }
        const prevModalStatus = selectedTask && String(selectedTask._id) === String(taskId) ? selectedTask.status : null;
        if (prevModalStatus !== null) {
            setSelectedTask(prev => (prev && String(prev._id) === String(taskId) ? { ...prev, status: newStatus } : prev));
        }
        try {
            await updateTaskStatus({ taskId, status: newStatus }).unwrap();
            toast.success(`Task marked as ${newStatus === "inProgress" ? "In Progress" : "Pending"}`);
            refetch();
        } catch (err) {
            if (prevModalStatus !== null) {
                setSelectedTask(prev => (prev && String(prev._id) === String(taskId) ? { ...prev, status: prevModalStatus } : prev));
            }
            toast.error(err?.data?.message || "Failed to update task status");
        }
    };

    const handleDragStart = (e, task) => {
        if (isPreviousMode) return;
        e.dataTransfer.setData("taskId", task._id);
        e.dataTransfer.setData("sourceStatus", task.status);
    };

    const handleDrop = async (e, targetStatus) => {
        if (isPreviousMode) {
            toast.info("Previous level tasks cannot be modified.");
            return;
        }
        const taskId = e.dataTransfer.getData("taskId");
        const sourceStatus = e.dataTransfer.getData("sourceStatus");

        if (!taskId || sourceStatus === targetStatus) return;

        // Validation: Block direct student completions
        if (targetStatus === "completed") {
            toast.error("Only faculty members can mark tasks as completed.");
            return;
        }
        if (sourceStatus === "completed") {
            toast.error("Completed tasks are evaluated and locked.");
            return;
        }

        await handleStatusChange(taskId, targetStatus);
    };

    if (isLoading) return <Loader page />;

    const currentSubLevelTitle = taskData?.studentInfo?.subLevel || taskData?.subLevelName || "Current Level";

    const tasksToolbar = (
        <div className="bg-white border border-gray-200 rounded-2xl p-2.5 sm:p-4 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
                {/* Left: Search Input */}
                <div className="relative flex-1 max-w-full md:max-w-md">
                    <MdSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by title, subject, topic..."
                        className="w-full h-9 sm:h-10 pl-9 sm:pl-10 pr-8 sm:pr-9 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/10 transition placeholder:text-gray-400 font-medium text-gray-800"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition cursor-pointer"
                            title="Clear search"
                            aria-label="Clear search"
                        >
                            <MdClose size={15} />
                        </button>
                    )}
                </div>

                {/* Right: Dropdowns (2-col compact grid on mobile, inline flex on desktop) */}
                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto sm:justify-end sm:flex-wrap">
                    <SelectDropdown
                        value={selectedLevelTab}
                        onChange={(val) => {
                            setSelectedLevelTab(val || "current");
                            setActiveSubject("All");
                            setSearch("");
                        }}
                        options={levelScopeOptions}
                        placeholder="Select Level"
                        align="left"
                        usePortal
                        className={`w-full sm:w-52 md:w-56 min-w-0 ${
                            !(isPreviousMode && previousLevels.length > 0) && ((isPreviousMode && previousLevels.length === 0) || allSubjects.length === 0)
                                ? "col-span-2 sm:col-span-1"
                                : ""
                        }`}
                        buttonClassName="h-9 sm:h-10 w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
                    />

                    {isPreviousMode && previousLevels.length > 0 && (
                        <SelectDropdown
                            value={String(selectedPrevIndex)}
                            onChange={(val) => {
                                setSelectedPrevIndex(Number(val) || 0);
                                setActiveSubject("All");
                            }}
                            options={prevLevelOptions}
                            placeholder="Select SubLevel"
                            align="right"
                            usePortal
                            className="w-full sm:w-56 md:w-60 min-w-0"
                            buttonClassName="h-9 sm:h-10 w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
                        />
                    )}

                    {!(isPreviousMode && previousLevels.length === 0) && allSubjects.length > 0 && (
                        <SelectDropdown
                            value={activeSubject}
                            onChange={(val) => setActiveSubject(val || "All")}
                            options={subjectFilterOptions}
                            placeholder="All Subjects"
                            align="right"
                            usePortal
                            className={`w-full sm:w-52 md:w-56 min-w-0 ${
                                isPreviousMode && previousLevels.length > 0 && !hasActiveFilters
                                    ? "col-span-2 sm:col-span-1"
                                    : ""
                            }`}
                            buttonClassName="h-9 sm:h-10 w-full flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
                        />
                    )}

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={() => {
                                setActiveSubject("All");
                                setSearch("");
                            }}
                            className={`inline-flex h-9 sm:h-10 px-3 items-center justify-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-xl border border-orange-200/80 transition cursor-pointer active:scale-95 shrink-0 ${
                                !isPreviousMode ? "col-span-2 sm:col-span-1" : ""
                            }`}
                            title="Reset all filters"
                        >
                            <RotateCcw size={13} />
                            <span>Reset</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <div className="space-y-3 sm:space-y-5 pb-6 sm:pb-10">

            {/* ── Compact Hero Header Card (Optimized for Mobile & Desktop) ── */}
            <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden">
                {/* Top Accent Gradient Line */}
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />

                <div className="px-3.5 py-3 sm:p-5 lg:p-6">
                    {/* Row 1: Title & Scope (+ Compact Ring on Mobile) */}
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap">
                                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-snug truncate">
                                    {isPreviousMode
                                        ? `${activePrevLevel?.levelName || "Previous Level"} Tasks`
                                        : "My Tasks"
                                    }
                                </h2>
                                <span className="text-[10px] sm:text-[11px] font-black px-2 sm:px-2.5 py-0.5 rounded-full border shadow-2xs bg-orange-50 text-orange-700 border-orange-200 whitespace-nowrap shrink-0 tabular-nums">
                                    {totalTasks} Total
                                </span>
                                {!isPreviousMode && (
                                    <span className="hidden sm:inline-flex text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/80 whitespace-nowrap shrink-0">
                                        {currentSubLevelTitle}
                                    </span>
                                )}
                            </div>
                            <p className="hidden sm:block text-xs text-slate-500 font-medium">
                                {isPreviousMode
                                    ? "Historical archive of tasks and evaluations completed in previous sublevels."
                                    : "Track, prioritize, and manage tasks assigned by your faculties for this sublevel."
                                }
                            </p>
                            {/* Compact mobile sublevel / status subtitle */}
                            <div className="sm:hidden flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                                {isPreviousMode ? (
                                    <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                                        <MdLock size={12} className="text-amber-600 shrink-0" />
                                        <span>Read Only Archive</span>
                                    </span>
                                ) : (
                                    <>
                                        <span className="truncate">{currentSubLevelTitle}</span>
                                        <span className="text-slate-300">·</span>
                                        <span className="whitespace-nowrap tabular-nums">{completedTasks}/{totalTasks} done</span>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Mobile Progress Ring (Right side of Row 1) */}
                        <div className="sm:hidden shrink-0">
                            <TaskProgressRing pct={taskPct} size={48} stroke={4.5} color="#F97316" />
                        </div>

                        {/* Desktop status badge */}
                        {isPreviousMode ? (
                            <div className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-bold shadow-2xs shrink-0">
                                <MdLock size={14} className="text-amber-600 shrink-0" />
                                <span>Previous Level · Read Only</span>
                            </div>
                        ) : (
                            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 font-medium shrink-0">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span>Real-time Task Tracking</span>
                            </div>
                        )}
                    </div>

                    {/* Row 2: Visual Stats & Desktop Progress Ring */}
                    <div className="mt-2.5 sm:mt-4 pt-2.5 sm:pt-4 border-t border-slate-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 sm:gap-4">
                        {/* Desktop Ring + Label */}
                        <div className="hidden sm:flex items-center gap-4">
                            <TaskProgressRing pct={taskPct} color="#F97316" />
                            <div>
                                <p className="text-xs font-black text-slate-900 tracking-tight tabular-nums">
                                    {taskPct}% Level Completion
                                </p>
                                <p className="text-[11px] text-slate-400 font-medium mt-0.5 tabular-nums">
                                    {completedTasks} of {totalTasks} tasks completed
                                </p>
                            </div>
                        </div>

                        {/* Stat Chips (Single tight horizontal row on mobile, spacious flex on sm+) */}
                        <div className={`grid ${avgMarks ? "grid-cols-4" : "grid-cols-3"} sm:flex sm:items-center gap-1.5 sm:gap-2.5`}>
                            {/* Pending */}
                            <div className="flex flex-col sm:flex-row items-center sm:items-center justify-center sm:justify-start gap-0.5 sm:gap-2 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-amber-50/70 border border-amber-200/80 shadow-2xs min-w-0">
                                <span className="hidden sm:block w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                                <div className="text-center sm:text-left min-w-0">
                                    <span className="text-[9px] sm:text-[10px] font-bold text-amber-600 block uppercase tracking-wider leading-none truncate">
                                        Pending
                                    </span>
                                    <span className="text-sm font-black text-amber-900 leading-tight tabular-nums">{pendingTasks}</span>
                                </div>
                            </div>

                            {/* In Progress */}
                            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-2 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-orange-50/70 border border-orange-200/80 shadow-2xs min-w-0">
                                <span className="hidden sm:block w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse shrink-0" />
                                <div className="text-center sm:text-left min-w-0">
                                    <span className="text-[9px] sm:text-[10px] font-bold text-orange-600 block uppercase tracking-wider leading-none truncate">
                                        <span className="sm:hidden">Active</span>
                                        <span className="hidden sm:inline">In Progress</span>
                                    </span>
                                    <span className="text-sm font-black text-orange-900 leading-tight tabular-nums">{inProgressTasks}</span>
                                </div>
                            </div>

                            {/* Completed */}
                            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-2 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80 shadow-2xs min-w-0">
                                <MdCheckCircle size={15} className="hidden sm:block text-emerald-600 shrink-0" />
                                <div className="text-center sm:text-left min-w-0">
                                    <span className="text-[9px] sm:text-[10px] font-bold text-emerald-600 block uppercase tracking-wider leading-none truncate">
                                        <span className="sm:hidden">Done</span>
                                        <span className="hidden sm:inline">Completed</span>
                                    </span>
                                    <span className="text-sm font-black text-emerald-900 leading-tight tabular-nums">{completedTasks}</span>
                                </div>
                            </div>

                            {/* Average Score */}
                            {avgMarks && (
                                <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-2 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-orange-50/70 border border-orange-200/80 shadow-2xs min-w-0">
                                    <MdStar size={16} className="hidden sm:block text-orange-500 shrink-0" />
                                    <div className="text-center sm:text-left min-w-0">
                                        <span className="text-[9px] sm:text-[10px] font-bold text-orange-600 block uppercase tracking-wider leading-none truncate">
                                            <span className="sm:hidden">Score</span>
                                            <span className="hidden sm:inline">Avg Score</span>
                                        </span>
                                        <span className="text-sm font-black text-orange-900 leading-tight tabular-nums whitespace-nowrap">
                                            {avgMarks}<span className="text-[10px] text-orange-400 font-semibold">/5</span>
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Full-width Gradient Progress Bar */}
                    <div className="w-full bg-slate-100 rounded-full h-1.5 sm:h-2 mt-2.5 sm:mt-4 overflow-hidden">
                        <div
                            className="h-full rounded-full transition-all duration-700 ease-out bg-gradient-to-r from-orange-400 via-orange-500 to-amber-500"
                            style={{ width: `${taskPct}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* ── Search (Left) & Level / Subject Filter Dropdowns (Right) Below Main Card ── */}
            {tasksToolbar}

            {activeTaskChips.length > 0 && !(isPreviousMode && previousLevels.length === 0) && (
                <ActiveFilterChips
                    chips={activeTaskChips}
                    onClearAll={() => {
                        setActiveSubject("All");
                        setSearch("");
                    }}
                />
            )}

            {/* ── Empty State for Previous Levels when none exist ── */}
            {isPreviousMode && previousLevels.length === 0 ? (
                <EmptyState
                    icon={MdHistory}
                    title="No previous level tasks"
                    subtitle="You are currently at your starting level, or there are no historical tasks recorded for previous levels."
                    actionText="Back to Current Level Tasks"
                    onAction={() => setSelectedLevelTab("current")}
                />
            ) : (
                <>

                    {/* ── Mobile Status Selector Tabs (md:hidden) ── */}
                    <div className="md:hidden bg-slate-100 p-1 rounded-2xl grid grid-cols-4 gap-1 text-[11px] font-bold shadow-2xs">
                        <button
                            type="button"
                            onClick={() => setMobileTab("all")}
                            className={`min-h-[36px] py-1.5 px-1 rounded-xl transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                                mobileTab === "all" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            <span>All</span>
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 tabular-nums leading-none">
                                {filtered.length}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileTab("pending")}
                            className={`min-h-[36px] py-1.5 px-1 rounded-xl transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                                mobileTab === "pending" ? "bg-white text-amber-700 shadow-xs" : "text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            <span>Pending</span>
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 tabular-nums leading-none">
                                {byStatus.pending.length}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileTab("inProgress")}
                            className={`min-h-[36px] py-1.5 px-1 rounded-xl transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                                mobileTab === "inProgress" ? "bg-white text-orange-700 shadow-xs" : "text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            <span>Active</span>
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 tabular-nums leading-none">
                                {byStatus.inProgress.length}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileTab("completed")}
                            className={`min-h-[36px] py-1.5 px-1 rounded-xl transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                                mobileTab === "completed" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            <span>Done</span>
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 tabular-nums leading-none">
                                {byStatus.completed.length}
                            </span>
                        </button>
                    </div>

                    {/* ── Mobile Tasks List (md:hidden) ── */}
                    <div className="md:hidden space-y-3">
                        {mobileTab === "all" ? (
                            STATUS_COLS.map(col => {
                                const tasks = byStatus[col.key];
                                if (tasks.length === 0) return null;
                                return (
                                    <div key={col.key} className="space-y-2.5">
                                        <div className="flex items-center justify-between px-1">
                                            <div className="flex items-center gap-2">
                                                <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                                                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">{col.label}</h3>
                                            </div>
                                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${col.badge}`}>
                                                {tasks.length}
                                            </span>
                                        </div>
                                        <div className="space-y-2.5">
                                            {tasks.map(task => (
                                                <TaskCard
                                                    key={task._id}
                                                    task={task}
                                                    onStatusChange={handleStatusChange}
                                                    onSelectTask={setSelectedTask}
                                                    isReadOnly={isPreviousMode}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="space-y-2.5">
                                {byStatus[mobileTab].length === 0 ? (
                                    <EmptyState
                                        icon={MdAssignment}
                                        title={`No ${mobileTab === "inProgress" ? "in-progress" : mobileTab} tasks found`}
                                        subtitle="Tasks assigned in this status will appear here."
                                        compact
                                    />
                                ) : (
                                    byStatus[mobileTab].map(task => (
                                        <TaskCard
                                            key={task._id}
                                            task={task}
                                            onStatusChange={handleStatusChange}
                                            onSelectTask={setSelectedTask}
                                            isReadOnly={isPreviousMode}
                                        />
                                    ))
                                )}
                            </div>
                        )}

                        {/* Overall Empty State on Mobile */}
                        {filtered.length === 0 && (
                            <EmptyState
                                icon={MdAssignment}
                                title="No matching tasks found"
                                subtitle={search ? "Try searching for another topic or clear the search query." : (isPreviousMode ? "No tasks found for this previous level." : "No tasks assigned for your current level yet.")}
                                actionText={search ? "Clear Search" : undefined}
                                onAction={search ? () => setSearch("") : undefined}
                            />
                        )}
                    </div>

                    {/* ── Desktop Kanban Columns (hidden md:grid) ── */}
                    <div className="hidden md:grid md:grid-cols-3 gap-5">
                        {STATUS_COLS.map(col => {
                            const ColIcon = col.icon;
                            return (
                                <div 
                                    key={col.key}
                                    onDragOver={(e) => {
                                        if (isPreviousMode) return;
                                        e.preventDefault();
                                        setDragOverCol(col.key);
                                    }}
                                    onDragLeave={(e) => {
                                        if (!e.currentTarget.contains(e.relatedTarget)) {
                                            setDragOverCol(null);
                                        }
                                    }}
                                    onDrop={async (e) => {
                                        e.preventDefault();
                                        setDragOverCol(null);
                                        if (isPreviousMode) return;
                                        await handleDrop(e, col.key);
                                    }}
                                    className={`rounded-2xl sm:rounded-3xl border transition-all duration-200 flex flex-col ${
                                        dragOverCol === col.key 
                                            ? "border-orange-400 bg-orange-50/50 shadow-md scale-[1.01]" 
                                            : `${col.border} ${col.colBg}`
                                    } p-4`}
                                >
                                    {/* Column Header Card */}
                                    <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-slate-200/50">
                                        <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 rounded-lg bg-white shadow-2xs border border-slate-200/60 flex items-center justify-center">
                                                <ColIcon size={15} className={col.key === "pending" ? "text-amber-500" : col.key === "inProgress" ? "text-orange-500" : "text-emerald-500"} />
                                            </div>
                                            <div>
                                                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">{col.label}</h3>
                                                <p className="text-[10px] text-slate-400 font-medium">{col.subtitle}</p>
                                            </div>
                                        </div>
                                        <span className={`text-xs font-black px-2.5 py-0.5 rounded-full ${col.badge} shadow-2xs`}>
                                            {byStatus[col.key].length}
                                        </span>
                                    </div>

                                    {/* Column Tasks Container */}
                                    <div className="space-y-3 min-h-[400px] flex-1">
                                        {byStatus[col.key].length === 0 ? (
                                            <div className="h-full min-h-[280px] flex flex-col items-center justify-center border-2 border-dashed border-slate-200/70 rounded-2xl p-6 bg-white/50 text-center">
                                                <div className="w-12 h-12 rounded-2xl bg-white shadow-2xs border border-slate-100 flex items-center justify-center mb-2.5">
                                                    <MdAssignment size={22} className={col.emptyIcon} />
                                                </div>
                                                <p className="text-xs font-bold text-slate-600">No {col.label.toLowerCase()} tasks</p>
                                                <p className="text-[11px] text-slate-400 mt-1 max-w-[180px]">
                                                    {col.key === "pending" ? "All current tasks are in progress or finished!" : col.key === "inProgress" ? "Drag or click 'Start' on a task to work on it." : "Completed tasks evaluated by faculty appear here."}
                                                </p>
                                            </div>
                                        ) : byStatus[col.key].map(task => (
                                            <TaskCard 
                                                key={task._id} 
                                                task={task} 
                                                onDragStart={(e) => handleDragStart(e, task)} 
                                                onStatusChange={handleStatusChange}
                                                onSelectTask={setSelectedTask}
                                                isReadOnly={isPreviousMode}
                                            />
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            {/* ── Task Details Modal ── */}
            {selectedTask && (
                <TaskDetailModal
                    task={selectedTask}
                    onClose={() => setSelectedTask(null)}
                    onStatusChange={handleStatusChange}
                    isReadOnly={isPreviousMode}
                />
            )}
        </div>
    );
}

function formatTimeAgo(dateString) {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);
    
    if (isNaN(seconds)) return "";
    if (seconds < 0) return "Just now";

    const intervals = {
        year: 31536000,
        month: 2592000,
        week: 604800,
        day: 86400,
        hour: 3600,
        minute: 60,
        second: 1
    };

    for (const [unit, value] of Object.entries(intervals)) {
        const count = Math.floor(seconds / value);
        if (count >= 1) {
            return `${count} ${unit}${count > 1 ? "s" : ""} ago`;
        }
    }
    return "Just now";
}

function formatDate(dateString) {
    if (!dateString) return "";
    try {
        const d = new Date(dateString);
        return d.toLocaleDateString("en-US", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    } catch {
        return "";
    }
}

// ── Responsive Modern Task Card ──
function TaskCard({ task, onDragStart, onStatusChange, onSelectTask, isReadOnly = false }) {
    const max = task.maxMarks || 5;

    const statusConfig = {
        pending: {
            borderClass: "border-l-4 border-l-amber-500",
            hoverClass: "hover:border-amber-300",
            badge: "bg-amber-50 text-amber-700 border-amber-200/80",
            dot: "bg-amber-500",
            label: "Pending"
        },
        inProgress: {
            borderClass: "border-l-4 border-l-orange-500",
            hoverClass: "hover:border-orange-300",
            badge: "bg-orange-50 text-orange-700 border-orange-200/80",
            dot: "bg-orange-500",
            label: "In Progress"
        },
        completed: {
            borderClass: "border-l-4 border-l-emerald-500",
            hoverClass: "hover:border-emerald-300",
            badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
            dot: "bg-emerald-500",
            label: "Completed"
        }
    };

    const cfg = statusConfig[task.status] || statusConfig.pending;

    return (
        <div
            draggable={!isReadOnly && task.status !== "completed"}
            onDragStart={isReadOnly ? undefined : onDragStart}
            className={`bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-2xs hover:shadow-md transition-all duration-200 relative group flex flex-col justify-between ${cfg.borderClass} ${cfg.hoverClass} ${
                !isReadOnly && task.status !== "completed" ? "md:cursor-grab md:active:cursor-grabbing md:hover:-translate-y-0.5" : ""
            }`}
        >
            {/* Top Row: SNO, Subject pill & Status/Grade indicator */}
            <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-md bg-slate-900 text-white text-[10px] font-black shrink-0 shadow-2xs tabular-nums">
                        #{task.sno || 1}
                    </span>
                    {task.subjectName ? (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 truncate max-w-[155px] sm:max-w-[160px]">
                            {task.subjectName}
                        </span>
                    ) : null}
                </div>

                {/* Status or Score Pill */}
                {task.status === "completed" ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/60 shadow-2xs shrink-0 whitespace-nowrap tabular-nums">
                        <MdCheckCircle size={12} className="text-emerald-500 shrink-0" />
                        <span>{task.marks != null ? `${task.marks}/${max}` : "Done"}</span>
                    </span>
                ) : task.status === "inProgress" ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 border border-orange-200/60 shadow-2xs shrink-0 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse shrink-0" />
                        <span>In Progress</span>
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200/60 shadow-2xs shrink-0 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                        <span>Pending</span>
                    </span>
                )}
            </div>

            {/* Task Title (Clickable to open modal) */}
            <div className="min-w-0">
                <h4
                    onClick={() => onSelectTask(task)}
                    className="text-[13px] sm:text-sm font-bold text-slate-800 leading-snug line-clamp-2 cursor-pointer hover:text-orange-600 transition-colors tracking-tight break-words"
                >
                    {task.title}
                </h4>

                {/* Topic / Subtopic Breadcrumb */}
                {task.topicName && (
                    <p className="text-[11px] text-slate-400 font-semibold mt-1.5 flex items-center gap-1 min-w-0">
                        <MdOutlineTopic size={13} className="text-orange-500 shrink-0" />
                        <span className="truncate">{task.topicName}</span>
                        {task.subTopicName && (
                            <>
                                <span className="text-slate-300 shrink-0">›</span>
                                <span className="truncate text-slate-500">{task.subTopicName}</span>
                            </>
                        )}
                    </p>
                )}
            </div>

            {/* Quick Action Button & Details Link */}
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="shrink-0">
                    {isReadOnly ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200/60 whitespace-nowrap">
                            <MdLock size={11} className="text-slate-400" />
                            <span>Read Only</span>
                        </span>
                    ) : task.status === "pending" ? (
                        <button
                            type="button"
                            onClick={() => onStatusChange(task._id, "inProgress")}
                            className="inline-flex items-center gap-1 min-h-[32px] text-[11px] font-black text-white bg-orange-500 hover:bg-orange-600 active:scale-95 px-3 py-1.5 rounded-lg shadow-2xs transition-all duration-150 whitespace-nowrap cursor-pointer"
                            title="Mark as In Progress"
                        >
                            <MdPlayArrow size={14} />
                            <span>Start Task</span>
                        </button>
                    ) : task.status === "inProgress" ? (
                        <button
                            type="button"
                            onClick={() => onStatusChange(task._id, "pending")}
                            className="inline-flex items-center gap-1 min-h-[32px] text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 active:scale-95 px-2.5 py-1.5 rounded-lg border border-slate-200/60 shadow-2xs transition-all duration-150 whitespace-nowrap cursor-pointer"
                            title="Revert to Pending"
                        >
                            <MdUndo size={13} className="text-slate-500" />
                            <span>Move to Pending</span>
                        </button>
                    ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200/60 whitespace-nowrap">
                            <MdCheckCircle size={12} className="text-emerald-600" />
                            <span>Evaluated</span>
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="min-h-[32px] text-[11px] font-bold text-slate-500 hover:text-orange-600 flex items-center gap-0.5 py-1.5 px-2 rounded-lg hover:bg-slate-50 transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                    <span>Details</span>
                    <MdArrowForward size={12} />
                </button>
            </div>

            {/* Footer Row: Assigned By & Time Ago */}
            <div className="mt-2.5 pt-2 border-t border-slate-100/70 flex items-center justify-between text-[10px] text-slate-400">
                <span className="flex items-center gap-1 font-medium truncate max-w-[65%]" title={task.assignedByName || "Faculty"}>
                    <MdPerson size={12} className="text-slate-400 shrink-0" />
                    <span className="truncate">{task.assignedByName || "Faculty"}</span>
                </span>
                {(task.assignedAt || task.createdAt) && (
                    <span className="font-semibold text-slate-400 shrink-0">
                        {formatTimeAgo(task.assignedAt || task.createdAt)}
                    </span>
                )}
            </div>

            {/* Marks & Star Rating (If completed) */}
            {task.status === "completed" && task.marks != null && (
                <div className="mt-2 flex items-center justify-between bg-orange-50/50 border border-orange-100/60 rounded-xl px-2.5 py-1 shadow-2xs">
                    <span className="text-[10px] font-black text-orange-700 uppercase tracking-wider">Score</span>
                    <div className="flex items-center gap-1.5">
                        <div className="flex items-center gap-0.5">
                            {Array.from({ length: max }, (_, i) => (
                                i < task.marks
                                    ? <MdStar key={i} size={11} className="text-orange-400" />
                                    : <MdStarBorder key={i} size={11} className="text-slate-200" />
                            ))}
                        </div>
                        <span className="text-[11px] font-black text-slate-700">
                            {task.marks}<span className="text-slate-400 font-medium">/{max}</span>
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Refined Task Details Modal (Bottom Sheet on Mobile, Centered on Desktop) ──
function TaskDetailModal({ task, onClose, onStatusChange, isReadOnly = false }) {
    const max = task.maxMarks || 5;

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
            onClick={onClose}
        >
            <div
                className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col border border-slate-100"
                style={{ maxHeight: "88dvh" }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Task Details"
            >
                {/* Modal Header */}
                <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/80 shrink-0">
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
                        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-black shadow-2xs tabular-nums">
                            #{task.sno || 1}
                        </span>
                        {task.subjectName && (
                            <span className="text-[11px] font-black px-2 sm:px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 truncate max-w-[150px] sm:max-w-none">
                                {task.subjectName}
                            </span>
                        )}
                        {task.status === "completed" ? (
                            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                Completed
                            </span>
                        ) : task.status === "inProgress" ? (
                            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200 whitespace-nowrap">
                                In Progress
                            </span>
                        ) : (
                            <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200 whitespace-nowrap">
                                Pending
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close task details"
                        className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shadow-2xs shrink-0 cursor-pointer"
                    >
                        <MdClose size={17} />
                    </button>
                </div>

                {/* Modal Scrollable Content */}
                <div className="p-4 sm:p-6 overflow-y-auto space-y-3.5 sm:space-y-4 overscroll-contain">
                    <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug tracking-tight break-words">
                            {task.title}
                        </h3>
                        {task.topicName && (
                            <div className="flex items-start gap-1.5 text-xs text-slate-600 font-semibold mt-2.5 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/70">
                                <MdOutlineTopic size={16} className="text-orange-500 shrink-0 mt-0.5" />
                                <span className="min-w-0 break-words">{task.topicName} {task.subTopicName ? `› ${task.subTopicName}` : ""}</span>
                            </div>
                        )}
                    </div>

                    {/* Description / Instructions */}
                    {task.description && (
                        <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">
                                Description & Instructions
                            </label>
                            <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200/70 leading-relaxed whitespace-pre-wrap break-words font-normal">
                                {task.description}
                            </p>
                        </div>
                    )}

                    {/* Assignment Metadata */}
                    <div className="bg-slate-50 rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2 text-slate-600">
                            <span className="flex items-center gap-1.5 text-slate-400 font-medium shrink-0">
                                <MdPerson size={15} /> Assigned By:
                            </span>
                            <span className="font-bold text-slate-800 text-right break-words min-w-0">
                                {task.assignedByName || "Faculty"} {task.assignedByRole ? `(${task.assignedByRole})` : ""}
                            </span>
                        </div>
                        {(task.assignedAt || task.createdAt) && (
                            <div className="flex items-center justify-between gap-2 text-slate-600">
                                <span className="flex items-center gap-1.5 text-slate-400 font-medium shrink-0">
                                    <MdOutlineCalendarToday size={14} /> Assigned On:
                                </span>
                                <span className="font-semibold text-slate-700 text-right break-words min-w-0">
                                    {formatDate(task.assignedAt || task.createdAt)} ({formatTimeAgo(task.assignedAt || task.createdAt)})
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Evaluated Score & Remarks */}
                    {task.status === "completed" && (
                        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-emerald-900 uppercase tracking-wider">Evaluation Score</span>
                                <div className="flex items-center gap-2 shrink-0">
                                    <div className="flex items-center gap-0.5">
                                        {Array.from({ length: max }, (_, i) => (
                                            i < (task.marks || 0)
                                                ? <MdStar key={i} size={15} className="text-orange-400" />
                                                : <MdStarBorder key={i} size={15} className="text-slate-300" />
                                        ))}
                                    </div>
                                    <span className="text-sm font-black text-emerald-950 tabular-nums">
                                        {task.marks != null ? `${task.marks}/${max}` : "Evaluated"}
                                    </span>
                                </div>
                            </div>
                            {task.notes && (
                                <div className="pt-2.5 border-t border-emerald-100 text-xs text-emerald-900">
                                    <span className="font-bold block mb-1">Faculty Remarks:</span>
                                    <p className="italic bg-white/70 p-2.5 rounded-xl border border-emerald-100 break-words">{task.notes}</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Modal Footer Actions */}
                <div
                    className="p-3.5 sm:p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-2.5 sm:gap-3 shrink-0"
                    style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" }}
                >
                    {isReadOnly ? (
                        <div className="flex-1 text-center text-xs font-bold text-slate-500 bg-slate-100 py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 border border-slate-200/60">
                            <MdLock size={15} className="text-slate-400 shrink-0" />
                            <span>Read Only Archive</span>
                        </div>
                    ) : task.status === "pending" ? (
                        <button
                            type="button"
                            onClick={() => {
                                onStatusChange(task._id, "inProgress");
                                onClose();
                            }}
                            className="flex-1 min-h-[40px] py-2.5 px-4 text-xs font-black text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <MdPlayArrow size={16} />
                            <span>Start Task<span className="hidden sm:inline"> (Move to In Progress)</span></span>
                        </button>
                    ) : task.status === "inProgress" ? (
                        <button
                            type="button"
                            onClick={() => {
                                onStatusChange(task._id, "pending");
                                onClose();
                            }}
                            className="flex-1 min-h-[40px] py-2.5 px-4 text-xs font-black text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <MdUndo size={15} />
                            <span>Move<span className="hidden sm:inline"> Back</span> to Pending</span>
                        </button>
                    ) : (
                        <div className="flex-1 text-center text-xs font-black text-emerald-800 bg-emerald-100/80 py-2.5 px-3 rounded-xl border border-emerald-200">
                            ✓ Evaluated by faculty
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={onClose}
                        className="min-h-[40px] py-2.5 px-4 sm:px-5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition border border-transparent shrink-0 whitespace-nowrap cursor-pointer"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
