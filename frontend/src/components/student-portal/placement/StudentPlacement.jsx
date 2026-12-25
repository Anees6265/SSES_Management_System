import { useState } from "react";
import {
    Briefcase, CheckCircle2, Building2, MapPin, Calendar,
    ExternalLink, Clock, Sparkles, Award, TrendingUp,
    FileText, Check, ChevronRight, AlertCircle, Star
} from "lucide-react";
import {
    useGetMyPlacementQuery,
    useGetMyStudentProfileQuery
} from "../../../redux/api/studentApi";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import { viewResume } from "../../../utils/resumeHelpers";

// ── Helpers ──────────────────────────────────────────────────────────────────
const formatDate = (d) => {
    if (!d) return "—";
    const date = new Date(d);
    return isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
};

const formatDateTime = (d) => {
    if (!d) return "—";
    const date = new Date(d);
    return isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const statusBadge = (s = "") => {
    const n = s.toLowerCase();
    if (["selected", "placed", "joined", "cleared", "passed"].includes(n)) {
        return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    }
    if (["scheduled", "ongoing", "rescheduled", "in progress"].includes(n)) {
        return "bg-orange-50 text-orange-700 border-orange-200/80";
    }
    if (["rejectedbycompany", "rejectedbystudent", "rejected", "failed"].includes(n)) {
        return "bg-rose-50 text-rose-700 border-rose-200/80";
    }
    return "bg-gray-100 text-gray-700 border-gray-200";
};

const STEPS = [
    { label: "Not Ready", desc: "Profile building & syllabus foundations" },
    { label: "In Progress", desc: "Mock interviews, coding tasks & assessments" },
    { label: "Ready", desc: "Resume verified & eligible for campus drives" },
    { label: "Ready for Interview", desc: "Active candidate in ongoing company drives" }
];

export default function StudentPlacement() {
    const [mobileTab, setMobileTab] = useState("overview"); // "overview" | "readiness" | "interviews" | "company"

    const { data: placementRes, isLoading: placementLoading } = useGetMyPlacementQuery();
    const { data: profileRes, isLoading: profileLoading } = useGetMyStudentProfileQuery();

    const placement = placementRes?.data || profileRes?.data?.placement || {};
    const placedInfo = placement.placedInfo || {};
    const interviews = placement.PlacementinterviewRecord || [];
    const readiness = placement.readinessStatus || "Not Ready";
    const isPlaced = !!placedInfo.companyName;

    const currentIdx = STEPS.findIndex(s => s.label.toLowerCase() === readiness.toLowerCase());
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const progressPercent = Math.round(((safeIdx + 1) / STEPS.length) * 100);

    const isLoading = placementLoading || profileLoading;

    if (isLoading) {
        return <Loader page />;
    }

    return (
        <div className="space-y-3 sm:space-y-5 pb-6 sm:pb-10">

            {/* ── Compact Header Card ── */}
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
                <div className="px-3.5 py-3 sm:p-5">
                    
                    {/* Top Row: Title + Resume Button side-by-side */}
                    <div className="flex items-center justify-between gap-2.5 sm:gap-4">
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                <h2 className="text-base sm:text-lg font-black text-gray-900 truncate">
                                    Placement<span className="hidden sm:inline"> & Careers</span>
                                </h2>
                                <span className={`text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${
                                    isPlaced ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-orange-50 text-orange-600 border-orange-100"
                                }`}>
                                    {isPlaced ? "Placed" : readiness}
                                </span>
                            </div>
                            <p className="text-[11px] sm:text-xs text-gray-400 mt-0.5 truncate tabular-nums">
                                {interviews.length} {interviews.length === 1 ? "interview" : "interviews"} · {isPlaced ? placedInfo.companyName : "Campus preparation"}
                            </p>
                        </div>

                        {/* Top Right Action: Resume / Placed Tag */}
                        <div className="flex items-center gap-2 shrink-0">
                            {placement.resumeURL && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const sName = profileRes?.data?.fullName || `${profileRes?.data?.firstName || ""} ${profileRes?.data?.lastName || ""}`.trim() || "My";
                                        viewResume(placement.resumeURL, sName);
                                    }}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-gray-700 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 active:scale-95 border border-gray-200 hover:border-orange-200 rounded-xl transition-all shadow-2xs cursor-pointer whitespace-nowrap"
                                >
                                    <FileText size={13} className="text-orange-500 shrink-0" />
                                    <span><span className="hidden sm:inline">My </span>Resume</span>
                                    <ExternalLink size={11} className="text-gray-400 hidden sm:inline shrink-0" />
                                </button>
                            )}

                            {isPlaced && (
                                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shadow-2xs whitespace-nowrap">
                                    <Sparkles size={13} className="text-emerald-500 shrink-0" />
                                    <span>Placed Candidate</span>
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Stat Pills & Progress Bar (Single tight row on mobile) */}
                    <div className="mt-2.5 sm:mt-3.5 pt-2.5 sm:pt-3 border-t border-gray-100/80">
                        <div className="grid grid-cols-3 sm:flex sm:items-center sm:flex-wrap gap-1.5 sm:gap-2.5">
                            
                            {/* Stage Number Pill */}
                            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-100 min-w-0">
                                <TrendingUp size={13} className="hidden sm:block text-amber-500 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-black sm:font-bold text-amber-700 truncate tabular-nums">
                                    <span className="sm:hidden">{safeIdx + 1}/{STEPS.length}</span>
                                    <span className="hidden sm:inline">Stage {safeIdx + 1} of {STEPS.length}</span>
                                </span>
                                <span className="sm:hidden text-[9px] font-bold text-amber-600 uppercase leading-none">Stage</span>
                            </div>

                            {/* Interviews Pill */}
                            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-gray-100/80 border border-gray-200 min-w-0">
                                <Building2 size={13} className="hidden sm:block text-gray-600 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-black sm:font-bold text-gray-700 truncate tabular-nums">
                                    {interviews.length}<span className="hidden sm:inline"> Interviews</span>
                                </span>
                                <span className="sm:hidden text-[9px] font-bold text-gray-600 uppercase leading-none">Drives</span>
                            </div>

                            {/* Readiness Pill (Desktop extra) */}
                            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100">
                                <div className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                                <span className="text-xs font-bold text-orange-700 truncate">{readiness}</span>
                            </div>

                            {/* Status Result Pill */}
                            <div className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl border min-w-0 ${
                                isPlaced ? "bg-emerald-50/80 border-emerald-100 text-emerald-700" : "bg-orange-50/80 border-orange-100 text-orange-700"
                            }`}>
                                <Award size={13} className="hidden sm:block shrink-0" />
                                <span className="text-[11px] sm:text-xs font-black sm:font-bold truncate">
                                    <span className="sm:hidden">{progressPercent}%</span>
                                    <span className="hidden sm:inline">{isPlaced ? "Placed in Drive" : "Actively Preparing"}</span>
                                </span>
                                <span className={`sm:hidden text-[9px] font-bold uppercase leading-none ${isPlaced ? "text-emerald-600" : "text-orange-600"}`}>
                                    {isPlaced ? "Placed" : "Ready"}
                                </span>
                            </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
                            <div 
                                className="h-1.5 rounded-full bg-gradient-to-r from-orange-400 to-orange-500 transition-all duration-500" 
                                style={{ width: `${progressPercent}%` }} 
                            />
                        </div>
                    </div>

                </div>
            </div>

            {/* ── Mobile Status Tabs (`md:hidden`) ── */}
            <div className={`md:hidden bg-gray-100/90 p-1 rounded-xl grid ${isPlaced ? "grid-cols-4" : "grid-cols-3"} gap-1 text-[11px] font-bold`}>
                <button
                    type="button"
                    onClick={() => setMobileTab("overview")}
                    className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                        mobileTab === "overview" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span>Overview</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab("readiness")}
                    className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                        mobileTab === "readiness" ? "bg-white text-orange-700 shadow-xs" : "text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span>Journey</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 tabular-nums leading-none">
                        {safeIdx + 1}/4
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab("interviews")}
                    className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                        mobileTab === "interviews" ? "bg-white text-orange-700 shadow-xs" : "text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span>Drives</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 tabular-nums leading-none">
                        {interviews.length}
                    </span>
                </button>
                {isPlaced && (
                    <button
                        type="button"
                        onClick={() => setMobileTab("company")}
                        className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                            mobileTab === "company" ? "bg-white text-emerald-700 shadow-xs" : "text-gray-500 hover:text-gray-700"
                        }`}
                    >
                        <span>Offer</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 leading-none">
                            ✓
                        </span>
                    </button>
                )}
            </div>

            {/* ── Mobile Views Area (`md:hidden`) ── */}
            <div className="md:hidden space-y-3.5">
                
                {/* 1. Mobile Overview Tab */}
                {mobileTab === "overview" && (
                    <div className="space-y-3.5">
                        
                        {/* Placed Highlight Banner (if placed) */}
                        {isPlaced && (
                            <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl p-4 text-white shadow-md shadow-emerald-500/15">
                                <div className="flex items-center gap-2 text-emerald-100 text-[11px] font-bold uppercase tracking-wider mb-1">
                                    <Sparkles size={14} className="text-yellow-300" />
                                    <span>Congratulations! Placed</span>
                                </div>
                                <h3 className="text-base font-black tracking-tight">{placedInfo.companyName}</h3>
                                <p className="text-xs text-emerald-100 mt-0.5 font-medium">
                                    {placedInfo.jobProfile} · {placedInfo.jobType || "Full-Time"}
                                </p>
                                
                                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2 mt-3 pt-3 border-t border-emerald-400/40 text-[11px]">
                                    {placedInfo.location && (
                                        <div className="flex items-center gap-1 text-emerald-50 min-w-0">
                                            <MapPin size={12} className="shrink-0" />
                                            <span className="truncate">{placedInfo.location}</span>
                                        </div>
                                    )}
                                    {placedInfo.joiningDate && (
                                        <div className="flex items-center gap-1 text-emerald-50 min-w-0">
                                            <Calendar size={12} className="shrink-0" />
                                            <span className="truncate">Joining: {formatDate(placedInfo.joiningDate)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Current Stage Highlight Card */}
                        <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 shadow-xs">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Placement Stage</span>
                                <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold whitespace-nowrap shrink-0 tabular-nums">
                                    Stage {safeIdx + 1} of 4
                                </span>
                            </div>
                            <h4 className="text-sm font-bold text-gray-900">{STEPS[safeIdx].label}</h4>
                            <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{STEPS[safeIdx].desc}</p>
                            
                            <button
                                type="button"
                                onClick={() => setMobileTab("readiness")}
                                className="mt-3 w-full min-h-[38px] py-2 bg-orange-50 hover:bg-orange-100 active:scale-[0.98] text-orange-600 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                            >
                                <span>View Full Journey</span>
                                <ChevronRight size={14} />
                            </button>
                        </div>

                        {/* Recent Interviews Snippet */}
                        <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 shadow-xs space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-gray-800 truncate">Campus Drives & Interviews</span>
                                <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 tabular-nums">
                                    {interviews.length} Total
                                </span>
                            </div>

                            {interviews.length === 0 ? (
                                <EmptyState
                                    icon={Building2}
                                    title="No interview records yet"
                                    subtitle="Campus drives and interview updates will appear here."
                                    compact
                                />
                            ) : (
                                <div className="space-y-2">
                                    {interviews.slice(0, 2).map((rec, i) => (
                                        <div key={rec._id || i} className="p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs">
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="font-bold text-gray-900 truncate min-w-0">{rec.jobProfile || "Drive"}</span>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${statusBadge(rec.status)}`}>
                                                    {rec.status}
                                                </span>
                                            </div>
                                            <span className="text-[11px] text-gray-400 block">{formatDate(rec.scheduleDate)}</span>
                                        </div>
                                    ))}
                                    {interviews.length > 2 && (
                                        <button
                                            type="button"
                                            onClick={() => setMobileTab("interviews")}
                                            className="w-full text-center py-2 text-xs font-bold text-orange-600 hover:bg-orange-50 rounded-lg transition cursor-pointer"
                                        >
                                            View all {interviews.length} interviews →
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                    </div>
                )}

                {/* 2. Mobile Readiness Journey Tab */}
                {mobileTab === "readiness" && (
                    <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 shadow-xs">
                        <div className="flex items-center justify-between gap-2 mb-3.5 pb-2.5 border-b border-gray-100">
                            <div className="min-w-0">
                                <h3 className="text-xs font-bold text-gray-800 truncate">Placement Roadmap</h3>
                                <p className="text-[10px] text-gray-400 mt-0.5">Step-by-step readiness milestones</p>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 whitespace-nowrap shrink-0 tabular-nums">
                                {progressPercent}% Done
                            </span>
                        </div>

                        <div className="relative space-y-3">
                            {/* Vertical connector line */}
                            <div className="absolute left-[12px] top-3 bottom-3 w-0.5 bg-gray-200 -translate-x-1/2 pointer-events-none" />

                            {STEPS.map((step, i) => {
                                const isDone = i < safeIdx;
                                const isActive = i === safeIdx;
                                return (
                                    <div key={step.label} className="relative z-10 flex items-start gap-3">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2 shrink-0 mt-0.5 transition-all ${
                                            isDone ? "bg-emerald-500 border-emerald-500 text-white shadow-2xs" :
                                            isActive ? "bg-orange-500 border-orange-500 text-white shadow-xs ring-4 ring-orange-100" :
                                            "bg-white border-gray-300 text-gray-400"
                                        }`}>
                                            {isDone ? <Check size={12} /> : i + 1}
                                        </div>
                                        <div className={`flex-1 min-w-0 p-3 rounded-xl border transition-all ${
                                            isActive ? "bg-orange-50/70 border-orange-200" :
                                            isDone ? "bg-emerald-50/40 border-emerald-100" :
                                            "bg-gray-50/50 border-gray-100"
                                        }`}>
                                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                                <h4 className={`text-xs font-bold leading-snug ${
                                                    isActive ? "text-orange-700" : isDone ? "text-emerald-800" : "text-gray-500"
                                                }`}>
                                                    {step.label}
                                                </h4>
                                                {isActive && (
                                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-700 whitespace-nowrap shrink-0">
                                                        Current
                                                    </span>
                                                )}
                                                {isDone && (
                                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 whitespace-nowrap shrink-0">
                                                        Cleared
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-gray-500 mt-1 leading-snug">{step.desc}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* 3. Mobile Interviews Tab */}
                {mobileTab === "interviews" && (
                    <div className="space-y-3">
                        {interviews.length === 0 ? (
                            <EmptyState
                                icon={Building2}
                                title="No Interview Drives Scheduled Yet"
                                subtitle="Upcoming interview dates and drive evaluation rounds will show here."
                                compact
                            />
                        ) : (
                            interviews.map((rec, i) => (
                                <div
                                    key={rec._id || i}
                                    className="bg-white rounded-xl border border-gray-200/80 p-3.5 shadow-xs space-y-2.5"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                            <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                                                <Building2 size={16} />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <h4 className="text-xs font-bold text-gray-900 leading-snug break-words">{rec.jobProfile || "Drive"}</h4>
                                                <div className="flex items-center gap-1 flex-wrap text-[10px] text-gray-400 mt-0.5">
                                                    <span>{formatDate(rec.scheduleDate)}</span>
                                                    {rec.rescheduleDate && (
                                                        <span className="text-orange-500">· Rescheduled {formatDate(rec.rescheduleDate)}</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${statusBadge(rec.status)}`}>
                                            {rec.status}
                                        </span>
                                    </div>

                                    {/* Rounds Sublist */}
                                    {rec.rounds?.length > 0 && (
                                        <div className="pt-2 border-t border-gray-100 space-y-1.5">
                                            {rec.rounds.map((round, rIdx) => (
                                                <div key={rIdx} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-gray-50 text-[11px]">
                                                    <div className="min-w-0 flex-1">
                                                        <span className="font-bold text-gray-800 block break-words">{round.roundName}</span>
                                                        <span className="text-[10px] text-gray-400 block">
                                                            {round.date ? `${formatDate(round.date)} · ` : ""}{round.mode}
                                                        </span>
                                                    </div>
                                                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${statusBadge(round.result)}`}>
                                                        {round.result}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* 4. Mobile Company Offer Tab */}
                {mobileTab === "company" && isPlaced && (
                    <div className="bg-white rounded-2xl border border-emerald-100 p-3.5 shadow-xs space-y-3">
                        <div className="flex items-center gap-2 text-emerald-600 pb-2 border-b border-gray-100">
                            <Sparkles size={16} className="shrink-0" />
                            <span className="text-xs font-bold uppercase tracking-wider">Placement Offer Details</span>
                        </div>

                        <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 text-xs space-y-2.5 break-words">
                            <div>
                                <span className="text-[10px] text-gray-400 block uppercase font-bold">Company</span>
                                <span className="font-black text-emerald-950 text-sm">{placedInfo.companyName}</span>
                            </div>
                            <div>
                                <span className="text-[10px] text-gray-400 block uppercase font-bold">Role & Profile</span>
                                <span className="font-bold text-gray-800">{placedInfo.jobProfile} ({placedInfo.jobType || "Full Time"})</span>
                            </div>
                            {placedInfo.location && (
                                <div>
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold">Work Location</span>
                                    <span className="font-medium text-gray-700">{placedInfo.location}</span>
                                </div>
                            )}
                            {placedInfo.joiningDate && (
                                <div>
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold">Joining Date</span>
                                    <span className="font-medium text-gray-700">{formatDate(placedInfo.joiningDate)}</span>
                                </div>
                            )}
                            {placedInfo.placedDate && (
                                <div>
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold">Date of Offer</span>
                                    <span className="font-medium text-gray-700">{formatDate(placedInfo.placedDate)}</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

            </div>

            {/* ── Desktop Two-Column View (`hidden md:grid md:grid-cols-2 gap-5`) ── */}
            <div className="hidden md:grid md:grid-cols-2 gap-5 items-stretch">
                
                {/* Left Column: Readiness Roadmap & Placed Info */}
                <div className="space-y-5 flex flex-col h-full">
                    
                    {/* Readiness Journey Card */}
                    <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col flex-1">
                        <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-orange-50/20 shrink-0">
                            <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                                <div>
                                    <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider">Placement Readiness</h3>
                                    <p className="text-[11px] text-gray-400">Preparation milestones and interview eligibility</p>
                                </div>
                            </div>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                                Stage {safeIdx + 1} of {STEPS.length}
                            </span>
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-center">
                            <div className="relative space-y-4 my-auto">
                                {/* Vertical line */}
                                <div className="absolute left-[14px] top-3 bottom-3 w-0.5 bg-gray-200 -translate-x-1/2 pointer-events-none" />

                                {STEPS.map((step, i) => {
                                    const isDone = i < safeIdx;
                                    const isActive = i === safeIdx;
                                    return (
                                        <div key={step.label} className="relative z-10 flex items-start gap-3.5">
                                            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border-2 shrink-0 mt-0.5 transition-all ${
                                                isDone ? "bg-emerald-500 border-emerald-500 text-white shadow-2xs" :
                                                isActive ? "bg-orange-500 border-orange-500 text-white shadow-xs ring-4 ring-orange-100" :
                                                "bg-white border-gray-300 text-gray-400"
                                            }`}>
                                                {isDone ? <Check size={14} /> : i + 1}
                                            </div>
                                            <div className={`flex-1 p-3.5 rounded-xl border transition-all ${
                                                isActive ? "bg-orange-50/70 border-orange-200 shadow-2xs" :
                                                isDone ? "bg-emerald-50/40 border-emerald-100" :
                                                "bg-gray-50/50 border-gray-100"
                                            }`}>
                                                <div className="flex items-center justify-between">
                                                    <h4 className={`text-xs font-bold ${
                                                        isActive ? "text-orange-700" : isDone ? "text-emerald-800" : "text-gray-500"
                                                    }`}>
                                                        {step.label}
                                                    </h4>
                                                    {isActive && (
                                                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 whitespace-nowrap shrink-0">
                                                            Current Stage
                                                        </span>
                                                    )}
                                                    {isDone && (
                                                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 whitespace-nowrap shrink-0">
                                                            Cleared
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-gray-500 mt-1 leading-snug">{step.desc}</p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Placed Card (if placed) */}
                    {isPlaced && (
                        <div className="bg-white border border-emerald-100 rounded-2xl shadow-xs overflow-hidden">
                            <div className="h-1 bg-gradient-to-r from-emerald-400 to-emerald-500" />
                            <div className="p-5">
                                <div className="flex items-center gap-3 mb-3.5">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                        <Briefcase size={20} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-xs font-black text-emerald-900">{placedInfo.companyName}</span>
                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-100 text-emerald-700">
                                                PLACED
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-500">{placedInfo.jobProfile} · {placedInfo.jobType || "Full-Time"}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-gray-100 text-xs">
                                    {placedInfo.location && (
                                        <div className="flex items-center gap-1.5 text-gray-600">
                                            <MapPin size={13} className="text-gray-400 shrink-0" />
                                            <span className="truncate">{placedInfo.location}</span>
                                        </div>
                                    )}
                                    {placedInfo.joiningDate && (
                                        <div className="flex items-center gap-1.5 text-gray-600">
                                            <Calendar size={13} className="text-gray-400 shrink-0" />
                                            <span>Joining: {formatDate(placedInfo.joiningDate)}</span>
                                        </div>
                                    )}
                                    {placedInfo.placedDate && (
                                        <div className="flex items-center gap-1.5 text-gray-600">
                                            <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                                            <span>Offer: {formatDate(placedInfo.placedDate)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                </div>

                {/* Right Column: Campus Drives & Interview History */}
                <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col h-full min-h-[380px]">
                    <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-orange-50/20 shrink-0">
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                            <div>
                                <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider">Interview Drives</h3>
                                <p className="text-[11px] text-gray-400">Scheduled campus visits, rounds & results</p>
                            </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                            {interviews.length}
                        </span>
                    </div>

                    <div className={`p-4 flex-1 flex flex-col ${interviews.length === 0 ? "justify-center" : ""}`}>
                        {interviews.length === 0 ? (
                            <EmptyState
                                icon={Building2}
                                title="No Interview History Yet"
                                subtitle="As company drives are scheduled for your department, interview schedules and feedback rounds will appear here."
                                compact
                            />
                        ) : (
                            <div className="space-y-3 flex-1 overflow-y-auto pr-1">
                                {interviews.map((rec, i) => (
                                    <div
                                        key={rec._id || i}
                                        className="bg-white rounded-xl border border-gray-200/70 p-3.5 shadow-xs hover:border-orange-200 transition-all duration-150 space-y-2.5"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-start gap-2.5">
                                                <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                                                    <Building2 size={16} />
                                                </div>
                                                <div>
                                                    <h4 className="text-xs font-bold text-gray-900">{rec.jobProfile || "Company Drive"}</h4>
                                                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mt-0.5">
                                                        <Clock size={11} />
                                                        <span>{formatDate(rec.scheduleDate)}</span>
                                                        {rec.rescheduleDate && (
                                                            <span className="text-orange-500">· Rescheduled {formatDate(rec.rescheduleDate)}</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${statusBadge(rec.status)}`}>
                                                {rec.status}
                                            </span>
                                        </div>

                                        {/* Rounds */}
                                        {rec.rounds?.length > 0 && (
                                            <div className="pt-2 border-t border-gray-100 space-y-1.5">
                                                {rec.rounds.map((round, rIdx) => (
                                                    <div key={rIdx} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-gray-50 text-xs">
                                                        <div className="min-w-0">
                                                            <span className="font-bold text-gray-700 block truncate">{round.roundName}</span>
                                                            <span className="text-[10px] text-gray-400 block">{formatDate(round.date)} · {round.mode}</span>
                                                        </div>
                                                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${statusBadge(round.result)}`}>
                                                            {round.result}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

            </div>

        </div>
    );
}
