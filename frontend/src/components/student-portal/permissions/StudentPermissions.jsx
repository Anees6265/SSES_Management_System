import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-toastify";
import {
    ShieldCheck, Clock, CheckCircle2, AlertCircle, Calendar,
    Plus, FileText, LayoutGrid, ListFilter,
    X, UploadCloud, Trash2,
    Eye, Printer,
    Check, RefreshCw,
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

// ── Shared Smooth Bottom-Sheet Modal (Mobile slide-up, Desktop fade/scale) ───
const BottomSheetModal = ({ ariaLabel, onClose, maxHeightClass = "max-h-[90vh]", children }) => {
    const [isVisible, setIsVisible] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const closeTimerRef = useRef(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const requestClose = (afterClose) => {
        if (closeTimerRef.current) return;
        setIsClosing(true);
        setIsVisible(false);
        closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            onCloseRef.current?.();
            if (typeof afterClose === "function") afterClose();
        }, 420);
    };

    useEffect(() => {
        let raf1 = 0;
        let raf2 = 0;
        let startTimer = 0;
        raf1 = requestAnimationFrame(() => {
            raf2 = requestAnimationFrame(() => {
                startTimer = setTimeout(() => setIsVisible(true), 16);
            });
        });

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e) => {
            if (e.key === "Escape") requestClose();
        };
        window.addEventListener("keydown", onKeyDown);

        return () => {
            cancelAnimationFrame(raf1);
            cancelAnimationFrame(raf2);
            clearTimeout(startTimer);
            if (closeTimerRef.current) {
                clearTimeout(closeTimerRef.current);
                closeTimerRef.current = null;
            }
            window.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = prevOverflow;
        };
    }, []);

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden sm:overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
        >
            <div
                onClick={() => requestClose()}
                style={{
                    transition: isClosing
                        ? "opacity 360ms cubic-bezier(0.4, 0, 0.2, 1)"
                        : "opacity 440ms cubic-bezier(0.25, 0.46, 0.45, 0.94)",
                }}
                className={`fixed inset-0 bg-black/50 backdrop-blur-sm motion-reduce:!transition-none ${
                    isVisible ? "opacity-100" : "opacity-0"
                }`}
            />

            <div
                style={{
                    transition: isClosing
                        ? "transform 380ms cubic-bezier(0.4, 0, 0.2, 1), opacity 320ms ease-in"
                        : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease-out",
                }}
                className={`relative z-10 bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-lg flex flex-col ${maxHeightClass} overflow-hidden border border-gray-100 sm:my-auto motion-reduce:!transition-none will-change-transform ${
                    isVisible
                        ? "translate-y-0 opacity-100 sm:scale-100"
                        : "translate-y-full opacity-100 sm:translate-y-6 sm:scale-95 sm:opacity-0"
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                {children(requestClose)}
            </div>
        </div>,
        document.body
    );
};

// ── Gate Pass / Official Slip Modal ──────────────────────────────────────────
const GatePassModal = ({ item, student, onClose }) => {
    const days = calculateDays(item.fromDate, item.toDate);
    const passNumber = `SSES-GP-${(item._id || "000000").slice(-6).toUpperCase()}`;

    const handlePrint = () => {
        window.print();
    };

    return (
        <BottomSheetModal ariaLabel="Leave Gate Pass" onClose={onClose} maxHeightClass="max-h-[92dvh] sm:max-h-[90vh]">
            {(requestClose) => (
                <>
                    {/* Modal Header */}
                    <div className="px-4 sm:px-6 pt-2.5 sm:pt-3.5 pb-3 border-b border-gray-100 bg-gray-50/70 shrink-0">
                        <div className="sm:hidden w-10 h-1 rounded-full bg-gray-300 mx-auto mb-2.5" />
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-emerald-600">
                                <ShieldCheck size={18} />
                                <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">Leave Gate Pass</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => requestClose()}
                                aria-label="Close"
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Printable Slip Area */}
                    <div id="gate-pass-printable-card" className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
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
                    <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                        {(() => {
                            const assignedFaculties = getAssignedFaculties(item);
                            return (
                                <div>
                                    <span className="text-[9px] text-gray-400 block font-semibold">
                                        {assignedFaculties.length > 1 ? "RECOMMENDED BY (FACULTIES)" : "RECOMMENDED BY"}
                                    </span>
                                    <span className="font-bold text-gray-700 text-[11px]">
                                        {assignedFaculties.map(f => f?.name).filter(Boolean).join(", ") || "Assigned Faculty"}
                                    </span>
                                </div>
                            );
                        })()}
                        <div className="text-right">
                            <span className="text-[9px] text-gray-400 block font-semibold">APPROVED BY</span>
                            <span className="font-bold text-emerald-600 text-[11px]">
                                {item.approvedBy || "Institution Head"}
                            </span>
                        </div>
                    </div>

                    {item.remark && (
                        <div className="p-2 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 text-[11px]">
                            <span className="font-bold">Note:</span> {item.remark}
                        </div>
                    )}
                </div>

                    {/* Footer Actions */}
                    <div className="grid grid-cols-2 gap-2.5 px-4 sm:px-6 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 bg-gray-50 border-t border-gray-100 shrink-0">
                        <button
                            type="button"
                            onClick={() => requestClose()}
                            className="h-11 sm:h-10 text-xs sm:text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="h-11 sm:h-10 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 rounded-xl hover:from-orange-600 hover:to-amber-600 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                        >
                            <Printer size={15} />
                            <span>Print / PDF</span>
                        </button>
                    </div>
                </>
            )}
        </BottomSheetModal>
    );
};

// ── Detailed Application Modal ────────────────────────────────────────────────
const PermissionDetailModal = ({ item, onClose, onOpenGatePass, onEdit }) => {
    const colCfg = STATUS_COLS.find(c => c.key === item.status) || STATUS_COLS[0];
    const StatusIcon = colCfg.icon;
    const days = calculateDays(item.fromDate, item.toDate);
    const passNumber = `PERM-${(item._id || "000000").slice(-6).toUpperCase()}`;

    return (
        <BottomSheetModal ariaLabel="Leave Request Details" onClose={onClose} maxHeightClass="max-h-[90dvh] sm:max-h-[88vh]">
            {(requestClose) => (
                <>
                    {/* Header */}
                    <div className="px-4 sm:px-6 pt-2.5 sm:pt-3.5 pb-3 border-b border-gray-100 bg-gray-50/70 shrink-0">
                        <div className="sm:hidden w-10 h-1 rounded-full bg-gray-300 mx-auto mb-2.5" />
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[11px] font-mono font-bold text-gray-500">{passNumber}</span>
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border ${colCfg.badge}`}>
                                        <StatusIcon size={11} />
                                        {colCfg.fullLabel}
                                    </span>
                                </div>
                                <h3 className="text-sm font-black text-gray-900 mt-1 leading-tight">Leave Request Details</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => requestClose()}
                                aria-label="Close"
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors shrink-0 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    {/* Body */}
                    <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4 overflow-y-auto flex-1 overscroll-contain">
                        
                        {/* Stepper Progress (line aligned cleanly to center of circles) */}
                        <div className="bg-gray-50/80 rounded-2xl p-3 sm:p-3.5 border border-gray-100">
                            <div className="relative grid grid-cols-3">
                                <div className="absolute top-3.5 left-[16.66%] right-[16.66%] h-0.5 bg-gray-200" />
                                
                                {/* Step 1 */}
                                <div className="relative z-10 flex flex-col items-center text-center px-1">
                                    <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                                        <Check size={12} />
                                    </div>
                                    <span className="text-[10px] font-bold text-gray-800 mt-1">Submitted</span>
                                    <span className="text-[9px] text-gray-400 truncate max-w-full">{formatDate(item.uploadDate)}</span>
                                </div>

                                {/* Step 2 */}
                                {(() => {
                                    const assignedFaculties = getAssignedFaculties(item);
                                    return (
                                        <div className="relative z-10 flex flex-col items-center text-center px-1">
                                            <div className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                                                item.status === "pending" 
                                                    ? "bg-amber-500 text-white animate-pulse"
                                                    : "bg-emerald-500 text-white"
                                            }`}>
                                                {item.status === "pending" ? <Clock size={12} /> : <Check size={12} />}
                                            </div>
                                            <span className="text-[10px] font-bold text-gray-800 mt-1">Faculty</span>
                                            <span className="text-[9px] text-gray-400 max-w-full truncate" title={assignedFaculties.map(f => f?.name).join(", ")}>
                                                {assignedFaculties.length > 1
                                                    ? `${assignedFaculties[0]?.name || "Faculty"} +${assignedFaculties.length - 1}`
                                                    : (assignedFaculties[0]?.name || "Assigned")}
                                            </span>
                                        </div>
                                    );
                                })()}

                                {/* Step 3 */}
                                <div className="relative z-10 flex flex-col items-center text-center px-1">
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
                                    <span className="text-[9px] text-gray-400 truncate max-w-full">
                                        {item.approvedAt ? formatDate(item.approvedAt) : (item.status === "pending" ? "Awaiting" : "—")}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Duration Banner */}
                        <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-orange-50/60 border border-orange-200/70">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                                    <Calendar size={16} />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[9px] font-bold text-orange-600 uppercase tracking-wider block">Duration</span>
                                    <span className="text-[11px] sm:text-xs font-bold text-gray-900 break-words">
                                        {formatDate(item.fromDate)} → {formatDate(item.toDate)}
                                    </span>
                                </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-orange-700 text-xs font-black shadow-2xs shrink-0 whitespace-nowrap">
                                {days} {days === 1 ? "Day" : "Days"}
                            </span>
                        </div>

                        {/* Reason */}
                        <div>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                                Reason
                            </span>
                            <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs font-medium text-gray-800 leading-relaxed break-words">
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
                                <div className={`p-3 rounded-xl border text-xs leading-relaxed break-words ${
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
                                            Attached File
                                        </span>
                                    </div>
                                    <a
                                        href={item.imageURL}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-orange-600 text-xs font-bold hover:bg-orange-50 transition-all flex items-center gap-1 shadow-2xs shrink-0"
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
                    <div className={`grid gap-2.5 px-4 sm:px-6 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 bg-gray-50 border-t border-gray-100 shrink-0 ${
                        (item.status === "pending" && onEdit) || item.status === "approved" ? "grid-cols-2" : "grid-cols-1"
                    }`}>
                        <button
                            type="button"
                            onClick={() => requestClose()}
                            className="h-11 sm:h-10 text-xs sm:text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                        >
                            Close
                        </button>
                        {item.status === "pending" && onEdit && (
                            <button
                                type="button"
                                onClick={() => requestClose(() => onEdit(item))}
                                className="h-11 sm:h-10 text-xs sm:text-sm font-bold text-white bg-orange-500 rounded-xl hover:bg-orange-600 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                            >
                                <Pencil size={14} />
                                <span>Edit</span>
                            </button>
                        )}
                        {item.status === "approved" && (
                            <button
                                type="button"
                                onClick={() => requestClose(() => onOpenGatePass(item))}
                                className="h-11 sm:h-10 text-xs sm:text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                            >
                                <ShieldCheck size={15} />
                                <span>Gate Pass</span>
                            </button>
                        )}
                    </div>
                </>
            )}
        </BottomSheetModal>
    );
};

