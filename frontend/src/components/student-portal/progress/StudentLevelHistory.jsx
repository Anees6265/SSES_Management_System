import { useState, useMemo } from "react";
import { useGetMyStudentLevelHistoryQuery, useGetMyStudentSnapshotsQuery } from "../../../redux/api/studentApi";
import {
    MdTrendingUp,
    MdCheckCircle,
    MdStar,
    MdAccessTime,
    MdPerson,
    MdAssignment,
    MdMenuBook,
    MdOutlineCalendarToday,
    MdExpandMore
} from "react-icons/md";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";

const formatDate = (d) =>
    d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

const formatDateTime = (d) =>
    d
        ? new Date(d).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
          })
        : "—";

const getCleanName = (obj, fallback = "") => {
    if (!obj) return fallback;
    const val = typeof obj === "string" ? obj : obj.name;
    if (!val || typeof val !== "string") return fallback;
    if (/^[0-9a-fA-F]{24}$/.test(val.trim())) return fallback;
    return val.trim() || fallback;
};

const CircleProgress = ({ pct, size = 44, stroke = 3.5, color = "#F97316" }) => {
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const isLarge = size >= 46;
    const isTiny = size <= 36;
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
                <span
                    className={`font-black text-gray-800 tracking-tight flex items-baseline ${
                        isLarge ? "text-[11px]" : isTiny ? "text-[9px]" : "text-[10px]"
                    }`}
                >
                    {pct}
                    <span className={`font-bold text-gray-400 ${isTiny ? "text-[7px]" : "text-[8px]"}`}>%</span>
                </span>
            </div>
        </div>
    );
};

