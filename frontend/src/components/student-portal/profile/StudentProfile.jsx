import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
    User, GraduationCap, Lock, ShieldCheck, CheckCircle2,
    Phone, Mail, MapPin, Calendar, Building,
    X, Eye, EyeOff, RefreshCw, Award, Layers, BookOpen,
    Clock, HeartHandshake, Sparkles, ChevronRight, AlertCircle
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

const ic = "w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-orange-500 focus:bg-white bg-gray-50/70 pr-10 transition-all duration-200 text-gray-800 placeholder:text-gray-400";
const lc = "block text-xs font-bold text-gray-700 mb-1.5";

// ── Password Field ────────────────────────────────────────────────────────────
const PasswordField = ({ field, label, showKey, show, setShow, form, setForm }) => (
    <div>
        <label className={lc}>{label} <span className="text-red-500">*</span></label>
        <div className="relative">
            <input
                type={show[showKey] ? "text" : "password"}
                value={form[field]}
                onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))}
                placeholder={label}
                className={ic}
            />
            <button
                type="button"
                onClick={() => setShow(p => ({ ...p, [showKey]: !p[showKey] }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
                aria-label="Toggle password visibility"
            >
                {show[showKey] ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
        </div>
    </div>
);

// ── Change Password Modal ─────────────────────────────────────────────────────
const ChangePasswordModal = ({ onClose }) => {
    const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
    const [show, setShow] = useState({ current: false, new: false, confirm: false });
    const [changePassword, { isLoading }] = useChangeMyStudentPasswordMutation();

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

    const handleSubmit = async (e) => {
        e.preventDefault();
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
            await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }).unwrap();
            const rawStored = localStorage.getItem("studentData");
            if (rawStored) {
                try {
                    const current = JSON.parse(rawStored);
                    current.mustChangePassword = false;
                    localStorage.setItem("studentData", JSON.stringify(current));
                } catch (_) {}
            }
            toast.success("Password changed successfully!");
            onClose();
        } catch (err) {
            toast.error(err?.data?.message || "Failed to change password");
        }
    };

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100 max-h-[85vh] flex flex-col"
                style={{ maxHeight: "85dvh" }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="Change Password"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 sm:py-4 border-b border-gray-100 bg-gray-50/70 shrink-0">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shadow-2xs shrink-0">
                            <Lock size={16} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold text-gray-900 truncate">Change Password</h3>
                            <p className="text-[11px] sm:text-xs text-gray-400 truncate">Update account login security</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close change password modal"
                        className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-gray-200 text-gray-400 transition-colors cursor-pointer shrink-0"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto overscroll-contain flex-1">
                    <PasswordField field="currentPassword" label="Current Password" showKey="current" show={show} setShow={setShow} form={form} setForm={setForm} />
                    <PasswordField field="newPassword" label="New Password (min 6 chars)" showKey="new" show={show} setShow={setShow} form={form} setForm={setForm} />
                    <PasswordField field="confirmPassword" label="Confirm New Password" showKey="confirm" show={show} setShow={setShow} form={form} setForm={setForm} />
                </form>

                {/* Footer */}
                <div className="flex items-center gap-2.5 sm:gap-3 px-4 sm:px-5 py-3 sm:py-4 bg-gray-50/80 border-t border-gray-100 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 min-h-[42px] py-2.5 text-xs sm:text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 active:scale-[0.98] transition-all cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading}
                        className={`flex-[1.3] min-h-[42px] py-2.5 text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                            isLoading
                                ? "bg-orange-300 text-white cursor-not-allowed"
                                : "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xs active:scale-[0.98]"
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
                                <span>Update Password</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// ── Detail Tile Component ─────────────────────────────────────────────────────
const DetailTile = ({ icon: Icon, label, value, isLink, linkType, badge, fullWidth, highlight }) => (
    <div
        className={`min-w-0 rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border transition-all duration-150 flex items-start gap-2 sm:gap-3 ${
            highlight
                ? "bg-orange-50/40 border-orange-200/80 hover:bg-orange-50/70"
                : "bg-white border-gray-100/90 hover:border-orange-200 hover:bg-orange-50/20"
        } ${fullWidth ? "col-span-2 md:col-span-3" : "col-span-1"}`}
    >
        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-2xs ${
            highlight ? "bg-orange-100 text-orange-600" : "bg-gray-50 text-gray-500 border border-gray-100"
        }`}>
            {Icon && <Icon size={13} className="shrink-0" />}
        </div>
        <div className="min-w-0 flex-1">
            <span className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-gray-400 block truncate">
                {label}
            </span>
            {badge ? (
                <div className="mt-0.5 sm:mt-1">
                    <span className="inline-flex items-center text-[11px] sm:text-xs font-extrabold px-2 sm:px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 max-w-full truncate">
                        {value || "—"}
                    </span>
                </div>
            ) : isLink && value && value !== "—" ? (
                <a
                    href={linkType === "tel" ? `tel:${value}` : `mailto:${value}`}
                    className="text-xs sm:text-sm font-bold text-orange-600 hover:text-orange-700 hover:underline mt-0.5 block break-all sm:truncate"
                >
                    {value}
                </a>
            ) : (
                <p className="text-xs sm:text-sm font-bold text-gray-900 mt-0.5 break-words leading-snug">
                    {value || "—"}
                </p>
            )}
        </div>
    </div>
);

// ── Main Student Profile Component ───────────────────────────────────────────
export default function StudentProfile() {
    const navigate = useNavigate();
    const [pwdModal, setPwdModal] = useState(false);
    const [activeTab, setActiveTab] = useState("all"); // "all" | "academic" | "personal" | "leaves"

    const { data, isLoading } = useGetMyStudentProfileQuery();
    const { data: levelHistoryResponse } = useGetMyStudentLevelHistoryQuery();

    const raw = data?.data || {};
    const name = `${raw.firstName || ""} ${raw.lastName || ""}`.trim() || "Student";
    const initials = name.split(" ").map(n => n[0] || "").join("").slice(0, 2).toUpperCase() || "ST";

    // Department & Sub Department resolution
    const departmentName = raw.subDepartmentId?.departmentId?.name || raw.departmentId?.name || "ITEG";
    const subDepartmentName = raw.subDepartmentId?.name || "TECH";

    const permissions = Array.isArray(raw.permissions) && raw.permissions.length > 0
        ? raw.permissions
        : (raw.permissionDetails?.status ? [raw.permissionDetails] : []);
    const totalLeaves = raw.leaveStats?.total ?? permissions.length;
    const approvedLeaves = raw.leaveStats?.approved ?? permissions.filter(p => (p.status || "").toLowerCase() === "approved").length;
    const rejectedLeaves = raw.leaveStats?.rejected ?? permissions.filter(p => (p.status || "").toLowerCase() === "rejected").length;
    const pendingLeaves = raw.leaveStats?.pending ?? permissions.filter(p => (p.status || "").toLowerCase() === "pending").length;

    // Time spent in active sublevel
    const daysInSubLevel = useMemo(() => {
        if (!raw) return null;
        const currentSubLevelId = raw.currentSubLevelId?._id || raw.currentSubLevelId;
        if (!currentSubLevelId) return null;

        let entryDate = null;
        const history = levelHistoryResponse?.data;
        if (Array.isArray(history)) {
            const currentProgress = history.find(h =>
                (h.subLevelId?._id || h.subLevelId)?.toString() === currentSubLevelId.toString()
            );
            if (currentProgress) {
                entryDate = currentProgress.startedAt || currentProgress.createdAt;
            }
            if (!entryDate) {
                const completedProgress = [...history]
                    .filter(h => h.status === 'completed' && h.completedAt)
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
        raw.status === "Active" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
        raw.status === "Placed" ? "bg-orange-50 text-orange-700 border-orange-200" :
        raw.status === "Dropped" ? "bg-rose-50 text-rose-700 border-rose-200" :
        "bg-gray-100 text-gray-700 border-gray-200";

    return (
        <div className="space-y-3 sm:space-y-5 pb-6 sm:pb-10">
            {pwdModal && <ChangePasswordModal onClose={() => setPwdModal(false)} />}

            {/* ── Compact Unified Hero Profile Banner ── */}
            <div className="bg-white border border-gray-100 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs relative">
                {/* Top Orange Accent Stripe */}
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />

                <div className="px-3.5 py-3.5 sm:p-6 lg:p-7">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-5">
                        
                        {/* Left: Avatar + Identity + Tags (Horizontal even on mobile for compact top) */}
                        <div className="flex items-start gap-3 sm:gap-5 w-full lg:w-auto min-w-0">
                            
                            {/* Photo (Read-only for Student) */}
                            <div className="relative shrink-0">
                                {raw.image ? (
                                    <img
                                        src={raw.image}
                                        alt={name}
                                        className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl object-cover border-2 border-white shadow-md ring-2 ring-orange-100"
                                    />
                                ) : (
                                    <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center text-xl sm:text-3xl font-black shadow-md ring-2 ring-orange-100">
                                        {initials}
                                    </div>
                                )}
                            </div>

                            {/* Identity and Highlights */}
                            <div className="space-y-1 sm:space-y-1.5 min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                    <h2 className="text-base sm:text-xl font-black text-gray-900 tracking-tight leading-snug break-words">
                                        {name}
                                    </h2>
                                    <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0 whitespace-nowrap">
                                        <CheckCircle2 size={10} className="text-emerald-500 shrink-0" />
                                        <span className="sm:hidden">Verified</span>
                                        <span className="hidden sm:inline">Verified Student</span>
                                    </span>
                                </div>

                                {/* Department & Course badges */}
                                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                    <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                                        <Building size={10} className="text-orange-500 shrink-0" />
                                        <span className="hidden sm:inline">Department: </span>{departmentName}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                                        <Layers size={10} className="text-gray-500 shrink-0" />
                                        <span className="hidden sm:inline">Sub Dept: </span>{subDepartmentName}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-xs font-semibold px-2 sm:px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700">
                                        <BookOpen size={10} className="text-gray-500 shrink-0" />
                                        {raw.course || "Course"}
                                    </span>
                                </div>

                                {/* Parents Name Info */}
                                {(raw.fatherName || raw.motherName) && (
                                    <p className="text-[11px] sm:text-xs text-gray-500 pt-0.5 flex items-center gap-x-1.5 gap-y-0.5 flex-wrap">
                                        <HeartHandshake size={12} className="text-orange-500 shrink-0" />
                                        {raw.fatherName && (
                                            <span>
                                                Father: <strong className="text-gray-800 font-semibold">{raw.fatherName}</strong>
                                            </span>
                                        )}
                                        {raw.fatherName && raw.motherName && <span className="text-gray-300">·</span>}
                                        {raw.motherName && (
                                            <span>
                                                Mother: <strong className="text-gray-800 font-semibold">{raw.motherName}</strong>
                                            </span>
                                        )}
                                    </p>
                                )}

                                {/* Quick Contact Links */}
                                <div className="flex items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] sm:text-xs text-gray-600 flex-wrap">
                                    {raw.email && (
                                        <a href={`mailto:${raw.email}`} className="flex items-center gap-1 text-gray-500 hover:text-orange-600 transition-colors min-w-0 max-w-full">
                                            <Mail size={12} className="text-gray-400 shrink-0" />
                                            <span className="font-medium truncate">{raw.email}</span>
                                        </a>
                                    )}
                                    {raw.studentMobile && (
                                        <a href={`tel:${raw.studentMobile}`} className="flex items-center gap-1 text-gray-500 hover:text-orange-600 transition-colors shrink-0 tabular-nums">
                                            <Phone size={12} className="text-gray-400 shrink-0" />
                                            <span className="font-medium">{raw.studentMobile}</span>
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right: Actions & Current Status (Inline row on mobile) */}
                        <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2.5 pt-3 lg:pt-0 border-t lg:border-t-0 border-gray-100 w-full lg:w-auto shrink-0">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                <span className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold px-2.5 py-1 rounded-full border whitespace-nowrap ${statusStyle}`}>
                                    <CheckCircle2 size={12} /> {raw.status || "Active"}
                                </span>
                                {raw.isFTP && (
                                    <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200 whitespace-nowrap">
                                        <Award size={12} /> FTP Track
                                    </span>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => setPwdModal(true)}
                                className="inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 rounded-xl transition-all duration-200 shadow-xs active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
                            >
                                <Lock size={13} />
                                <span>Change Password</span>
                            </button>
                        </div>

                    </div>

                    {/* Quick Stats Pill Strip */}
                    <div className="mt-3 sm:mt-5 pt-3 sm:pt-4 border-t border-gray-100">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                            <div className="min-w-0 bg-orange-50/60 border border-orange-100 rounded-xl sm:rounded-2xl p-2 sm:p-3 flex items-center gap-2 sm:gap-2.5">
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0">
                                    <Building size={14} className="sm:w-3.5 sm:h-3.5" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[9px] sm:text-[10px] uppercase font-bold text-orange-600 block truncate">Department</span>
                                    <span className="text-xs sm:text-sm font-extrabold text-orange-950 truncate block">{departmentName}</span>
                                </div>
                            </div>

                            <div className="min-w-0 bg-gray-50/90 border border-gray-200/80 rounded-xl sm:rounded-2xl p-2 sm:p-3 flex items-center gap-2 sm:gap-2.5">
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gray-700 text-white flex items-center justify-center shrink-0">
                                    <Layers size={14} className="sm:w-3.5 sm:h-3.5" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[9px] sm:text-[10px] uppercase font-bold text-gray-500 block truncate">Sub Dept</span>
                                    <span className="text-xs sm:text-sm font-extrabold text-gray-900 truncate block">{subDepartmentName}</span>
                                </div>
                            </div>

                            <div className="min-w-0 bg-emerald-50/60 border border-emerald-100 rounded-xl sm:rounded-2xl p-2 sm:p-3 flex items-center gap-2 sm:gap-2.5">
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                                    <GraduationCap size={14} className="sm:w-3.5 sm:h-3.5" />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[9px] sm:text-[10px] uppercase font-bold text-emerald-600 block truncate">SubLevel</span>
                                    <span className="text-xs sm:text-sm font-extrabold text-emerald-950 truncate block tabular-nums">
                                        {raw.currentSubLevelId?.name || "1A"} {daysInSubLevel ? `(${daysInSubLevel})` : ""}
                                    </span>
                                </div>
                            </div>

                            <div
                                onClick={() => navigate("/student-portal/leave-request")}
                                className="min-w-0 bg-amber-50/60 border border-amber-200/80 rounded-xl sm:rounded-2xl p-2 sm:p-3 flex items-center gap-2 sm:gap-2.5 cursor-pointer hover:bg-amber-100/60 active:scale-[0.98] transition group"
                                title="Click to view Leave Requests"
                            >
                                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                                    <Calendar size={14} className="sm:w-3.5 sm:h-3.5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="text-[9px] sm:text-[10px] uppercase font-bold text-amber-600 block truncate">Leave Requests</span>
                                    <span className="text-xs sm:text-sm font-extrabold text-amber-950 flex items-center justify-between gap-1 tabular-nums">
                                        <span className="truncate">{totalLeaves} Applied</span>
                                        <ChevronRight size={13} className="text-amber-500 group-hover:translate-x-0.5 transition-transform shrink-0" />
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            {/* ── Segmented Category Tabs (4 clean equal tabs on mobile) ── */}
            <div className="bg-gray-100/90 p-1 rounded-xl sm:rounded-2xl grid grid-cols-4 sm:flex sm:items-center gap-1 text-xs font-bold">
                {[
                    { id: "all", label: "All", fullLabel: "All Details", icon: Sparkles },
                    { id: "academic", label: "Academic", fullLabel: "Academic", icon: GraduationCap },
                    { id: "personal", label: "Personal", fullLabel: "Personal & Family", icon: User },
                    { id: "leaves", label: "Leaves", fullLabel: "Leave Requests", icon: Calendar },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            type="button"
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`min-h-[36px] py-1.5 px-1.5 sm:py-2 sm:px-3.5 rounded-lg sm:rounded-xl transition-all text-center flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer text-[11px] sm:text-xs ${
                                isActive
                                    ? "bg-white text-orange-700 shadow-xs"
                                    : "text-gray-500 hover:text-gray-700"
                            }`}
                        >
                            <Icon size={12} className={`hidden sm:block shrink-0 ${isActive ? "text-orange-500" : "text-gray-400"}`} />
                            <span className="sm:hidden">{tab.label}</span>
                            <span className="hidden sm:inline">{tab.fullLabel}</span>
                        </button>
                    );
                })}
            </div>

            {/* ── Section 1: Academic & Department Information ── */}
            {(activeTab === "all" || activeTab === "academic") && (
                <div className="bg-white border border-gray-100 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden">
                    <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-gray-100 flex items-center justify-between bg-orange-50/20 gap-2">
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shadow-2xs shrink-0">
                                <GraduationCap size={15} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-xs sm:text-sm font-black text-gray-900 uppercase tracking-wider truncate">
                                    Academic & Department Details
                                </h3>
                                <p className="hidden sm:block text-[11px] text-gray-400 truncate">Department affiliation, program and levels</p>
                            </div>
                        </div>
                        <span className="text-[10px] sm:text-[11px] font-bold px-2 sm:px-2.5 py-0.5 rounded-full bg-white text-orange-700 border border-orange-200 shrink-0 whitespace-nowrap">
                            {raw.sessionId?.name || "Active Session"}
                        </span>
                    </div>

                    <div className="p-3 sm:p-5 grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
                        <DetailTile icon={Building} label="Department" value={departmentName} badge highlight />
                        <DetailTile icon={Layers} label="Sub Department" value={subDepartmentName} badge highlight />
                        <DetailTile icon={BookOpen} label="Enrolled Course" value={raw.course} />
                        <DetailTile icon={Award} label="Stream / Specialization" value={raw.stream} />
                        <DetailTile icon={Clock} label="Current Level" value={raw.currentLevelId?.name} />
                        <DetailTile
                            icon={GraduationCap}
                            label="Current SubLevel"
                            value={raw.currentSubLevelId?.name ? `${raw.currentSubLevelId.name}${daysInSubLevel ? ` (${daysInSubLevel})` : ''}` : '—'}
                        />
                        <DetailTile icon={Calendar} label="Academic Session" value={raw.sessionId?.name} />
                        <DetailTile icon={Award} label="Technical Track" value={raw.track || raw.techno} />
                        <DetailTile icon={User} label="Student Category" value={raw.category} />
                        <DetailTile
                            icon={BookOpen}
                            label="Syllabus Version"
                            value={raw.syllabusVersionId?.title || raw.syllabusVersionId?.version || "Active Version"}
                            fullWidth
                        />
                    </div>
                </div>
            )}

            {(activeTab === "all" || activeTab === "academic") && (
                <InternshipHistorySection
                    student={raw}
                    className="rounded-2xl sm:rounded-3xl border-gray-100"
                />
            )}

            {/* ── Section 2: Personal & Family Information ── */}
            {(activeTab === "all" || activeTab === "personal") && (
                <div className="bg-white border border-gray-100 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden">
                    <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-gray-100 flex items-center gap-2 sm:gap-2.5 bg-orange-50/20 min-w-0">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shadow-2xs shrink-0">
                            <User size={15} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-black text-gray-900 uppercase tracking-wider truncate">
                                Personal & Family Information
                            </h3>
                            <p className="hidden sm:block text-[11px] text-gray-400 truncate">Identity, parents and permanent address</p>
                        </div>
                    </div>

                    <div className="p-3 sm:p-5 grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
                        <DetailTile icon={User} label="First Name" value={raw.firstName} />
                        <DetailTile icon={User} label="Last Name" value={raw.lastName} />
                        <DetailTile icon={ShieldCheck} label="ABC ID" value={raw.abcId} />
                        <DetailTile icon={User} label="Gender" value={raw.gender} />
                        <DetailTile icon={HeartHandshake} label="Father Name" value={raw.fatherName} />
                        <DetailTile icon={HeartHandshake} label="Mother Name" value={raw.motherName} />
                        <DetailTile icon={Calendar} label="Date of Birth" value={formatDate(raw.dob)} />
                        <DetailTile icon={Phone} label="Student Mobile" value={raw.studentMobile} isLink linkType="tel" />
                        <DetailTile icon={Phone} label="Parent Mobile" value={raw.parentMobile} isLink linkType="tel" />
                        <DetailTile icon={Mail} label="Email Address" value={raw.email} isLink linkType="email" fullWidth />
                        <DetailTile icon={MapPin} label="Village / Town" value={raw.village} fullWidth />
                        <DetailTile icon={MapPin} label="Permanent Address" value={raw.address} fullWidth />
                    </div>
                </div>
            )}

            {/* ── Section 3: Leave Requests Overview ── */}
            {(activeTab === "all" || activeTab === "leaves") && (
                <div className="bg-white border border-gray-100 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden">
                    <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-gray-100 flex items-center justify-between bg-amber-50/20 gap-2.5">
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shadow-2xs shrink-0">
                                <Calendar size={15} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-xs sm:text-sm font-black text-gray-900 uppercase tracking-wider truncate">
                                    Leave Requests Overview
                                </h3>
                                <p className="hidden sm:block text-[11px] text-gray-400 truncate">Summary of your leave applications</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate("/student-portal/leave-request")}
                            className="inline-flex min-h-[34px] px-3 py-1.5 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white rounded-xl text-xs font-bold transition shadow-xs items-center justify-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                        >
                            <span>Open<span className="hidden sm:inline"> Leave Requests</span></span>
                            <ChevronRight size={13} />
                        </button>
                    </div>

                    <div className="p-3 sm:p-5">
                        <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
                            <div className="min-w-0 p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-gray-50 border border-gray-100 text-center">
                                <span className="text-[9px] sm:text-[10px] text-gray-400 uppercase font-bold tracking-wider block truncate">
                                    <span className="sm:hidden">Total</span>
                                    <span className="hidden sm:inline">Total Applied</span>
                                </span>
                                <span className="font-black text-gray-800 text-lg sm:text-2xl mt-0.5 sm:mt-1 block tabular-nums">{totalLeaves}</span>
                            </div>
                            <div className="min-w-0 p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-emerald-50/70 border border-emerald-100 text-center">
                                <span className="text-[9px] sm:text-[10px] text-emerald-600 uppercase font-bold tracking-wider block truncate">Approved</span>
                                <span className="font-black text-emerald-700 text-lg sm:text-2xl mt-0.5 sm:mt-1 block tabular-nums">{approvedLeaves}</span>
                            </div>
                            <div className="min-w-0 p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-amber-50/70 border border-amber-100 text-center">
                                <span className="text-[9px] sm:text-[10px] text-amber-600 uppercase font-bold tracking-wider block truncate">Pending</span>
                                <span className="font-black text-amber-700 text-lg sm:text-2xl mt-0.5 sm:mt-1 block tabular-nums">{pendingLeaves}</span>
                            </div>
                            <div className="min-w-0 p-2 sm:p-3.5 rounded-xl sm:rounded-2xl bg-rose-50/70 border border-rose-100 text-center">
                                <span className="text-[9px] sm:text-[10px] text-rose-600 uppercase font-bold tracking-wider block truncate">Rejected</span>
                                <span className="font-black text-rose-700 text-lg sm:text-2xl mt-0.5 sm:mt-1 block tabular-nums">{rejectedLeaves}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