// ── Faculty Multi-Select Component (Inline expandable — zero clipping on mobile) ──
const FacultyMultiSelect = ({
    faculties = [],
    selectedIds = [],
    onChange,
    isLoading = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const containerRef = useRef(null);
    const pickerRef = useRef(null);

    const normalizedSelected = useMemo(
        () => selectedIds.map((id) => String(id)),
        [selectedIds]
    );

    // Smoothly scroll picker into view when opened inside modal form
    useEffect(() => {
        if (!isOpen) return;
        const timer = setTimeout(() => {
            pickerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 80);
        return () => clearTimeout(timer);
    }, [isOpen]);

    const filteredFaculties = useMemo(() => {
        if (!searchQuery.trim()) return faculties;
        const q = searchQuery.toLowerCase().trim();
        return faculties.filter((fac) =>
            fac.name?.toLowerCase().includes(q) ||
            fac.position?.toLowerCase().includes(q) ||
            fac.role?.toLowerCase().includes(q) ||
            fac.departmentId?.name?.toLowerCase().includes(q) ||
            fac.email?.toLowerCase().includes(q)
        );
    }, [faculties, searchQuery]);

    const handleToggle = (rawId) => {
        const id = String(rawId);
        if (normalizedSelected.includes(id)) {
            onChange(normalizedSelected.filter((item) => item !== id));
        } else {
            onChange([...normalizedSelected, id]);
        }
    };

    const handleSelectAll = () => {
        const allIds = filteredFaculties.map((f) => String(f._id));
        const merged = Array.from(new Set([...normalizedSelected, ...allIds]));
        onChange(merged);
    };

    const handleClearAll = () => {
        onChange([]);
    };

    const selectedFacultyObjects = useMemo(
        () => faculties.filter((fac) => normalizedSelected.includes(String(fac._id))),
        [faculties, normalizedSelected]
    );

    return (
        <div className="space-y-2" ref={containerRef}>
            {/* Main Trigger Button */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-expanded={isOpen}
                className={`w-full h-11 sm:h-10 flex items-center justify-between gap-2 px-3 border rounded-xl bg-gray-50 text-xs sm:text-sm font-medium transition-all focus:outline-none cursor-pointer ${
                    isOpen
                        ? "border-orange-500 bg-white ring-2 ring-orange-100"
                        : "border-gray-200 hover:border-orange-400"
                }`}
            >
                <div className="flex items-center gap-2 min-w-0 text-left">
                    <Users
                        size={16}
                        className={`shrink-0 ${normalizedSelected.length > 0 ? "text-orange-500" : "text-gray-400"}`}
                    />
                    {normalizedSelected.length === 0 ? (
                        <span className="text-gray-400 truncate">Select faculty...</span>
                    ) : (
                        <span className="text-gray-900 font-bold truncate">
                            {normalizedSelected.length}{" "}
                            {normalizedSelected.length === 1 ? "faculty" : "faculties"} selected
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    {normalizedSelected.length > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 leading-none">
                            {normalizedSelected.length}
                        </span>
                    )}
                    <ChevronDown
                        size={16}
                        className={`text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-180 text-orange-500" : ""}`}
                    />
                </div>
            </button>

            {/* Selected Faculty Chips (Always visible, separate from expandable list so list never jumps) */}
            {selectedFacultyObjects.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-2 bg-orange-50/50 border border-orange-100 rounded-xl max-h-24 overflow-y-auto">
                    {selectedFacultyObjects.map((fac) => (
                        <span
                            key={String(fac._id)}
                            className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-lg bg-white border border-orange-200 text-[11px] text-gray-800 font-semibold max-w-full"
                        >
                            <span className="w-4 h-4 rounded-full bg-orange-500 text-white text-[9px] font-black flex items-center justify-center shrink-0">
                                {(fac.name || "F")[0].toUpperCase()}
                            </span>
                            <span className="truncate max-w-[140px]">{fac.name}</span>
                            <button
                                type="button"
                                onClick={() => handleToggle(fac._id)}
                                className="text-gray-400 hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                                aria-label={`Remove ${fac.name}`}
                            >
                                <X size={12} />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {/* Inline Expandable Picker Card (Zero clipping / zero overlap inside modal) */}
            {isOpen && (
                <div
                    ref={pickerRef}
                    className="bg-white border border-orange-200 rounded-2xl shadow-sm overflow-hidden"
                >
                    {/* Search & Bulk Actions */}
                    <div className="p-2.5 border-b border-gray-100 bg-gray-50/80 space-y-2">
                        <div className="relative">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search faculty..."
                                className="w-full h-9 pl-8 pr-8 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-orange-400 bg-white text-gray-800 transition-all placeholder:text-gray-400"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    aria-label="Clear search"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600 cursor-pointer"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] px-0.5 text-gray-500">
                            <span>{filteredFaculties.length} available</span>
                            <div className="flex items-center gap-2 font-bold">
                                <button
                                    type="button"
                                    onClick={handleSelectAll}
                                    className="text-orange-600 hover:text-orange-700 cursor-pointer"
                                >
                                    Select All
                                </button>
                                <span className="text-gray-300">·</span>
                                <button
                                    type="button"
                                    onClick={handleClearAll}
                                    className="text-gray-500 hover:text-gray-700 cursor-pointer"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Scrollable Faculty List */}
                    <div className="max-h-52 overflow-y-auto p-1.5 space-y-1 overscroll-contain">
                        {isLoading ? (
                            <div className="p-4 text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
                                <RefreshCw size={13} className="animate-spin text-orange-500" />
                                <span>Loading faculties...</span>
                            </div>
                        ) : filteredFaculties.length === 0 ? (
                            <div className="p-4 text-center text-xs text-gray-400">
                                No faculty found.
                            </div>
                        ) : (
                            filteredFaculties.map((fac) => {
                                const facId = String(fac._id);
                                const isChecked = normalizedSelected.includes(facId);
                                return (
                                    <button
                                        key={facId}
                                        type="button"
                                        onClick={() => handleToggle(facId)}
                                        className={`w-full text-left flex items-center gap-2.5 p-2 rounded-xl border transition-all cursor-pointer ${
                                            isChecked
                                                ? "bg-orange-50/80 border-orange-200"
                                                : "bg-white border-transparent hover:bg-gray-50"
                                        }`}
                                    >
                                        <span
                                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                                isChecked
                                                    ? "bg-orange-500 border-orange-500 text-white"
                                                    : "bg-white border-gray-300"
                                            }`}
                                        >
                                            {isChecked && <Check size={11} strokeWidth={3} />}
                                        </span>
                                        <span className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold text-xs shrink-0">
                                            {(fac.name || "F")[0].toUpperCase()}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-xs font-bold text-gray-900 truncate">
                                                {fac.name}
                                            </span>
                                            <span className="block text-[10px] text-gray-400 truncate">
                                                {fac.position || fac.role?.toUpperCase() || "Faculty"}
                                                {fac.departmentId?.name ? ` · ${fac.departmentId.name}` : ""}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>

                    {/* Footer Done Bar */}
                    <div className="px-3 py-2 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-gray-500 font-medium truncate">
                            {normalizedSelected.length} selected
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="px-3.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-all cursor-pointer shrink-0"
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
    const closeActionRef = useRef(null);

    const [applyPermission, { isLoading: isApplying }] = useApplyMyPermissionMutation();
    const [updatePermission, { isLoading: isUpdating }] = useUpdateMyPermissionMutation();
    const isLoading = isApplying || isUpdating;
    const { data: facultiesRes, isLoading: facultiesLoading } = useGetFacultiesQuery();

    const existingDocUrl = initialItem?.imageURL || "";
    const leaveDays = calculateDays(form.fromDate, form.toDate);
    const isDateInvalid = form.fromDate && form.toDate && new Date(form.toDate) < new Date(form.fromDate);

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
            closeActionRef.current?.();
        } catch (err) {
            toast.error(err?.data?.message || (isEditMode ? "Failed to update leave request." : "Failed to submit leave request."));
        }
    };

    const inputClasses = "w-full min-w-0 border border-gray-200 rounded-xl px-3 py-2.5 sm:py-2 text-sm text-gray-800 focus:outline-none focus:border-orange-400 focus:bg-white bg-gray-50 transition-all";
    const labelClasses = "block text-xs font-bold text-gray-700 mb-1 flex items-center justify-between";

    return (
        <BottomSheetModal
            ariaLabel={isEditMode ? "Edit Leave Request" : "Apply for Leave Request"}
            onClose={onClose}
            maxHeightClass="max-h-[92dvh] sm:max-h-[90vh]"
        >
            {(requestClose) => {
                closeActionRef.current = requestClose;
                return (
                <>
                    {/* Header */}
                    <div className="px-4 sm:px-6 pt-2.5 sm:pt-3.5 pb-3 border-b border-gray-100 bg-gray-50/70 shrink-0">
                        <div className="sm:hidden w-10 h-1 rounded-full bg-gray-300 mx-auto mb-2.5" />
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                                    {isEditMode ? <Pencil size={15} /> : <Plus size={17} />}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-black text-gray-900 truncate leading-tight">
                                        {isEditMode ? "Edit Leave Request" : "Apply Leave Request"}
                                    </h3>
                                    <p className="text-[11px] text-gray-400 truncate">
                                        {isEditMode ? "Update pending request details" : "Submit for faculty approval"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => requestClose()}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors shrink-0 cursor-pointer"
                                aria-label="Close"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-4 sm:px-6 py-4 space-y-4 overscroll-contain">
                        
                        {/* Reason Presets — horizontal swipe row on mobile, wrap on sm+ */}
                        <div>
                            <label className="text-xs font-bold text-gray-700 block mb-1.5">
                                Quick Reasons
                            </label>
                            <div className="flex overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap gap-1.5">
                                {REASON_PRESETS.map((preset, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => handlePresetClick(preset.text)}
                                        className="px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold bg-gray-100 hover:bg-orange-50 hover:text-orange-600 border border-transparent hover:border-orange-200 rounded-lg text-gray-600 transition-all whitespace-nowrap shrink-0 cursor-pointer"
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

                    {/* Date Pickers */}
                    <div>
                        <label className={labelClasses}>
                            <span>Leave Period <span className="text-red-500">*</span></span>
                        </label>
                        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                            <div>
                                <label htmlFor="leave-from-date" className="text-[10px] text-gray-400 block font-semibold mb-0.5">FROM DATE</label>
                                <input
                                    id="leave-from-date"
                                    type="date"
                                    required
                                    value={form.fromDate}
                                    onChange={e => setForm(p => ({ ...p, fromDate: e.target.value }))}
                                    className={inputClasses}
                                />
                            </div>
                            <div>
                                <label htmlFor="leave-to-date" className="text-[10px] text-gray-400 block font-semibold mb-0.5">TO DATE</label>
                                <input
                                    id="leave-to-date"
                                    type="date"
                                    required
                                    value={form.toDate}
                                    min={form.fromDate}
                                    onChange={e => setForm(p => ({ ...p, toDate: e.target.value }))}
                                    className={inputClasses}
                                />
                            </div>
                        </div>

                        {/* Real-time Duration Pill */}
                        {form.fromDate && form.toDate && (
                            <div className="mt-2">
                                {isDateInvalid ? (
                                    <p className="text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                                        <AlertCircle size={12} />
                                        To Date cannot be earlier than From Date.
                                    </p>
                                ) : (
                                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200/60 text-orange-800 text-xs font-medium">
                                        <Calendar size={13} className="text-orange-500 shrink-0" />
                                        <span>
                                            Duration: <strong className="font-bold">{leaveDays} {leaveDays === 1 ? "Day" : "Days"}</strong> ({formatDate(form.fromDate)} → {formatDate(form.toDate)})
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Faculty Assignment Multi-Select */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1">
                                <span>Assign Faculty</span>
                                <span className="text-red-500">*</span>
                            </label>
                            <span className="text-[10px] font-semibold text-gray-400">
                                Multi-select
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
                            <div className="mb-2 p-2.5 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2 min-w-0">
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
                                        className="px-2 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-bold text-gray-700 hover:bg-gray-100 transition"
                                    >
                                        View
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => setRemoveExistingDoc(true)}
                                        className="px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-600 hover:bg-rose-100 transition cursor-pointer"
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
                            <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl sm:rounded-2xl p-3.5 cursor-pointer hover:border-orange-400 hover:bg-orange-50/20 transition-all bg-gray-50/60">
                                <UploadCloud size={20} className="text-gray-400 mb-1" />
                                <span className="text-xs font-bold text-gray-700">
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
                                <div className="flex items-center gap-2 min-w-0">
                                    {filePreview ? (
                                        <img
                                            src={filePreview}
                                            alt="Preview"
                                            className="w-8 h-8 rounded-lg object-cover border border-emerald-300"
                                        />
                                    ) : (
                                        <FileText size={18} className="text-emerald-600 shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-emerald-950 truncate">{file.name}</p>
                                        <p className="text-[10px] text-emerald-600">
                                            {(file.size / 1024).toFixed(1)} KB
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={clearFile}
                                    className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors"
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                        )}
                        {fileErr && <p className="text-[11px] font-semibold text-rose-500 mt-1">{fileErr}</p>}
                    </div>
                </form>

                {/* Modal Footer — clean side-by-side thumb-friendly buttons */}
                <div className="grid grid-cols-2 gap-2.5 px-4 sm:px-6 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 bg-gray-50 border-t border-gray-100 shrink-0">
                    <button
                        type="button"
                        onClick={() => requestClose()}
                        className="h-11 sm:h-10 text-xs sm:text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors inline-flex items-center justify-center cursor-pointer"
                    >
                        <span>Cancel</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading || isDateInvalid || facultiesLoading}
                        className={`h-11 sm:h-10 text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            isLoading || isDateInvalid
                                ? "bg-orange-300 text-white cursor-not-allowed"
                                : "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xs"
                        }`}
                    >
                        {isLoading ? (
                            <>
                                <RefreshCw size={13} className="animate-spin" />
                                <span>{isEditMode ? "Saving..." : "Submitting..."}</span>
                            </>
                        ) : (
                            <>
                                <CheckCircle2 size={14} />
                                <span>{isEditMode ? "Save" : "Submit"}</span>
                            </>
                        )}
                    </button>
                </div>
                </>
                );
            }}
        </BottomSheetModal>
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
                <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
                    {getRelativeTime(item.uploadDate)}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                    {item.status === "pending" && onEdit && (
                        <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="px-2 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 text-[11px] font-bold transition-colors flex items-center gap-1 border border-orange-200 cursor-pointer whitespace-nowrap"
                        >
                            <Pencil size={11} />
                            Edit
                        </button>
                    )}
                    {item.status === "approved" && (
                        <button
                            type="button"
                            onClick={() => onOpenGatePass(item)}
                            className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold transition-colors flex items-center gap-1 border border-emerald-200 cursor-pointer whitespace-nowrap"
                        >
                            <ShieldCheck size={11} />
                            Pass
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => onOpenDetails(item)}
                        className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-orange-50 hover:text-orange-600 text-gray-600 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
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
        department: studentProfile.department || "",
        sessionName: studentProfile.sessionId?.name || "Active Session",
    };

    if (isLoading) {
        return <Loader page />;
    }

    return (
        <div className="max-w-[1600px] mx-auto w-full space-y-3.5 sm:space-y-4 pb-4 sm:pb-6">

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

            {/* ── Compact Header Card ── */}
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
                <div className="p-3.5 sm:p-5">
                    {/* Top Row: Title + Apply Button on ONE line */}
                    <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                            <h1 className="text-base sm:text-xl font-black text-gray-900 tracking-tight truncate">
                                Leave Requests
                            </h1>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 shrink-0">
                                {totalRequests}
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setApplyOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition-all duration-200 whitespace-nowrap shadow-xs cursor-pointer active:scale-[0.98] shrink-0"
                        >
                            <Plus size={15} />
                            <span>Apply Leave</span>
                        </button>
                    </div>

                    {/* Balanced Stat Pills & Progress Bar */}
                    <div className="mt-3 pt-3 border-t border-gray-100/80">
                        <div
                            className={`grid gap-2 sm:flex sm:items-center sm:flex-wrap ${
                                totalApprovedDays > 0 ? "grid-cols-2" : "grid-cols-3"
                            }`}
                        >
                            <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100 min-w-0">
                                <div className="w-2 h-2 rounded-full bg-orange-500 shrink-0 hidden sm:block" />
                                <span className="text-[11px] sm:text-xs font-bold text-orange-700 truncate">
                                    {approvalRate}% Rate
                                </span>
                            </div>
                            <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100 min-w-0">
                                <CheckCircle2 size={13} className="text-emerald-500 shrink-0 hidden sm:block" />
                                <span className="text-[11px] sm:text-xs font-bold text-emerald-700 truncate">
                                    {approvedCount} Approved
                                </span>
                            </div>
                            <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-100 min-w-0">
                                <Clock size={13} className="text-amber-500 shrink-0 hidden sm:block" />
                                <span className="text-[11px] sm:text-xs font-bold text-amber-700 truncate">
                                    {pendingCount} Pending
                                </span>
                            </div>
                            {totalApprovedDays > 0 && (
                                <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-yellow-50/80 border border-yellow-100 min-w-0">
                                    <Calendar size={13} className="text-yellow-600 shrink-0 hidden sm:block" />
                                    <span className="text-[11px] sm:text-xs font-bold text-yellow-700 truncate">
                                        {totalApprovedDays}d Total
                                    </span>
                                </div>
                            )}
                        </div>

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

            {/* ── Mobile & Tablet Status Tabs (lg:hidden) ── */}
            <div className="lg:hidden bg-gray-100/90 p-1 rounded-xl flex gap-1 text-[11px] sm:text-xs font-bold overflow-x-auto">
                {[
                    { key: "all", label: "All", count: sortedPermissions.length, activeCls: "bg-white text-gray-900 shadow-xs", badgeCls: "bg-gray-200 text-gray-700" },
                    { key: "pending", label: "Pending", count: byStatus.pending.length, activeCls: "bg-white text-amber-700 shadow-xs", badgeCls: "bg-amber-100 text-amber-800" },
                    { key: "approved", label: "Approved", count: byStatus.approved.length, activeCls: "bg-white text-emerald-700 shadow-xs", badgeCls: "bg-emerald-100 text-emerald-800" },
                    ...(byStatus.rejected.length > 0
                        ? [{ key: "rejected", label: "Rejected", count: byStatus.rejected.length, activeCls: "bg-white text-rose-700 shadow-xs", badgeCls: "bg-rose-100 text-rose-800" }]
                        : []),
                ].map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setMobileTab(tab.key)}
                        className={`flex-1 min-w-fit px-2.5 py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                            mobileTab === tab.key ? tab.activeCls : "text-gray-500 hover:text-gray-700"
                        }`}
                    >
                        <span>{tab.label}</span>
                        <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none ${tab.badgeCls}`}>
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {/* ── Mobile & Tablet Permissions List (lg:hidden) ── */}
            <div className="lg:hidden space-y-3">
                {mobileTab === "all" ? (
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
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                    (byStatus[mobileTab] || []).length === 0 ? (
                        <EmptyState
                            icon={Calendar}
                            title={`No ${mobileTab} requests`}
                            subtitle={mobileTab === "pending" ? "Submit a new leave request." : `No ${mobileTab} requests yet.`}
                            actionText={mobileTab === "pending" ? "Apply Now" : undefined}
                            onAction={mobileTab === "pending" ? () => setApplyOpen(true) : undefined}
                            compact
                        />
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(byStatus[mobileTab] || []).map(item => (
                                <PermissionCard
                                    key={item._id}
                                    item={item}
                                    onOpenDetails={(it) => setSelectedDetail(it)}
                                    onOpenGatePass={(it) => setSelectedGatePass(it)}
                                    onEdit={(it) => setEditingItem(it)}
                                />
                            ))}
                        </div>
                    )
                )}

                {sortedPermissions.length === 0 && (
                    <EmptyState
                        icon={Calendar}
                        title="No leave requests yet"
                        subtitle="Submit a leave request for faculty approval."
                        actionText="Apply Leave"
                        onAction={() => setApplyOpen(true)}
                    />
                )}
            </div>

            {/* ── Desktop Controls & View (hidden lg:block) ── */}
            <div className="hidden lg:block space-y-4">
                
                {/* Desktop Filter Bar & View Switcher */}
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setDesktopFilter("all")}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                desktopFilter === "all"
                                    ? "bg-gray-900 text-white shadow-xs"
                                    : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                            }`}
                        >
                            <span>All</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                                desktopFilter === "all" ? "bg-gray-700 text-white" : "bg-gray-100 text-gray-600"
                            }`}>
                                {sortedPermissions.length}
                            </span>
                        </button>
                        {STATUS_COLS.map(col => {
                            const count = byStatus[col.key].length;
                            const isActive = desktopFilter === col.key;
                            return (
                                <button
                                    key={col.key}
                                    type="button"
                                    onClick={() => setDesktopFilter(col.key)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                        isActive
                                            ? "bg-orange-500 text-white shadow-xs"
                                            : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                                    }`}
                                >
                                    <span>{col.label}</span>
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                                        isActive ? "bg-orange-700 text-white" : "bg-gray-100 text-gray-600"
                                    }`}>
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Sort & View Switcher */}
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="w-40">
                            <SelectDropdown
                                value={sortBy}
                                onChange={val => setSortBy(val)}
                                options={SORT_OPTIONS}
                                placeholder="Sort by"
                                align="right"
                                usePortal
                                buttonClassName="w-full flex items-center justify-between gap-1.5 px-3 py-1.5 text-xs border border-gray-200 hover:border-orange-500 bg-white rounded-xl text-gray-700 font-semibold transition-all shadow-2xs focus:outline-none cursor-pointer"
                                menuClassName="min-w-[160px] max-w-[calc(100vw-1rem)] text-xs shadow-xl"
                            />
                        </div>

                        <div className="flex items-center p-0.5 bg-gray-100 rounded-xl border border-gray-200">
                            <button
                                type="button"
                                onClick={() => setViewMode("kanban")}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    viewMode === "kanban" ? "bg-white text-orange-600 shadow-2xs" : "text-gray-500 hover:text-gray-700"
                                }`}
                                title="Board View"
                            >
                                <LayoutGrid size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode("list")}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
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
                        actionText="Apply Leave"
                        onAction={() => setApplyOpen(true)}
                    />
                ) : viewMode === "list" ? (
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
                ) : desktopFilter !== "all" ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {desktopFilteredPermissions.map(item => (
                            <PermissionCard
                                key={item._id}
                                item={item}
                                onOpenDetails={(it) => setSelectedDetail(it)}
                                onOpenGatePass={(it) => setSelectedGatePass(it)}
                                onEdit={(it) => setEditingItem(it)}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-3 gap-3.5 xl:gap-4 items-start">
                        {STATUS_COLS.map(col => {
                            const items = byStatus[col.key];
                            return (
                                <div key={col.key} className={`rounded-2xl border ${col.border} ${col.colBg} p-3 xl:p-3.5 space-y-2.5 min-w-0`}>
                                    <div className="flex items-center justify-between px-1">
                                        <div className="flex items-center gap-2">
                                            <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                                            <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">{col.label}</h3>
                                        </div>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${col.badge}`}>
                                            {items.length}
                                        </span>
                                    </div>

                                    <div className="space-y-2.5">
                                        {items.length === 0 ? (
                                            <div className="p-6 text-center bg-white/70 rounded-xl border border-dashed border-gray-200">
                                                <col.icon size={20} className={`${col.emptyIcon} mx-auto mb-1`} />
                                                <p className="text-[11px] font-medium text-gray-400">No {col.label.toLowerCase()} requests</p>
                                                {col.key === "pending" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setApplyOpen(true)}
                                                        className="mt-2 text-xs font-semibold text-orange-500 hover:underline cursor-pointer"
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
