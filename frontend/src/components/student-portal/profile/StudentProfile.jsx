import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
    User, GraduationCap, Lock, ShieldCheck, CheckCircle2,
    Phone, Mail, MapPin, Calendar, Building,
    X, Eye, EyeOff, RefreshCw, Award, Layers, BookOpen,
    Clock, HeartHandshake, ChevronRight, FileText
} from "lucide-react";
import {
    useGetMyStudentProfileQuery,
    useChangeMyStudentPasswordMutation,
    useGetMyStudentLevelHistoryQuery,
} from "../../../redux/api/studentApi";
import Loader from "../../shared/loader/Loader";
import InternshipHistorySection from "../../shared/InternshipHistorySection";

const formatDate = (d) =>
    d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

const inputCls =
    "w-full min-w-0 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-orange-500 focus:bg-white bg-gray-50/70 pr-10 transition-all duration-200 text-gray-800 placeholder:text-gray-400";
const labelCls = "block text-xs font-bold text-gray-700 mb-1.5";

// ── Password Field ────────────────────────────────────────────────────────────
const PasswordField = ({ field, label, showKey, show, setShow, form, setForm }) => (
    <div>
        <label className={labelCls}>
            {label} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
            <input
                type={show[showKey] ? "text" : "password"}
                value={form[field]}
                onChange={(e) => setForm((p) => ({ ...p, [field]: e.target.value }))}
                placeholder={label}
                className={inputCls}
            />
            <button
                type="button"
                onClick={() => setShow((p) => ({ ...p, [showKey]: !p[showKey] }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1.5 cursor-pointer"
                aria-label="Toggle password visibility"
            >
                {show[showKey] ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
        </div>
    </div>
);

// ── Change Password Modal (Smooth Bottom-Sheet on Mobile) ─────────────────────
const ChangePasswordModal = ({ onClose }) => {
    const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
    const [show, setShow] = useState({ current: false, new: false, confirm: false });
    const [isVisible, setIsVisible] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const closeTimerRef = useRef(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const [changePassword, { isLoading }] = useChangeMyStudentPasswordMutation();

    const requestClose = () => {
        if (closeTimerRef.current) return;
        setIsClosing(true);
        setIsVisible(false);
        closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            onCloseRef.current?.();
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

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isLoading) return;
        if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
            toast.error("All fields are required");
            return;
        }
        if (form.newPassword.length < 6) {
            toast.error("New password must be at least 6 characters");
            return;
        }
        if (form.newPassword !== form.confirmPassword) {
            toast.error("New passwords do not match");
            return;
        }
        try {
            await changePassword({
                currentPassword: form.currentPassword,
                newPassword: form.newPassword,
            }).unwrap();
            const rawStored = localStorage.getItem("studentData");
            if (rawStored) {
                try {
                    const current = JSON.parse(rawStored);
                    current.mustChangePassword = false;
                    localStorage.setItem("studentData", JSON.stringify(current));
                } catch {
                    // ignore storage error
                }
            }
            toast.success("Password changed successfully!");
            requestClose();
        } catch (err) {
            toast.error(err?.data?.message || "Failed to change password");
        }
    };

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden sm:overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Change Password"
        >
            <div
                onClick={requestClose}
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
                className={`relative z-10 bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md overflow-hidden border border-gray-100 sm:my-auto max-h-[92dvh] sm:max-h-[90vh] flex flex-col motion-reduce:!transition-none will-change-transform ${
                    isVisible
                        ? "translate-y-0 opacity-100 sm:scale-100"
                        : "translate-y-full opacity-100 sm:translate-y-6 sm:scale-95 sm:opacity-0"
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-4 sm:px-5 pt-2.5 sm:pt-4 pb-3 border-b border-gray-100 bg-gray-50/70 shrink-0">
                    <div className="sm:hidden w-10 h-1 bg-gray-300 rounded-full mx-auto mb-2.5" />
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                                <Lock size={16} />
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-gray-900 leading-tight">Change Password</h3>
                                <p className="text-[11px] text-gray-400">Update login password</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={requestClose}
                            aria-label="Close"
                            className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 overscroll-contain">
                    <PasswordField
                        field="currentPassword"
                        label="Current Password"
                        showKey="current"
                        show={show}
                        setShow={setShow}
                        form={form}
                        setForm={setForm}
                    />
                    <PasswordField
                        field="newPassword"
                        label="New Password (min 6 chars)"
                        showKey="new"
                        show={show}
                        setShow={setShow}
                        form={form}
                        setForm={setForm}
                    />
                    <PasswordField
                        field="confirmPassword"
                        label="Confirm New Password"
                        showKey="confirm"
                        show={show}
                        setShow={setShow}
                        form={form}
                        setForm={setForm}
                    />
                </form>

                {/* Footer */}
                <div className="grid grid-cols-2 gap-2.5 px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 bg-gray-50/80 border-t border-gray-100 shrink-0">
                    <button
                        type="button"
                        onClick={requestClose}
                        className="h-11 sm:h-10 text-xs sm:text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading}
                        style={
                            !isLoading
                                ? {
                                      background:
                                          "linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)",
                                  }
                                : undefined
                        }
                        className={`h-11 sm:h-10 text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            isLoading
                                ? "bg-orange-300 text-white cursor-not-allowed"
                                : "hover:opacity-95 text-white shadow-xs active:scale-[0.98]"
                        }`}
                    >
                        {isLoading ? (
                            <>
                                <RefreshCw size={13} className="animate-spin" />
                                <span>Updating...</span>
                            </>
                        ) : (
                            <>
                                <CheckCircle2 size={14} />
                                <span>Update</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// ── Native App Grouped Row ────────────────────────────────────────────────────
const InfoRow = ({ icon: Icon, label, value, href, accent = false, stackOnLong = false }) => {
    const content = (
        <div
            className={`flex ${
                stackOnLong ? "flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between" : "items-center justify-between gap-3"
            } px-3.5 sm:px-4 py-3`}
        >
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
                <span
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        accent
                            ? "bg-orange-50 text-orange-600 border border-orange-100"
                            : "bg-gray-50 text-gray-500 border border-gray-100"
                    }`}
                >
                    {Icon && <Icon size={14} />}
                </span>
                <span className="text-xs font-medium text-gray-500 whitespace-nowrap">{label}</span>
            </div>

            {href && value && value !== "—" ? (
                <span className="text-xs sm:text-[13px] font-bold text-orange-600 truncate min-w-0 text-right">
                    {value}
                </span>
            ) : (
                <span
                    className={`text-xs sm:text-[13px] font-bold text-gray-900 min-w-0 ${
                        stackOnLong ? "pl-9 sm:pl-0 sm:text-right break-words" : "text-right break-words"
                    }`}
                >
                    {value || "—"}
                </span>
            )}
        </div>
    );

    if (href && value && value !== "—") {
        return (
            <a href={href} className="block hover:bg-orange-50/40 active:bg-orange-50 transition-colors">
                {content}
            </a>
        );
    }

    return content;
};

// ── Native App Action Menu Row ────────────────────────────────────────────────
const ActionRow = ({ icon: Icon, iconTone, label, badge, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="w-full flex items-center justify-between gap-3 px-3.5 sm:px-4 py-3 hover:bg-orange-50/40 active:bg-orange-50 transition-colors text-left cursor-pointer"
    >
        <div className="flex items-center gap-2.5 min-w-0">
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}>
                <Icon size={15} />
            </span>
            <span className="text-xs sm:text-sm font-bold text-gray-800 truncate">{label}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
            {badge}
            <ChevronRight size={16} className="text-gray-300" />
        </div>
    </button>
);

// ── Grouped Card Shell ────────────────────────────────────────────────────────
const SectionCard = ({ title, rightBadge, children, className = "" }) => (
    <section className={className}>
        <div className="flex items-center justify-between px-1.5 mb-1.5">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
                {title}
            </h3>
            {rightBadge}
        </div>
        <div className="bg-white border border-gray-100 rounded-2xl shadow-xs divide-y divide-gray-100 overflow-hidden">
            {children}
        </div>
    </section>
);

// ── Main Student Profile Component ───────────────────────────────────────────
export default function StudentProfile() {
    const navigate = useNavigate();
    const [pwdModal, setPwdModal] = useState(false);

    const { data, isLoading } = useGetMyStudentProfileQuery();
    const { data: levelHistoryResponse } = useGetMyStudentLevelHistoryQuery();

    const raw = data?.data || {};
    const name = `${raw.firstName || ""} ${raw.lastName || ""}`.trim() || "Student";
    const initials = name
        .split(" ")
        .map((n) => n[0] || "")
        .join("")
        .slice(0, 2)
        .toUpperCase() || "ST";

    const departmentName = raw.subDepartmentId?.departmentId?.name || raw.departmentId?.name || "ITEG";
    const subDepartmentName = raw.subDepartmentId?.name || "TECH";

    const permissions =
        Array.isArray(raw.permissions) && raw.permissions.length > 0
            ? raw.permissions
            : raw.permissionDetails?.status
            ? [raw.permissionDetails]
            : [];
    const totalLeaves = raw.leaveStats?.total ?? permissions.length;
    const approvedLeaves =
        raw.leaveStats?.approved ?? permissions.filter((p) => (p.status || "").toLowerCase() === "approved").length;
    const rejectedLeaves =
        raw.leaveStats?.rejected ?? permissions.filter((p) => (p.status || "").toLowerCase() === "rejected").length;
    const pendingLeaves =
        raw.leaveStats?.pending ?? permissions.filter((p) => (p.status || "").toLowerCase() === "pending").length;

    const daysInSubLevel = useMemo(() => {
        if (!raw) return null;
        const currentSubLevelId = raw.currentSubLevelId?._id || raw.currentSubLevelId;
        if (!currentSubLevelId) return null;

        let entryDate = null;
        const history = levelHistoryResponse?.data;
        if (Array.isArray(history)) {
            const currentProgress = history.find(
                (h) => (h.subLevelId?._id || h.subLevelId)?.toString() === currentSubLevelId.toString()
            );
            if (currentProgress) {
                entryDate = currentProgress.startedAt || currentProgress.createdAt;
            }
            if (!entryDate) {
                const completedProgress = [...history]
                    .filter((h) => h.status === "completed" && h.completedAt)
                    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
                if (completedProgress.length > 0) {
                    entryDate = completedProgress[0].completedAt;
                }
            }
        }
        if (!entryDate) {
            entryDate = raw.createdAt;
        }
        if (!entryDate) return null;

        const diffTime = Math.abs(new Date() - new Date(entryDate));
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        return diffDays === 0 ? "Today" : diffDays === 1 ? "1 Day" : `${diffDays} Days`;
    }, [raw, levelHistoryResponse]);

    if (isLoading) {
        return <Loader page />;
    }

    const statusStyle =
        raw.status === "Active"
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : raw.status === "Placed"
            ? "bg-orange-50 text-orange-700 border-orange-200"
            : raw.status === "Dropped"
            ? "bg-rose-50 text-rose-700 border-rose-200"
            : "bg-gray-100 text-gray-700 border-gray-200";

    const subLevelLabel = raw.currentSubLevelId?.name || "1A";

    return (
        <div className="max-w-[1600px] mx-auto w-full space-y-4 sm:space-y-5 pb-4 sm:pb-6">
            {pwdModal && <ChangePasswordModal onClose={() => setPwdModal(false)} />}

            {/* ── App-Style Profile Hero Card ── */}
            <div className="bg-white border border-gray-100 rounded-3xl overflow-hidden shadow-xs">
                {/* Theme-Adaptive Gradient Cover Strip */}
                <div
                    className="h-24 sm:h-28 w-full relative overflow-hidden"
                    style={{
                        background:
                            "linear-gradient(135deg, var(--primary-darker) 0%, var(--primary) 55%, var(--primary-dark) 100%)",
                    }}
                >
                    <div className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-white/15 blur-2xl pointer-events-none" />
                    <div className="absolute -bottom-10 -left-4 w-36 h-36 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                    <div
                        className="absolute inset-0 opacity-15 pointer-events-none"
                        style={{
                            backgroundImage:
                                "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)",
                            backgroundSize: "18px 18px",
                        }}
                    />
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/95 text-gray-800 shadow-xs">
                            <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                    raw.status === "Active"
                                        ? "bg-emerald-500"
                                        : raw.status === "Dropped"
                                        ? "bg-rose-500"
                                        : "bg-orange-500"
                                }`}
                            />
                            {raw.status || "Active"}
                        </span>
                    </div>
                </div>

                <div className="px-4 sm:px-6 pb-4 sm:pb-5">
                    {/* Avatar + Identity */}
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3.5 -mt-12 sm:-mt-14 relative z-10">
                        <div className="flex flex-col items-center md:flex-row md:items-end gap-3 sm:gap-4 text-center md:text-left">
                            <div className="relative shrink-0">
                                {raw.image ? (
                                    <img
                                        src={raw.image}
                                        alt={name}
                                        className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white shadow-lg ring-2 ring-orange-100 bg-white"
                                    />
                                ) : (
                                    <div
                                        className="w-24 h-24 sm:w-28 sm:h-28 rounded-full text-white flex items-center justify-center text-3xl sm:text-4xl font-black border-4 border-white shadow-lg ring-2 ring-orange-100"
                                        style={{
                                            background:
                                                "linear-gradient(135deg, var(--primary-dark) 0%, var(--primary) 100%)",
                                        }}
                                    >
                                        {initials}
                                    </div>
                                )}
                                <span
                                    className="absolute bottom-1.5 right-1.5 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white"
                                    title={raw.status || "Active"}
                                />
                            </div>

                            <div className="space-y-1 md:pb-1.5 min-w-0">
                                <div className="flex items-center justify-center md:justify-start gap-1.5 flex-wrap">
                                    <h1 className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight break-words">
                                        {name}
                                    </h1>
                                    <CheckCircle2 size={17} className="text-emerald-500 shrink-0" />
                                </div>

                                <p className="text-xs sm:text-sm font-semibold text-gray-500">
                                    {raw.course || "Student"} · {departmentName} ({subDepartmentName})
                                </p>

                                <div className="flex items-center justify-center md:justify-start gap-1.5 flex-wrap pt-0.5">
                                    {raw.isFTP && (
                                        <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                                            <Award size={11} /> FTP
                                        </span>
                                    )}
                                    {raw.sessionId?.name && (
                                        <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600">
                                            {raw.sessionId.name}
                                        </span>
                                    )}
                                    {raw.currentLevelId?.name && (
                                        <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-100">
                                            {raw.currentLevelId.name} › {subLevelLabel}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Quick App Action Buttons */}
                        <div className="grid grid-cols-2 md:flex items-center gap-2 w-full md:w-auto shrink-0 md:pb-1.5">
                            <button
                                type="button"
                                onClick={() => setPwdModal(true)}
                                style={{
                                    background:
                                        "linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)",
                                }}
                                className="h-10 sm:h-9 inline-flex items-center justify-center gap-1.5 px-4 text-xs font-bold text-white hover:opacity-95 rounded-xl transition-all shadow-xs active:scale-[0.98] cursor-pointer whitespace-nowrap"
                            >
                                <Lock size={14} />
                                <span>Password</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate("/student-portal/settings")}
                                className="h-10 sm:h-9 inline-flex items-center justify-center gap-1.5 px-4 text-xs font-bold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-xl transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                            >
                                <ShieldCheck size={14} />
                                <span>Security</span>
                            </button>
                        </div>
                    </div>

                    {/* App-Style 3-Stat Bar with Hairline Dividers */}
                    <div className="grid grid-cols-3 divide-x divide-gray-100 mt-4 pt-3.5 border-t border-gray-100 text-center">
                        <div className="px-2">
                            <p className="text-sm sm:text-base font-black text-gray-900 leading-tight truncate">
                                {subLevelLabel}
                            </p>
                            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mt-0.5 truncate">
                                {daysInSubLevel || "Level"}
                            </p>
                        </div>
                        <div className="px-2">
                            <p className="text-sm sm:text-base font-black text-gray-900 leading-tight truncate">
                                {departmentName}
                            </p>
                            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mt-0.5 truncate">
                                {subDepartmentName}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate("/student-portal/leave-request")}
                            className="px-2 hover:bg-orange-50/50 rounded-xl transition-colors cursor-pointer"
                        >
                            <p className="text-sm sm:text-base font-black text-orange-600 leading-tight">
                                {totalLeaves}
                            </p>
                            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mt-0.5">
                                Leaves
                            </p>
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Main Content: Native App Stacked Groups on Mobile, Balanced 2-Col on Desktop ── */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
                {/* Left Column: Account Menu, Academic & Leave Summary */}
                <div className="lg:col-span-5 space-y-4 sm:space-y-5 min-w-0">
                    {/* Quick Account Menu */}
                    <SectionCard title="Quick Menu">
                        <ActionRow
                            icon={FileText}
                            iconTone="bg-orange-50 text-orange-600 border border-orange-100"
                            label="Report Card"
                            onClick={() => navigate("/student-portal/report-card")}
                        />
                        <ActionRow
                            icon={Calendar}
                            iconTone="bg-amber-50 text-amber-600 border border-amber-100"
                            label="Leave Requests"
                            badge={
                                pendingLeaves > 0 ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                                        {pendingLeaves} pending
                                    </span>
                                ) : (
                                    <span className="text-[11px] font-semibold text-gray-400">
                                        {approvedLeaves}/{totalLeaves}
                                    </span>
                                )
                            }
                            onClick={() => navigate("/student-portal/leave-request")}
                        />
                        <ActionRow
                            icon={ShieldCheck}
                            iconTone="bg-emerald-50 text-emerald-600 border border-emerald-100"
                            label="2FA & Passkeys"
                            onClick={() => navigate("/student-portal/settings")}
                        />
                        <ActionRow
                            icon={Lock}
                            iconTone="bg-gray-100 text-gray-600 border border-gray-200/70"
                            label="Change Password"
                            onClick={() => setPwdModal(true)}
                        />
                    </SectionCard>

                    {/* Academic Details */}
                    <SectionCard
                        title="Academic"
                        rightBadge={
                            raw.sessionId?.name ? (
                                <span className="text-[10px] font-bold text-orange-600">
                                    {raw.sessionId.name}
                                </span>
                            ) : null
                        }
                    >
                        <InfoRow icon={Building} label="Department" value={departmentName} accent />
                        <InfoRow icon={Layers} label="Sub Department" value={subDepartmentName} accent />
                        <InfoRow icon={BookOpen} label="Course" value={raw.course} />
                        <InfoRow icon={Award} label="Stream" value={raw.stream} />
                        <InfoRow icon={Clock} label="Level" value={raw.currentLevelId?.name} />
                        <InfoRow
                            icon={GraduationCap}
                            label="SubLevel"
                            value={
                                raw.currentSubLevelId?.name
                                    ? `${raw.currentSubLevelId.name}${daysInSubLevel ? ` (${daysInSubLevel})` : ""}`
                                    : "—"
                            }
                        />
                        <InfoRow icon={Award} label="Track" value={raw.track || raw.techno} />
                        <InfoRow icon={User} label="Category" value={raw.category} />
                        <InfoRow
                            icon={BookOpen}
                            label="Syllabus"
                            value={raw.syllabusVersionId?.title || raw.syllabusVersionId?.version || "Active Version"}
                        />
                    </SectionCard>

                    {/* Leave Summary Mini Strip */}
                    <section>
                        <div className="flex items-center justify-between px-1.5 mb-1.5">
                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
                                Leave Summary
                            </h3>
                            <button
                                type="button"
                                onClick={() => navigate("/student-portal/leave-request")}
                                className="text-[11px] font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-0.5 cursor-pointer"
                            >
                                <span>View All</span>
                                <ChevronRight size={13} />
                            </button>
                        </div>
                        <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-3 grid grid-cols-4 gap-2 text-center">
                            <div className="rounded-xl bg-gray-50 border border-gray-100 py-2.5 px-1">
                                <span className="text-base sm:text-lg font-black text-gray-900 block leading-tight">
                                    {totalLeaves}
                                </span>
                                <span className="text-[9px] sm:text-[10px] font-bold text-gray-400 uppercase mt-0.5 block">
                                    Total
                                </span>
                            </div>
                            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 py-2.5 px-1">
                                <span className="text-base sm:text-lg font-black text-emerald-700 block leading-tight">
                                    {approvedLeaves}
                                </span>
                                <span className="text-[9px] sm:text-[10px] font-bold text-emerald-600 uppercase mt-0.5 block">
                                    Approved
                                </span>
                            </div>
                            <div className="rounded-xl bg-amber-50/70 border border-amber-100 py-2.5 px-1">
                                <span className="text-base sm:text-lg font-black text-amber-700 block leading-tight">
                                    {pendingLeaves}
                                </span>
                                <span className="text-[9px] sm:text-[10px] font-bold text-amber-600 uppercase mt-0.5 block">
                                    Pending
                                </span>
                            </div>
                            <div className="rounded-xl bg-rose-50/70 border border-rose-100 py-2.5 px-1">
                                <span className="text-base sm:text-lg font-black text-rose-700 block leading-tight">
                                    {rejectedLeaves}
                                </span>
                                <span className="text-[9px] sm:text-[10px] font-bold text-rose-600 uppercase mt-0.5 block">
                                    Rejected
                                </span>
                            </div>
                        </div>
                    </section>
                </div>

                {/* Right Column: Personal, Contact & Address, Internship History */}
                <div className="lg:col-span-7 space-y-4 sm:space-y-5 min-w-0">
                    {/* Personal Details */}
                    <SectionCard title="Personal">
                        <InfoRow icon={User} label="Full Name" value={name} />
                        <InfoRow icon={ShieldCheck} label="ABC ID" value={raw.abcId} />
                        <InfoRow icon={User} label="Gender" value={raw.gender} />
                        <InfoRow icon={Calendar} label="Date of Birth" value={formatDate(raw.dob)} />
                        <InfoRow icon={HeartHandshake} label="Father" value={raw.fatherName} />
                        <InfoRow icon={HeartHandshake} label="Mother" value={raw.motherName} />
                    </SectionCard>

                    {/* Contact & Address */}
                    <SectionCard title="Contact & Address">
                        <InfoRow
                            icon={Phone}
                            label="Student Mobile"
                            value={raw.studentMobile}
                            href={raw.studentMobile ? `tel:${raw.studentMobile}` : undefined}
                        />
                        <InfoRow
                            icon={Phone}
                            label="Parent Mobile"
                            value={raw.parentMobile}
                            href={raw.parentMobile ? `tel:${raw.parentMobile}` : undefined}
                        />
                        <InfoRow
                            icon={Mail}
                            label="Email"
                            value={raw.email}
                            href={raw.email ? `mailto:${raw.email}` : undefined}
                        />
                        <InfoRow icon={MapPin} label="Village / Town" value={raw.village} stackOnLong />
                        <InfoRow icon={MapPin} label="Address" value={raw.address} stackOnLong />
                    </SectionCard>

                    <InternshipHistorySection
                        student={raw}
                        className="rounded-2xl border-gray-100"
                    />
                </div>
            </div>
        </div>
    );
}