export default function StudentLevelHistory() {
    const { data: historyData, isLoading } = useGetMyStudentLevelHistoryQuery();
    const { data: snapshotData } = useGetMyStudentSnapshotsQuery();
    const [expandedCards, setExpandedCards] = useState({});

    const toggleCardTopics = (id) => {
        setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const history = historyData?.data || [];
    const snapshots = snapshotData?.data || [];

    const overallSnapshots = useMemo(() => {
        const validSubLevelIds = new Set(
            history.map((h) => (h.subLevelId?._id || h.subLevelId)?.toString()).filter(Boolean)
        );
        const raw = (snapshots || []).filter((s) => {
            const snapSubId = (s.subLevelId?._id || s.subLevelId)?.toString();
            if (snapSubId && validSubLevelIds.size > 0 && !validSubLevelIds.has(snapSubId)) {
                return false;
            }
            return (s.snapshotScope === "overall" || !s.snapshotScope) && s.completedTasks > 0;
        });
        const deduped = [];
        const seenMilestones = new Set();
        for (const snap of raw) {
            const levelKey = snap.levelId?._id || snap.levelId || snap.levelName || "";
            const subLevelKey = snap.subLevelId?._id || snap.subLevelId || snap.subLevelName || "";
            const milestoneKey = `${levelKey}_${subLevelKey}_${snap.completedTasks}_${snap.totalTasks}`;
            if (!seenMilestones.has(milestoneKey)) {
                seenMilestones.add(milestoneKey);
                deduped.push(snap);
            }
        }
        return deduped;
    }, [snapshots, history]);

    const completedLevels = history.filter((h) => h.status !== "in_progress").length;
    const currentLevel = history.find((h) => h.status === "in_progress");
    const totalTasks = history.reduce((s, h) => s + (h.totalTasks || 0), 0);
    const completedTasks = history.reduce((s, h) => s + (h.completedTasksCount || 0), 0);
    const overallPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    if (isLoading) return <Loader page />;

    return (
        <div className="max-w-[1600px] mx-auto w-full space-y-3.5 sm:space-y-4 lg:space-y-5 pb-4 sm:pb-6">
            {/* ── Compact Header Card ── */}
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
                <div className="p-3.5 sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight truncate">
                                Level History
                            </h1>
                            {currentLevel && (
                                <p className="text-[11px] sm:text-xs font-semibold text-gray-500 mt-0.5 truncate">
                                    Current: {getCleanName(currentLevel.levelId, "Level")} ›{" "}
                                    {getCleanName(currentLevel.subLevelId, "SubLevel")}
                                </p>
                            )}
                        </div>
                        <CircleProgress pct={overallPct} size={48} stroke={4.5} color="#F97316" />
                    </div>

                    <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 mt-3.5">
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-100 min-w-0">
                            <MdTrendingUp size={13} className="text-orange-500 shrink-0 hidden sm:inline-block" />
                            <span className="text-[11px] sm:text-xs font-bold text-orange-700 truncate">
                                {history.length} {history.length === 1 ? "Level" : "Levels"}
                            </span>
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-100 min-w-0">
                            <MdCheckCircle size={13} className="text-emerald-500 shrink-0 hidden sm:inline-block" />
                            <span className="text-[11px] sm:text-xs font-bold text-emerald-700 truncate">
                                {completedLevels} Done
                            </span>
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-100 min-w-0">
                            <MdStar size={13} className="text-amber-500 shrink-0 hidden sm:inline-block" />
                            <span className="text-[11px] sm:text-xs font-bold text-amber-700 truncate">
                                {completedTasks}/{totalTasks} Tasks
                            </span>
                        </div>
                    </div>

                    <div className="w-full bg-gray-100 rounded-full h-1.5 mt-3 overflow-hidden">
                        <div
                            className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-700"
                            style={{ width: `${overallPct}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* ── Main Responsive Grid ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4 lg:gap-5 items-start">
                {/* Level Journey Timeline */}
                <section className="lg:col-span-2 bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden min-w-0">
                    <div className="px-3.5 sm:px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                        <h2 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight truncate">
                            Level Journey
                        </h2>
                        <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 shrink-0">
                            {history.length}
                        </span>
                    </div>

                    <div className="p-3 sm:p-4 lg:p-5">
                        {history.length === 0 ? (
                            <EmptyState
                                icon={MdTrendingUp}
                                title="No level history yet"
                                subtitle="Your level advancements will appear here."
                                compact
                            />
                        ) : (
                            <div className="relative">
                                <div className="absolute left-[6px] sm:left-[7px] top-4 bottom-4 w-0.5 bg-gray-200/80" />
                                <div className="space-y-3 sm:space-y-4">
                                    {history.map((item, i) => {
                                        const isCurrent = item.status === "in_progress";
                                        const isCompleted =
                                            item.status === "completed" ||
                                            (!isCurrent && item.status !== "not_started");
                                        const pct =
                                            item.totalTasks > 0
                                                ? Math.round((item.completedTasksCount / item.totalTasks) * 100)
                                                : isCompleted
                                                ? 100
                                                : 0;
                                        const cardKey = item._id || i;
                                        const isCardExpanded = Boolean(expandedCards[cardKey]);
                                        const durationDays =
                                            item.completedAt && item.startedAt
                                                ? Math.max(
                                                      1,
                                                      Math.round(
                                                          (new Date(item.completedAt) - new Date(item.startedAt)) /
                                                              (1000 * 60 * 60 * 24)
                                                      )
                                                  )
                                                : null;
                                        const topics = item.topicsStudied || [];

                                        return (
                                            <div key={cardKey} className="flex items-start gap-2 sm:gap-3.5 min-w-0">
                                                {/* Timeline Dot */}
                                                <div
                                                    className={`relative z-10 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-2 shrink-0 mt-3.5 flex items-center justify-center ${
                                                        isCurrent
                                                            ? "bg-orange-50 border-orange-500 ring-2 sm:ring-4 ring-orange-100"
                                                            : isCompleted
                                                            ? "bg-emerald-50 border-emerald-500 ring-2 sm:ring-4 ring-emerald-100"
                                                            : "bg-white border-gray-300"
                                                    }`}
                                                >
                                                    <div
                                                        className={`w-1.5 h-1.5 rounded-full ${
                                                            isCurrent
                                                                ? "bg-orange-500 animate-pulse"
                                                                : isCompleted
                                                                ? "bg-emerald-500"
                                                                : "bg-gray-300"
                                                        }`}
                                                    />
                                                </div>

                                                {/* Level Card */}
                                                <div
                                                    className={`flex-1 min-w-0 rounded-xl sm:rounded-2xl border p-3 sm:p-4 transition-all shadow-2xs ${
                                                        isCurrent
                                                            ? "border-orange-200 bg-orange-50/30 ring-1 ring-orange-200/60"
                                                            : "border-gray-200/90 bg-white hover:border-gray-300"
                                                    }`}
                                                >
                                                    {/* Header Row */}
                                                    <div className="flex items-start justify-between gap-2.5 pb-2.5 border-b border-gray-100">
                                                        <div className="min-w-0 flex-1 space-y-1">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span
                                                                    className={`text-[10px] font-black px-2 py-0.5 rounded-md shrink-0 ${
                                                                        isCurrent
                                                                            ? "bg-orange-600 text-white"
                                                                            : "bg-slate-900 text-white"
                                                                    }`}
                                                                >
                                                                    {getCleanName(item.levelId, "Level")}
                                                                </span>
                                                                <h3 className="text-sm sm:text-base font-extrabold text-gray-900 tracking-tight leading-snug break-words">
                                                                    {getCleanName(item.subLevelId, "Sub Level")}
                                                                </h3>
                                                                <span
                                                                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                                                                        isCurrent
                                                                            ? "bg-orange-100 text-orange-700 border-orange-200"
                                                                            : "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                                                                    }`}
                                                                >
                                                                    {isCurrent ? "Current" : "Done"}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center gap-1.5 text-[11px] text-gray-400 flex-wrap">
                                                                <span className="inline-flex items-center gap-1 font-medium">
                                                                    <MdAccessTime size={12} className="shrink-0" />
                                                                    {isCurrent
                                                                        ? `Started ${formatDate(item.startedAt)}`
                                                                        : formatDate(item.completedAt || item.promotion?.promotedAt)}
                                                                </span>
                                                                {durationDays != null && (
                                                                    <>
                                                                        <span className="text-gray-300">·</span>
                                                                        <span className="font-semibold text-gray-500">
                                                                            {durationDays}d
                                                                        </span>
                                                                    </>
                                                                )}
                                                                {item.averageMarks != null && (
                                                                    <>
                                                                        <span className="text-gray-300">·</span>
                                                                        <span className="inline-flex items-center gap-0.5 font-bold text-amber-700">
                                                                            <MdStar size={12} className="text-amber-500" />
                                                                            {item.averageMarks}/5
                                                                        </span>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <CircleProgress
                                                            pct={pct}
                                                            size={40}
                                                            stroke={3.5}
                                                            color={isCurrent ? "#F97316" : "#10b981"}
                                                        />
                                                    </div>

                                                    {/* Promoter Strip */}
                                                    <div className="mt-2.5 p-2 sm:p-2.5 rounded-xl bg-gray-50/80 border border-gray-200/70 flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                                            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-orange-50 border border-orange-200/80 flex items-center justify-center text-orange-600 shrink-0">
                                                                <MdPerson size={14} />
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-[8.5px] sm:text-[9px] font-extrabold uppercase tracking-wider text-gray-400 leading-none truncate">
                                                                    {isCurrent ? "Placed by" : "Promoted by"}
                                                                </p>
                                                                <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                                                                    <span className="text-[11px] sm:text-xs font-bold text-gray-900 truncate">
                                                                        {item.promotion?.promotedBy ||
                                                                            (isCurrent ? "Academic Department" : "Faculty")}
                                                                    </span>
                                                                    {item.promotion?.promotedByRole &&
                                                                        item.promotion.promotedByRole.trim().toLowerCase() !==
                                                                            (item.promotion?.promotedBy || "").trim().toLowerCase() &&
                                                                        item.promotion.promotedByRole.trim().toLowerCase() !==
                                                                            "faculty evaluator" && (
                                                                            <span className="hidden sm:inline-flex text-[10px] font-semibold text-gray-500 bg-white border border-gray-200/60 px-1.5 py-0.5 rounded-md shrink-0">
                                                                                {item.promotion.promotedByRole}
                                                                            </span>
                                                                        )}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {(item.promotion?.promotedAt || item.promotion?.isAuto) && (
                                                            <div className="flex items-center gap-1 shrink-0">
                                                                {item.promotion?.promotedAt && (
                                                                    <span className="text-[9.5px] sm:text-[10px] font-medium text-gray-500 inline-flex items-center gap-1 bg-white px-1.5 sm:px-2 py-0.5 rounded-md border border-gray-200/60 whitespace-nowrap">
                                                                        <MdOutlineCalendarToday size={10} className="shrink-0 text-gray-400" />
                                                                        <span className="sm:hidden">
                                                                            {formatDate(item.promotion.promotedAt)}
                                                                        </span>
                                                                        <span className="hidden sm:inline">
                                                                            {formatDateTime(item.promotion.promotedAt)}
                                                                        </span>
                                                                    </span>
                                                                )}
                                                                {item.promotion?.isAuto && (
                                                                    <span className="text-[9.5px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-orange-50 text-orange-700 border border-orange-200/60 whitespace-nowrap">
                                                                        Auto
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {item.promotion?.note &&
                                                        !/^[0-9a-fA-F]{24}$/.test(item.promotion.note.trim()) && (
                                                            <p className="text-xs text-gray-600 bg-amber-50/40 p-2 rounded-lg border border-amber-100/60 italic mt-2 break-words">
                                                                "{item.promotion.note}"
                                                            </p>
                                                        )}

                                                    {/* Subject Breakdown */}
                                                    <div className="mt-3 pt-3 border-t border-gray-100">
                                                        <div className="flex items-center justify-between gap-2 mb-2">
                                                            <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold text-gray-800">
                                                                <span className="w-5 h-5 rounded-md bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                                                                    <MdAssignment size={12} />
                                                                </span>
                                                                <span>Subjects</span>
                                                            </span>
                                                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-500 shrink-0">
                                                                {item.completedTasksCount || 0}/{item.totalTasks || 0} ({pct}%)
                                                            </span>
                                                        </div>

                                                        {item.subjectStats && item.subjectStats.length > 0 ? (
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                {item.subjectStats.map((subj, sIdx) => {
                                                                    const sPct =
                                                                        subj.completionPercentage ??
                                                                        (subj.totalTasks > 0
                                                                            ? Math.round((subj.completedTasks / subj.totalTasks) * 100)
                                                                            : 0);
                                                                    const isSubjDone =
                                                                        subj.completedTasks === subj.totalTasks &&
                                                                        subj.totalTasks > 0;
                                                                    return (
                                                                        <div
                                                                            key={sIdx}
                                                                            className="bg-white rounded-xl p-2.5 border border-gray-200/80 min-w-0"
                                                                        >
                                                                            <div className="flex items-center justify-between gap-1.5 mb-1.5">
                                                                                <p
                                                                                    className="text-[11px] sm:text-xs font-bold text-gray-800 truncate"
                                                                                    title={subj.subjectName}
                                                                                >
                                                                                    {subj.subjectName}
                                                                                </p>
                                                                                <span
                                                                                    className={`text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
                                                                                        isSubjDone
                                                                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                                                                                            : "bg-gray-100 text-gray-700 border border-gray-200/60"
                                                                                    }`}
                                                                                >
                                                                                    {subj.completedTasks}/{subj.totalTasks}
                                                                                </span>
                                                                            </div>

                                                                            <div className="w-full bg-gray-100 rounded-full h-1.5 mb-1.5 overflow-hidden">
                                                                                <div
                                                                                    className={`h-1.5 rounded-full transition-all duration-300 ${
                                                                                        isSubjDone ? "bg-emerald-500" : "bg-orange-500"
                                                                                    }`}
                                                                                    style={{ width: `${sPct}%` }}
                                                                                />
                                                                            </div>

                                                                            <div className="flex items-center justify-between text-[10px] text-gray-400">
                                                                                <span className="font-semibold text-gray-500">
                                                                                    {sPct}%
                                                                                </span>
                                                                                {subj.averageMarks != null && (
                                                                                    <span className="font-bold text-amber-700 inline-flex items-center gap-0.5 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">
                                                                                        <MdStar size={10} className="text-amber-500" />
                                                                                        {subj.averageMarks}/5
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        ) : (
                                                            <p className="text-[11px] text-gray-400 italic">
                                                                No subject tasks yet.
                                                            </p>
                                                        )}
                                                    </div>

                                                    {/* Topics Covered */}
                                                    <div className="mt-3 pt-3 border-t border-gray-100">
                                                        <div className="flex items-center justify-between gap-2 mb-2">
                                                            <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold text-gray-800">
                                                                <span className="w-5 h-5 rounded-md bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                                                                    <MdMenuBook size={12} />
                                                                </span>
                                                                <span>
                                                                    Topics ({item.totalTopicsCount || topics.length})
                                                                </span>
                                                            </span>
                                                            {topics.length > 6 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleCardTopics(cardKey)}
                                                                    className="text-[10px] sm:text-[11px] font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                                                                >
                                                                    <span>
                                                                        {isCardExpanded ? "Less" : `All (${topics.length})`}
                                                                    </span>
                                                                    <MdExpandMore
                                                                        size={14}
                                                                        className={`transition-transform duration-200 ${
                                                                            isCardExpanded ? "rotate-180" : ""
                                                                        }`}
                                                                    />
                                                                </button>
                                                            )}
                                                        </div>

                                                        {topics.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {(isCardExpanded ? topics : topics.slice(0, 6)).map(
                                                                    (topic, tIdx) => (
                                                                        <span
                                                                            key={tIdx}
                                                                            className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold text-gray-700 bg-white px-2 py-1 rounded-lg border border-gray-200/80 max-w-full break-words"
                                                                        >
                                                                            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                                                                            <span>{topic}</span>
                                                                        </span>
                                                                    )
                                                                )}
                                                                {!isCardExpanded && topics.length > 6 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => toggleCardTopics(cardKey)}
                                                                        className="inline-flex items-center text-[10px] font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 px-2 py-1 rounded-lg border border-orange-200/60 cursor-pointer transition-colors"
                                                                    >
                                                                        +{topics.length - 6} more
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <p className="text-[11px] text-gray-400 italic">
                                                                No topics recorded yet.
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* Progress Snapshots */}
                <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden min-w-0">
                    <div className="px-3.5 sm:px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                        <h3 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight truncate">
                            Snapshots
                        </h3>
                        <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 shrink-0">
                            {overallSnapshots.length}
                        </span>
                    </div>

                    <div className="p-3 sm:p-4 lg:max-h-[600px] lg:overflow-y-auto">
                        {overallSnapshots.length === 0 ? (
                            <EmptyState
                                icon={MdStar}
                                title="No snapshots yet"
                                subtitle="Task milestones will appear here."
                                compact
                            />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-2">
                                {overallSnapshots.slice(0, 20).map((snap, i) => {
                                    const pct =
                                        snap.totalTasks > 0
                                            ? Math.round((snap.completedTasks / snap.totalTasks) * 100)
                                            : 0;
                                    return (
                                        <div
                                            key={snap._id || i}
                                            className="flex items-center gap-2.5 p-2.5 bg-gray-50/80 rounded-xl border border-gray-100 hover:border-orange-200 transition-colors min-w-0"
                                        >
                                            <CircleProgress pct={pct} size={34} stroke={3} color="#F97316" />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-bold text-gray-800 truncate">
                                                    {getCleanName(snap.levelName, "Level")} –{" "}
                                                    {getCleanName(snap.subLevelName, "Sub Level")}
                                                </p>
                                                <p className="text-[10px] text-gray-400 mt-0.5 truncate">
                                                    {snap.subjectName ? `${snap.subjectName} · ` : ""}
                                                    {formatDate(snap.changedAt)}
                                                </p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="text-xs font-bold text-gray-700">
                                                    {snap.completedTasks}/{snap.totalTasks}
                                                </p>
                                                {snap.averageMarks > 0 && (
                                                    <div className="flex items-center justify-end gap-0.5 mt-0.5">
                                                        <MdStar size={10} className="text-amber-400" />
                                                        <span className="text-[10px] text-gray-500 font-semibold">
                                                            {snap.averageMarks}/5
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}
