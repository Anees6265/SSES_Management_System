import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-toastify";
import {
    ShieldCheck, Clock, CheckCircle2, AlertCircle, Calendar,
    Plus, FileText, LayoutGrid, ListFilter,
    X, UploadCloud, Trash2,
    Eye, Printer, ChevronRight,
    Check, RefreshCw, Star,
    Users, ChevronDown, Search, Pencil
} from "lucide-react";
import {
    useGetMyPermissionsQuery,
    useApplyMyPermissionMutation,
    useUpdateMyPermissionMutation,
    useGetFacultiesQuery,
    useGetMyStudentProfileQuery
} from "../../../redux/api/studentApi";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import { usePersistentState } from "../../../hooks/usePersistentFilters";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";

const SORT_OPTIONS = [
    { value: "newest", label: "Newest First" },
    { value: "oldest", label: "Oldest First" },
    { value: "duration", label: "Longest Duration" },
];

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

const toDateInputValue = (d) => {
    if (!d) return "";
    const date = new Date(d);
    return isNaN(date.getTime()) ? "" : date.toISOString().split("T")[0];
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

const calculateDays = (from, to) => {
    if (!from || !to) return 0;
    const start = new Date(from);
    const end = new Date(to);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
    const diffTime = end.getTime() - start.getTime();
    if (diffTime < 0) return 0;
    return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
};

const getAssignedFaculties = (item) => {
    if (!item) return [];
    if (Array.isArray(item.assignedFacultyIds) && item.assignedFacultyIds.length > 0) {
        return item.assignedFacultyIds.filter(Boolean);
    }
    if (item.assignedFacultyId) {
        return [item.assignedFacultyId];
    }
    return [];
};

const getRelativeTime = (d) => {
    if (!d) return "";
    const date = new Date(d);
    if (isNaN(date.getTime())) return "";
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 30) return `${diffDays}d ago`;
    return formatDate(d);
};

const REASON_PRESETS = [
    { label: "Sick / Medical", text: "Medical leave due to health issues and doctor consultation." },
    { label: "Family Function", text: "Attending important family ceremony / wedding function." },
    { label: "Personal Work", text: "Urgent domestic / personal commitment at hometown." },
    { label: "Exam / Competition", text: "Participating in academic competition / competitive exam." },
    { label: "Campus Drive", text: "Attending off-campus interview / recruitment round." },
    { label: "Hometown Visit", text: "Traveling home for official documentation / family visit." },
];

const STATUS_COLS = [
    {
        key: "pending",
        label: "Pending",
        fullLabel: "Pending Review",
        dot: "bg-amber-400",
        colBg: "bg-amber-50/30",
        border: "border-amber-200/80",
        badge: "bg-amber-100 text-amber-700",
        emptyIcon: "text-amber-300",
        icon: Clock,
    },
    {
        key: "approved",
        label: "Approved",
        fullLabel: "Approved",
        dot: "bg-emerald-400",
        colBg: "bg-emerald-50/30",
        border: "border-emerald-200/80",
        badge: "bg-emerald-100 text-emerald-700",
        emptyIcon: "text-emerald-300",
        icon: CheckCircle2,
    },
    {
        key: "rejected",
        label: "Rejected",
        fullLabel: "Rejected",
        dot: "bg-rose-400",
        colBg: "bg-rose-50/30",
        border: "border-rose-200/80",
        badge: "bg-rose-100 text-rose-700",
        emptyIcon: "text-rose-300",
        icon: AlertCircle,
    },
];

// ── Gate Pass / Official Slip Modal ──────────────────────────────────────────
const GatePassModal = ({ item, student, onClose }) => {
    const days = calculateDays(item.fromDate, item.toDate);
    const passNumber = `SSES-GP-${(item._id || "000000").slice(-6).toUpperCase()}`;

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [onClose]);

    const handlePrint = () => {
        window.print();
    };

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden border border-gray-100"
                style={{ maxHeight: "85dvh" }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Leave Gate Pass"
            >
                
                {/* Modal Header */}
                <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-3.5 border-b border-gray-100 bg-gray-50/70 shrink-0">
                    <div className="flex items-center gap-2 text-emerald-600">
                        <ShieldCheck size={18} />
                        <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">Leave Gate Pass</span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close gate pass"
                        className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                    >
                        <X size={17} />
                    </button>
                </div>

                {/* Printable Slip Area */}
                <div id="gate-pass-printable-card" className="p-4 sm:p-7 space-y-4 sm:space-y-5 overflow-y-auto flex-1 overscroll-contain">
                    {/* College Banner */}
                    <div className="text-center pb-4 border-b-2 border-dashed border-gray-200">
                        <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-orange-500 text-white font-black text-base shadow-sm shadow-orange-500/20 mb-1.5">
                            SS
                        </div>
                        <h2 className="text-xs sm:text-sm font-black text-gray-900 tracking-tight leading-snug">
                            SANT SINGAJI INSTITUTE OF SCIENCE & MANAGEMENT
                        </h2>
                        <p className="text-[10px] font-semibold text-gray-500 tracking-wide uppercase mt-0.5">
                            Student Leave & Gate Clearance Pass
                        </p>
                        <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                            <CheckCircle2 size={12} />
                            <span>APPROVED & VERIFIED</span>
                        </div>
                    </div>

                    {/* Pass Details Grid */}
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 bg-gray-50/80 p-3 sm:p-3.5 rounded-xl sm:rounded-2xl border border-gray-100 text-xs">
                        <div>
                            <span className="text-[9px] sm:text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Pass Number</span>
                            <span className="font-mono font-bold text-gray-800 text-[11px] sm:text-xs">{passNumber}</span>
                        </div>
                        <div>
                            <span className="text-[9px] sm:text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Student Name</span>
                            <span className="font-bold text-gray-900 truncate block text-[11px] sm:text-xs">{student?.name || "Student"}</span>
                        </div>
                        <div>
                            <span className="text-[9px] sm:text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Session</span>
                            <span className="font-bold text-gray-800 truncate block text-[11px] sm:text-xs">{student?.sessionName || "Active Session"}</span>
                        </div>
                        <div>
                            <span className="text-[9px] sm:text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Course / Dept</span>
                            <span className="font-medium text-gray-800 truncate block text-[11px] sm:text-xs">{student?.course || student?.department || "Academic"}</span>
                        </div>
                    </div>

                    {/* Leave Period */}
                    <div className="border border-gray-200 rounded-xl sm:rounded-2xl p-3 sm:p-3.5 space-y-2 bg-gradient-to-br from-white to-gray-50/50">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] sm:text-xs font-bold text-gray-600 uppercase tracking-wider">Leave Duration</span>
                            <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-700 text-[11px] font-bold">
                                {days} {days === 1 ? "Day" : "Days"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100">
                            <div>
                                <span className="text-[9px] text-gray-400 block font-semibold">FROM DATE</span>
                                <span className="font-bold text-gray-900 text-[11px] sm:text-xs">{formatDate(item.fromDate)}</span>
                            </div>
                            <div className="text-gray-300 font-light">→</div>
                            <div className="text-right">
                                <span className="text-[9px] text-gray-400 block font-semibold">TO DATE</span>
                                <span className="font-bold text-gray-900 text-[11px] sm:text-xs">{formatDate(item.toDate)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Reason */}
                    <div className="space-y-1 text-xs">
                        <span className="text-[9px] sm:text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Purpose / Reason</span>
                        <p className="p-2.5 sm:p-3 rounded-xl bg-gray-50 border border-gray-100 text-gray-700 text-xs font-medium leading-relaxed">
                            {item.reason}
                        </p>
                    </div>

                    {/* Approver info */}
                    <div className="pt-1.5 border-t border-gray-100 flex items-start justify-between gap-3 text-[11px] text-gray-500">
                        {(() => {
                            const assignedFaculties = getAssignedFaculties(item);
                            return (
                                <div className="min-w-0 flex-1">
                                    <span className="text-[9px] text-gray-400 block font-semibold">
                                        {assignedFaculties.length > 1 ? "RECOMMENDED BY (FACULTIES)" : "RECOMMENDED BY"}
                                    </span>
                                    <span className="font-bold text-gray-700 text-[11px] break-words">
                                        {assignedFaculties.map(f => f?.name).filter(Boolean).join(", ") || "Assigned Faculty"}
                                    </span>
                                </div>
                            );
                        })()}
                        <div className="text-right shrink-0">
                            <span className="text-[9px] text-gray-400 block font-semibold">APPROVED BY</span>
                            <span className="font-bold text-emerald-600 text-[11px]">
                                {item.approvedBy || "Institution Head"}
                            </span>
                        </div>
                    </div>

                    {item.remark && (
                        <div className="p-2 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 text-[11px] break-words">
                            <span className="font-bold">Note:</span> {item.remark}
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="flex items-center gap-2.5 px-4 sm:px-6 py-3 bg-gray-50 border-t border-gray-100 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 min-h-[40px] py-2 text-xs font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                        Close
                    </button>
                    <button
                        type="button"
                        onClick={handlePrint}
                        className="flex-1 min-h-[40px] py-2 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 rounded-xl hover:from-orange-600 hover:to-amber-600 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                    >
                        <Printer size={14} />
                        Print / Download
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// ── Detailed Application Modal ────────────────────────────────────────────────
const PermissionDetailModal = ({ item, student, onClose, onOpenGatePass, onEdit }) => {
    const colCfg = STATUS_COLS.find(c => c.key === item.status) || STATUS_COLS[0];
    const StatusIcon = colCfg.icon;
    const days = calculateDays(item.fromDate, item.toDate);
    const passNumber = `PERM-${(item._id || "000000").slice(-6).toUpperCase()}`;

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [onClose]);

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden border border-gray-100"
                style={{ maxHeight: "85dvh" }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Leave Request Details"
            >
                
                {/* Header */}
                <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-3.5 border-b border-gray-100 bg-gray-50/70 shrink-0">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-mono font-bold text-gray-500">{passNumber}</span>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${colCfg.badge}`}>
                                <StatusIcon size={11} />
                                {colCfg.fullLabel}
                            </span>
                        </div>
                        <h3 className="text-xs sm:text-sm font-bold text-gray-900 mt-0.5">Leave Request Details</h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close leave details"
                        className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                    >
                        <X size={17} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
                    
                    {/* Stepper Progress */}
                    <div className="bg-gray-50/80 rounded-xl sm:rounded-2xl p-3 sm:p-3.5 border border-gray-100">
                        <div className="relative flex items-center justify-between px-2">
                            <div className="absolute top-1/2 left-6 right-6 -translate-y-1/2 h-0.5 bg-gray-200 -z-0" />
                            
                            {/* Step 1 */}
                            <div className="relative z-10 flex flex-col items-center text-center">
                                <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                                    <Check size={12} />
                                </div>
                                <span className="text-[10px] font-bold text-gray-800 mt-1">Submitted</span>
                                <span className="text-[8px] text-gray-400">{formatDate(item.uploadDate)}</span>
                            </div>

                            {/* Step 2 */}
                            {(() => {
                                const assignedFaculties = getAssignedFaculties(item);
                                return (
                                    <div className="relative z-10 flex flex-col items-center text-center">
                                        <div className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                                            item.status === "pending" 
                                                ? "bg-amber-500 text-white animate-pulse"
                                                : "bg-emerald-500 text-white"
                                        }`}>
                                            {item.status === "pending" ? <Clock size={12} /> : <Check size={12} />}
                                        </div>
                                        <span className="text-[10px] font-bold text-gray-800 mt-1">Faculty</span>
                                        <span className="text-[8px] text-gray-400 max-w-[85px] truncate" title={assignedFaculties.map(f => f?.name).join(", ")}>
                                            {assignedFaculties.length > 1
                                                ? `${assignedFaculties[0]?.name || "Faculty"} +${assignedFaculties.length - 1}`
                                                : (assignedFaculties[0]?.name || "Assigned")}
                                        </span>
                                    </div>
                                );
                            })()}

                            {/* Step 3 */}
                            <div className="relative z-10 flex flex-col items-center text-center">
                                <div className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                                    item.status === "approved"
                                        ? "bg-emerald-500 text-white"
                                        : item.status === "rejected"
                                        ? "bg-rose-500 text-white"
                                        : "bg-gray-200 text-gray-400"
                                }`}>
                                    {item.status === "approved" ? (
                                        <CheckCircle2 size={12} />
                                    ) : item.status === "rejected" ? (
                                        <AlertCircle size={12} />
                                    ) : (
                                        <Clock size={12} />
                                    )}
                                </div>
                                <span className="text-[10px] font-bold text-gray-800 mt-1">
                                    {item.status === "approved" ? "Approved" : item.status === "rejected" ? "Rejected" : "Decision"}
                                </span>
                                <span className="text-[8px] text-gray-400">
                                    {item.approvedAt ? formatDate(item.approvedAt) : (item.status === "pending" ? "Awaiting" : "—")}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Duration Banner */}
                    <div className="flex items-center justify-between p-3 sm:p-3.5 rounded-xl bg-orange-50/60 border border-orange-200/70">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                                <Calendar size={16} />
                            </div>
                            <div>
                                <span className="text-[9px] font-bold text-orange-600 uppercase tracking-wider block">Duration</span>
                                <span className="text-xs font-bold text-gray-900">
                                    {formatDate(item.fromDate)} → {formatDate(item.toDate)}
                                </span>
                            </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-orange-700 text-xs font-black shadow-2xs">
                            {days} {days === 1 ? "Day" : "Days"}
                        </span>
                    </div>

                    {/* Reason */}
                    <div>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                            Reason for Leave
                        </span>
                        <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs font-medium text-gray-800 leading-relaxed">
                            {item.reason}
                        </div>
                    </div>

                    {/* Assigned Faculty */}
                    {(() => {
                        const assignedFaculties = getAssignedFaculties(item);
                        return (
                            <div>
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                                    Assigned {assignedFaculties.length > 1 ? `Faculties (${assignedFaculties.length})` : "Faculty"}
                                </span>
                                {assignedFaculties.length === 0 ? (
                                    <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-100 text-xs text-gray-500">
                                        No faculty assigned
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        {assignedFaculties.map((fac, idx) => (
                                            <div key={fac?._id || idx} className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                                                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
                                                    {(fac?.name || "F")[0].toUpperCase()}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-bold text-gray-900 truncate">
                                                        {fac?.name || "Assigned Faculty"}
                                                    </p>
                                                    <p className="text-[10px] text-gray-500 truncate">
                                                        {fac?.position || fac?.role?.toUpperCase() || "Faculty Member"}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {/* Remarks */}
                    {item.remark && (
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                                Official Remarks
                            </span>
                            <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
                                item.status === "approved"
                                    ? "bg-emerald-50/60 border-emerald-200/80 text-emerald-900"
                                    : "bg-rose-50/60 border-rose-200/80 text-rose-900"
                            }`}>
                                <span className="font-bold block text-[9px] uppercase tracking-wider mb-0.5">
                                    By {item.approvedBy || "Reviewer"}:
                                </span>
                                {item.remark}
                            </div>
                        </div>
                    )}

                    {/* Attached Document */}
                    {item.imageURL && (
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                                Supporting Document
                            </span>
                            <div className="p-2.5 rounded-xl border border-gray-200/80 bg-gray-50 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                    <FileText size={15} className="text-orange-500 shrink-0" />
                                    <span className="text-xs font-bold text-gray-800 truncate">
                                        Attached File / Certificate
                                    </span>
                                </div>
                                <a
                                    href={item.imageURL}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-orange-600 text-xs font-bold hover:bg-orange-50 transition-all flex items-center gap-1 shadow-2xs"
                                >
                                    <Eye size={12} />
                                    View
                                </a>
                            </div>

                            {!item.imageURL.toLowerCase().endsWith(".pdf") && (
                                <div className="mt-2 rounded-xl overflow-hidden border border-gray-200 bg-gray-100 max-h-40 flex items-center justify-center">
                                    <img
                                        src={item.imageURL}
                                        alt="Attachment"
                                        className="w-full h-full object-contain max-h-40"
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center gap-2.5 px-4 sm:px-6 py-3 bg-gray-50 border-t border-gray-100 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 min-h-[40px] py-2 text-xs font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                        Close
                    </button>
                    {item.status === "pending" && onEdit && (
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onEdit(item);
                            }}
                            className="flex-1 min-h-[40px] py-2 text-xs font-bold text-white bg-orange-500 rounded-xl hover:bg-orange-600 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                        >
                            <Pencil size={13} />
                            Edit Request
                        </button>
                    )}
                    {item.status === "approved" && (
                        <button
                            type="button"
                            onClick={() => {
                                onClose();
                                onOpenGatePass(item);
                            }}
                            className="flex-1 min-h-[40px] py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
                        >
                            <ShieldCheck size={14} />
                            Gate Pass
                        </button>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

// ── Faculty Multi-Select Component ───────────────────────────────────────────
const FacultyMultiSelect = ({
    faculties = [],
    selectedIds = [],
    onChange,
    isLoading = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const dropdownRef = useRef(null);
    const panelRef = useRef(null);

    // Click outside to close dropdown
    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isOpen]);

    // Ensure opened dropdown panel is scrolled into view inside modal on mobile
    useEffect(() => {
        if (isOpen && panelRef.current) {
            panelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    }, [isOpen]);

    const filteredFaculties = useMemo(() => {
        if (!searchQuery.trim()) return faculties;
        const q = searchQuery.toLowerCase();
        return faculties.filter(fac =>
            fac.name?.toLowerCase().includes(q) ||
            fac.position?.toLowerCase().includes(q) ||
            fac.role?.toLowerCase().includes(q) ||
            fac.email?.toLowerCase().includes(q)
        );
    }, [faculties, searchQuery]);

    const handleToggle = (id) => {
        if (selectedIds.includes(id)) {
            onChange(selectedIds.filter(item => item !== id));
        } else {
            onChange([...selectedIds, id]);
        }
    };

    const handleSelectAll = () => {
        const allIds = filteredFaculties.map(f => f._id);
        const merged = Array.from(new Set([...selectedIds, ...allIds]));
        onChange(merged);
    };

    const handleClearAll = () => {
        onChange([]);
    };

    const selectedFacultyObjects = useMemo(() => {
        return faculties.filter(fac => selectedIds.includes(fac._id));
    }, [faculties, selectedIds]);

    return (
        <div className="relative space-y-2" ref={dropdownRef}>
            {/* Main Toggle Button */}
            <button
                type="button"
                onClick={() => setIsOpen(prev => !prev)}
                className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-3 sm:px-3.5 py-2.5 text-xs sm:text-sm border rounded-xl bg-white font-medium transition-all shadow-2xs focus:outline-none cursor-pointer ${
                    isOpen ? "border-orange-500 ring-2 ring-orange-100" : "border-gray-200 hover:border-orange-400"
                }`}
            >
                <div className="flex items-center gap-2 min-w-0 flex-1 text-left">
                    <Users size={16} className={`shrink-0 ${selectedIds.length > 0 ? "text-orange-500" : "text-gray-400"}`} />
                    {selectedIds.length === 0 ? (
                        <span className="text-gray-400 truncate">
                            <span className="sm:hidden">Select faculty members...</span>
                            <span className="hidden sm:inline">Select faculty members (multiple allowed)...</span>
                        </span>
                    ) : (
                        <span className="text-gray-900 font-bold truncate">
                            {selectedIds.length} {selectedIds.length === 1 ? "Faculty" : "Faculties"} Selected
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    {selectedIds.length > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 tabular-nums">
                            {selectedIds.length}
                        </span>
                    )}
                    <ChevronDown size={15} className={`text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                </div>
            </button>

            {/* Selected Chips Pill Box */}
            {selectedFacultyObjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-2 bg-orange-50/40 border border-orange-100 rounded-xl max-h-24 sm:max-h-32 overflow-y-auto overscroll-contain">
                    {selectedFacultyObjects.map((fac) => (
                        <span
                            key={fac._id}
                            className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg bg-white border border-orange-200 text-xs text-gray-800 shadow-2xs font-medium max-w-full"
                        >
                            <span className="w-4 h-4 rounded-full bg-orange-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                                {(fac.name || "F")[0].toUpperCase()}
                            </span>
                            <span className="truncate max-w-[160px] font-semibold">{fac.name}</span>
                            <span className="hidden sm:inline text-[10px] text-gray-400 font-normal shrink-0">
                                ({fac.role?.toUpperCase() || "FACULTY"})
                            </span>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggle(fac._id);
                                }}
                                aria-label={`Remove ${fac.name}`}
                                className="w-5 h-5 flex items-center justify-center rounded-md text-gray-400 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                                title="Remove faculty"
                            >
                                <X size={12} />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {/* Dropdown Menu (Inline inside modal scroll on mobile so never clipped, floating on desktop) */}
            {isOpen && (
                <div
                    ref={panelRef}
                    className="relative sm:absolute sm:left-0 sm:right-0 sm:top-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-lg sm:shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
                >
                    {/* Search & Actions Bar */}
                    <div className="p-2.5 border-b border-gray-100 bg-gray-50/70 space-y-2">
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by name, role..."
                                className="w-full h-9 pl-8 pr-8 text-base sm:text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-orange-400 focus:bg-white bg-white text-gray-800 transition-all placeholder:text-gray-400"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    aria-label="Clear faculty search"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 cursor-pointer"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] px-1 text-gray-500">
                            <span className="tabular-nums">{filteredFaculties.length} available</span>
                            <div className="flex items-center gap-2.5 font-semibold">
                                <button
                                    type="button"
                                    onClick={handleSelectAll}
                                    className="text-orange-600 hover:text-orange-700 py-0.5 cursor-pointer"
                                >
                                    Select All
                                </button>
                                <span>·</span>
                                <button
                                    type="button"
                                    onClick={handleClearAll}
                                    className="text-gray-500 hover:text-gray-700 py-0.5 cursor-pointer"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Faculties Scrollable List */}
                    <div className="max-h-48 sm:max-h-56 overflow-y-auto overscroll-contain p-1.5 space-y-0.5 divide-y divide-gray-50">
                        {isLoading ? (
                            <div className="p-4 text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
                                <RefreshCw size={13} className="animate-spin text-orange-500" />
                                <span>Loading faculties...</span>
                            </div>
                        ) : filteredFaculties.length === 0 ? (
                            <div className="p-4 text-center text-xs text-gray-400">
                                No faculty members found.
                            </div>
                        ) : (
                            filteredFaculties.map((fac) => {
                                const isChecked = selectedIds.includes(fac._id);
                                return (
                                    <div
                                        key={fac._id}
                                        onClick={() => handleToggle(fac._id)}
                                        className={`flex items-center justify-between min-h-[44px] p-2 rounded-xl cursor-pointer transition-all ${
                                            isChecked ? "bg-orange-50/70 border border-orange-200/60" : "hover:bg-gray-50"
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0 pr-2 flex-1">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => {}} // handled by parent div onClick
                                                className="w-4 h-4 rounded text-orange-500 focus:ring-orange-400 border-gray-300 pointer-events-none shrink-0"
                                            />
                                            <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold text-xs shrink-0">
                                                {(fac.name || "F")[0].toUpperCase()}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-bold text-gray-900 truncate">
                                                    {fac.name}
                                                </p>
                                                <p className="text-[10px] text-gray-400 truncate">
                                                    {fac.position || fac.role?.toUpperCase() || "Faculty"}
                                                    {fac.departmentId?.name ? ` · ${fac.departmentId.name}` : ""}
                                                </p>
                                            </div>
                                        </div>
                                        {isChecked && (
                                            <Check size={14} className="text-orange-600 shrink-0" />
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Footer Close Button */}
                    <div className="px-2.5 py-2 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-gray-500 font-medium tabular-nums truncate">
                            {selectedIds.length} selected
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="min-h-[34px] px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 active:scale-95 text-white text-xs font-bold transition-all shadow-2xs cursor-pointer shrink-0"
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

// ── Apply / Edit For Permission Modal ─────────────────────────────────────────
const ApplyModal = ({ onClose, initialItem = null }) => {
    const isEditMode = Boolean(initialItem?._id);
    const todayStr = new Date().toISOString().split("T")[0];
    const [form, setForm] = useState(() => ({
        reason: initialItem?.reason || "",
        fromDate: toDateInputValue(initialItem?.fromDate) || todayStr,
        toDate: toDateInputValue(initialItem?.toDate) || todayStr,
        assignedFacultyIds: initialItem
            ? getAssignedFaculties(initialItem).map((f) => f?._id || f).filter(Boolean).map(String)
            : [],
    }));
    const [file, setFile] = useState(null);
    const [filePreview, setFilePreview] = useState(null);
    const [removeExistingDoc, setRemoveExistingDoc] = useState(false);
    const [fileErr, setFileErr] = useState("");

    const [applyPermission, { isLoading: isApplying }] = useApplyMyPermissionMutation();
    const [updatePermission, { isLoading: isUpdating }] = useUpdateMyPermissionMutation();
    const isLoading = isApplying || isUpdating;
    const { data: facultiesRes, isLoading: facultiesLoading } = useGetFacultiesQuery();

    const existingDocUrl = initialItem?.imageURL || "";
    const leaveDays = calculateDays(form.fromDate, form.toDate);
    const isDateInvalid = form.fromDate && form.toDate && new Date(form.toDate) < new Date(form.fromDate);

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [onClose]);

    const handleFile = (e) => {
        const f = e.target.files[0];
        if (!f) return;
        if (!f.type.startsWith("image/") && f.type !== "application/pdf") {
            setFileErr("Only images (PNG, JPG) or PDF files are allowed.");
            return;
        }
        if (f.size > 5 * 1024 * 1024) {
            setFileErr("File size must be under 5 MB.");
            return;
        }
        setFileErr("");
        setFile(f);
        setRemoveExistingDoc(false);

        if (f.type.startsWith("image/")) {
            const previewUrl = URL.createObjectURL(f);
            setFilePreview(previewUrl);
        } else {
            setFilePreview(null);
        }
    };

    const clearFile = () => {
        setFile(null);
        setFilePreview(null);
        setFileErr("");
    };

    const handlePresetClick = (presetText) => {
        setForm(p => ({
            ...p,
            reason: p.reason ? `${presetText} ${p.reason}`.trim() : presetText
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isLoading) return;
        if (!form.reason.trim()) {
            toast.error("Please provide a reason for leave.");
            return;
        }
        if (!form.fromDate || !form.toDate) {
            toast.error("Both From Date and To Date are required.");
            return;
        }
        if (isDateInvalid) {
            toast.error("To Date cannot be before From Date.");
            return;
        }
        if (!form.assignedFacultyIds || form.assignedFacultyIds.length === 0) {
            toast.error("Please assign at least one reviewing faculty member.");
            return;
        }

        let imageURL = "";
        if (file) {
            imageURL = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = (ev) => resolve(ev.target.result);
                reader.readAsDataURL(file);
            });
        }

        const payload = {
            reason: form.reason.trim(),
            fromDate: form.fromDate,
            toDate: form.toDate,
            assignedFacultyIds: form.assignedFacultyIds,
            assignedFacultyId: form.assignedFacultyIds[0] || "",
            ...(imageURL ? { imageURL } : {}),
            ...(isEditMode && removeExistingDoc && !imageURL ? { removeDocument: true } : {}),
        };

        try {
            if (isEditMode) {
                await updatePermission({ permissionId: initialItem._id, ...payload }).unwrap();
                toast.success("Leave request updated successfully!");
            } else {
                await applyPermission(payload).unwrap();
                toast.success("Leave request submitted successfully!");
            }
            onClose();
        } catch (err) {
            toast.error(err?.data?.message || (isEditMode ? "Failed to update leave request." : "Failed to submit leave request."));
        }
    };

    const inputClasses = "w-full min-w-0 border border-gray-200 rounded-xl px-3 py-2 text-base sm:text-sm text-gray-800 focus:outline-none focus:border-orange-400 focus:bg-white bg-gray-50 transition-all";
    const labelClasses = "block text-xs font-bold text-gray-700 mb-1 flex items-center justify-between gap-2";

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-lg flex flex-col max-h-[85vh] overflow-hidden border border-gray-100"
                style={{ maxHeight: "85dvh" }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={isEditMode ? "Edit Pending Leave Request" : "Apply for Leave Request"}
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-3.5 border-b border-gray-100 bg-gray-50/70 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                            {isEditMode ? <Pencil size={16} /> : <Plus size={18} />}
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold text-gray-900 truncate">
                                {isEditMode ? "Edit Leave Request" : "Apply for Leave"}
                            </h3>
                            <p className="text-[11px] text-gray-400 truncate">
                                {isEditMode ? "Update details while pending" : "Submit for faculty approval"}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close leave form"
                        className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-4 sm:px-6 py-3.5 sm:py-4 space-y-3.5 sm:space-y-4 overscroll-contain">
                    
                    {/* Reason Presets (Horizontal scroll strip on mobile, wrap on desktop) */}
                    <div>
                        <label className="text-xs font-bold text-gray-700 block mb-1.5">
                            Quick Reason <span className="text-gray-400 font-normal">(tap to fill)</span>
                        </label>
                        <div className="flex overflow-x-auto no-scrollbar gap-1.5 -mx-4 px-4 pb-0.5 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible">
                            {REASON_PRESETS.map((preset, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handlePresetClick(preset.text)}
                                    className="px-3 py-1.5 text-[11px] font-semibold bg-gray-100 hover:bg-orange-50 hover:text-orange-600 active:scale-95 border border-transparent hover:border-orange-200 rounded-lg text-gray-600 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    + {preset.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Reason Textarea */}
                    <div>
                        <label htmlFor="leave-reason-input" className={labelClasses}>
                            <span>Detailed Reason <span className="text-red-500">*</span></span>
                        </label>
                        <textarea
                            id="leave-reason-input"
                            value={form.reason}
                            onChange={e => setForm(p => ({ ...p, reason: e.target.value }))}
                            rows={3}
                            required
                            placeholder="Enter reason for leave request..."
                            className={`${inputClasses} resize-y`}
                        />
                    </div>

                    {/* Date Pickers (Stack below 380px, side-by-side on standard phones+) */}
                    <div>
                        <label className={labelClasses}>
                            <span>Leave Period <span className="text-red-500">*</span></span>
                        </label>
                        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 sm:gap-3">
                            <div className="min-w-0">
                                <label htmlFor="leave-from-date" className="text-[10px] text-gray-400 block font-semibold mb-0.5">FROM DATE</label>
                                <input
                                    id="leave-from-date"
                                    type="date"
                                    required
                                    value={form.fromDate}
                                    onChange={e => setForm(p => ({ ...p, fromDate: e.target.value }))}
                                    className={`${inputClasses} h-10 px-2.5 sm:px-3`}
                                />
                            </div>
                            <div className="min-w-0">
                                <label htmlFor="leave-to-date" className="text-[10px] text-gray-400 block font-semibold mb-0.5">TO DATE</label>
                                <input
                                    id="leave-to-date"
                                    type="date"
                                    required
                                    value={form.toDate}
                                    min={form.fromDate}
                                    onChange={e => setForm(p => ({ ...p, toDate: e.target.value }))}
                                    className={`${inputClasses} h-10 px-2.5 sm:px-3`}
                                />
                            </div>
                        </div>

                        {/* Real-time Duration Pill */}
                        {form.fromDate && form.toDate && (
                            <div className="mt-2">
                                {isDateInvalid ? (
                                    <p className="text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                                        <AlertCircle size={12} className="shrink-0" />
                                        <span>To Date cannot be earlier than From Date.</span>
                                    </p>
                                ) : (
                                    <div className="flex items-start sm:items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200/60 text-orange-800 text-[11px] sm:text-xs font-medium leading-snug">
                                        <Calendar size={13} className="text-orange-500 shrink-0 mt-0.5 sm:mt-0" />
                                        <span className="flex flex-wrap items-center gap-x-1">
                                            <span>Duration: <strong className="font-bold tabular-nums">{leaveDays} {leaveDays === 1 ? "Day" : "Days"}</strong></span>
                                            <span className="text-orange-700/90">({formatDate(form.fromDate)} → {formatDate(form.toDate)})</span>
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Faculty Assignment Multi-Select */}
                    <div>
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1">
                                <span>Assign Faculty</span>
                                <span className="text-red-500">*</span>
                            </label>
                            <span className="text-[10px] font-semibold text-orange-600 bg-orange-50 border border-orange-100 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                                Multiple Allowed
                            </span>
                        </div>
                        <FacultyMultiSelect
                            faculties={facultiesRes?.data || []}
                            selectedIds={form.assignedFacultyIds}
                            onChange={(ids) => setForm(p => ({ ...p, assignedFacultyIds: ids }))}
                            isLoading={facultiesLoading}
                        />
                    </div>

                    {/* File Upload Dropzone */}
                    <div>
                        <label className={labelClasses}>
                            <span>Supporting Document <span className="text-gray-400 font-normal">(Optional)</span></span>
                        </label>

                        {isEditMode && existingDocUrl && !file && !removeExistingDoc && (
                            <div className="mb-2 p-2.5 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-between gap-2.5 flex-wrap">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                    {!existingDocUrl.toLowerCase().endsWith(".pdf") ? (
                                        <img
                                            src={existingDocUrl}
                                            alt="Existing supporting document"
                                            className="w-8 h-8 rounded-lg object-cover border border-gray-200 bg-white shrink-0"
                                        />
                                    ) : (
                                        <FileText size={18} className="text-orange-500 shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-gray-800 truncate">Current Attachment</p>
                                        <p className="text-[10px] text-gray-400">Saved on this request</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <a
                                        href={existingDocUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="min-h-[32px] inline-flex items-center px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-gray-700 hover:bg-gray-100 transition"
                                    >
                                        View
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => setRemoveExistingDoc(true)}
                                        className="min-h-[32px] inline-flex items-center px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                                    >
                                        Remove
                                    </button>
                                </div>
                            </div>
                        )}

                        {isEditMode && existingDocUrl && !file && removeExistingDoc && (
                            <div className="mb-2 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-amber-800">Existing document will be removed on save.</span>
                                <button
                                    type="button"
                                    onClick={() => setRemoveExistingDoc(false)}
                                    className="font-bold text-amber-900 underline hover:no-underline cursor-pointer shrink-0"
                                >
                                    Undo
                                </button>
                            </div>
                        )}
                        
                        {!file ? (
                            <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl sm:rounded-2xl p-3.5 cursor-pointer hover:border-orange-400 hover:bg-orange-50/20 active:bg-orange-50/40 transition-all bg-gray-50/60">
                                <UploadCloud size={20} className="text-gray-400 mb-1" />
                                <span className="text-xs font-bold text-gray-700 text-center">
                                    {isEditMode && existingDocUrl ? "Replace Document or Photo" : "Upload Document or Photo"}
                                </span>
                                <span className="text-[10px] text-gray-400 mt-0.5">
                                    PNG, JPG, PDF up to 5 MB
                                </span>
                                <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    onChange={handleFile}
                                    className="hidden"
                                />
                            </label>
                        ) : (
                            <div className="p-2.5 bg-emerald-50/60 border border-emerald-200 rounded-xl flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                    {filePreview ? (
                                        <img
                                            src={filePreview}
                                            alt="Preview"
                                            className="w-8 h-8 rounded-lg object-cover border border-emerald-300 shrink-0"
                                        />
                                    ) : (
                                        <FileText size={18} className="text-emerald-600 shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-emerald-950 truncate">{file.name}</p>
                                        <p className="text-[10px] text-emerald-600 tabular-nums">
                                            {(file.size / 1024).toFixed(1)} KB
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={clearFile}
                                    aria-label="Remove uploaded file"
                                    className="w-8 h-8 flex items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                        )}
                        {fileErr && <p className="text-[11px] font-semibold text-rose-500 mt-1">{fileErr}</p>}
                    </div>
                </form>

                {/* Modal Footer */}
                <div className="flex items-center gap-2.5 px-4 sm:px-6 py-3 bg-gray-50 border-t border-gray-100 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 min-h-[44px] py-2.5 text-xs sm:text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 active:scale-[0.98] transition-all inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <span>Cancel</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading || isDateInvalid || facultiesLoading}
                        className={`flex-[1.3] min-h-[44px] py-2.5 text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer whitespace-nowrap active:scale-[0.98] ${
                            isLoading || isDateInvalid
                                ? "bg-orange-300 text-white cursor-not-allowed"
                                : "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xs"
                        }`}
                    >
                        {isLoading ? (
                            <>
                                <RefreshCw size={14} className="animate-spin" />
                                <span>{isEditMode ? "Saving..." : "Submitting..."}</span>
                            </>
                        ) : (
                            <>
                                <CheckCircle2 size={15} />
                                <span>{isEditMode ? "Save Changes" : "Submit Request"}</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// ── Permission Card (Kanban & Mobile List) ────────────────────────────────────
const PermissionCard = ({ item, onOpenDetails, onOpenGatePass, onEdit }) => {
    const colCfg = STATUS_COLS.find(c => c.key === item.status) || STATUS_COLS[0];
    const StatusIcon = colCfg.icon;
    const days = calculateDays(item.fromDate, item.toDate);

    return (
        <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/80 p-3 sm:p-4 shadow-xs hover:shadow-sm hover:border-orange-200 transition-all duration-200 flex flex-col justify-between group">
            <div>
                {/* Header: Duration Badge + Status */}
                <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[11px] font-bold">
                        <Calendar size={11} className="text-gray-400" />
                        {days} {days === 1 ? "Day" : "Days"}
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border ${colCfg.badge}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${colCfg.dot}`} />
                        {colCfg.label}
                    </span>
                </div>

                {/* Reason */}
                <h4 className="text-xs sm:text-sm font-bold text-gray-900 leading-snug line-clamp-2 mb-1.5 group-hover:text-orange-600 transition-colors">
                    {item.reason || "Leave request"}
                </h4>

                {/* Dates */}
                <div className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium mb-2.5">
                    <Clock size={11} className="text-gray-400 shrink-0" />
                    <span>{formatDate(item.fromDate)}</span>
                    <span className="text-gray-300">→</span>
                    <span>{formatDate(item.toDate)}</span>
                </div>

                {/* Assigned Faculty */}
                {(() => {
                    const assignedFaculties = getAssignedFaculties(item);
                    if (assignedFaculties.length === 0) return null;
                    return (
                        <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
                            {assignedFaculties.map((fac, idx) => (
                                <div key={fac?._id || idx} className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-orange-50/70 border border-orange-100/80 text-[10.5px] font-semibold text-orange-800">
                                    <div className="w-3.5 h-3.5 rounded-full bg-orange-200 text-orange-700 flex items-center justify-center font-bold text-[7px] shrink-0">
                                        {(fac?.name || "F")[0]}
                                    </div>
                                    <span className="truncate max-w-[120px]">{fac?.name}</span>
                                </div>
                            ))}
                        </div>
                    );
                })()}

                {/* Remark */}
                {item.remark && (
                    <div className="p-2 rounded-lg bg-gray-50 border border-gray-100 text-[11px] text-gray-600 mb-2.5 line-clamp-2">
                        <span className="font-bold text-gray-400 text-[9px] uppercase tracking-wider block">Note</span>
                        {item.remark}
                    </div>
                )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2 mt-0.5">
                <span className="text-[10px] text-gray-400 font-medium truncate">
                    {getRelativeTime(item.uploadDate)}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                    {item.status === "pending" && onEdit && (
                        <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 active:scale-95 text-orange-700 text-[11px] font-bold transition-all flex items-center gap-1 border border-orange-200 cursor-pointer whitespace-nowrap"
                        >
                            <Pencil size={11} />
                            Edit
                        </button>
                    )}
                    {item.status === "approved" && (
                        <button
                            type="button"
                            onClick={() => onOpenGatePass(item)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 active:scale-95 text-emerald-700 text-[11px] font-bold transition-all flex items-center gap-1 border border-emerald-200 cursor-pointer whitespace-nowrap"
                        >
                            <ShieldCheck size={11} />
                            Pass
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => onOpenDetails(item)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-orange-50 hover:text-orange-600 active:scale-95 text-gray-600 text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                        <Eye size={11} />
                        Details
                    </button>
                </div>
            </div>
        </div>
    );
};

// ── Permission Row (List View on Desktop) ─────────────────────────────────────
const PermissionRow = ({ item, onOpenDetails, onOpenGatePass, onEdit }) => {
    const colCfg = STATUS_COLS.find(c => c.key === item.status) || STATUS_COLS[0];
    const StatusIcon = colCfg.icon;
    const days = calculateDays(item.fromDate, item.toDate);

    return (
        <div className="bg-white rounded-xl border border-gray-200/80 p-3.5 shadow-xs hover:shadow-sm hover:border-orange-200 transition-all duration-200 flex items-center justify-between gap-4">
            
            <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    item.status === "approved" ? "bg-emerald-50 text-emerald-600" :
                    item.status === "rejected" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"
                }`}>
                    <StatusIcon size={18} />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${colCfg.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${colCfg.dot}`} />
                            {colCfg.label}
                        </span>
                        <span className="text-[11px] font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-md">
                            {days} {days === 1 ? "Day" : "Days"}
                        </span>
                        <span className="text-[11px] text-gray-400">
                            {formatDate(item.uploadDate)}
                        </span>
                    </div>

                    <h4 className="text-xs sm:text-sm font-bold text-gray-900 leading-snug line-clamp-1 mb-0.5">
                        {item.reason}
                    </h4>

                    <div className="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                        <div className="flex items-center gap-1 font-medium text-[11px]">
                            <Calendar size={11} className="text-gray-400" />
                            <span>{formatDate(item.fromDate)} → {formatDate(item.toDate)}</span>
                        </div>
                        {(() => {
                            const assignedFaculties = getAssignedFaculties(item);
                            if (assignedFaculties.length === 0) return null;
                            return (
                                <div className="flex items-center gap-1 flex-wrap">
                                    <span className="text-[10px] text-gray-400 font-medium">Reviewers:</span>
                                    {assignedFaculties.map((fac, idx) => (
                                        <span key={fac?._id || idx} className="text-[10px] font-semibold text-orange-700 bg-orange-50 border border-orange-100 px-1.5 py-0.5 rounded">
                                            {fac?.name}
                                        </span>
                                    ))}
                                </div>
                            );
                        })()}
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
                {item.status === "pending" && onEdit && (
                    <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold transition-all flex items-center gap-1 border border-orange-200 cursor-pointer"
                    >
                        <Pencil size={12} />
                        <span>Edit</span>
                    </button>
                )}
                {item.status === "approved" && (
                    <button
                        onClick={() => onOpenGatePass(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-all flex items-center gap-1 border border-emerald-200"
                    >
                        <ShieldCheck size={13} />
                        <span>Pass</span>
                    </button>
                )}
                <button
                    onClick={() => onOpenDetails(item)}
                    className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-orange-50 hover:text-orange-600 text-gray-700 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                >
                    <Eye size={13} />
                    <span>Details</span>
                </button>
            </div>
        </div>
    );
};

// ── Main Page Component ───────────────────────────────────────────────────────
export default function StudentPermissions() {
    const [applyOpen, setApplyOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [selectedDetail, setSelectedDetail] = useState(null);
    const [selectedGatePass, setSelectedGatePass] = useState(null);
    const [mobileTab, setMobileTab] = usePersistentState("student_permissions_mobile_tab", "all");
    const [desktopFilter, setDesktopFilter] = usePersistentState("student_permissions_filter", "all");
    const [viewMode, setViewMode] = useState("kanban"); // "kanban" | "list"
    const [sortBy, setSortBy] = useState("newest");

    const activePermissionChips = useMemo(() => {
        const chips = [];
        const effectiveFilter = desktopFilter !== "all" ? desktopFilter : mobileTab !== "all" ? mobileTab : "all";
        if (effectiveFilter !== "all") {
            chips.push({
                key: "status",
                label: "Status",
                value: effectiveFilter,
                displayValue: effectiveFilter.charAt(0).toUpperCase() + effectiveFilter.slice(1),
                onRemove: () => {
                    setDesktopFilter("all");
                    setMobileTab("all");
                },
            });
        }
        return chips;
    }, [desktopFilter, mobileTab, setDesktopFilter, setMobileTab]);

    const { data: permissionsRes, isLoading } = useGetMyPermissionsQuery();
    const { data: studentRes } = useGetMyStudentProfileQuery();

    const studentProfile = studentRes?.data || {};
    const permissions = useMemo(() => permissionsRes?.data || [], [permissionsRes]);

    // Metrics
    const totalRequests = permissions.length;
    const pendingCount = permissions.filter(p => p.status === "pending").length;
    const approvedCount = permissions.filter(p => p.status === "approved").length;
    const rejectedCount = permissions.filter(p => p.status === "rejected").length;
    const approvalRate = totalRequests > 0 ? Math.round((approvedCount / totalRequests) * 100) : 0;

    const totalApprovedDays = permissions
        .filter(p => p.status === "approved")
        .reduce((sum, p) => sum + calculateDays(p.fromDate, p.toDate), 0);

    // Sorted permissions
    const sortedPermissions = useMemo(() => {
        const list = [...permissions];
        list.sort((a, b) => {
            if (sortBy === "oldest") return new Date(a.uploadDate || 0) - new Date(b.uploadDate || 0);
            if (sortBy === "duration") return calculateDays(b.fromDate, b.toDate) - calculateDays(a.fromDate, a.toDate);
            return new Date(b.uploadDate || 0) - new Date(a.uploadDate || 0);
        });

        return list;
    }, [permissions, sortBy]);

    // Split by status for mobile & kanban
    const byStatus = useMemo(() => ({
        pending: sortedPermissions.filter(p => p.status === "pending"),
        approved: sortedPermissions.filter(p => p.status === "approved"),
        rejected: sortedPermissions.filter(p => p.status === "rejected"),
    }), [sortedPermissions]);

    // Desktop filter applied
    const desktopFilteredPermissions = useMemo(() => {
        if (desktopFilter === "all") return sortedPermissions;
        return sortedPermissions.filter(p => p.status === desktopFilter);
    }, [sortedPermissions, desktopFilter]);

    const studentInfo = {
        name: `${studentProfile.firstName || ""} ${studentProfile.lastName || ""}`.trim() || "Student",
        prkey: studentProfile.prkey || "—",
        course: studentProfile.course || studentProfile.subDepartmentId?.name || "Academic",
        department: studentProfile.department || ""
    };

    if (isLoading) {
        return <Loader page />;
    }

    return (
        <div className="space-y-3 sm:space-y-5 pb-6 sm:pb-10">

            {/* Modals */}
            {(applyOpen || editingItem) && (
                <ApplyModal
                    key={editingItem?._id || "new"}
                    initialItem={editingItem}
                    onClose={() => {
                        setApplyOpen(false);
                        setEditingItem(null);
                    }}
                />
            )}
            
            {selectedDetail && (
                <PermissionDetailModal
                    item={selectedDetail}
                    student={studentInfo}
                    onClose={() => setSelectedDetail(null)}
                    onOpenGatePass={(item) => setSelectedGatePass(item)}
                    onEdit={(it) => setEditingItem(it)}
                />
            )}

            {selectedGatePass && (
                <GatePassModal
                    item={selectedGatePass}
                    student={studentInfo}
                    onClose={() => setSelectedGatePass(null)}
                />
            )}

            {/* ── Compact Header Card (Mobile Optimized) ── */}
            <div className="bg-white border border-gray-100 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
                <div className="px-3.5 py-3 sm:p-5">
                    
                    {/* Top Row: Title & Apply Button side-by-side even on mobile */}
                    <div className="flex items-center justify-between gap-2.5 sm:gap-4">
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 sm:gap-2">
                                <h2 className="text-base sm:text-lg font-black text-gray-900 truncate">Leave Requests</h2>
                                <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 shrink-0 tabular-nums">
                                    {totalRequests}
                                </span>
                            </div>
                            <p className="text-[11px] sm:text-xs text-gray-400 mt-0.5 truncate tabular-nums">
                                {approvedCount} approved · {pendingCount} pending
                            </p>
                        </div>

                        {/* Apply Button */}
                        <button
                            type="button"
                            onClick={() => setApplyOpen(true)}
                            className="inline-flex items-center gap-1 min-h-[38px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition-all duration-200 whitespace-nowrap shadow-xs cursor-pointer active:scale-95 shrink-0"
                        >
                            <Plus size={16} />
                            <span>Apply<span className="hidden sm:inline"> Leave</span></span>
                        </button>
                    </div>

                    {/* Stat Pills & Progress Bar (Single tight row on mobile) */}
                    <div className="mt-2.5 sm:mt-3.5 pt-2.5 sm:pt-3 border-t border-gray-100/80">
                        <div className={`grid ${totalApprovedDays > 0 ? "grid-cols-4" : "grid-cols-3"} sm:flex sm:items-center sm:flex-wrap gap-1.5 sm:gap-2.5`}>
                            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100 min-w-0">
                                <div className="hidden sm:block w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-black sm:font-bold text-orange-700 truncate tabular-nums">
                                    {approvalRate}%<span className="hidden sm:inline"> Approved</span>
                                </span>
                                <span className="sm:hidden text-[9px] font-bold text-orange-600 uppercase leading-none">Rate</span>
                            </div>
                            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100 min-w-0">
                                <CheckCircle2 size={13} className="hidden sm:block text-emerald-500 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-black sm:font-bold text-emerald-700 truncate tabular-nums">
                                    {approvedCount}<span className="hidden sm:inline"> Approved</span>
                                </span>
                                <span className="sm:hidden text-[9px] font-bold text-emerald-600 uppercase leading-none">Approved</span>
                            </div>
                            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-100 min-w-0">
                                <Clock size={13} className="hidden sm:block text-amber-500 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-black sm:font-bold text-amber-700 truncate tabular-nums">
                                    {pendingCount}<span className="hidden sm:inline"> Pending</span>
                                </span>
                                <span className="sm:hidden text-[9px] font-bold text-amber-600 uppercase leading-none">Pending</span>
                            </div>
                            {totalApprovedDays > 0 && (
                                <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-yellow-50/80 border border-yellow-100 min-w-0">
                                    <Calendar size={13} className="hidden sm:block text-yellow-600 shrink-0" />
                                    <span className="text-[11px] sm:text-xs font-black sm:font-bold text-yellow-700 truncate tabular-nums">
                                        {totalApprovedDays}<span className="hidden sm:inline"> Days Total</span>
                                    </span>
                                    <span className="sm:hidden text-[9px] font-bold text-yellow-600 uppercase leading-none">Days</span>
                                </div>
                            )}
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
                            <div 
                                className="h-1.5 rounded-full bg-gradient-to-r from-orange-400 to-orange-500 transition-all duration-500" 
                                style={{ width: `${approvalRate}%` }} 
                            />
                        </div>
                    </div>

                </div>
            </div>

            {activePermissionChips.length > 0 && (
                <ActiveFilterChips
                    chips={activePermissionChips}
                    onClearAll={() => {
                        setDesktopFilter("all");
                        setMobileTab("all");
                    }}
                />
            )}

            {/* ── Mobile Status Tabs (md:hidden) ── */}
            <div className={`md:hidden bg-gray-100/90 p-1 rounded-xl grid ${byStatus.rejected.length > 0 ? "grid-cols-4" : "grid-cols-3"} gap-1 text-[10.5px] sm:text-xs font-bold`}>
                <button
                    type="button"
                    onClick={() => setMobileTab("all")}
                    className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                        mobileTab === "all" ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span>All</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-700 tabular-nums leading-none">
                        {sortedPermissions.length}
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab("pending")}
                    className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                        mobileTab === "pending" ? "bg-white text-amber-700 shadow-xs" : "text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span>Pending</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 tabular-nums leading-none">
                        {byStatus.pending.length}
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab("approved")}
                    className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                        mobileTab === "approved" ? "bg-white text-emerald-700 shadow-xs" : "text-gray-500 hover:text-gray-700"
                    }`}
                >
                    <span>Approved</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 tabular-nums leading-none">
                        {byStatus.approved.length}
                    </span>
                </button>
                {byStatus.rejected.length > 0 && (
                    <button
                        type="button"
                        onClick={() => setMobileTab("rejected")}
                        className={`min-h-[36px] py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                            mobileTab === "rejected" ? "bg-white text-rose-700 shadow-xs" : "text-gray-500 hover:text-gray-700"
                        }`}
                    >
                        <span>Rejected</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 tabular-nums leading-none">
                            {byStatus.rejected.length}
                        </span>
                    </button>
                )}
            </div>

            {/* ── Mobile Permissions List (md:hidden) — Matches StudentTasks ── */}
            <div className="md:hidden space-y-3">
                {mobileTab === "all" ? (
                    // Grouped view for "All" tab on mobile
                    STATUS_COLS.map(col => {
                        const items = byStatus[col.key];
                        if (items.length === 0) return null;
                        return (
                            <div key={col.key} className="space-y-2">
                                <div className="flex items-center gap-2 px-1">
                                    <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                                    <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">{col.label}</h3>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${col.badge}`}>
                                        {items.length}
                                    </span>
                                </div>
                                <div className="space-y-2">
                                    {items.map(item => (
                                        <PermissionCard
                                            key={item._id}
                                            item={item}
                                            onOpenDetails={(it) => setSelectedDetail(it)}
                                            onOpenGatePass={(it) => setSelectedGatePass(it)}
                                            onEdit={(it) => setEditingItem(it)}
                                        />
                                    ))}
                                </div>
                            </div>
                        );
                    })
                ) : (
                    // Single status tab view on mobile
                    <div className="space-y-2">
                        {byStatus[mobileTab].length === 0 ? (
                            <EmptyState
                                icon={Calendar}
                                title={`No ${mobileTab} requests found`}
                                subtitle={mobileTab === "pending" ? "Submit a new leave request." : `No ${mobileTab} leave requests to display.`}
                                actionText={mobileTab === "pending" ? "Apply Now" : undefined}
                                onAction={mobileTab === "pending" ? () => setApplyOpen(true) : undefined}
                                compact
                            />
                        ) : (
                            byStatus[mobileTab].map(item => (
                                <PermissionCard
                                    key={item._id}
                                    item={item}
                                    onOpenDetails={(it) => setSelectedDetail(it)}
                                    onOpenGatePass={(it) => setSelectedGatePass(it)}
                                    onEdit={(it) => setEditingItem(it)}
                                />
                            ))
                        )}
                    </div>
                )}

                {/* Overall Empty State on Mobile */}
                {sortedPermissions.length === 0 && (
                    <EmptyState
                        icon={Calendar}
                        title="No leave requests yet"
                        subtitle="Submit a leave request for fast faculty approval."
                        actionText="Apply for Leave"
                        onAction={() => setApplyOpen(true)}
                    />
                )}
            </div>

            {/* ── Desktop Controls & View (hidden md:block) ── */}
            <div className="hidden md:block space-y-4">
                
                {/* Desktop Filter Bar & View Switcher */}
                <div className="flex items-center justify-between gap-3">
                    {/* Status Filter Chips */}
                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={() => setDesktopFilter("all")}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                desktopFilter === "all"
                                    ? "bg-gray-900 text-white shadow-xs"
                                    : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                            }`}
                        >
                            <span>All</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-700 text-white">
                                {sortedPermissions.length}
                            </span>
                        </button>
                        {STATUS_COLS.map(col => {
                            const count = byStatus[col.key].length;
                            const isActive = desktopFilter === col.key;
                            return (
                                <button
                                    key={col.key}
                                    onClick={() => setDesktopFilter(col.key)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                        isActive
                                            ? "bg-orange-500 text-white shadow-xs"
                                            : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                                    }`}
                                >
                                    <span>{col.label}</span>
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                                        isActive ? "bg-orange-700 text-white" : "bg-gray-100 text-gray-600"
                                    }`}>
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Sort & View Switcher */}
                    <div className="flex items-center gap-2">
                        <div className="w-36 sm:w-44">
                            <SelectDropdown
                                value={sortBy}
                                onChange={val => setSortBy(val)}
                                options={SORT_OPTIONS}
                                placeholder="Sort by"
                                align="right"
                                buttonClassName="w-full flex items-center justify-between gap-1.5 px-3 py-1.5 text-xs border border-gray-200 hover:border-orange-500 bg-white rounded-xl text-gray-700 font-semibold transition-all shadow-2xs focus:outline-none cursor-pointer"
                                menuClassName="w-40 sm:w-44 text-xs shadow-xl"
                            />
                        </div>

                        <div className="flex items-center p-0.5 bg-gray-100 rounded-xl border border-gray-200">
                            <button
                                onClick={() => setViewMode("kanban")}
                                className={`p-1.5 rounded-lg transition-colors ${
                                    viewMode === "kanban" ? "bg-white text-orange-600 shadow-2xs" : "text-gray-500 hover:text-gray-700"
                                }`}
                                title="Kanban Board View"
                            >
                                <LayoutGrid size={15} />
                            </button>
                            <button
                                onClick={() => setViewMode("list")}
                                className={`p-1.5 rounded-lg transition-colors ${
                                    viewMode === "list" ? "bg-white text-orange-600 shadow-2xs" : "text-gray-500 hover:text-gray-700"
                                }`}
                                title="List View"
                            >
                                <ListFilter size={15} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* View Content: Kanban vs List */}
                {desktopFilteredPermissions.length === 0 ? (
                    <EmptyState
                        icon={Calendar}
                        title="No leave requests found"
                        subtitle="Submit a new leave request to get started."
                        actionText="Apply for Leave"
                        onAction={() => setApplyOpen(true)}
                    />
                ) : viewMode === "list" ? (
                    /* Desktop List View */
                    <div className="space-y-2.5">
                        {desktopFilteredPermissions.map(item => (
                            <PermissionRow
                                key={item._id}
                                item={item}
                                onOpenDetails={(it) => setSelectedDetail(it)}
                                onOpenGatePass={(it) => setSelectedGatePass(it)}
                                onEdit={(it) => setEditingItem(it)}
                            />
                        ))}
                    </div>
                ) : (
                    /* Desktop Kanban Columns */
                    <div className="grid md:grid-cols-3 gap-4 items-start">
                        {STATUS_COLS.map(col => {
                            const items = byStatus[col.key];
                            return (
                                <div key={col.key} className={`rounded-2xl border ${col.border} ${col.colBg} p-3.5 space-y-3`}>
                                    
                                    {/* Column Header */}
                                    <div className="flex items-center justify-between px-1">
                                        <div className="flex items-center gap-2">
                                            <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                                            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">{col.label}</h3>
                                        </div>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${col.badge}`}>
                                            {items.length}
                                        </span>
                                    </div>

                                    {/* Cards */}
                                    <div className="space-y-2.5">
                                        {items.length === 0 ? (
                                            <div className="p-8 text-center bg-white/70 rounded-xl border border-dashed border-gray-200">
                                                <col.icon size={20} className={`${col.emptyIcon} mx-auto mb-1`} />
                                                <p className="text-[11px] font-medium text-gray-400">No {col.label.toLowerCase()} requests</p>
                                                {col.key === "pending" && (
                                                    <button
                                                        onClick={() => setApplyOpen(true)}
                                                        className="mt-2 text-xs font-semibold text-orange-500 hover:underline"
                                                    >
                                                        + Apply now
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            items.map(item => (
                                                <PermissionCard
                                                    key={item._id}
                                                    item={item}
                                                    onOpenDetails={(it) => setSelectedDetail(it)}
                                                    onOpenGatePass={(it) => setSelectedGatePass(it)}
                                                    onEdit={(it) => setEditingItem(it)}
                                                />
                                            ))
                                        )}
                                    </div>

                                </div>
                            );
                        })}
                    </div>
                )}

            </div>

            {/* Print Styling for Gate Pass */}
            <style dangerouslySetInnerHTML={{ __html: `
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    #gate-pass-printable-card, #gate-pass-printable-card * {
                        visibility: visible;
                    }
                    #gate-pass-printable-card {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        padding: 20px;
                        border: none !important;
                        box-shadow: none !important;
                    }
                }
            `}} />
        </div>
    );
}
