import { useState, useRef, useMemo, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import {
    MdEmail, MdPhone, MdCheckCircle, MdAccessTime,
    MdTableChart, MdSchool, MdWork,
    MdStar, MdMoreVert, MdClose, MdEdit,
    MdArrowUpward, MdArrowDownward, MdBadge, MdBusiness, MdCalendarToday,
    MdAccountTree, MdVerified, MdWarning, MdArrowForward,
    MdFileUpload, MdFileDownload, MdHistory, MdFolderSpecial, MdOpenInNew,
    MdBarChart, MdLightbulb, MdSearch, MdNotificationsNone,
    MdTrendingUp, MdCheck, MdFlag, MdAssignment, MdLocationOn,
    MdPerson, MdArrowBack, MdNotInterested, MdDashboard, MdList, MdExpandMore,
    MdDesignServices, MdArchive, MdSecurity
} from "react-icons/md";
import { toast } from "react-toastify";
import CryptoJS from "crypto-js";
import { FiCamera, FiCheck } from "react-icons/fi";
import InternshipHistorySection from "../../../shared/InternshipHistorySection";
import { adminResetStudentTwoFactor } from "../../../../services/twoFactorApi";
import { getTwoFactorError } from "../../../shared/twoFactor/twoFactorErrors";
import TwoFactorResetConfirmModal from "../../../shared/twoFactor/TwoFactorResetConfirmModal";
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip as RechartsTooltip,
} from "recharts";
import Header from "../../../shared/sidebar/Header";
import OrangeButton from "../../../shared/sidebar/OrangeButton";
import StudentPlacementTimeline from "../../placements/StudentPlacementTimeline";
import OfferJoiningModal from "../../placements/OfferJoiningModal";
import InternshipModal from "../../students/InternshipModal";
import ConfirmPlacementModal from "../../placements/ConfirmPlacementModal";
import Loader from "../../../shared/loader/Loader";
import SelectDropdown from "../../../shared/form-fields/SelectDropdown";
import NotificationDrawer from "../../../shared/notifications/NotificationDrawer";
import { viewResume, downloadResume } from "../../../../utils/resumeHelpers";
import {
    getStudentDepartmentKey,
    getFtpDomainsForStudent,
    getDepartmentLabelForStudent,
    FTP_DOMAINS_BY_DEPARTMENT,
    DEPARTMENT_FTP_LABELS
} from "../../../../utils/ftpConfig";
import {
    useGetNotificationsQuery,
    useGetNewStudentTasksQuery,
    useGetNewStudentByIdQuery,
    useGetStudentProgressSnapshotsQuery,
    useGetStudentLevelHistoryQuery,
    useGetStudentTaskHistoryQuery,
    useGetStudentActivityQuery,
    useGetLevelsBySubdepartmentQuery,
    useGetAllSubLevelsQuery,
    usePromoteNewStudentMutation,
    useDemoteNewStudentMutation,
    useUpdateStudentByIdMutation,
    useUpdateStudentProfileImageMutation,
    useUpdatePlacementReadinessMutation,
    useMoveToReadyForPlacementMutation,
    useUploadDocumentMutation,
    useUploadExtraDocumentMutation,
    useMarkStudentDroppedMutation,
    useMarkStudentDummyMutation,
    useRevertStudentInternshipMutation,
    useGetStudentArchivedTasksQuery
} from "../../../../redux/api/authApi";

const SECRET_KEY = "ITEG@123";
const getToken = () => {
    try {
        const encryptedToken = localStorage.getItem("token");
        if (!encryptedToken) return null;
        const bytes = CryptoJS.AES.decrypt(encryptedToken, SECRET_KEY);
        return bytes.toString(CryptoJS.enc.Utf8);
    } catch (e) {
        console.error("Error retrieving token:", e);
        return null;
    }
};

// Formatting helpers
const formatShortDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const getId = (value) => {
    if (!value) return "";
    if (typeof value === "string") return value;
    return value._id || value.$oid || "";
};

const getTime = (value) => {
    const date = new Date(value || 0);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
};

const formatDateTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const formatStatus = (status) => {
    if (status === "inProgress") return "In Progress";
    if (!status) return "Updated";
    return status.charAt(0).toUpperCase() + status.slice(1);
};

const openFile = (url) => {
    if (!url) {
        toast.info("No file available.");
        return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
};

const readUploadFile = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => resolve(event.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
});

// Modals
const FullStudentActivityModal = ({ isOpen, onClose, name, activityItems }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-3xl bg-white shadow-2xl border border-gray-100 overflow-hidden">
                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                    <div>
                        <h2 className="text-base font-bold text-gray-900">Student Activity Log</h2>
                        <p className="text-xs text-gray-500 mt-0.5">{name}</p>
                    </div>
                    <button onClick={onClose} className="rounded-xl p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700">
                        <MdClose size={18} />
                    </button>
                </div>

                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-3 bg-gray-50/50">
                    <p className="text-xs font-semibold text-gray-500">All recorded activity events</p>
                    <span className="rounded-full bg-orange-50 border border-orange-100 px-3 py-0.5 text-xs font-bold text-orange-600">{activityItems.length} events</span>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-4">
                    <div className="space-y-4">
                        {activityItems.length > 0 ? activityItems.map(item => (
                            <div key={item._id} className="flex items-start gap-3 border-b border-gray-50 pb-3">
                                <div className="w-8 h-8 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <MdAccessTime size={16} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold text-gray-800">{item.title}</p>
                                    {item.sub && <p className="text-xs text-gray-500 mt-0.5">{item.sub}</p>}
                                    <p className="text-[10px] text-gray-400 mt-1">
                                        {formatDateTime(item.time)}{item.createdByName ? ` • ${item.createdByName}` : ""}
                                    </p>
                                </div>
                            </div>
                        )) : (
                            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center">
                                <p className="text-xs font-semibold text-gray-500">No student activity logged yet.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

const ProfileSectionModal = ({ isOpen, onClose, title, subtitle, countLabel, children, footer }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl bg-white shadow-2xl border border-gray-100 overflow-hidden">
                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                    <div>
                        <h2 className="text-base font-bold text-gray-900">{title}</h2>
                        {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
                    </div>
                    <button onClick={onClose} className="rounded-xl p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700">
                        <MdClose size={18} />
                    </button>
                </div>

                {countLabel && (
                    <div className="flex items-center justify-between border-b border-gray-100 px-6 py-3 bg-gray-50/50">
                        <p className="text-xs font-semibold text-gray-500">Summary View</p>
                        <span className="rounded-full bg-gray-100 px-3 py-0.5 text-xs font-bold text-gray-600">{countLabel}</span>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto px-6 py-4">
                    {children}
                </div>

                {footer && (
                    <div className="border-t border-gray-100 px-6 py-4 bg-gray-50/30">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
};

const DocumentRow = ({ doc }) => (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-gray-100 bg-white p-3.5 shadow-sm hover:border-gray-200 transition mb-2">
        <div className="flex min-w-0 items-start gap-3">
            <div className={`mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${doc.fileType === "pdf" ? "bg-red-50 text-red-500" : "bg-blue-50 text-blue-600"
                }`}>
                <MdBadge size={18} />
            </div>
            <div className="min-w-0">
                <p className="truncate text-sm font-bold text-gray-900">{doc.title || "Document"}</p>
                <p className="mt-0.5 text-[11px] text-gray-500">
                    {(doc.fileType || "file").toUpperCase()}{doc.uploadedAt ? ` • ${formatShortDate(doc.uploadedAt)}` : ""}
                </p>
                {doc.remark && <p className="mt-1 text-xs text-gray-600">{doc.remark}</p>}
                {doc.uploadedByName && <p className="mt-1 text-[10px] font-semibold text-gray-400">By {doc.uploadedByName}</p>}
            </div>
        </div>
        <button
            type="button"
            onClick={() => openFile(doc.fileURL)}
            className="flex-shrink-0 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-600 flex items-center gap-1"
        >
            <MdOpenInNew size={13} /> Open
        </button>
    </div>
);

const DocumentUploadPanel = ({ type = "document", loading, onUpload }) => {
    const isExtra = type === "extra";
    const [title, setTitle] = useState("");
    const [remark, setRemark] = useState("");
    const [file, setFile] = useState(null);
    const [fileError, setFileError] = useState("");

    const handleFile = (event) => {
        const selected = event.target.files?.[0];
        if (!selected) return;

        const isPdf = selected.type === "application/pdf";
        const isImage = selected.type.startsWith("image/");
        if (!isPdf && !isImage) {
            setFile(null);
            setFileError("Only image or PDF files are allowed.");
            return;
        }
        if (selected.size > 5 * 1024 * 1024) {
            setFile(null);
            setFileError("File must be under 5 MB.");
            return;
        }

        setFileError("");
        setFile(selected);
        if (!title.trim()) {
            setTitle(selected.name.replace(/\.[^/.]+$/, ""));
        }
    };

    const handleSubmit = async () => {
        if (!title.trim()) {
            toast.error("Document title is required");
            return;
        }
        if (!file) {
            toast.error("Please select a document file");
            return;
        }

        try {
            const fileData = await readUploadFile(file);
            await onUpload({
                title: title.trim(),
                fileData,
                fileType: file.type === "application/pdf" ? "pdf" : "image",
                remark: isExtra ? remark.trim() : undefined,
            });
            setTitle("");
            setRemark("");
            setFile(null);
            setFileError("");
        } catch (error) {
            setFileError(error?.data?.message || "Upload failed. Please try again.");
        }
    };

    return (
        <div className="rounded-xl border border-dashed border-orange-200 bg-orange-50/40 p-4 mb-4">
            <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                    <p className="text-sm font-bold text-gray-900">Upload {isExtra ? "Extra Document" : "Document"}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">Image or PDF, max 5 MB</p>
                </div>
                <MdFileUpload size={20} className="text-orange-500" />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600">Document Title</label>
                    <input
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder={isExtra ? "Resume, Certificate..." : "Aadhar card, Marksheet..."}
                        className="w-full !h-10 !border !border-gray-200 !rounded-xl bg-white !px-3 !py-2 text-xs focus:border-orange-400 focus:outline-none"
                    />
                </div>
                <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600">Select File</label>
                    <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={handleFile}
                        className="w-full !h-10 !border !border-gray-200 !rounded-xl bg-white !px-3 !py-1.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-gray-100 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-gray-600 focus:border-orange-400 focus:outline-none"
                    />
                </div>
                {isExtra && (
                    <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-gray-600">Remark</label>
                        <textarea
                            value={remark}
                            onChange={(event) => setRemark(event.target.value)}
                            rows={2}
                            placeholder="Add brief description or remark..."
                            className="w-full resize-none !border !border-gray-200 !rounded-xl bg-white !px-3 !py-2 text-xs focus:border-orange-400 focus:outline-none"
                        />
                    </div>
                )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
                <p className={`text-[11px] font-medium ${fileError ? "text-red-500" : "text-gray-500"}`}>
                    {fileError || (file ? file.name : "No file selected")}
                </p>
                <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-600 disabled:bg-orange-300"
                >
                    {loading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <MdCheckCircle size={14} />}
                    Upload File
                </button>
            </div>
        </div>
    );
};

// Shift Readiness Modal
const ReadyStudentModal = ({ name, currentStatus, onConfirm, onCancel, loading }) => {
    const statuses = ["Not Ready", "In Progress", "Ready", "Ready for Interview"];
    const [selected, setSelected] = useState(currentStatus || "Ready");
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
                    <div>
                        <h3 className="text-sm font-bold text-gray-800">Update Placement Readiness</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{name}</p>
                    </div>
                    <button onClick={onCancel} className="p-1 rounded-lg hover:bg-gray-100 text-gray-400"><MdClose size={18} /></button>
                </div>
                <div className="p-6 space-y-2">
                    {statuses.map(s => (
                        <button key={s} onClick={() => setSelected(s)}
                            className={`w-full text-left px-4 py-3 rounded-2xl text-xs font-semibold border transition ${selected === s
                                ? "bg-orange-50 border-orange-300 text-orange-700 shadow-sm"
                                : "border-gray-200 text-gray-600 hover:bg-gray-50"
                                }`}>
                            {s}
                        </button>
                    ))}
                </div>
                <div className="flex gap-2.5 sm:gap-3 px-6 pb-6">
                    <button onClick={onCancel} className="flex-1 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-400 font-bold tracking-wider uppercase text-xs rounded-xl transition-all duration-200 active:scale-[0.97] shadow-2xs hover:shadow-xs cursor-pointer flex items-center justify-center text-center">
                        <span>Cancel</span>
                    </button>
                    <button onClick={() => onConfirm(selected)} disabled={loading}
                        className="flex-1 py-2.5 text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 rounded-xl transition flex items-center justify-center gap-1.5 shadow-sm">
                        {loading ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <MdCheckCircle size={15} />}
                        Confirm
                    </button>
                </div>
            </div>
        </div>
    );
};

const isNaturallyITEG = (c) => {
    const s = String(c || "").trim().toLowerCase();
    return s.includes("bca") || s.includes("diploma");
};

const GENDER_OPTIONS = [
    { value: "Male", label: "Male" },
    { value: "Female", label: "Female" },
    { value: "Other", label: "Other" }
];

const ACADEMIC_YEAR_OPTIONS = [
    { value: "1st Year", label: "1st Year" },
    { value: "2nd Year", label: "2nd Year" },
    { value: "3rd Year", label: "3rd Year" },
    { value: "4th Year", label: "4th Year" }
];

const MarkToFtpModal = ({ isOpen, onClose, student, onConfirm, loading }) => {
    const detectedDeptKey = getStudentDepartmentKey(student);
    const [selectedDept, setSelectedDept] = useState(detectedDeptKey);
    const [selectedDomain, setSelectedDomain] = useState(student.ftpDomain || "");

    useEffect(() => {
        const dKey = getStudentDepartmentKey(student);
        setSelectedDept(dKey);
        setSelectedDomain(student.ftpDomain || "");
    }, [student, isOpen]);

    if (!isOpen) return null;

    const availableDomains = FTP_DOMAINS_BY_DEPARTMENT[selectedDept] || FTP_DOMAINS_BY_DEPARTMENT.ITEG;
    const name = `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Student";

    const modalDomainOptions = [
        { value: "", label: "-- Select Domain --" },
        ...availableDomains.map((d) => ({ value: d, label: d })),
        { value: "Others", label: "Others" }
    ];
    if (selectedDomain && !availableDomains.includes(selectedDomain) && selectedDomain !== "Others") {
        modalDomainOptions.splice(1, 0, { value: selectedDomain, label: selectedDomain });
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-gray-100 overflow-visible animate-in fade-in duration-200">
                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 bg-orange-50/50 rounded-t-3xl">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-xs">
                            <MdTrendingUp size={18} />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-gray-900">
                                {student.isFTP ? "Update FTP Domain" : "Mark Student to FTP"}
                            </h2>
                            <p className="text-xs text-gray-500 mt-0.5">{name}</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        disabled={loading}
                        className="rounded-xl p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
                    >
                        <MdClose size={18} />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {/* Department Info */}
                    <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Department</p>
                            <p className="text-xs font-black text-slate-800 mt-0.5">
                                {DEPARTMENT_FTP_LABELS[selectedDept] || "Tech (ITEG)"}
                            </p>
                        </div>
                        <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 border border-orange-200">
                            Fast Track Program
                        </span>
                    </div>

                    {/* Select Domain Dropdown */}
                    <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-gray-700">
                            Select Domain <span className="text-rose-500">*</span>
                        </label>
                        <SelectDropdown
                            value={selectedDomain}
                            onChange={(val) => setSelectedDomain(val)}
                            options={modalDomainOptions}
                            placeholder="-- Select Domain --"
                            disabled={loading}
                            className="w-full"
                            buttonClassName="w-full h-11 flex items-center justify-between gap-2 px-3.5 border border-gray-200 hover:border-orange-500 bg-white rounded-xl text-xs sm:text-sm text-gray-800 font-medium transition-all shadow-2xs cursor-pointer focus:outline-none"
                            menuClassName="w-full"
                        />
                        <p className="text-[11px] text-gray-400">
                            Available specialized domains for {DEPARTMENT_FTP_LABELS[selectedDept] || "this department"}.
                        </p>
                    </div>

                    {/* Preview Pill if selected */}
                    {selectedDomain && (
                        <div className="p-2.5 rounded-xl bg-orange-50/80 border border-orange-200 flex items-center justify-between text-xs">
                            <span className="font-semibold text-orange-800">Assigned Domain:</span>
                            <span className="font-black text-orange-700 bg-white px-2.5 py-0.5 rounded-lg border border-orange-200 shadow-2xs">
                                {selectedDomain}
                            </span>
                        </div>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 px-6 py-3.5 bg-gray-50/50 rounded-b-3xl">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-100 transition cursor-pointer active:scale-95"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => onConfirm(selectedDomain)}
                        disabled={loading || !selectedDomain}
                        className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                    >
                        <MdCheck size={14} />
                        {loading ? "Saving..." : student.isFTP ? "Update Domain" : "Confirm & Mark to FTP"}
                    </button>
                </div>
            </div>
        </div>
    );
};

const EditProfileModal = ({ raw, onConfirm, onCancel, loading }) => {
    const fileInputRef = useRef(null);
    const [form, setForm] = useState({
        firstName: raw.firstName || "",
        lastName: raw.lastName || "",
        email: raw.email || "",
        studentMobile: raw.studentMobile || "",
        parentMobile: raw.parentMobile || "",
        fatherName: raw.fatherName || "",
        motherName: raw.motherName || "",
        village: raw.village || "",
        address: raw.address || "",
        course: raw.course || "",
        gender: raw.gender || "",
        image: raw.image || "",
        year: raw.year || "1st Year",
        abcId: raw.abcId || "",
        withITEG: isNaturallyITEG(raw.course) ? true : Boolean(raw.withITEG),
    });
    const ic = "w-full !h-10 !border !border-gray-200 !rounded-xl !px-3 !py-2 text-xs focus:outline-none focus:border-orange-400 bg-white";
    const lc = "block text-xs font-semibold text-gray-600 mb-1";
    const set = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
    const triggerImageUpload = () => { fileInputRef.current?.click(); };

    return (
        <OrangeButton
            isOpen={true}
            onClose={onCancel}
            panelTitle="Edit Profile"
            panelSubtitle={raw.firstName && raw.lastName ? `${raw.firstName} ${raw.lastName}` : "Student"}
            leftBtnText="Cancel"
            rightBtnText={loading ? "Saving..." : "Save Changes"}
            onLeftClick={onCancel}
            onRightClick={() => onConfirm({ ...form, abcId: (form.abcId || "").trim(), withITEG: isNaturallyITEG(form.course) ? true : Boolean(form.withITEG) })}
            maxWidth="sm:max-w-lg"
            drawerContent={
                <div className="space-y-4">
                    {/* Profile Header & Image Upload */}
                    <div className="-mx-6 -mt-6 mb-6 p-6 flex flex-col items-center border-b border-gray-100 bg-white">
                        <div className="relative group flex flex-col items-center">
                            {/* Avatar Container */}
                            <div
                                onClick={triggerImageUpload}
                                className="relative cursor-pointer group/avatar rounded-full p-1 transition-all duration-300 hover:scale-[1.02]"
                                title="Click to change profile picture"
                            >
                                <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-orange-400 shadow-md ring-4 ring-orange-500/10 group-hover/avatar:ring-orange-500/30 transition-all duration-300">
                                    {form.image ? (
                                        <img
                                            src={form.image}
                                            alt="Profile Preview"
                                            className="w-full h-full object-cover transition-transform duration-300 group-hover/avatar:scale-105"
                                        />
                                    ) : (
                                        <div className="w-full h-full bg-orange-100 text-orange-600 flex items-center justify-center text-2xl font-bold transition-transform duration-300 group-hover/avatar:scale-105">
                                            {(form.firstName?.[0] || "").toUpperCase()}{(form.lastName?.[0] || "").toUpperCase()}
                                        </div>
                                    )}
                                </div>

                                {/* Floating Camera Badge */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        triggerImageUpload();
                                    }}
                                    className="absolute bottom-1 right-1 bg-orange-500 hover:bg-orange-600 text-white p-2 rounded-full shadow-md transition-transform duration-200 hover:scale-110 active:scale-95"
                                    title="Upload new photo"
                                >
                                    <FiCamera className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {/* Preview Selected Status */}
                            {form.image && form.image.startsWith("data:image/") && (
                                <div className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md animate-fade-in">
                                    <FiCheck className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>New photo selected</span>
                                </div>
                            )}
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files[0];
                                if (!file) return;
                                if (!file.type.startsWith("image/")) {
                                    toast.error("Please select a valid image file");
                                    return;
                                }
                                if (file.size > 10 * 1024 * 1024) {
                                    toast.error("Image size should be less than 10MB");
                                    return;
                                }
                                const reader = new FileReader();
                                reader.onload = (event) => {
                                    const img = new Image();
                                    img.onload = () => {
                                        try {
                                            const canvas = document.createElement("canvas");
                                            let { width, height } = img;
                                            const maxDim = 1200;
                                            if (width > maxDim || height > maxDim) {
                                                if (width > height) {
                                                    height = Math.round((height * maxDim) / width);
                                                    width = maxDim;
                                                } else {
                                                    width = Math.round((width * maxDim) / height);
                                                    height = maxDim;
                                                }
                                            }
                                            canvas.width = width;
                                            canvas.height = height;
                                            const ctx = canvas.getContext("2d");
                                            ctx.drawImage(img, 0, 0, width, height);
                                            const normalizedDataUrl = canvas.toDataURL("image/jpeg", 0.9);
                                            setForm(prev => ({ ...prev, image: normalizedDataUrl }));
                                        } catch (e) {
                                            setForm(prev => ({ ...prev, image: event.target.result }));
                                        }
                                    };
                                    img.onerror = () => {
                                        setForm(prev => ({ ...prev, image: event.target.result }));
                                    };
                                    img.src = event.target.result;
                                };
                                reader.readAsDataURL(file);
                            }}
                        />

                        {raw.email && (
                            <p className="text-xs text-gray-500 mt-3 font-medium bg-gray-50 px-3 py-1 rounded-full border border-gray-100">
                                {raw.email}
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {[{ k: "firstName", l: "First Name" }, { k: "lastName", l: "Last Name" }, { k: "fatherName", l: "Father Name" }, { k: "motherName", l: "Mother Name" }, { k: "email", l: "Email" }, { k: "studentMobile", l: "Student Mobile" }, { k: "parentMobile", l: "Parent Mobile" }, { k: "village", l: "Village" }, { k: "course", l: "Course" }, { k: "abcId", l: "ABC ID" }].map(({ k, l }) => (
                            <div key={k}>
                                <label className={lc}>{l}</label>
                                <input className={ic} value={form[k]} onChange={set(k)} placeholder={l} />
                            </div>
                        ))}
                        <div className="col-span-2">
                            <label className={lc}>Address</label>
                            <textarea className={`${ic} resize-none`} rows={2} value={form.address} onChange={set("address")} />
                        </div>
                        <div>
                            <label className={lc}>Gender</label>
                            <SelectDropdown
                                value={form.gender}
                                onChange={(val) => setForm(p => ({ ...p, gender: val }))}
                                options={GENDER_OPTIONS}
                                placeholder="Select Gender"
                                buttonClassName="w-full !h-10 flex items-center justify-between gap-2 px-3 text-xs border border-gray-200 hover:border-orange-400 bg-white rounded-xl text-gray-800 font-medium transition-all shadow-2xs focus:outline-none cursor-pointer"
                            />
                        </div>
                        <div>
                            <label className={lc}>Academic Year</label>
                            <SelectDropdown
                                value={form.year || "1st Year"}
                                onChange={(val) => setForm(p => ({ ...p, year: val }))}
                                options={ACADEMIC_YEAR_OPTIONS}
                                placeholder="Select Academic Year"
                                align="right"
                                buttonClassName="w-full !h-10 flex items-center justify-between gap-2 px-3 text-xs border border-gray-200 hover:border-orange-400 bg-white rounded-xl text-gray-800 font-medium transition-all shadow-2xs focus:outline-none cursor-pointer"
                            />
                        </div>
                    </div>
                </div>
            }
        />
    );
};

// Helper component to render subjects and tasks details for a level
const LevelTasksList = ({ studentId, subLevelId }) => {
    const { data, isLoading } = useGetNewStudentTasksQuery({ id: studentId, subLevelId });

    if (isLoading) {
        return (
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-center py-4">
                <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mr-2" />
                <span className="text-[10px] text-slate-400 font-semibold animate-pulse">Loading syllabus details...</span>
            </div>
        );
    }

    const grouped = data?.groupedBySubject || {};
    const subjects = Object.entries(grouped);

    if (subjects.length === 0) {
        return (
            <div className="mt-3 pt-3 border-t border-slate-100 text-center py-2">
                <p className="text-[10px] text-slate-450 italic font-semibold">No syllabus tasks assigned in this level.</p>
            </div>
        );
    }

    return (
        <div className="mt-3.5 pt-3.5 border-t border-slate-100 space-y-3">
            <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Syllabus Details:</p>
            <div className="space-y-2">
                {subjects.map(([subjectName, group]) => {
                    const tasks = group.tasks || [];
                    const completed = tasks.filter(t => t.status === "completed").length;
                    const pct = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;
                    return (
                        <div key={subjectName} className="bg-slate-50 border border-slate-150 rounded-xl p-3">
                            <div className="flex justify-between items-center">
                                <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-tight">{subjectName}</span>
                                <span className="text-[10px] font-bold text-slate-500">
                                    {completed} of {tasks.length} Completed ({pct}%)
                                </span>
                            </div>
                            <div className="w-full bg-slate-150 rounded-full h-1 mt-2">
                                <div
                                    className="h-1 rounded-full bg-emerald-500"
                                    style={{ width: `${pct}%` }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// Collapsible item container for level history
const LevelHistoryItem = ({ item, student, idx }) => {
    const [expanded, setExpanded] = useState(false);
    const isCurrent = item.status === "in_progress";
    const isCompleted = item.status === "completed" || (!isCurrent && item.status !== "not_started");
    const pct = item.totalTasks > 0
        ? Math.round((item.completedTasksCount / item.totalTasks) * 100)
        : 0;

    return (
        <div className="flex items-start gap-4 relative">
            {/* dot indicator */}
            <div className={`relative z-10 w-4 h-4 rounded-full border-2 mt-1.5 flex-shrink-0 flex items-center justify-center ${isCurrent
                ? "bg-orange-50 border-orange-500 shadow-md ring-4 ring-orange-500/10"
                : isCompleted
                ? "bg-emerald-50 border-emerald-500 ring-4 ring-emerald-500/10"
                : "bg-white border-slate-350"
                }`}>
                {isCurrent ? (
                    <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                ) : isCompleted ? (
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                ) : (
                    <div className="w-1.5 h-1.5 rounded-full bg-slate-350" />
                )}
            </div>

            {/* card content */}
            <div className={`flex-1 rounded-2xl border p-4 shadow-sm transition-all duration-300 ${isCurrent
                ? "border-orange-150 bg-orange-50/20"
                : "border-slate-100 bg-white hover:border-slate-200"
                }`}>
                <div className="flex items-center justify-between">
                    <div>
                        <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                            {item.levelId?.name || "Level"}
                        </h4>
                        <p className="text-[10px] font-bold text-slate-450 mt-0.5 uppercase tracking-widest">
                            {item.subLevelId?.name || "Sub Level"}
                        </p>
                    </div>
                    <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border shadow-sm ${isCurrent
                        ? "bg-orange-50 text-orange-600 border-orange-100"
                        : "bg-emerald-50 text-emerald-600 border-emerald-100"
                        }`}>
                        {isCurrent ? "CURRENT" : "COMPLETED"}
                    </span>
                </div>

                {/* Stats progress bar */}
                {item.totalTasks > 0 && (
                    <div className="mt-3.5 space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-slate-400">
                            <span>{item.completedTasksCount} of {item.totalTasks} Tasks</span>
                            <span className={isCurrent ? "text-orange-500" : "text-emerald-500"}>{pct}%</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5">
                            <div
                                className={`h-1.5 rounded-full ${isCurrent ? "bg-orange-500" : "bg-emerald-500"}`}
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                    </div>
                )}

                {/* Collapsible Details list */}
                {expanded && (
                    <LevelTasksList studentId={student._id || student.raw?._id} subLevelId={item.subLevelId?._id} />
                )}

                {/* Footer with dates and toggle */}
                <div className="mt-3 flex items-center justify-between text-[9px] text-slate-400 font-semibold pt-2.5 border-t border-slate-100">
                    <button
                        type="button"
                        onClick={() => setExpanded(!expanded)}
                        className="text-orange-500 hover:text-orange-600 font-extrabold flex items-center gap-0.5 transition"
                    >
                        {expanded ? "Hide Details" : "Show Details"}
                    </button>
                    <div className="flex items-center gap-2">
                        <span>
                            {item.startedAt ? `Started: ${new Date(item.startedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}` : ""}
                        </span>
                        {item.completedAt && (
                            <span>
                                • Ended: {new Date(item.completedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};



// Level History Drawer for Admin/Faculty
const LevelHistoryDrawer = ({ isOpen, onClose, levelHistory = [], student }) => {
    // Defensive deduplication & ghost cleanup on frontend: filter out any duplicate or 0-task completed ghost levels
    const history = useMemo(() => {
        if (!Array.isArray(levelHistory) || levelHistory.length === 0) return [];
        const seenNames = new Map();
        levelHistory.forEach(item => {
            const name = (item.subLevelId?.name || "").trim().toUpperCase();
            const levelName = (item.levelId?.name || "").trim().toUpperCase();
            const key = (levelName && name) ? `${levelName}__${name}` : (name || item.subLevelId?._id || item._id);

            if (!seenNames.has(key)) {
                seenNames.set(key, item);
            } else {
                const existing = seenNames.get(key);
                const isCur = item.status === "in_progress" || item.isCurrent;
                const existingIsCur = existing.status === "in_progress" || existing.isCurrent;
                const taskCount = item.totalTasks || 0;
                const existingTaskCount = existing.totalTasks || 0;

                if (isCur || (!existingIsCur && taskCount > existingTaskCount)) {
                    seenNames.set(key, item);
                }
            }
        });

        return Array.from(seenNames.values()).filter(item => {
            if (item.status === "in_progress" || item.isCurrent) return true;
            if ((item.totalTasks || 0) > 0 || (item.totalTopicsCount || 0) > 0) return true;
            if (item.status === "completed" && (item.completedTasksCount || 0) > 0) return true;
            // Drop empty 0-task ghost completed levels
            return false;
        });
    }, [levelHistory]);

    const completedLevels = history.filter(h => h.status === "completed").length;

    return (
        <OrangeButton
            isOpen={isOpen}
            onClose={onClose}
            panelTitle="Level History"
            panelSubtitle={`${student.firstName || ""} ${student.lastName || ""}`}
            showFooter={false}
            maxWidth="sm:max-w-lg"
            drawerContent={
                <div className="space-y-6">
                    {/* Header stats bar */}
                    <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-150 p-4 rounded-2xl">
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Total Levels</p>
                            <p className="text-lg font-black text-slate-800 mt-1">{history.length}</p>
                        </div>
                        <div className="text-center border-l border-slate-200">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Completed</p>
                            <p className="text-lg font-black text-emerald-600 mt-1">{completedLevels}</p>
                        </div>
                    </div>

                    {/* Timeline */}
                    <div className="relative pl-4">
                        <div className="absolute left-6 top-3 bottom-3 w-0.5 bg-slate-100" />
                        <div className="space-y-5">
                            {history.length === 0 ? (
                                <div className="text-center py-10">
                                    <p className="text-xs font-semibold text-slate-400">No level history recorded yet.</p>
                                </div>
                            ) : (
                                history.map((item, idx) => (
                                    <LevelHistoryItem
                                        key={item._id || idx}
                                        item={item}
                                        student={student}
                                        idx={idx}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                </div>
            }
        />
    );
};

// Mark Dropped / Dummy Modal
const MarkDroppedModal = ({ name, onConfirm, onCancel, loading, variant = "dropped" }) => {
    const isDummy = variant === "dummy";
    const [reason, setReason] = useState("");
    const [remark, setRemark] = useState("");
    const [fileData, setFileData] = useState(null);
    const [fileType, setFileType] = useState("");
    const [fileName, setFileName] = useState("");
    const [fileErr, setFileErr] = useState("");

    const handleFile = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const isPdf = file.type === "application/pdf";
        const isImg = file.type.startsWith("image/");
        if (!isPdf && !isImg) { setFileErr("Only image or PDF allowed"); return; }
        if (file.size > 5 * 1024 * 1024) { setFileErr("File must be under 5 MB"); return; }
        setFileErr("");
        setFileName(file.name);
        setFileType(isPdf ? "pdf" : "image");
        const reader = new FileReader();
        reader.onload = (ev) => setFileData(ev.target.result);
        reader.readAsDataURL(file);
    };

    const handleRemoveFile = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setFileData(null);
        setFileName("");
        setFileType("");
        setFileErr("");
    };

    const handleSubmit = () => {
        const trimmedReason = reason.trim();
        const trimmedRemark = remark.trim();
        if (isDummy && !trimmedReason) { toast.error("Reason is required"); return; }
        if (!isDummy && !trimmedRemark && !trimmedReason) { toast.error("Reason is required"); return; }
        const finalReason = isDummy ? trimmedReason : (trimmedReason || trimmedRemark);
        const finalRemark = isDummy ? trimmedRemark : (trimmedRemark || trimmedReason);
        onConfirm({
            reason: finalReason,
            remark: finalRemark,
            fileData: fileData || null,
            fileType: fileType || null,
            fileName: fileName || ""
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
                    <div>
                        <h3 className="text-sm font-bold text-gray-800">{isDummy ? "Mark as Dummy" : "Mark as Dropped"}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{name}</p>
                    </div>
                    <button onClick={onCancel} className="p-1 rounded-lg hover:bg-gray-100 text-gray-400"><MdClose size={18} /></button>
                </div>
                <div className="p-6 space-y-3.5">
                    <div className={`flex items-start gap-2.5 p-3 rounded-xl border ${isDummy ? "bg-orange-50 border-orange-100 text-orange-700" : "bg-red-50 border-red-100 text-red-700"}`}>
                        <MdWarning size={18} className={`${isDummy ? "text-orange-500" : "text-red-500"} flex-shrink-0 mt-0.5`} />
                        <p className="text-xs">
                            This will mark the student as <strong>{isDummy ? "Dummy" : "Dropped"}</strong>.
                        </p>
                    </div>

                    {isDummy && (
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1">Reason <span className="text-red-400">*</span></label>
                            <input
                                value={reason}
                                onChange={e => setReason(e.target.value)}
                                placeholder="Enter dummy student reason..."
                                className="w-full !h-10 !border !border-gray-200 !rounded-xl !px-3 !py-2 text-xs focus:outline-none focus:border-orange-400 bg-white"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                            {isDummy ? "Remark" : "Reason"} {!isDummy && <span className="text-red-400">*</span>}
                        </label>
                        <textarea value={remark} onChange={e => setRemark(e.target.value)}
                            rows={3} placeholder={isDummy ? "Add remark..." : "Enter reason for dropping..."}
                            className="w-full !border !border-gray-200 !rounded-xl !px-3 !py-2 text-xs focus:outline-none focus:border-red-400 resize-none bg-white" />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold text-gray-600">
                                Application Document <span className="text-gray-400 font-normal">(optional)</span>
                            </label>
                            <span className="text-[11px] text-gray-400 font-normal">Max 5MB (image/PDF)</span>
                        </div>
                        <div className="relative">
                            <label className={`flex items-center gap-3 border-2 border-dashed rounded-xl p-3 cursor-pointer transition ${fileData ? "border-green-300 bg-green-50" : "border-gray-200 hover:border-gray-300 bg-gray-50"
                                }`}>
                                <MdFileUpload size={18} className={fileData ? "text-green-500" : "text-gray-400"} />
                                <div className="flex-1 min-w-0 pr-6">
                                    {fileData ? (
                                        <p className="text-xs font-semibold text-green-700 truncate">{fileName}</p>
                                    ) : (
                                        <p className="text-xs text-gray-500">Click to upload application (optional)</p>
                                    )}
                                </div>
                                <input type="file" accept="image/*,.pdf" onChange={handleFile} className="hidden" />
                            </label>
                            {fileData && (
                                <button
                                    type="button"
                                    onClick={handleRemoveFile}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                                    title="Remove document"
                                >
                                    <MdClose size={16} />
                                </button>
                            )}
                        </div>
                        {fileErr && <p className="text-[11px] text-red-500 mt-1">{fileErr}</p>}
                    </div>
                </div>
                <div className="flex gap-2.5 sm:gap-3 px-6 pb-6">
                    <button onClick={onCancel} className="flex-1 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-400 font-bold tracking-wider uppercase text-xs rounded-xl transition-all duration-200 active:scale-[0.97] shadow-2xs hover:shadow-xs cursor-pointer flex items-center justify-center text-center">
                        <span>Cancel</span>
                    </button>
                    <button onClick={handleSubmit} disabled={loading}
                        className={`flex-1 py-2.5 text-xs font-semibold text-white rounded-xl transition flex items-center justify-center gap-1.5 disabled:opacity-60 shadow-sm ${isDummy ? "bg-orange-500 hover:bg-orange-600" : "bg-red-500 hover:bg-red-600"}`}>
                        {loading ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <MdWarning size={15} />}
                        {isDummy ? "Confirm Dummy" : "Confirm Drop"}
                    </button>
                </div>
            </div>
        </div>
    );
};

// Promote Modal
const PromoteModal = ({ name, onConfirm, onCancel, loading }) => {
    const [remark, setRemark] = useState("");
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
                    <div>
                        <h3 className="text-sm font-bold text-gray-800">Promote Student</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{name}</p>
                    </div>
                    <button onClick={onCancel} className="p-1 rounded-lg hover:bg-gray-100 text-gray-400"><MdClose size={18} /></button>
                </div>
                <div className="p-6">
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Remark <span className="text-gray-400 font-normal">(optional)</span></label>
                    <textarea
                        value={remark} onChange={e => setRemark(e.target.value)}
                        rows={3} placeholder="Add a promotion remark..."
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-green-400 resize-none"
                    />
                </div>
                <div className="flex gap-2.5 sm:gap-3 px-6 pb-6">
                    <button onClick={onCancel} className="flex-1 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-400 font-bold tracking-wider uppercase text-xs rounded-xl transition-all duration-200 active:scale-[0.97] shadow-2xs hover:shadow-xs cursor-pointer flex items-center justify-center text-center">
                        <span>Cancel</span>
                    </button>
                    <button onClick={() => onConfirm(remark)} disabled={loading}
                        className="flex-1 py-2.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 disabled:bg-green-300 rounded-xl transition flex items-center justify-center gap-1.5 shadow-sm">
                        {loading ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <MdArrowUpward size={15} />}
                        Promote
                    </button>
                </div>
            </div>
        </div>
    );
};

// Demote Modal
const DemoteModal = ({ name, onConfirm, onCancel, loading }) => {
    const [remark, setRemark] = useState("");
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
                    <div>
                        <h3 className="text-sm font-bold text-gray-800">Demote Student</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{name}</p>
                    </div>
                    <button onClick={onCancel} className="p-1 rounded-lg hover:bg-gray-100 text-gray-400"><MdClose size={18} /></button>
                </div>
                <div className="p-6">
                    <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 flex items-start gap-2">
                        <MdWarning className="shrink-0 text-amber-600 mt-0.5" size={16} />
                        <span>Student will be reverted to the previous sublevel. Current level tasks will be removed and previous level tasks will be restored.</span>
                    </div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Remark <span className="text-gray-400 font-normal">(optional)</span></label>
                    <textarea
                        value={remark} onChange={e => setRemark(e.target.value)}
                        rows={3} placeholder="Add a demotion remark..."
                        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-rose-400 resize-none"
                    />
                </div>
                <div className="flex gap-2.5 sm:gap-3 px-6 pb-6">
                    <button onClick={onCancel} className="flex-1 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-400 font-bold tracking-wider uppercase text-xs rounded-xl transition-all duration-200 active:scale-[0.97] shadow-2xs hover:shadow-xs cursor-pointer flex items-center justify-center text-center">
                        <span>Cancel</span>
                    </button>
                    <button onClick={() => onConfirm(remark)} disabled={loading}
                        className="flex-1 py-2.5 text-xs font-semibold text-white bg-rose-500 hover:bg-rose-600 disabled:bg-rose-300 rounded-xl transition flex items-center justify-center gap-1.5 shadow-sm">
                        {loading ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <MdArrowDownward size={15} />}
                        Demote
                    </button>
                </div>
            </div>
        </div>
    );
};

// Dummy Student Details Modal
const DummyDetailsModal = ({ raw, name, onCancel, onMarkActive }) => {
    const dummy = raw?.dummyDetails || {};
    const formatDate = (dateStr) =>
        dateStr
            ? new Date(dateStr).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            })
            : "N/A";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-amber-50/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center font-bold shadow-2xs">
                            <MdWarning size={20} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-gray-900">Dummy Student Status</h3>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-200">
                                    Dummy
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">{name}</p>
                        </div>
                    </div>
                    <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition cursor-pointer">
                        <MdClose size={18} />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {/* Notice Banner */}
                    <div className="p-3.5 bg-amber-50/80 rounded-2xl border border-amber-200/80 text-amber-900 text-xs flex items-start gap-2.5">
                        <MdWarning size={18} className="text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-bold">Excluded from Campus Placements</p>
                            <p className="text-[11px] text-amber-850 mt-0.5 leading-relaxed">
                                Student is marked as Dummy (Non-Attending) and is automatically excluded from placement readiness and campus drives until reactivated.
                            </p>
                        </div>
                    </div>

                    {/* Details Grid */}
                    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="text-slate-400 font-bold uppercase text-[10px]">Reason:</span>
                            <span className="font-bold text-slate-800 text-right">{dummy.reason || dummy.remark || "Not specified"}</span>
                        </div>
                        {dummy.remark && (
                            <div className="flex items-start justify-between gap-2 border-t border-slate-100 pt-2">
                                <span className="text-slate-400 font-bold uppercase text-[10px]">Remark:</span>
                                <span className="text-slate-700 text-right italic">{dummy.remark}</span>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            <span className="text-slate-400 font-bold uppercase text-[10px]">Marked On:</span>
                            <span className="font-semibold text-slate-700">{formatDate(dummy.markedAt)}</span>
                        </div>
                        {dummy.markedByName && (
                            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                                <span className="text-slate-400 font-bold uppercase text-[10px]">Marked By:</span>
                                <span className="font-semibold text-slate-700">{dummy.markedByName}</span>
                            </div>
                        )}
                    </div>

                    {/* Application Document */}
                    {dummy.applicationURL ? (
                        <div className="p-3.5 bg-white border border-slate-200 rounded-2xl flex items-center justify-between gap-3 shadow-2xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                                    <MdBadge size={16} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-800 truncate">Application Document</p>
                                    <p className="text-[10px] text-slate-400 uppercase font-medium">{dummy.applicationType || "Document"}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => window.open(dummy.applicationURL, "_blank", "noopener,noreferrer")}
                                className="px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                                <MdOpenInNew size={13} /> View Doc
                            </button>
                        </div>
                    ) : (
                        <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                            No application document attached
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2.5 px-6 pb-6 pt-1">
                    <button
                        onClick={onCancel}
                        className="flex-1 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 font-bold tracking-wider uppercase text-xs rounded-xl transition cursor-pointer flex items-center justify-center text-center"
                    >
                        <span>Close</span>
                    </button>
                    <button
                        onClick={() => { onCancel(); onMarkActive(); }}
                        className="flex-1 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                        <MdCheckCircle size={15} /> Mark Active
                    </button>
                </div>
            </div>
        </div>
    );
};

const PlacementHistorySection = ({ raw, readinessStatus, isDummy }) => {
    const records = useMemo(() => {
        if (raw?.PlacementinterviewRecord?.length > 0) return raw.PlacementinterviewRecord;
        if (raw?.placement?.PlacementinterviewRecord?.length > 0) return raw.placement.PlacementinterviewRecord;
        return [];
    }, [raw]);

    const stats = useMemo(() => {
        let totalCompanies = records.length;
        let totalRounds = records.reduce((sum, r) => sum + (r.rounds?.length || 0), 0);
        let selectedCount = records.filter(r => r.status === "Selected" || r.status === "Placed").length;
        let notSelectedCount = records.filter(r => r.status === "Not Selected" || r.status === "RejectedByCompany").length;
        let offersCount = records.filter(r => r.status === "Offer Received" || r.status === "Selected" || r.status === "Placed").length;
        let declinedCount = records.filter(r => r.status === "Offer Declined").length;
        let notJoinedCount = records.filter(r => r.status === "Did Not Join").length;
        let inProcessCount = records.filter(r => ["Scheduled", "Interview Scheduled", "Ongoing", "Interview In Progress", "Rescheduled"].includes(r.status)).length;

        return { totalCompanies, totalRounds, selectedCount, notSelectedCount, offersCount, declinedCount, notJoinedCount, inProcessCount };
    }, [records]);

    return (
        <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                    <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                        <MdWork className="text-orange-500" size={20} /> Placement History & Company Drives
                    </h3>
                    <p className="text-xs font-medium text-slate-400 mt-0.5">Comprehensive multi-company attempt history, dynamic rounds, and feedback</p>
                </div>
                {isDummy ? (
                    <span className="bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1.5">
                        <MdWarning size={14} className="text-amber-600" /> Placement: Excluded (Dummy Student)
                    </span>
                ) : (
                    <span className="bg-orange-50 text-orange-600 border border-orange-200 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                        Placement Stage: {readinessStatus}
                    </span>
                )}
            </div>

            {/* PLACEMENT STATS GRID */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase">Companies</p>
                    <p className="text-base font-black text-slate-900 mt-1">{stats.totalCompanies}</p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase">Rounds</p>
                    <p className="text-base font-black text-slate-900 mt-1">{stats.totalRounds}</p>
                </div>
                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-emerald-600 uppercase">Selected</p>
                    <p className="text-base font-black text-emerald-700 mt-1">{stats.selectedCount}</p>
                </div>
                <div className="bg-rose-50 border border-rose-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-rose-600 uppercase">Not Selected</p>
                    <p className="text-base font-black text-rose-700 mt-1">{stats.notSelectedCount}</p>
                </div>
                <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-indigo-600 uppercase">Offers</p>
                    <p className="text-base font-black text-indigo-700 mt-1">{stats.offersCount}</p>
                </div>
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-amber-600 uppercase">Declined</p>
                    <p className="text-base font-black text-amber-700 mt-1">{stats.declinedCount}</p>
                </div>
                <div className="bg-purple-50 border border-purple-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-purple-600 uppercase">Did Not Join</p>
                    <p className="text-base font-black text-purple-700 mt-1">{stats.notJoinedCount}</p>
                </div>
                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-extrabold text-blue-600 uppercase">In Process</p>
                    <p className="text-base font-black text-blue-700 mt-1">{stats.inProcessCount}</p>
                </div>
            </div>

            {/* COMPANY ATTEMPTS LIST */}
            <div className="space-y-4">
                {records.length > 0 ? (
                    records.map((rec, idx) => (
                        <div key={rec._id || idx} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 font-black flex items-center justify-center text-sm">
                                        {(rec.companyName || "C")[0].toUpperCase()}
                                    </div>
                                    <div>
                                        <h4 className="font-extrabold text-slate-900 text-sm">{rec.companyName || "Company Drive"}</h4>
                                        <p className="text-xs font-medium text-slate-500">{rec.jobProfile || "Job Role"}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-500 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                                        {rec.scheduleDate ? formatShortDate(rec.scheduleDate) : "Scheduled"}
                                    </span>
                                    <span className={`text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider ${rec.status === "Selected" || rec.status === "Placed" ? "bg-emerald-100 text-emerald-800 border border-emerald-200" :
                                        rec.status === "Not Selected" || rec.status === "RejectedByCompany" ? "bg-rose-100 text-rose-800 border border-rose-200" :
                                            rec.status === "Offer Received" ? "bg-indigo-100 text-indigo-800 border border-indigo-200" :
                                                "bg-amber-100 text-amber-800 border border-amber-200"
                                        }`}>
                                        {rec.status}
                                    </span>
                                </div>
                            </div>

                            {rec.statusRemark && (
                                <p className="text-xs font-medium text-slate-600 bg-white p-2.5 rounded-xl border border-slate-100">
                                    <span className="font-bold text-slate-800">Remark: </span>{rec.statusRemark}
                                </p>
                            )}

                            {rec.notJoiningReason && (
                                <p className="text-xs font-medium text-rose-700 bg-rose-50 p-2.5 rounded-xl border border-rose-100">
                                    <span className="font-bold">Reason for not joining: </span>{rec.notJoiningReason} {rec.notJoiningRemarks ? `(${rec.notJoiningRemarks})` : ""}
                                </p>
                            )}

                            {/* INTERVIEW ROUNDS BREAKDOWN */}
                            {rec.rounds?.length > 0 && (
                                <div className="space-y-2 pt-1">
                                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Interview Rounds</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                        {rec.rounds.map((rnd, rIdx) => (
                                            <div key={rnd._id || rIdx} className="bg-white border border-slate-200 rounded-xl p-3 space-y-1">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-bold text-slate-900">{rnd.roundName}</span>
                                                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${rnd.result === "Cleared" || rnd.result === "Passed" || rnd.result === "Selected" ? "bg-emerald-100 text-emerald-800" :
                                                        rnd.result === "Not Cleared" || rnd.result === "Failed" || rnd.result === "Rejected" ? "bg-rose-100 text-rose-800" :
                                                            "bg-amber-100 text-amber-800"
                                                        }`}>
                                                        {rnd.result || "Pending"}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] font-medium text-slate-500">
                                                    {rnd.date ? formatShortDate(rnd.date) : ""} • Mode: {rnd.mode || "Offline"}
                                                </p>
                                                {rnd.feedback && (
                                                    <p className="text-[11px] font-semibold text-slate-600 pt-0.5">
                                                        Feedback: {rnd.feedback}
                                                    </p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))
                ) : (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                        <p className="text-xs font-semibold text-slate-500">No placement drives attempted yet</p>
                    </div>
                )}
            </div>
        </div>
    );
};

const translateLevelName = (name) => {
    if (!name) return "";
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

// ── CUSTOM TOOLTIP FOR TASK COMPLETION TREND CHART ──
const TaskTrendTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    const data = payload[0]?.payload;
    if (!data) return null;

    const isComplete = data.pct >= 100;
    const isStarted = data.pct > 0;

    return (
        <div className="bg-slate-900/95 backdrop-blur-md text-white p-3.5 rounded-2xl shadow-2xl border border-slate-800 text-xs min-w-[210px] z-50">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                <span className="font-extrabold text-slate-100 truncate max-w-[150px] text-xs">
                    {data.label || data.name}
                </span>
                <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        isComplete
                            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                            : isStarted
                            ? "bg-orange-500/20 text-orange-400 border-orange-500/30"
                            : "bg-slate-700/50 text-slate-400 border-slate-600/30"
                    }`}
                >
                    {data.pct}%
                </span>
            </div>

            <div className="mt-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-slate-300">
                    <span className="text-slate-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Completed Tasks:
                    </span>
                    <span className="font-black text-emerald-400">{data.completed}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                    <span className="text-slate-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                        Total Assigned:
                    </span>
                    <span className="font-black text-slate-200">{data.total}</span>
                </div>

                {/* Progress bar inside tooltip */}
                <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2.5 overflow-hidden">
                    <div
                        className={`h-full rounded-full transition-all duration-300 ${
                            isComplete
                                ? "bg-emerald-500"
                                : "bg-gradient-to-r from-orange-500 to-amber-400"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, data.pct))}%` }}
                    />
                </div>
            </div>
        </div>
    );
};

const renderTrendDot = (props) => {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined) return null;
    const isCurrent = Boolean(payload?.isCurrent);
    return (
        <g key={`dot-${payload?.id || props.index}`}>
            <circle
                cx={cx}
                cy={cy}
                r={isCurrent ? 5.5 : 4}
                fill={isCurrent ? "#ea580c" : "#f97316"}
                stroke="#ffffff"
                strokeWidth={2.5}
            />
            {isCurrent && (
                <circle
                    cx={cx}
                    cy={cy}
                    r={9}
                    fill="#ea580c"
                    fillOpacity={0.25}
                />
            )}
        </g>
    );
};

// MAIN STUDENT PROFILE PAGE (Clean 100% Dynamic API Data + Reference UI Template)
const StudentProfilePage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { id } = useParams();
    const { user: authUser, role: authRole } = useSelector((state) => state.auth || {});
    const isSuperAdmin =
        String(authRole || authUser?.role || localStorage.getItem("role") || "")
            .toLowerCase()
            .trim() === "superadmin";
    const {
        student,
        level,
        subdepartment,
        departmentId: stateDeptId,
        departmentName: stateDeptName,
        from: stateFrom,
        fromState: stateFromState,
        origin: stateOrigin,
    } = location.state || {};
    const studentId = id || student?._id || student?.raw?._id;

    const origin = stateOrigin || (stateFrom ? (stateFrom.includes("sublevel") ? "department" : stateFrom.includes("student-permission") ? "student-permission" : "student-progress") : "student-progress");

    const handleBack = () => {
        if (stateFrom) {
            navigate(stateFrom, { state: stateFromState, replace: true });
        } else if (window.history.length > 1) {
            navigate(-1);
        } else {
            navigate("/department-management");
        }
    };

    const [moreOpen, setMoreOpen] = useState(false);
    const [promoteModal, setPromoteModal] = useState(false);
    const [demoteModal, setDemoteModal] = useState(false);
    const [readyModal, setReadyModal] = useState(false);
    const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
    const [editModal, setEditModal] = useState(false);
    const [dropModal, setDropModal] = useState(false);
    const [dummyModal, setDummyModal] = useState(false);
    const [dummyDetailsModal, setDummyDetailsModal] = useState(false);
    const [internshipModalOpen, setInternshipModalOpen] = useState(false);
    const [confirmPlacementModalOpen, setConfirmPlacementModalOpen] = useState(false);
    const [activityModal, setActivityModal] = useState(false);
    const [sectionModal, setSectionModal] = useState(null);
    const [showNotifications, setShowNotifications] = useState(false);
    const { data: studentNotifsData } = useGetNotificationsQuery(
        studentId ? { studentId } : undefined,
        { skip: !studentId, pollingInterval: 20000, refetchOnMountOrArgChange: true }
    );
    const studentNotifCount = studentNotifsData?.data?.length || 0;
    const [ftpModalOpen, setFtpModalOpen] = useState(false);
    const [inlineFtpDomain, setInlineFtpDomain] = useState("");
    const [ftpLoading, setFtpLoading] = useState(false);
    const [itegLoading, setItegLoading] = useState(false);
    const [readyLoading, setReadyLoading] = useState(false);
    const [editLoading, setEditLoading] = useState(false);
    const [dropLoading, setDropLoading] = useState(false);
    const [dummyLoading, setDummyLoading] = useState(false);
    const [reset2FAConfirmOpen, setReset2FAConfirmOpen] = useState(false);
    const [resetting2FA, setResetting2FA] = useState(false);
    const [mobileTab, setMobileTab] = useState("overview"); // "overview" | "academics" | "placement" | "documents" | "all"
    const [taskTrendView, setTaskTrendView] = useState("subjects"); // "subjects" | "milestones"
    const [selectedProjectModal, setSelectedProjectModal] = useState(null);


    const [promoteStudent, { isLoading: promoting }] = usePromoteNewStudentMutation();
    const [demoteStudent, { isLoading: demoting }] = useDemoteNewStudentMutation();
    const [updateStudent] = useUpdateStudentByIdMutation();
    const [updateStudentProfileImage] = useUpdateStudentProfileImageMutation();
    const [updatePlacementReadiness] = useUpdatePlacementReadinessMutation();
    const [moveToReadyForPlacement, { isLoading: movingToReady }] = useMoveToReadyForPlacementMutation();
    const [uploadDocument, { isLoading: uploadingDocument }] = useUploadDocumentMutation();
    const [uploadExtraDocument, { isLoading: uploadingExtraDocument }] = useUploadExtraDocumentMutation();
    const [markStudentDropped] = useMarkStudentDroppedMutation();
    const [markStudentDummy] = useMarkStudentDummyMutation();
    const [revertInternship, { isLoading: revertInternshipLoading }] = useRevertStudentInternshipMutation();

    const { data: taskData } = useGetNewStudentTasksQuery(
        { id: studentId },
        { skip: !studentId }
    );

    const { data: allTasksData } = useGetNewStudentTasksQuery(
        { id: studentId, subLevelId: "all" },
        { skip: !studentId }
    );

    const { data: archivedTasksResponse } = useGetStudentArchivedTasksQuery(
        studentId,
        { skip: !studentId }
    );

    const { data: studentFull, isLoading: loadingStudentFull, refetch: refetchStudentFull } = useGetNewStudentByIdQuery(
        studentId,
        { skip: !studentId }
    );

    const dummyFallbackStudent = useMemo(() => ({
        _id: studentId || "65a1234567890abcdef12345",
        prkey: student?.prkey || "ITEG-2024-889",
        firstName: student?.firstName || "Rahul",
        lastName: student?.lastName || "Sharma",
        email: student?.email || "rahul.sharma@iteg.edu.in",
        studentMobile: student?.studentMobile || "9876543210",
        parentMobile: "9876500000",
        fatherName: "Suresh Sharma",
        motherName: "Sunita Sharma",
        village: "Indore",
        course: student?.course || "Full Stack Web Development",
        techno: student?.techno || student?.technology || student?.track || "MERN Stack",
        technology: student?.technology || student?.techno || student?.track || "MERN Stack",
        track: student?.track || student?.techno || "MERN Stack",
        gender: "Male",
        year: student?.year || "1st Year",
        status: "Active",
        isFTP: false,
        currentLevelId: student?.currentLevelId || { _id: "level2a", name: "Level 2", order: 2 },
        currentSubLevelId: student?.currentSubLevelId || { _id: "sublevel2a", name: "Level 2A", order: 4 },
        subDepartmentId: student?.subDepartmentId || { _id: "subdept1", name: "Information Technology", departmentId: { name: "Engineering" } },
        sessionId: { name: "2024-2025" },
        placement: { readinessStatus: "Ready for Placement" },
        readinessStatus: "Ready for Placement",
        attendanceRate: 96,
        documents: [
            { _id: "d1", title: "Student Resume", fileType: "pdf", fileURL: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf", uploadedAt: new Date() },
            { _id: "d2", title: "Aadhar Card", fileType: "image", fileURL: "", uploadedAt: new Date() },
            { _id: "d3", title: "10th Marksheet", fileType: "image", fileURL: "", uploadedAt: new Date() },
            { _id: "d4", title: "12th Marksheet", fileType: "image", fileURL: "", uploadedAt: new Date() }
        ],
        academicHistory: [
            { title: "React & Redux Masterclass", year: "2024", institute: "ITEG Academy" },
            { title: "Full Stack MERN Certification", year: "2023", institute: "ITEG Academy" }
        ]
    }), [studentId, student]);

    const fetchedStudent = studentFull?.data || (studentFull?.firstName ? studentFull : null);
    const baseStudent = fetchedStudent || (student?.firstName ? student : null) || (student?.raw?.firstName ? student.raw : null) || dummyFallbackStudent;
    const subDepartmentId = getId(baseStudent?.subDepartmentId);


    const { data: progressSnapshotsResponse } = useGetStudentProgressSnapshotsQuery(
        { id: studentId, limit: 100 },
        { skip: !studentId }
    );

    const { data: levelHistoryResponse } = useGetStudentLevelHistoryQuery(
        studentId,
        { skip: !studentId }
    );

    const { data: taskHistoryResponse } = useGetStudentTaskHistoryQuery(
        { id: studentId, limit: 100 },
        { skip: !studentId }
    );

    const { data: activityResponse } = useGetStudentActivityQuery(
        { id: studentId, limit: 100 },
        { skip: !studentId }
    );

    const { data: levelsResponse } = useGetLevelsBySubdepartmentQuery(
        subDepartmentId,
        { skip: !subDepartmentId }
    );

    const { data: subLevelsResponse } = useGetAllSubLevelsQuery(undefined, {
        skip: !subDepartmentId,
    });

    const raw = baseStudent || {};
    const studentStatus = (raw.status || "").toLowerCase();
    const isDummy = studentStatus === "dummy";
    const isDropped = studentStatus === "dropped";
    const isInternship = studentStatus === "internship" || raw.status === "Internship";
    const isInactive = isDummy || isDropped;
    const name = `${raw.firstName || ""} ${raw.lastName || ""}`.trim() || "Student";
    const initials = (name.split(" ").map(n => n[0]).filter(Boolean).join("").slice(0, 2) || "ST").toUpperCase();
    const readinessStatus = (typeof raw.placement === "object" ? raw.placement?.readinessStatus : null) || raw.readinessStatus || "Not Ready";
    const isPlacementReady = !isDummy && [
        "Ready",
        "Ready for Placement",
        "Ready for Drive",
        "Ready for Interview",
        "Interview",
        "Selected",
        "Placed"
    ].includes(readinessStatus);

    const resumeURL = useMemo(() => {
        return (
            raw?.placement?.resumeURL ||
            raw?.studentPlacement?.resumeURL ||
            raw?.resumeURL ||
            raw?.documents?.find(d => (d.title || "").toLowerCase().includes("resume") || d.fileType === "pdf")?.fileURL ||
            raw?.studentId?.documents?.find(d => (d.title || "").toLowerCase().includes("resume"))?.fileURL ||
            ""
        );
    }, [raw]);

    const dummyTaskData = useMemo(() => ({
        totalTasks: 20,
        completedTasks: 16,
        pendingTasks: 3,
        overdueTasks: 1,
        groupedBySubject: {
            "Frontend Development (React.js)": {
                tasks: [
                    { status: "completed", marks: 92 },
                    { status: "completed", marks: 88 },
                    { status: "completed", marks: 95 },
                    { status: "pending" }
                ]
            },
            "Backend Engineering (Node.js / Express)": {
                tasks: [
                    { status: "completed", marks: 90 },
                    { status: "completed", marks: 85 },
                    { status: "completed", marks: 89 }
                ]
            },
            "Database & APIs (MongoDB)": {
                tasks: [
                    { status: "completed", marks: 94 },
                    { status: "pending" },
                    { status: "overdue" }
                ]
            }
        }
    }), []);

    const effectiveTaskData = taskData || { totalTasks: 0, completedTasks: 0, pendingTasks: 0, overdueTasks: 0, groupedBySubject: {} };

    const totalTasks = effectiveTaskData.totalTasks || 0;
    const completedTasks = effectiveTaskData.completedTasks || 0;
    const pendingTasks = effectiveTaskData.pendingTasks || 0;
    const overdueTasks = effectiveTaskData.overdueTasks || effectiveTaskData.overDueTasks || 0;
    const subjectGroups = effectiveTaskData.groupedBySubject || {};

    const subjects = Object.entries(subjectGroups).map(([sName, group]) => {
        const tasks = group.tasks || [];
        const done = tasks.filter(t => t.status === "completed").length;
        return {
            name: sName,
            pct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
            tasksCount: tasks.length,
            completedCount: done
        };
    });

    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const allSubjectTasks = Object.values(subjectGroups).flatMap(group => group.tasks || []);
    const evaluatedTasks = allSubjectTasks.filter(t => typeof t.marks === "number");
    const averageMarks = evaluatedTasks.length > 0
        ? (evaluatedTasks.reduce((sum, t) => sum + t.marks, 0) / evaluatedTasks.length).toFixed(1)
        : null;

    const currentSubLevelName = raw.currentSubLevelId?.name || level?.currentSubLevelName || "—";
    const currentLevelLabel = raw.currentLevelId?.name || level?.name || "—";

    // Helper to get student's actual technology from database
    const getActualStudentTechnology = (student) => {
        if (!student) return "Technology Not Updated";
        if (Array.isArray(student.technologies) && student.technologies.filter(Boolean).length > 0) {
            return student.technologies.filter(Boolean).join(" | ");
        }
        if (Array.isArray(student.technology) && student.technology.filter(Boolean).length > 0) {
            return student.technology.filter(Boolean).join(" | ");
        }
        const t = student.techno || student.technology || student.track;
        if (t && typeof t === "string" && t.trim()) {
            return t.trim();
        }
        return "Technology Not Updated";
    };

    const trackName = getActualStudentTechnology(raw);
    const subLevelName = currentSubLevelName;
    const levelName = currentLevelLabel;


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

    const isEligibleForPlacement = !isDummy && (() => {
        const levelOrder = raw?.currentLevelId?.order || level?.order;
        if (typeof levelOrder === "number") {
            return levelOrder > 1;
        }
        const levelName = (raw?.currentLevelId?.name || level?.name || "").toUpperCase();
        if (levelName.includes("LEVEL 1") || levelName === "—" || levelName === "") {
            return false;
        }
        return true;
    })();

    const dummyLevelHistory = useMemo(() => [
        { _id: "h1", subLevelId: { name: "Level 1A" }, status: "completed" },
        { _id: "h2", subLevelId: { name: "Level 1B" }, status: "completed" },
        { _id: "h3", subLevelId: { name: "Level 1C" }, status: "completed" },
        { _id: "h4", subLevelId: { name: "Level 2A" }, status: "completed" },
    ], []);

    const effectiveLevelHistory = levelHistoryResponse?.data || [];

    // Dynamic Task Completion Trend Points based on actual task data
    const taskTrendPoints = useMemo(() => {
        // Mode 1: Milestones across levels in student history
        if (taskTrendView === "milestones" && effectiveLevelHistory.length > 0) {
            const list = effectiveLevelHistory.map((h, i) => {
                const isCurrent = h.status === "in_progress" || i === effectiveLevelHistory.length - 1;
                const hTotal = h.totalTasks || (isCurrent ? totalTasks : 10);
                const hDone = h.completedTasksCount || (isCurrent ? completedTasks : (h.status === "completed" ? hTotal : 0));
                const pct = hTotal > 0 ? Math.round((hDone / hTotal) * 100) : (h.status === "completed" ? 100 : 0);
                const rawName = h.subLevelId?.name || h.levelId?.name || `L${i + 1}`;
                return {
                    id: h._id || `lvl-${i}`,
                    label: rawName,
                    shortLabel: rawName.replace("Level ", "L"),
                    pct: Math.min(100, Math.max(0, pct)),
                    completed: hDone,
                    total: hTotal,
                    isCurrent
                };
            });

            if (list.length === 1) {
                return [
                    { id: "start", label: "Program Start", shortLabel: "Start", pct: 0, completed: 0, total: list[0].total },
                    list[0]
                ];
            }
            return list;
        }

        // Mode 2: Subject-wise task completion trend for current level
        if (subjects.length > 0) {
            const list = subjects.map((s, idx) => ({
                id: `subj-${idx}`,
                label: s.name,
                shortLabel: s.name.length > 14 ? s.name.slice(0, 12) + "…" : s.name,
                pct: s.pct,
                completed: s.completedCount,
                total: s.tasksCount,
            }));

            if (list.length === 1) {
                return [
                    { id: "start", label: `${currentSubLevelName} Start`, shortLabel: "Start", pct: 0, completed: 0, total: totalTasks },
                    { ...list[0], isCurrent: true }
                ];
            }

            return list;
        }

        // Mode 3: Fallback if tasks exist but not grouped into subjects
        if (totalTasks > 0) {
            return [
                { id: "p0", label: "Level Start", shortLabel: "Start", pct: 0, completed: 0, total: totalTasks, isStart: true },
                { id: "p1", label: "Midway", shortLabel: "Midway", pct: Math.round(completionRate * 0.5), completed: Math.round(completedTasks * 0.5), total: totalTasks },
                { id: "p2", label: `Current (${currentSubLevelName})`, shortLabel: "Current", pct: completionRate, completed: completedTasks, total: totalTasks, isCurrent: true }
            ];
        }

        return [];
    }, [taskTrendView, effectiveLevelHistory, subjects, totalTasks, completedTasks, completionRate, currentSubLevelName]);

    const isLevel2ACompleted = useMemo(() => {
        const history = effectiveLevelHistory;
        const progress2A = history.find(h => (h.subLevelId?.name || "").toUpperCase().includes("2A") && h.status === "completed");
        if (progress2A) return true;
        const curSubName = (raw?.currentSubLevelId?.name || "").toUpperCase();
        const curLevelOrder = raw?.currentLevelId?.order || 0;
        if (curSubName.includes("2B") || curSubName.includes("2C") || curLevelOrder > 2) return true;
        return false;
    }, [raw, effectiveLevelHistory]);

    // Check if Student cleared Level 1C (or completed Level 1)
    const isLevel1CCleared = useMemo(() => {
        const history = effectiveLevelHistory || [];
        const has1CCompleted = history.some(h => 
            (h.subLevelId?.name || "").toUpperCase().includes("1C") && h.status === "completed"
        );
        if (has1CCompleted) return true;
        const hasLevel1Completed = history.some(h => 
            (h.levelId?.name || "").toUpperCase().includes("LEVEL 1") && h.status === "completed"
        );
        if (hasLevel1Completed) return true;
        const curSubName = (raw?.currentSubLevelId?.name || "").toUpperCase();
        const curLevelOrder = raw?.currentLevelId?.order || 0;
        if (curSubName.includes("2A") || curSubName.includes("2B") || curSubName.includes("2C") || curLevelOrder >= 2) {
            return true;
        }
        return false;
    }, [raw, effectiveLevelHistory]);

    // Check if Student is currently on Level 2A or 2B
    const isCurrentLevel2Aor2B = useMemo(() => {
        const curSubName = (raw?.currentSubLevelId?.name || "").toUpperCase();
        return curSubName.includes("2A") || curSubName.includes("2B");
    }, [raw?.currentSubLevelId?.name]);

    const isUiUxStudent = useMemo(() => {
        if (Boolean(raw?.isUIUX)) return true;
        const subDeptName = (raw?.subDepartmentId?.name || "").toUpperCase();
        return subDeptName.includes("UI/UX") || subDeptName.includes("UIUX");
    }, [raw?.isUIUX, raw?.subDepartmentId]);

    const currentDomain = raw?.ftpDomain || raw?.domain || (raw?.track && raw.track !== "Technology Not Updated" ? raw.track : "");

    // Eligible to choose Domain: Either marked as FTP, already has domain set, UI/UX student currently on 2A/2B, Level 2 or higher, OR cleared Level 1C
    const isDomainOptionEligible = useMemo(() => {
        if (Boolean(raw?.isFTP)) return true;
        if (Boolean(currentDomain)) return true;
        const curLevelOrder = raw?.currentLevelId?.order || 0;
        const curSubName = (raw?.currentSubLevelId?.name || "").toUpperCase();
        if (curLevelOrder >= 2 || curSubName.includes("2A") || curSubName.includes("2B") || curSubName.includes("2C") || curSubName.includes("3")) return true;
        if (isUiUxStudent && isCurrentLevel2Aor2B) return true;
        if (isLevel1CCleared && isCurrentLevel2Aor2B) return true;
        return false;
    }, [raw?.isFTP, currentDomain, raw?.currentLevelId?.order, raw?.currentSubLevelId?.name, isUiUxStudent, isLevel1CCleared, isCurrentLevel2Aor2B]);

    // Auto-sync inlineFtpDomain with currentDomain on load
    useEffect(() => {
        if (currentDomain) {
            setInlineFtpDomain(currentDomain);
        } else {
            setInlineFtpDomain("");
        }
    }, [currentDomain]);

    // Available domain options formatted for SelectDropdown
    const cardDomainOptions = useMemo(() => {
        const domains = getFtpDomainsForStudent(raw);
        const list = domains.map((d) => ({ value: d, label: d }));
        list.push({ value: "Others", label: "Others" });
        if (currentDomain && !domains.includes(currentDomain) && currentDomain !== "Others") {
            list.splice(0, 0, { value: currentDomain, label: currentDomain });
        }
        return [{ value: "", label: "-- Select Domain --" }, ...list];
    }, [raw, currentDomain]);

    const handleMoveToReadyForPlacement = async () => {
        try {
            await moveToReadyForPlacement(raw._id).unwrap();
            toast.success(`${name} has been moved to "Ready for Placement" successfully!`);
            setMoreOpen(false);
        } catch (err) {
            toast.error(err?.data?.message || "Move to Ready for Placement failed");
        }
    };

    const activityItems = (activityResponse?.data || []).map((item) => ({
        ...item,
        time: item.createdAt,
    }));

    const documents = Array.isArray(raw.documents) ? raw.documents : [];
    const regularDocs = documents.filter(doc => !doc.isExtra);
    const extraDocs = documents.filter(doc => doc.isExtra);
    const studentUploadedDocs = useMemo(() => {
        return documents.filter(doc => {
            const title = (doc.title || "").toLowerCase();
            return !title.includes("resume");
        });
    }, [documents]);

    const projectTasks = useMemo(() => {
        const activeTasks = (allTasksData?.tasks || []).concat(
            Object.values(allTasksData?.groupedBySubject || {}).flatMap(g => g.tasks || [])
        );
        const currentTasks = (taskData?.tasks || []).concat(
            Object.values(taskData?.groupedBySubject || {}).flatMap(g => g.tasks || [])
        );
        const archivedTasks = archivedTasksResponse?.data?.tasks || [];
        const rawStudentTasks = Array.isArray(raw?.tasks) 
            ? raw.tasks 
            : (Array.isArray(baseStudent?.tasks) ? baseStudent.tasks : []);

        const combined = [...activeTasks, ...currentTasks, ...archivedTasks, ...rawStudentTasks];

        const seenIds = new Set();
        const unique = [];
        for (const t of combined) {
            if (!t) continue;
            const idKey = String(t._id || t.taskId || t.title);
            if (!seenIds.has(idKey)) {
                seenIds.add(idKey);
                unique.push(t);
            }
        }

        return unique.filter(t => {
            const type = String(t?.type || "").trim().toLowerCase();
            const nodeType = String(t?.taskNodeType || "").trim().toLowerCase();
            return type === "project" || nodeType === "project";
        });
    }, [allTasksData, taskData, archivedTasksResponse, raw, baseStudent]);
    const permissionHistory = Array.isArray(raw.permissions) && raw.permissions.length > 0 
        ? raw.permissions 
        : (raw.permissionDetails?.status ? [raw.permissionDetails] : []);
    const totalLeaves = raw.leaveStats?.total ?? permissionHistory.length;
    const approvedLeaves = raw.leaveStats?.approved ?? permissionHistory.filter(item => (item.status || "").toLowerCase() === "approved").length;
    const rejectedLeaves = raw.leaveStats?.rejected ?? permissionHistory.filter(item => (item.status || "").toLowerCase() === "rejected").length;
    const pendingPermissions = raw.leaveStats?.pending ?? permissionHistory.filter(item => (item.status || "").toLowerCase() === "pending").length;
    const pendingLeaves = pendingPermissions;

    const breadcrumbs = useMemo(() => {
        if (origin === "department" || stateDeptId || stateDeptName) {
            const list = [{ label: "Departments", path: "/department-management" }];
            if (stateDeptName && stateDeptId) {
                list.push({ label: stateDeptName, path: `/department-details/${stateDeptId}` });
            }
            if (subdepartment?.name) {
                list.push({
                    label: subdepartment.name,
                    path: stateFrom || "/department-management",
                    state: stateFromState,
                });
            }
            if (level?.name) {
                list.push({ label: level.name });
            }
            list.push({ label: name || "Profile" });
            return list;
        }

        if (origin === "student-permission") {
            return [
                { label: "Academics", path: "/student-permission" },
                { label: "Dummy Students", path: "/student-permission" },
                { label: name || "Profile" },
            ];
        }

        return [
            { label: "Academics", path: "/student-detail-table" },
            { label: "Student Progress", path: stateFrom || (subdepartment ? `/student-detail-table/${subdepartment}` : "/student-detail-table") },
            { label: name || "Profile" },
        ];
    }, [origin, stateDeptId, stateDeptName, subdepartment, level, name, stateFrom, stateFromState]);

    const goToTaskBoard = () => {
        if (isInactive) {
            toast.warning(`Task board is disabled for ${isDropped ? "dropped" : "dummy"} students. Reactivate student to access task board.`);
            return;
        }
        navigate("/student/task-board", {
            state: {
                student: raw,
                level: level || raw.currentLevelId,
                subdepartment: subdepartment || raw.subDepartmentId,
                departmentId: stateDeptId,
                departmentName: stateDeptName,
                from: location.pathname + location.search,
                fromState: location.state,
                origin,
            },
        });
    };

    const handlePromote = async (remark) => {
        try {
            await promoteStudent(raw._id).unwrap();
            toast.success(`${name} promoted successfully!`);
            setPromoteModal(false);
            navigate(-1);
        } catch (err) {
            toast.error(err?.data?.message || "Promotion failed");
        }
    };

    const handleDemote = async (remark) => {
        try {
            await demoteStudent({ id: raw._id, remark }).unwrap();
            toast.success(`${name} demoted successfully!`);
            setDemoteModal(false);
            navigate(-1);
        } catch (err) {
            toast.error(err?.data?.message || "Demotion failed");
        }
    };

    useEffect(() => {
        setInlineFtpDomain(currentDomain || "");
    }, [currentDomain]);

    const handleConfirmFtp = async (selectedDomain) => {
        setFtpLoading(true);
        try {
            await updateStudent({
                id: raw._id,
                data: {
                    isFTP: true,
                    ftpDomain: selectedDomain,
                    domain: selectedDomain,
                    track: selectedDomain,
                    techno: selectedDomain,
                    technology: selectedDomain,
                }
            }).unwrap();
            toast.success(
                raw.isFTP
                    ? `FTP Domain updated to ${selectedDomain}`
                    : `${name} marked as FTP in ${selectedDomain}`
            );
            setFtpModalOpen(false);
            if (refetchStudentFull) {
                refetchStudentFull();
            } else {
                navigate(0);
            }
        } catch (err) {
            toast.error(err?.data?.message || "FTP update failed");
        } finally {
            setFtpLoading(false);
            setMoreOpen(false);
        }
    };

    const handleRemoveFtp = async () => {
        setFtpLoading(true);
        try {
            await updateStudent({
                id: raw._id,
                data: { isFTP: false, ftpDomain: "" }
            }).unwrap();
            toast.success("FTP status removed successfully");
            setFtpModalOpen(false);
            if (refetchStudentFull) {
                refetchStudentFull();
            } else {
                navigate(0);
            }
        } catch (err) {
            toast.error(err?.data?.message || "FTP update failed");
        } finally {
            setFtpLoading(false);
            setMoreOpen(false);
        }
    };

    const handleSaveInlineFtpDomain = async () => {
        if (!inlineFtpDomain) {
            toast.warning("Please select a domain first");
            return;
        }
        setFtpLoading(true);
        try {
            const payload = {
                domain: inlineFtpDomain,
                track: inlineFtpDomain,
                techno: inlineFtpDomain,
                technology: inlineFtpDomain,
            };
            if (raw.isFTP) {
                payload.ftpDomain = inlineFtpDomain;
            }
            await updateStudent({
                id: raw._id,
                data: payload
            }).unwrap();
            toast.success(`Domain updated to ${inlineFtpDomain}`);
            if (refetchStudentFull) {
                refetchStudentFull();
            } else {
                navigate(0);
            }
        } catch (err) {
            toast.error(err?.data?.message || "Failed to update Domain");
        } finally {
            setFtpLoading(false);
        }
    };

    const handleFtpToggle = async () => {
        if (!raw.isFTP) {
            setMoreOpen(false);
            setFtpModalOpen(true);
        } else {
            await handleRemoveFtp();
        }
    };

    const handleItegToggle = async () => {
        setItegLoading(true);
        try {
            const nextStatus = !raw.withITEG;
            await updateStudent({ id: raw._id, data: { withITEG: nextStatus } }).unwrap();
            toast.success(nextStatus ? "Enrolled with ITEG Program successfully" : "Removed from ITEG Program");
            if (refetchStudentFull) {
                refetchStudentFull();
            } else {
                navigate(0);
            }
        } catch (err) {
            toast.error(err?.data?.message || "ITEG status update failed");
        } finally {
            setItegLoading(false);
            setMoreOpen(false);
        }
    };

    const [uiuxLoading, setUiuxLoading] = useState(false);

    const handleUiuxToggle = async () => {
        setUiuxLoading(true);
        try {
            const nextStatus = !raw.isUIUX;
            await updateStudent({ id: raw._id, data: { isUIUX: nextStatus } }).unwrap();
            toast.success(nextStatus ? "Student marked as UIUX student successfully" : "Student removed from UIUX student");
            if (refetchStudentFull) {
                refetchStudentFull();
            } else {
                navigate(0);
            }
        } catch (err) {
            toast.error(err?.data?.message || "UIUX status update failed");
        } finally {
            setUiuxLoading(false);
            setMoreOpen(false);
        }
    };

    const handleReadiness = async (status) => {
        setReadyLoading(true);
        try {
            await updatePlacementReadiness({ id: raw._id, readinessStatus: status }).unwrap();
            toast.success(`Placement status updated to "${status}"`);
            setReadyModal(false);
        } catch (err) {
            toast.error(err?.data?.message || "Update failed");
        } finally {
            setReadyLoading(false);
        }
    };

    const handleEditProfile = async (form) => {
        setEditLoading(true);
        try {
            const targetId = studentId || raw._id;
            if (form.image && form.image.startsWith("data:image/")) {
                await updateStudentProfileImage({ id: targetId, image: form.image }).unwrap();
            }

            const { image, ...otherFields } = form;
            await updateStudent({ id: targetId, data: otherFields }).unwrap();
            toast.success("Profile updated successfully");
            setEditModal(false);
            if (refetchStudentFull) {
                refetchStudentFull();
            }
        } catch (err) {
            console.error("Profile update error:", err);
            toast.error(err?.data?.message || err?.message || "Update failed");
        } finally {
            setEditLoading(false);
        }
    };

    const handleMarkDropped = async ({ reason, remark, fileData, fileType }) => {
        setDropLoading(true);
        try {
            const dropReason = reason || remark || "";
            await markStudentDropped({
                id: raw._id,
                reason: dropReason,
                remark: remark || dropReason,
                fileData,
                fileType
            }).unwrap();
            toast.success(`${name} marked as Dropped`);
            setDropModal(false);
            navigate(-1);
        } catch (err) {
            toast.error(err?.data?.message || "Update failed");
        } finally {
            setDropLoading(false);
        }
    };

    const handleMarkDummy = async ({ reason, remark, fileData, fileType }) => {
        setDummyLoading(true);
        try {
            await markStudentDummy({ id: raw._id, reason, remark, fileData, fileType }).unwrap();
            toast.success(`${name} marked as Dummy`);
            setDummyModal(false);
            navigate("/student-permission");
        } catch (err) {
            toast.error(err?.data?.message || "Update failed");
        } finally {
            setDummyLoading(false);
        }
    };

    const handleMarkActive = async () => {
        try {
            await updateStudent({ id: raw._id, data: { status: "Active" } }).unwrap();
            toast.success(`${name} marked as Active`);
            navigate(0);
        } catch (err) {
            toast.error(err?.data?.message || "Failed to mark as Active");
        }
    };

    const handleRevertInternship = async () => {
        try {
            await revertInternship({ id: raw._id }).unwrap();
            const fromLevel = raw.internshipFromLevelId?.name || "previous level";
            toast.success(`${name} shifted back to ${fromLevel} successfully`);
            navigate(0);
        } catch (err) {
            toast.error(err?.data?.message || "Failed to shift student back to level");
        }
    };

    const handleDocumentUpload = async (payload) => {
        try {
            await uploadDocument({ id: raw._id, ...payload }).unwrap();
            toast.success("Document uploaded successfully");
        } catch (err) {
            toast.error(err?.data?.message || "Document upload failed");
            throw err;
        }
    };

    const handleExtraDocumentUpload = async (payload) => {
        try {
            await uploadExtraDocument({ id: raw._id, ...payload }).unwrap();
            toast.success("Extra document uploaded successfully");
        } catch (err) {
            toast.error(err?.data?.message || "Extra document upload failed");
            throw err;
        }
    };

    if (loadingStudentFull || (studentFull && studentFull._id !== studentId)) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
                <Loader />
            </div>
        );
    }

    return (
        <>
            {promoteModal && (
                <PromoteModal name={name} onConfirm={handlePromote} onCancel={() => setPromoteModal(false)} loading={promoting} />
            )}
            {demoteModal && (
                <DemoteModal name={name} onConfirm={handleDemote} onCancel={() => setDemoteModal(false)} loading={demoting} />
            )}
            {ftpModalOpen && (
                <MarkToFtpModal
                    isOpen={ftpModalOpen}
                    onClose={() => setFtpModalOpen(false)}
                    student={raw}
                    onConfirm={handleConfirmFtp}
                    loading={ftpLoading}
                />
            )}
            {readyModal && (
                <ReadyStudentModal name={name} currentStatus={readinessStatus} onConfirm={handleReadiness} onCancel={() => setReadyModal(false)} loading={readyLoading} />
            )}
            {editModal && (
                <EditProfileModal raw={raw} onConfirm={handleEditProfile} onCancel={() => setEditModal(false)} loading={editLoading} />
            )}
            {historyDrawerOpen && (
                <LevelHistoryDrawer
                    isOpen={historyDrawerOpen}
                    onClose={() => setHistoryDrawerOpen(false)}
                    levelHistory={levelHistoryResponse?.data || []}
                    student={raw}
                />
            )}
            {dropModal && (
                <MarkDroppedModal name={name} onConfirm={handleMarkDropped} onCancel={() => setDropModal(false)} loading={dropLoading} />
            )}
            {isSuperAdmin && (
                <TwoFactorResetConfirmModal
                    isOpen={reset2FAConfirmOpen}
                    title="Reset Student 2FA"
                    message={`Turn off two-factor authentication for ${name}? Their registered passkeys will be revoked and they must set up 2FA again on their next login.`}
                    confirmText="Reset 2FA"
                    loading={resetting2FA}
                    onConfirm={async () => {
                        if (!isSuperAdmin || resetting2FA || !(raw?._id || studentId)) return;
                        setResetting2FA(true);
                        try {
                            await adminResetStudentTwoFactor(raw?._id || studentId);
                            setReset2FAConfirmOpen(false);
                            toast.success("Student 2FA has been reset");
                            if (refetchStudentFull) refetchStudentFull();
                        } catch (err) {
                            toast.error(getTwoFactorError(err).message);
                        } finally {
                            setResetting2FA(false);
                        }
                    }}
                    onCancel={() => !resetting2FA && setReset2FAConfirmOpen(false)}
                />
            )}
            {dummyModal && (
                <MarkDroppedModal name={name} onConfirm={handleMarkDummy} onCancel={() => setDummyModal(false)} loading={dummyLoading} variant="dummy" />
            )}
            {dummyDetailsModal && (
                <DummyDetailsModal
                    raw={raw}
                    name={name}
                    onCancel={() => setDummyDetailsModal(false)}
                    onMarkActive={handleMarkActive}
                />
            )}
            <InternshipModal
                isOpen={internshipModalOpen}
                onClose={() => setInternshipModalOpen(false)}
                student={{
                    ...raw,
                    name,
                    course: raw?.course || student?.course || "—",
                    departmentName:
                        stateDeptName ||
                        raw?.departmentName ||
                        raw?.subDepartmentId?.departmentId?.name ||
                        subdepartment?.name ||
                        raw?.subDepartmentId?.name ||
                        (typeof raw?.department === "string" ? raw.department : raw?.department?.name) ||
                        "—",
                    currentLevelName: currentLevelLabel || raw?.currentLevelId?.name || level?.name || "—",
                }}
                onSuccess={() => {
                    navigate(0);
                }}
            />
            <ConfirmPlacementModal
                isOpen={confirmPlacementModalOpen}
                onClose={() => setConfirmPlacementModalOpen(false)}
                hideInternshipJobType={true}
                student={{
                    ...raw,
                    name,
                    prKey: raw?.prKey || raw?.prkey || "",
                    profilePic: raw?.profilePic || raw?.image || "",
                    course: raw?.course || student?.course || "—",
                    placedInfo: raw?.placedInfo || raw?.placement?.placedInfo || null,
                }}
                onSuccess={() => {
                    setConfirmPlacementModalOpen(false);
                    navigate("/placement-post");
                }}
            />
            <FullStudentActivityModal
                isOpen={activityModal}
                onClose={() => setActivityModal(false)}
                name={name}
                activityItems={activityItems}
            />
            <ProfileSectionModal
                isOpen={sectionModal === "documents"}
                onClose={() => setSectionModal(null)}
                title="Documents"
                subtitle={name}
                countLabel={`${studentUploadedDocs.length} Documents`}
            >
                <DocumentUploadPanel type="document" loading={uploadingDocument} onUpload={handleDocumentUpload} />
                {studentUploadedDocs.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 font-medium">No documents uploaded yet</div>
                ) : (
                    studentUploadedDocs.map(doc => <DocumentRow key={doc._id || doc.fileURL} doc={doc} />)
                )}
            </ProfileSectionModal>
            <ProfileSectionModal
                isOpen={sectionModal === "extraDocuments"}
                onClose={() => setSectionModal(null)}
                title="Extra Supporting Documents"
                subtitle={name}
                countLabel={`${extraDocs.length} Supporting Files`}
            >
                <DocumentUploadPanel type="extra" loading={uploadingExtraDocument} onUpload={handleExtraDocumentUpload} />
                {extraDocs.map(doc => <DocumentRow key={doc._id || doc.fileURL} doc={doc} />)}
            </ProfileSectionModal>
            <ProfileSectionModal
                isOpen={sectionModal === "leavePermissions"}
                onClose={() => setSectionModal(null)}
                title="Leave Permission Requests"
                subtitle={name}
                countLabel={`${totalLeaves} Total (${approvedLeaves} Approved, ${rejectedLeaves} Rejected)`}
            >
                {/* 2-Column Quick Metrics: Approved & Rejected */}
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200/80 mb-3 text-center">
                    <div className="bg-white p-2.5 rounded-xl border border-emerald-200/80 shadow-2xs">
                        <span className="text-[10px] font-bold text-emerald-600 block uppercase">Approved</span>
                        <span className="text-base font-black text-emerald-700">{approvedLeaves}</span>
                    </div>
                    <div className="bg-white p-2.5 rounded-xl border border-rose-200/80 shadow-2xs">
                        <span className="text-[10px] font-bold text-rose-600 block uppercase">Rejected</span>
                        <span className="text-base font-black text-rose-700">{rejectedLeaves}</span>
                    </div>
                </div>

                {/* List of Leave Requests */}
                {permissionHistory.length > 0 ? (
                    <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                        {permissionHistory.map((perm, idx) => {
                            const status = (perm.status || "pending").toLowerCase();
                            const statusBadge =
                                status === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                status === "rejected" ? "bg-rose-50 text-rose-700 border-rose-200" :
                                "bg-amber-50 text-amber-700 border-amber-200";

                            const from = perm.fromDate ? new Date(perm.fromDate).toLocaleDateString() : "—";
                            const to = perm.toDate ? new Date(perm.toDate).toLocaleDateString() : "—";
                            const appliedOn = perm.uploadDate ? new Date(perm.uploadDate).toLocaleDateString() : "—";

                            return (
                                <div key={perm._id || idx} className="bg-white border border-slate-200/80 rounded-2xl p-3.5 space-y-2 shadow-2xs">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${statusBadge}`}>
                                            {status}
                                        </span>
                                        <span className="text-[11px] font-semibold text-slate-400">
                                            Applied: {appliedOn}
                                        </span>
                                    </div>
                                    <p className="text-xs font-bold text-slate-800">
                                        Reason: <span className="font-normal text-slate-600">{perm.reason || perm.remark || "Leave request submitted"}</span>
                                    </p>
                                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1.5 border-t border-slate-100 flex-wrap gap-1">
                                        <span>Duration: <strong className="text-slate-700">{from} → {to}</strong></span>
                                        {perm.approvedBy && (
                                            <span className="text-slate-600">Resolved by: <strong className="text-slate-800">{perm.approvedBy}</strong></span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="py-8 text-center text-xs text-slate-400 font-medium bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                        No leave permission requests recorded for this student.
                    </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 font-medium">Total: {totalLeaves} Requests</span>
                    <button
                        type="button"
                        onClick={() => {
                            setSectionModal(null);
                            navigate(isDummy ? "/student-permission" : "/leave-requests");
                        }}
                        className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                    >
                        <span>Manage Requests</span>
                        <MdArrowForward size={14} />
                    </button>
                </div>
            </ProfileSectionModal>

            {/* PROJECT DETAILS MODAL */}
            {selectedProjectModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-2xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shrink-0">
                                    <MdFolderSpecial size={22} />
                                </div>
                                <div className="min-w-0">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-100">
                                        Project Task
                                    </span>
                                    <h3 className="text-base sm:text-lg font-black text-slate-900 mt-1 leading-snug truncate" title={selectedProjectModal.title}>
                                        {selectedProjectModal.title}
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedProjectModal(null)}
                                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition cursor-pointer shrink-0"
                            >
                                <MdClose size={20} />
                            </button>
                        </div>

                        {/* Status & Marks Banner */}
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-500">Status:</span>
                                <span className={`text-xs font-black uppercase px-2.5 py-1 rounded-lg ${
                                    selectedProjectModal.status === "completed"
                                        ? "bg-emerald-100 text-emerald-800"
                                        : selectedProjectModal.status === "inProgress"
                                            ? "bg-blue-100 text-blue-800"
                                            : "bg-amber-100 text-amber-800"
                                }`}>
                                    {selectedProjectModal.status === "completed" ? "Completed" : selectedProjectModal.status === "inProgress" ? "In Progress" : "Pending"}
                                </span>
                            </div>
                            {typeof selectedProjectModal.marks === "number" ? (
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-slate-500">Score:</span>
                                    <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                                        {selectedProjectModal.marks} / {selectedProjectModal.maxMarks || 5} Marks
                                    </span>
                                </div>
                            ) : (
                                <span className="text-xs font-semibold text-slate-400">
                                    Max Marks: {selectedProjectModal.maxMarks || 5}
                                </span>
                            )}
                        </div>

                        {/* Scope info (Subject, Topic, Level) */}
                        <div className="grid grid-cols-2 gap-3 text-xs">
                            {selectedProjectModal.subjectName && (
                                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Subject</span>
                                    <span className="font-extrabold text-slate-800 mt-0.5 block truncate">{selectedProjectModal.subjectName}</span>
                                </div>
                            )}
                            {(selectedProjectModal.subLevelId?.name || selectedProjectModal.levelId?.name) && (
                                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Level / Sublevel</span>
                                    <span className="font-extrabold text-slate-800 mt-0.5 block truncate">
                                        {selectedProjectModal.subLevelId?.name || selectedProjectModal.levelId?.name}
                                    </span>
                                </div>
                            )}
                            {selectedProjectModal.topicName && (
                                <div className="p-3 rounded-xl bg-slate-50/70 border border-slate-100 col-span-2">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Topic</span>
                                    <span className="font-extrabold text-slate-800 mt-0.5 block truncate">{selectedProjectModal.topicName}</span>
                                </div>
                            )}
                        </div>

                        {/* Description */}
                        {selectedProjectModal.description && (
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                                    Description & Brief
                                </span>
                                <p className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-2xl border border-slate-100 leading-relaxed whitespace-pre-wrap">
                                    {selectedProjectModal.description}
                                </p>
                            </div>
                        )}

                        {/* Measurable Points */}
                        {selectedProjectModal.measurablePoints && (
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                                    Measurable Points / Evaluation Criteria
                                </span>
                                <p className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-2xl border border-slate-100 leading-relaxed whitespace-pre-wrap">
                                    {selectedProjectModal.measurablePoints}
                                </p>
                            </div>
                        )}

                        {/* Faculty Notes / Feedback */}
                        {selectedProjectModal.notes && (
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                                    Evaluation Remarks & Notes
                                </span>
                                <p className="text-xs text-slate-700 bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100 leading-relaxed whitespace-pre-wrap">
                                    {selectedProjectModal.notes}
                                </p>
                            </div>
                        )}

                        {/* Dates & Assignment meta */}
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between text-[11px] text-slate-400 font-semibold gap-2">
                            {selectedProjectModal.assignedByName && (
                                <span>Assigned By: <strong className="text-slate-600">{selectedProjectModal.assignedByName}</strong></span>
                            )}
                            {selectedProjectModal.dueDate && (
                                <span>Due Date: <strong className="text-slate-600">{formatShortDate(selectedProjectModal.dueDate)}</strong></span>
                            )}
                            {selectedProjectModal.completedAt && (
                                <span>Completed: <strong className="text-emerald-700">{formatShortDate(selectedProjectModal.completedAt)}</strong></span>
                            )}
                        </div>

                        <div className="pt-2 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setSelectedProjectModal(null)}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <NotificationDrawer
                isOpen={showNotifications}
                onClose={() => setShowNotifications(false)}
                studentId={studentId}
                title="Student Alerts & Notifications"
                subtitle={`${name} • Live status alerts & academic updates`}
            />

            {/* MAIN HEADER WITH SIDEBAR TOGGLE & BREADCRUMBS */}
            <Header
                title={`${name} — Profile`}
                breadcrumbs={breadcrumbs}
                showBack={true}
                onBack={handleBack}
                actions={
                    <button
                        type="button"
                        onClick={() => setShowNotifications(true)}
                        className="h-9 w-9 sm:h-10 sm:w-10 flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-orange-50 hover:text-orange-500 hover:border-orange-300 shadow-xs transition-all relative flex-shrink-0 cursor-pointer active:scale-95"
                        title="Notifications & Alerts"
                    >
                        <MdNotificationsNone size={19} />
                        {studentNotifCount > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-orange-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white shadow-2xs">
                                {studentNotifCount}
                            </span>
                        )}
                    </button>
                }
            />

            {/* MAIN CONTENT AREA */}
            <div className="bg-[#F8F9FA] min-h-screen p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6 max-w-[1600px] mx-auto pb-12">

                {/* HERO CARD */}
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm p-4 sm:p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                            {/* Avatar with Status Ring */}
                            <div className="relative flex-shrink-0 self-center sm:self-auto">
                                {raw.image ? (
                                    <img src={raw.image} alt={name} className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-slate-100 shadow-sm" />
                                ) : (
                                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center text-xl sm:text-2xl font-bold border-4 border-slate-100 shadow-sm">
                                        {initials}
                                    </div>
                                )}
                                <span className={`absolute bottom-1 right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                                    isDummy ? "bg-amber-500 ring-2 ring-amber-200" :
                                    raw.status === "Dropped" ? "bg-rose-500 ring-2 ring-rose-200" :
                                    raw.status === "Placed" ? "bg-purple-500 ring-2 ring-purple-200" :
                                    isInternship ? "bg-sky-500 ring-2 ring-sky-200" :
                                    "bg-emerald-500"
                                } border-2 border-white rounded-full`} title={`Status: ${isDummy ? "Dummy" : (raw.status || "Active")}`} />
                            </div>

                            {/* Info Section */}
                            <div className="space-y-1 text-center sm:text-left min-w-0">
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-3">
                                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight break-words">{name}</h2>
                                    <MdVerified size={20} className="text-orange-500 shrink-0" />
                                    {isDummy && (
                                        <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 shrink-0 shadow-2xs">
                                            <MdWarning size={13} className="text-amber-600" /> Dummy
                                        </span>
                                    )}
                                    {raw.status === "Dropped" && (
                                        <span className="text-[10px] sm:text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 shrink-0">
                                            Dropped
                                        </span>
                                    )}
                                    {raw.isFTP && (
                                        <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-black px-2 sm:px-2.5 py-0.5 rounded-full bg-gradient-to-r from-orange-50 to-amber-50 text-orange-700 border border-orange-200 shrink-0 shadow-2xs">
                                            <MdTrendingUp size={12} className="text-orange-600" />
                                            <span>FTP{raw.ftpDomain ? ` • ${raw.ftpDomain}` : ""}</span>
                                        </span>
                                    )}
                                    {raw.withITEG && !isNaturallyITEG(raw.course) && (
                                        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black px-2.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-50 to-blue-50 text-indigo-700 border border-indigo-200 shadow-sm shrink-0">
                                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                                            + ITEG Program
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 sm:gap-2 text-xs font-bold text-orange-500">
                                    <span>
                                        {raw.withITEG && !raw.course?.toUpperCase().includes("ITEG") && !isNaturallyITEG(raw.course) ? (
                                            <span className="inline-flex items-center gap-1 font-black text-indigo-600 mr-1">
                                                {raw.course} <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded text-[10px] uppercase font-black tracking-wider">+ ITEG</span>
                                            </span>
                                        ) : (
                                            raw.course || "Course"
                                        )}
                                        {" "}• {raw.year || translateLevelName(currentLevelLabel)} • {currentLevelLabel} ({currentSubLevelName}){daysInSubLevel ? ` • ${daysInSubLevel}` : ''}
                                    </span>
                                    {trackName && trackName !== "Technology Not Updated" && isNaturallyITEG(raw.course) && (
                                        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200 text-[11px] font-bold">
                                            Technology: {trackName}
                                        </span>
                                    )}
                                    {raw.isUIUX && (
                                        <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded-md border border-purple-200 text-[11px] font-bold inline-flex items-center gap-1">
                                            <MdDesignServices size={12} /> UI/UX Student
                                        </span>
                                    )}
                                    {raw.abcId && (
                                        <span className="bg-orange-50 text-orange-700 px-2 py-0.5 rounded-md border border-orange-200 text-[11px] font-bold inline-flex items-center gap-1 font-mono">
                                            <MdBadge size={12} className="text-orange-600" /> ABC ID: {raw.abcId}
                                        </span>
                                    )}
                                </div>

                                {/* Placement Badge / Dummy Status / Internship Status */}
                                <div className="pt-1 flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                                    {isDummy ? (
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <button
                                                type="button"
                                                onClick={() => setDummyDetailsModal(true)}
                                                className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-[11px] sm:text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider transition cursor-pointer shadow-2xs"
                                                title="Click to view dummy details"
                                            >
                                                <MdWarning size={14} className="text-amber-600 shrink-0" /> STATUS: DUMMY
                                            </button>
                                            <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                                Out of Placement
                                            </span>
                                            {(raw.dummyDetails?.reason || raw.dummyDetails?.remark) && (
                                                <span className="text-[11px] font-medium text-slate-500 hidden md:inline">
                                                    • Reason: {raw.dummyDetails.reason || raw.dummyDetails.remark}
                                                </span>
                                            )}
                                        </div>
                                    ) : isInternship ? (
                                        <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-black px-3 py-1 rounded-full bg-sky-100 text-sky-800 border border-sky-300 shrink-0 shadow-2xs">
                                            <MdWork size={14} className="text-sky-600 shrink-0" />
                                            Internship{raw.internshipDetails?.companyName ? ` • ${raw.internshipDetails.companyName}` : ""}
                                        </span>
                                    ) : (
                                        (() => {
                                            let label = readinessStatus;
                                            if (label === "Ready") label = "Ready for Placement";
                                            else if (label === "Ready for Interview") label = "Ready for Drive";

                                            let badgeCls = "bg-purple-50 text-purple-600 border border-purple-100";
                                            let icon = <MdCheckCircle size={14} />;

                                            if (label === "Ready for Placement") {
                                                badgeCls = "bg-emerald-50 text-emerald-700 border border-emerald-200";
                                            } else if (label === "Ready for Drive") {
                                                badgeCls = "bg-indigo-50 text-indigo-700 border border-indigo-200";
                                            } else if (label === "Not Ready") {
                                                badgeCls = "bg-rose-50 text-rose-600 border border-rose-100";
                                                icon = <MdWarning size={14} />;
                                            } else if (label === "In Progress") {
                                                badgeCls = "bg-amber-50 text-amber-600 border border-amber-100";
                                                icon = <MdAccessTime size={14} />;
                                            }

                                            return (
                                                <span className={`inline-flex items-center gap-1.5 ${badgeCls} text-[11px] sm:text-xs font-extrabold px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full uppercase tracking-wider`}>
                                                    {icon} PLACEMENT {label}
                                                </span>
                                            );
                                        })()
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right Buttons: 2-column grid on mobile, flex on desktop */}
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 w-full lg:w-auto mt-2 lg:mt-0">
                            {isLevel2ACompleted && !isDummy && !isInternship && !["Ready for Placement", "Ready for Drive", "Placed"].includes(readinessStatus) && (
                                <button
                                    onClick={handleMoveToReadyForPlacement}
                                    disabled={movingToReady}
                                    className="col-span-2 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold px-3 sm:px-4 py-2.5 rounded-xl text-xs transition shadow-sm disabled:opacity-50 active:scale-[0.98] cursor-pointer"
                                >
                                    <MdCheckCircle size={16} /> {movingToReady ? "Moving..." : "Move to Ready"}
                                </button>
                            )}

                            <button
                                onClick={goToTaskBoard}
                                disabled={isInactive}
                                className={`flex items-center justify-center gap-1.5 sm:gap-2 border-2 font-bold px-3 sm:px-4 py-2.5 rounded-xl text-xs transition shadow-sm active:scale-[0.98] ${
                                    isInactive
                                        ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed opacity-60"
                                        : "border-orange-400 text-orange-500 hover:bg-orange-50 cursor-pointer"
                                }`}
                                title={isInactive ? `Task board is disabled for ${isDropped ? "dropped" : "dummy"} students` : "Open Task Board"}
                            >
                                <MdAssignment size={16} /> Task Board
                            </button>
                            <button
                                onClick={() => navigate(`/student/${raw._id}/archive`)}
                                className="flex items-center justify-center gap-1.5 sm:gap-2 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold px-3 sm:px-4 py-2.5 rounded-xl text-xs transition shadow-2xs active:scale-[0.98] cursor-pointer"
                                title="View Previous Level Archived Tasks & Syllabus"
                            >
                                <MdArchive size={16} className="text-amber-600" /> Archive
                            </button>
                            <button
                                onClick={() => setEditModal(true)}
                                className="flex items-center justify-center gap-1.5 sm:gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold px-3 sm:px-4 py-2.5 rounded-xl text-xs transition shadow-sm active:scale-[0.98] cursor-pointer"
                            >
                                <MdEdit size={16} /> Edit Profile
                            </button>

                            {/* Actions Dropdown */}
                            <div className="relative col-span-2 sm:col-span-1">
                                <button
                                    onClick={() => setMoreOpen(p => !p)}
                                    className="w-full sm:w-auto py-2.5 px-3 sm:px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition flex items-center justify-center gap-1 text-xs font-bold cursor-pointer active:scale-[0.98]"
                                >
                                    <span>Actions</span>
                                    <MdMoreVert size={18} />
                                </button>
                                {moreOpen && (
                                    <>
                                        <div className="fixed inset-0 z-20" onClick={() => setMoreOpen(false)} />
                                        <div className="absolute right-0 top-11 z-30 bg-white border border-slate-100 rounded-2xl shadow-xl w-56 py-1.5 text-slate-700 text-xs font-semibold">
                                            {isLevel2ACompleted && !isDummy && !["Ready for Placement", "Ready for Drive", "Placed"].includes(readinessStatus) && (
                                                <button onClick={handleMoveToReadyForPlacement} className="w-full text-left px-4 py-2 hover:bg-emerald-50 text-emerald-600 flex items-center gap-2 font-bold">
                                                    <MdCheckCircle size={14} /> Move to Ready for Placement
                                                </button>
                                            )}
                                            <button onClick={() => { setMoreOpen(false); setPromoteModal(true); }} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-emerald-600 flex items-center gap-2">
                                                <MdArrowUpward size={14} /> Promote Student
                                            </button>
                                            <button onClick={() => { setMoreOpen(false); setDemoteModal(true); }} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-rose-600 flex items-center gap-2">
                                                <MdArrowDownward size={14} /> Demote Student
                                            </button>
                                            <button 
                                                onClick={() => { setMoreOpen(false); setFtpModalOpen(true); }}
                                                className="w-full text-left px-4 py-2 hover:bg-slate-50 text-orange-600 flex items-center gap-2 font-medium"
                                            >
                                                <MdTrendingUp size={14} /> {raw.isFTP ? "Change FTP Domain" : "Mark to FTP"}
                                            </button>
                                            <button 
                                                onClick={() => { setMoreOpen(false); navigate(`/student/${raw._id}/archive`); }}
                                                className="w-full text-left px-4 py-2 hover:bg-amber-50 text-amber-800 flex items-center gap-2 font-medium"
                                            >
                                                <MdArchive size={14} className="text-amber-600" /> View Archive
                                            </button>
                                            {raw.isFTP && (
                                                <button 
                                                    onClick={handleRemoveFtp}
                                                    disabled={ftpLoading}
                                                    className="w-full text-left px-4 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 font-medium disabled:opacity-50"
                                                >
                                                    <MdClose size={14} /> Remove from FTP
                                                </button>
                                            )}
                                            {!isNaturallyITEG(raw.course) && (
                                                <button 
                                                    onClick={handleItegToggle} 
                                                    disabled={itegLoading}
                                                    className="w-full text-left px-4 py-2 hover:bg-indigo-50 text-indigo-600 flex items-center gap-2 font-medium"
                                                >
                                                    <MdSchool size={14} /> {raw.withITEG ? "Remove ITEG Program" : "Enroll with ITEG Program"}
                                                </button>
                                            )}
                                            <button 
                                                onClick={handleUiuxToggle} 
                                                disabled={uiuxLoading}
                                                className="w-full text-left px-4 py-2 hover:bg-purple-50 text-purple-600 flex items-center gap-2 font-medium disabled:opacity-50"
                                            >
                                                <MdDesignServices size={14} /> {raw.isUIUX ? "Remove from UIUX Student" : "Mark to UIUX student"}
                                            </button>
                                            {isEligibleForPlacement && !isDummy && (
                                                <button onClick={() => { setMoreOpen(false); setReadyModal(true); }} className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2">
                                                    <MdCheckCircle size={14} /> Shift Placement Status
                                                </button>
                                            )}
                                            {isDummy && (
                                                <button onClick={() => { setMoreOpen(false); setDummyDetailsModal(true); }} className="w-full text-left px-4 py-2 hover:bg-amber-50 text-amber-700 flex items-center gap-2 font-bold">
                                                    <MdWarning size={14} /> View Dummy Details
                                                </button>
                                            )}
                                            {raw.status === "Internship" ? (
                                                <button 
                                                    onClick={() => { setMoreOpen(false); handleRevertInternship(); }} 
                                                    disabled={revertInternshipLoading}
                                                    className="w-full text-left px-4 py-2 hover:bg-emerald-50 text-emerald-600 flex items-center gap-2 font-medium disabled:opacity-50"
                                                >
                                                    <MdArrowBack size={14} /> Revert to Level
                                                </button>
                                            ) : (
                                                <button 
                                                    onClick={() => { setMoreOpen(false); setInternshipModalOpen(true); }} 
                                                    className="w-full text-left px-4 py-2 hover:bg-sky-50 text-sky-600 flex items-center gap-2 font-medium"
                                                >
                                                    <MdWork size={14} /> Internship
                                                </button>
                                            )}
                                            {!isInactive && raw.status !== "Placed" && (
                                                <button 
                                                    onClick={() => { setMoreOpen(false); setConfirmPlacementModalOpen(true); }} 
                                                    className="w-full text-left px-4 py-2 hover:bg-orange-50 text-orange-600 flex items-center gap-2 font-medium"
                                                >
                                                    <MdCheckCircle size={14} /> Shift to Placed
                                                </button>
                                            )}
                                            <div className="border-t border-slate-100 my-1" />
                                            {isSuperAdmin && (
                                                <button
                                                    type="button"
                                                    disabled={resetting2FA}
                                                    onClick={() => {
                                                        setMoreOpen(false);
                                                        setReset2FAConfirmOpen(true);
                                                    }}
                                                    className="w-full text-left px-4 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 font-semibold disabled:opacity-50 cursor-pointer"
                                                >
                                                    <MdSecurity size={14} className="text-rose-500" />
                                                    <span>{resetting2FA ? "Resetting 2FA..." : "Reset 2FA"}</span>
                                                </button>
                                            )}
                                            {["Dummy", "Dropped"].includes(raw.status) ? (
                                                <button onClick={handleMarkActive} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-emerald-600 flex items-center gap-2 font-bold">
                                                    <MdCheckCircle size={14} /> Mark Active
                                                </button>
                                            ) : (
                                                <>
                                                    <button onClick={() => { setMoreOpen(false); setDummyModal(true); }} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-amber-600 flex items-center gap-2">
                                                        <MdWarning size={14} /> Mark Dummy
                                                    </button>
                                                    <button onClick={() => { setMoreOpen(false); setDropModal(true); }} className="w-full text-left px-4 py-2 hover:bg-slate-50 text-rose-600 flex items-center gap-2">
                                                        <MdWarning size={14} /> Mark Dropped
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                </div>

                {/* DEDICATED DOMAIN OPTION CARD (OPENS WHEN STUDENT IS MARKED TO FTP OR CLEARED LEVEL 1C & CURRENTLY ON 2A/2B) */}
                {isDomainOptionEligible && (
                    <div className="relative z-20 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 p-4 sm:p-5 lg:p-6 shadow-xs space-y-3.5 sm:space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                                    <MdTrendingUp size={18} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                                            {raw.isFTP ? "Fast Track Program (FTP) Domain" : "Specialization Domain Selection"}
                                        </h3>
                                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shadow-2xs">
                                            {raw.isFTP ? "FTP ACTIVE" : `CLEARED 1C • CURRENT ${currentSubLevelName}`}
                                        </span>
                                    </div>
                                    <p className="text-[11px] sm:text-xs text-slate-500 font-normal mt-0.5">
                                        Department: <strong className="text-slate-800 font-bold">{getDepartmentLabelForStudent(raw)}</strong>
                                        {!raw.isFTP && (
                                            <span className="text-orange-600 font-medium ml-1.5">• Eligible for Domain Specialization</span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                {currentDomain ? (
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700 bg-orange-50/70 border border-orange-200 px-3 py-1 rounded-xl shadow-2xs">
                                        <MdCheck size={14} className="text-emerald-600" /> Current: <span className="font-black text-slate-900">{currentDomain}</span>
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-xl shadow-2xs">
                                        <MdWarning size={14} className="text-amber-600" /> Domain Pending Selection
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Domain Selection Field */}
                        <div className="bg-slate-50/60 rounded-2xl p-3.5 sm:p-4 border border-slate-200/70 space-y-2.5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                    <span>Select Domain:</span>
                                    <span className="text-orange-600 font-medium">({getDepartmentLabelForStudent(raw)} Specialized Tracks)</span>
                                </label>
                                <span className="text-[11px] text-slate-400 font-medium">Choose student domain track from dropdown</span>
                            </div>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                <div className="relative flex-1">
                                    <SelectDropdown
                                        value={inlineFtpDomain}
                                        onChange={(val) => setInlineFtpDomain(val)}
                                        options={cardDomainOptions}
                                        placeholder="-- Select Domain --"
                                        disabled={ftpLoading}
                                        className="w-full"
                                        buttonClassName="w-full h-11 flex items-center justify-between gap-2 px-3.5 border border-gray-200 hover:border-orange-500 bg-white rounded-xl text-xs sm:text-sm text-gray-800 font-medium transition-all shadow-2xs cursor-pointer focus:outline-none"
                                        menuClassName="w-full"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSaveInlineFtpDomain}
                                    disabled={ftpLoading || !inlineFtpDomain || inlineFtpDomain === currentDomain}
                                    className="h-11 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs transition disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shrink-0"
                                >
                                    <MdCheck size={15} /> {ftpLoading ? "Saving..." : (inlineFtpDomain === currentDomain ? "Saved" : "Save Domain")}
                                </button>
                                {raw.isFTP ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => navigate(`/student/${raw._id}/archive`)}
                                            className="h-11 px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs transition shadow-2xs cursor-pointer active:scale-95 flex items-center justify-center gap-1 shrink-0"
                                            title="View Previous Level Archived Tasks & Syllabus"
                                        >
                                            <MdArchive size={15} className="text-amber-600" /> Archive
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleRemoveFtp}
                                            disabled={ftpLoading}
                                            className="h-11 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-xs transition disabled:opacity-50 shadow-2xs cursor-pointer active:scale-95 flex items-center justify-center gap-1 shrink-0"
                                            title="Remove student from Fast Track Program"
                                        >
                                            <MdClose size={15} /> Remove FTP
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setFtpModalOpen(true)}
                                        disabled={ftpLoading}
                                        className="h-11 px-3.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 font-bold text-xs transition disabled:opacity-50 shadow-2xs cursor-pointer active:scale-95 flex items-center justify-center gap-1 shrink-0"
                                        title="Also mark student to Fast Track Program (FTP)"
                                    >
                                        <MdTrendingUp size={15} /> Mark to FTP
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* DEDICATED STUDENT INFORMATION CARD */}
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 p-4 sm:p-5 lg:p-6 shadow-xs space-y-3.5 sm:space-y-4">
                    {/* Section Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 sm:pb-3.5 border-b border-slate-100">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                                <MdBadge size={17} />
                            </div>
                            <div>
                                <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">Student Details</h3>
                                <p className="text-[11px] sm:text-xs text-slate-500 font-normal">Contact channels, academic department & native details</p>
                            </div>
                        </div>
                        {/* Department & Session Badges */}
                        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200/90 px-3 py-1 rounded-full shadow-2xs">
                                <MdBusiness size={13} className="text-orange-500 shrink-0" />
                                <span>Dept: <strong className="text-slate-900 font-bold">{raw.subDepartmentId?.departmentId?.name || "ITEG"} / {subdepartment?.name || raw.subDepartmentId?.name || "TECH"}</strong></span>
                            </span>

                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-orange-50/70 border border-orange-200/80 px-3 py-1 rounded-full shadow-2xs">
                                {raw.sessionId?.name && (
                                    <>
                                        <MdCalendarToday size={13} className="text-orange-500 shrink-0" />
                                        <span>Session: <strong className="text-slate-900 font-bold">{raw.sessionId.name}</strong></span>
                                    </>
                                )}
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-1.5 py-0.5 rounded-md">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    Active
                                </span>
                            </span>
                        </div>
                    </div>

                    {/* Information Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
                        {/* 1. Student Email */}
                        {raw.email && (
                            <div className="col-span-1 group bg-slate-50/70 hover:bg-orange-50/40 border border-slate-200/80 hover:border-orange-300 rounded-xl sm:rounded-2xl p-3 transition-all shadow-2xs hover:shadow-xs flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 border border-orange-100/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                                    <MdEmail size={17} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="text-[10px] sm:text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block leading-tight">
                                        Student Email
                                    </span>
                                    <a
                                        href={`mailto:${raw.email}`}
                                        className="text-xs sm:text-[13px] font-bold text-slate-800 group-hover:text-orange-600 truncate block mt-0.5 transition-colors"
                                        title={raw.email}
                                    >
                                        {raw.email}
                                    </a>
                                </div>
                            </div>
                        )}

                        {/* 2. Student Contact */}
                        {raw.studentMobile && (
                            <div className="col-span-1 group bg-slate-50/70 hover:bg-orange-50/40 border border-slate-200/80 hover:border-orange-300 rounded-xl sm:rounded-2xl p-3 transition-all shadow-2xs hover:shadow-xs flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 border border-orange-100/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                                    <MdPhone size={17} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="text-[10px] sm:text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block leading-tight">
                                        Student Contact
                                    </span>
                                    <a
                                        href={`tel:+91${raw.studentMobile}`}
                                        className="text-xs sm:text-[13px] font-bold text-slate-800 group-hover:text-orange-600 truncate block mt-0.5 transition-colors"
                                    >
                                        +91 {raw.studentMobile}
                                    </a>
                                </div>
                            </div>
                        )}

                        {/* 3. Parent Contact */}
                        {raw.parentMobile && (
                            <div className="col-span-1 group bg-slate-50/70 hover:bg-orange-50/40 border border-slate-200/80 hover:border-orange-300 rounded-xl sm:rounded-2xl p-3 transition-all shadow-2xs hover:shadow-xs flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 border border-orange-100/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                                    <MdPhone size={17} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="text-[10px] sm:text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block leading-tight">
                                        Parent Contact
                                    </span>
                                    <a
                                        href={`tel:+91${raw.parentMobile}`}
                                        className="text-xs sm:text-[13px] font-bold text-slate-800 group-hover:text-orange-600 truncate block mt-0.5 transition-colors"
                                    >
                                        +91 {raw.parentMobile}
                                    </a>
                                </div>
                            </div>
                        )}

                        {/* 4. Father's Name */}
                        {raw.fatherName && (
                            <div className="col-span-1 group bg-slate-50/70 hover:bg-orange-50/40 border border-slate-200/80 hover:border-orange-300 rounded-xl sm:rounded-2xl p-3 transition-all shadow-2xs hover:shadow-xs flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 border border-orange-100/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                                    <MdPerson size={17} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="text-[10px] sm:text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block leading-tight">
                                        Father's Name
                                    </span>
                                    <p className="text-xs sm:text-[13px] font-bold text-slate-800 group-hover:text-orange-600 truncate mt-0.5 transition-colors" title={raw.fatherName}>
                                        {raw.fatherName}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* 5. Mother's Name */}
                        {raw.motherName && (
                            <div className="col-span-1 group bg-slate-50/70 hover:bg-orange-50/40 border border-slate-200/80 hover:border-orange-300 rounded-xl sm:rounded-2xl p-3 transition-all shadow-2xs hover:shadow-xs flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 border border-orange-100/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                                    <MdPerson size={17} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="text-[10px] sm:text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block leading-tight">
                                        Mother's Name
                                    </span>
                                    <p className="text-xs sm:text-[13px] font-bold text-slate-800 group-hover:text-orange-600 truncate mt-0.5 transition-colors" title={raw.motherName}>
                                        {raw.motherName}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* 6. Village / Hometown */}
                        {raw.village && (
                            <div className="col-span-1 group bg-slate-50/70 hover:bg-orange-50/40 border border-slate-200/80 hover:border-orange-300 rounded-xl sm:rounded-2xl p-3 transition-all shadow-2xs hover:shadow-xs flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 border border-orange-100/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                                    <MdLocationOn size={17} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="text-[10px] sm:text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block leading-tight">
                                        Village / Hometown
                                    </span>
                                    <p className="text-xs sm:text-[13px] font-bold text-slate-800 group-hover:text-orange-600 truncate mt-0.5 transition-colors" title={raw.village}>
                                        {raw.village}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* 7. ABC ID */}
                        <div className="col-span-1 group bg-slate-50/70 hover:bg-orange-50/40 border border-slate-200/80 hover:border-orange-300 rounded-xl sm:rounded-2xl p-3 transition-all shadow-2xs hover:shadow-xs flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 border border-orange-100/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                                <MdBadge size={17} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <span className="text-[10px] sm:text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block leading-tight">
                                    ABC ID
                                </span>
                                <p
                                    className={`text-xs sm:text-[13px] font-bold truncate mt-0.5 transition-colors ${
                                        raw.abcId ? "text-slate-800 group-hover:text-orange-600 font-mono tracking-wide" : "text-slate-400 font-normal italic"
                                    }`}
                                    title={raw.abcId || "Not Provided"}
                                >
                                    {raw.abcId || "Not Provided"}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* MOBILE SEGMENTED TABS (Sticky tab navigation on small screens) */}
                <div className="lg:hidden sticky top-[57px] z-20 bg-[#F8F9FA]/95 backdrop-blur-md py-2 -mx-3.5 px-3.5 border-b border-slate-200/80">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth [-webkit-overflow-scrolling:touch]">
                        {[
                            { id: "overview", label: "Overview", icon: MdDashboard },
                            { id: "academics", label: "Academics", icon: MdSchool },
                            { id: "placement", label: "Placement", icon: MdWork },
                            { id: "documents", label: "Documents", icon: MdBadge },
                            { id: "all", label: "View All", icon: MdList },
                        ].map((tab) => {
                            const Icon = tab.icon;
                            const isActive = mobileTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setMobileTab(tab.id)}
                                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                                        isActive
                                            ? "bg-orange-500 text-white shadow-xs shadow-orange-500/30 scale-[1.02]"
                                            : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 active:scale-95"
                                    }`}
                                >
                                    <Icon size={15} />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* PLACEMENT JOURNEY & TIMELINE */}
                {isPlacementReady && (
                    <div className={mobileTab === "overview" || mobileTab === "placement" || mobileTab === "all" ? "block" : "hidden lg:block"}>
                        <StudentPlacementTimeline student={raw} placement={raw.studentPlacement || raw} />
                    </div>
                )}


                        {/* STAT CARDS ROW */}
                        <div className={`${mobileTab === "overview" || mobileTab === "academics" || mobileTab === "all" ? "grid" : "hidden lg:grid"} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5`}>
                            {/* Card 1: LEVEL HISTORY */}
                            <div
                                onClick={() => setHistoryDrawerOpen(true)}
                                className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-2 cursor-pointer hover:border-orange-200 transition group"
                            >
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-orange-500 transition">LEVEL HISTORY</p>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                    <h3 className="text-base sm:text-xl font-black text-slate-900 group-hover:text-orange-500 transition truncate">
                                        {currentLevelLabel} {daysInSubLevel ? `(${daysInSubLevel})` : ''}
                                    </h3>
                                    <div className="flex items-center gap-1.5 self-start sm:self-auto">
                                        <button
                                            onClick={(e) => {
                                                 e.stopPropagation();
                                                 setDemoteModal(true);
                                            }}
                                            className="bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-100 text-[9px] sm:text-[10px] font-extrabold px-2 sm:px-2.5 py-0.5 rounded-full transition"
                                            title="Demote to previous level"
                                        >
                                            -1 Down
                                        </button>
                                        <button
                                            onClick={(e) => {
                                                 e.stopPropagation();
                                                 setPromoteModal(true);
                                            }}
                                            className="bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-100 text-[9px] sm:text-[10px] font-extrabold px-2 sm:px-2.5 py-0.5 rounded-full transition"
                                            title="Promote to next level"
                                        >
                                            +1 Up
                                        </button>
                                    </div>
                                </div>
                                <div className="w-full bg-slate-100 rounded-full h-1.5 pt-1">
                                    <div className="h-1.5 rounded-full bg-orange-500" style={{ width: `${completionRate}%` }} />
                                </div>
                            </div>

                            {/* Card 2: REPORT */}
                            <div
                                onClick={() => navigate(`/student/${raw._id}/report`)}
                                className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-1 cursor-pointer hover:border-orange-200 transition group"
                            >
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">REPORT</p>
                                <div className="flex items-center justify-between">
                                    <h3 className="text-base sm:text-xl font-black text-slate-900 group-hover:text-orange-500 transition">View</h3>
                                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center">
                                        <MdBarChart size={16} />
                                    </div>
                                </div>
                                <p className="text-[11px] sm:text-xs font-semibold text-slate-400 truncate">Student Report card</p>
                            </div>

                            {/* Card 3: LEAVE REQUESTS */}
                            <div
                                onClick={() => setSectionModal("leavePermissions")}
                                className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-1.5 cursor-pointer hover:border-orange-200 transition group"
                            >
                                <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-orange-500 transition">LEAVE REQUESTS</p>
                                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
                                        <MdCalendarToday size={15} />
                                    </div>
                                </div>
                                <div className="flex items-baseline justify-between">
                                    <h3 className="text-base sm:text-xl font-black text-slate-900 group-hover:text-orange-500 transition">
                                        {totalLeaves} <span className="text-xs font-semibold text-slate-400">Total Requests</span>
                                    </h3>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] font-bold pt-0.5 flex-wrap">
                                    <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                        {approvedLeaves} Approved
                                    </span>
                                    <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100 flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                        {rejectedLeaves} Rejected
                                    </span>
                                </div>
                            </div>

                            {/* Card 4: OVERALL PERFORMANCE */}
                            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-3.5 sm:p-5 shadow-sm space-y-1">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PERFORMANCE</p>
                                <div className="flex items-center justify-between">
                                    <h3 className="text-base sm:text-xl font-black text-slate-900">{averageMarks ? `${averageMarks}%` : `${completionRate}%`}</h3>
                                    <span className="bg-emerald-50 text-emerald-600 border border-emerald-100 text-[9px] sm:text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-full flex items-center gap-0.5">
                                        <MdTrendingUp size={12} /> Score
                                    </span>
                                </div>
                                <p className="text-[11px] sm:text-xs font-semibold text-slate-400 truncate">Rating: {averageMarks || "N/A"}</p>
                            </div>
                        </div>

                        {/* MIDDLE ROW (TASK COMPLETION TREND + TASK COMPLETION) */}
                        {/* Attendance Trend commented out as per user request — only Task Completion Trend is active */}
                        <div className={`${mobileTab === "academics" || mobileTab === "all" ? "grid" : "hidden lg:grid"} grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6`}>
                            {/* Left Box: Task Completion Trend Chart (2 Cols) */}
                            <div className="lg:col-span-2 bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                                {/* Header */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
                                            <MdTrendingUp size={20} />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-black text-slate-900 tracking-tight">
                                                Task Completion Trend
                                            </h3>
                                            <p className="text-xs text-slate-400 font-medium">
                                                Real-time task completion progress across syllabus & subjects
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
                                        {effectiveLevelHistory.length > 1 && (
                                            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-[11px] font-bold">
                                                <button
                                                    type="button"
                                                    onClick={() => setTaskTrendView("subjects")}
                                                    className={`px-3 py-1 rounded-lg transition-all duration-150 cursor-pointer ${
                                                        taskTrendView === "subjects"
                                                            ? "bg-white text-orange-600 shadow-2xs font-black"
                                                            : "text-slate-500 hover:text-slate-800"
                                                    }`}
                                                >
                                                    Subjects
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setTaskTrendView("milestones")}
                                                    className={`px-3 py-1 rounded-lg transition-all duration-150 cursor-pointer ${
                                                        taskTrendView === "milestones"
                                                            ? "bg-white text-orange-600 shadow-2xs font-black"
                                                            : "text-slate-500 hover:text-slate-800"
                                                    }`}
                                                >
                                                    Level History
                                                </button>
                                            </div>
                                        )}

                                        <div className="flex items-center gap-1.5 text-xs font-black text-orange-700 bg-orange-50 border border-orange-200/80 px-3 py-1.5 rounded-xl shadow-2xs">
                                            <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                                            <span>{completionRate}% Completed</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Dynamic Responsive Area Chart */}
                                {taskTrendPoints.length === 0 ? (
                                    <div className="h-56 sm:h-60 flex flex-col items-center justify-center text-center p-4">
                                        <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center mb-2.5 shadow-2xs">
                                            <MdTrendingUp size={24} />
                                        </div>
                                        <p className="text-sm font-bold text-slate-800">No Tasks Assigned Yet</p>
                                        <p className="text-xs text-slate-400 max-w-xs mt-1">
                                            Tasks assigned to this student in {currentSubLevelName} will plot real-time progress trend here.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="w-full h-56 sm:h-60 pt-2">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart
                                                data={taskTrendPoints}
                                                margin={{ top: 16, right: 16, left: -22, bottom: 4 }}
                                            >
                                                <defs>
                                                    <linearGradient id="taskTrendOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.42} />
                                                        <stop offset="95%" stopColor="#f97316" stopOpacity={0.01} />
                                                    </linearGradient>
                                                </defs>

                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />

                                                <XAxis
                                                    dataKey="shortLabel"
                                                    tickLine={false}
                                                    axisLine={{ stroke: "#f1f5f9" }}
                                                    tick={{ fill: "#64748b", fontSize: 11, fontWeight: 700 }}
                                                    dy={6}
                                                />

                                                <YAxis
                                                    domain={[0, 100]}
                                                    ticks={[0, 25, 50, 75, 100]}
                                                    tickFormatter={(val) => `${val}%`}
                                                    tickLine={false}
                                                    axisLine={false}
                                                    tick={{ fill: "#94a3b8", fontSize: 10, fontWeight: 700 }}
                                                />

                                                <RechartsTooltip content={<TaskTrendTooltip />} />

                                                <Area
                                                    type="monotone"
                                                    dataKey="pct"
                                                    name="Completion %"
                                                    stroke="#ea580c"
                                                    strokeWidth={3}
                                                    fillOpacity={1}
                                                    fill="url(#taskTrendOrangeGrad)"
                                                    dot={renderTrendDot}
                                                    activeDot={{
                                                        r: 6.5,
                                                        fill: "#ea580c",
                                                        stroke: "#ffffff",
                                                        strokeWidth: 3,
                                                    }}
                                                />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}

                                {/* Micro-stats summary footer */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3.5 border-t border-slate-100 mt-2">
                                    <div className="bg-slate-50/80 rounded-xl px-3 py-2 border border-slate-150/70 transition-all hover:bg-slate-100/70">
                                        <div className="flex items-center justify-between text-slate-400 mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider">Total Tasks</span>
                                            <MdAssignment size={14} className="text-slate-400" />
                                        </div>
                                        <span className="text-sm sm:text-base font-black text-slate-800">{totalTasks}</span>
                                    </div>

                                    <div className="bg-emerald-50/70 rounded-xl px-3 py-2 border border-emerald-100/80 transition-all hover:bg-emerald-50">
                                        <div className="flex items-center justify-between text-emerald-600 mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider">Completed</span>
                                            <MdCheckCircle size={14} className="text-emerald-500" />
                                        </div>
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="text-sm sm:text-base font-black text-emerald-700">{completedTasks}</span>
                                            <span className="text-[10px] font-bold text-emerald-600/80">({completionRate}%)</span>
                                        </div>
                                    </div>

                                    <div className="bg-orange-50/70 rounded-xl px-3 py-2 border border-orange-100/80 transition-all hover:bg-orange-50">
                                        <div className="flex items-center justify-between text-orange-600 mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider">Pending</span>
                                            <MdAccessTime size={14} className="text-orange-500" />
                                        </div>
                                        <span className="text-sm sm:text-base font-black text-orange-700">{pendingTasks}</span>
                                    </div>

                                    <div className="bg-rose-50/70 rounded-xl px-3 py-2 border border-rose-100/80 transition-all hover:bg-rose-50">
                                        <div className="flex items-center justify-between text-rose-600 mb-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider">Overdue</span>
                                            <MdWarning size={14} className="text-rose-500" />
                                        </div>
                                        <span className="text-sm sm:text-base font-black text-rose-700">{overdueTasks}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Right Box: Task Completion (1 Col) */}
                            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                                <div>
                                    <h3 className="text-base font-black text-slate-900 mb-4">Task Completion</h3>

                                    <div className="flex items-center gap-4 mb-6">
                                        <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0">
                                            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                                                <circle cx="60" cy="60" r="48" fill="none" stroke="#f1f5f9" strokeWidth="14" />
                                                <circle cx="60" cy="60" r="48" fill="none" stroke="#f97316" strokeWidth="14"
                                                    strokeDasharray={`${(completionRate / 100) * 301.6} 301.6`} strokeLinecap="round" />
                                            </svg>
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <span className="text-xs sm:text-sm font-black text-slate-900">{completionRate}%</span>
                                            </div>
                                        </div>
                                        <div>
                                            <h4 className="text-xs font-black text-slate-900">{currentSubLevelName} Tasks</h4>
                                            <p className="text-xs font-semibold text-slate-400 mt-0.5">{completedTasks} of {totalTasks} completed</p>
                                        </div>
                                    </div>

                                    {/* Progress Bars */}
                                    <div className="space-y-3 sm:space-y-3.5">
                                        <div>
                                            <div className="flex justify-between text-xs font-bold mb-1">
                                                <span className="text-slate-700">Completed Tasks</span>
                                                <span className="text-emerald-500">{completionRate}%</span>
                                            </div>
                                            <div className="w-full bg-slate-100 rounded-full h-2">
                                                <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${completionRate}%` }} />
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between text-xs font-bold mb-1">
                                                <span className="text-slate-700">Pending Tasks</span>
                                                <span className="text-orange-500">{totalTasks > 0 ? Math.round((pendingTasks / totalTasks) * 100) : 0}%</span>
                                            </div>
                                            <div className="w-full bg-slate-100 rounded-full h-2">
                                                <div className="h-2 rounded-full bg-orange-500" style={{ width: `${totalTasks > 0 ? (pendingTasks / totalTasks) * 100 : 0}%` }} />
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between text-xs font-bold mb-1">
                                                <span className="text-slate-700">Overdue Tasks</span>
                                                <span className="text-rose-500">{totalTasks > 0 ? Math.round((overdueTasks / totalTasks) * 100) : 0}%</span>
                                            </div>
                                            <div className="w-full bg-slate-100 rounded-full h-2">
                                                <div className="h-2 rounded-full bg-rose-500" style={{ width: `${totalTasks > 0 ? (overdueTasks / totalTasks) * 100 : 0}%` }} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* BOTTOM ROW (TECHNOLOGIES + PROJECTS) */}
                        <div className={`${mobileTab === "academics" || mobileTab === "all" ? "grid" : "hidden lg:grid"} grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6`}>
                            {/* Left Box: Technologies */}
                            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                                <div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-5">
                                        <div>
                                            <h3 className="text-base font-black text-slate-900">Technologies</h3>
                                            <p className="text-xs font-semibold text-slate-400 mt-0.5">Key technical skills & domain proficiency</p>
                                        </div>
                                        <span className="text-xs font-bold text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full">
                                            {trackName}
                                        </span>
                                    </div>
                                    {subjects.length > 0 ? (
                                        <>
                                            <div className="space-y-3.5 sm:space-y-4">
                                                {subjects.map((sub, idx) => (
                                                    <div key={sub.name} className="flex items-center gap-3 sm:gap-4">
                                                        <span className="w-24 sm:w-44 text-xs font-bold text-slate-700 truncate shrink-0">{sub.name}</span>
                                                        <div className="flex-1 bg-slate-100 rounded-full h-2.5 sm:h-3">
                                                            <div
                                                                className={`h-2.5 sm:h-3 rounded-full ${idx % 2 === 0 ? "bg-orange-500" : "bg-blue-500"}`}
                                                                style={{ width: `${sub.pct}%` }}
                                                            />
                                                        </div>
                                                        <span className="w-8 text-right text-xs font-black text-slate-900">{sub.pct}%</span>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 mt-6 pt-4 border-t border-slate-100 text-xs font-bold text-slate-400">
                                                <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> Completed Modules</span>
                                                <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Core Tech Stack</span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 sm:p-8 text-center flex flex-col items-center justify-center min-h-[180px] sm:min-h-[220px]">
                                            <MdLightbulb className="text-slate-300 mb-2" size={32} />
                                            <p className="text-xs font-bold text-slate-700">No Learning Stats</p>
                                            <p className="text-[11px] font-semibold text-slate-400 mt-1 max-w-[200px] leading-relaxed">
                                                No subjects or technology training records have been completed yet.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Right Box: Projects */}
                            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-4 sm:mb-5">
                                        <div>
                                            <h3 className="text-base font-black text-slate-900">Projects</h3>
                                            <p className="text-xs font-semibold text-slate-400 mt-0.5">Capstone & production portfolio</p>
                                        </div>
                                        <span className="text-xs font-bold text-orange-600 bg-orange-50 border border-orange-100 px-3 py-1 rounded-full">
                                            {projectTasks.length} {projectTasks.length === 1 ? "Project" : "Projects"}
                                        </span>
                                    </div>

                                    {projectTasks.length > 0 ? (
                                        <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                                            {projectTasks.map((proj, idx) => {
                                                const status = proj.status || "pending";
                                                const isCompleted = status === "completed";
                                                const isInProgress = status === "inProgress";
                                                const levelName = proj.subLevelId?.name || proj.levelId?.name || "";

                                                return (
                                                    <div
                                                        key={proj._id || proj.taskId || idx}
                                                        onClick={() => setSelectedProjectModal(proj)}
                                                        className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/70 border border-slate-100 hover:border-orange-200 hover:bg-white transition cursor-pointer group shadow-2xs"
                                                    >
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="flex items-start gap-3 min-w-0">
                                                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 font-bold ${
                                                                    isCompleted 
                                                                        ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                                                                        : isInProgress 
                                                                            ? "bg-blue-50 text-blue-600 border border-blue-100" 
                                                                            : "bg-orange-50 text-orange-600 border border-orange-100"
                                                                }`}>
                                                                    <MdFolderSpecial size={18} />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-orange-600 transition truncate" title={proj.title}>
                                                                            {proj.title}
                                                                        </h4>
                                                                        {levelName && (
                                                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700">
                                                                                {levelName}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-[11px] font-medium text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                                                                        {proj.description || proj.measurablePoints || (proj.subjectName ? `Project in ${proj.subjectName}` : "Student capstone project task.")}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className="shrink-0 flex flex-col items-end gap-1">
                                                                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md flex items-center gap-1 ${
                                                                    isCompleted 
                                                                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200" 
                                                                        : isInProgress 
                                                                            ? "bg-blue-100 text-blue-800 border border-blue-200" 
                                                                            : "bg-amber-100 text-amber-800 border border-amber-200"
                                                                }`}>
                                                                    {isCompleted && <MdCheckCircle size={11} />}
                                                                    {isInProgress && <MdAccessTime size={11} />}
                                                                    {status === "completed" ? "Completed" : status === "inProgress" ? "In Progress" : "Pending"}
                                                                </span>
                                                                {typeof proj.marks === "number" && (
                                                                    <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                                                                        {proj.marks} / {proj.maxMarks || 5} pts
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        
                                                        {/* Card Footer: Metadata */}
                                                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                                                            <div className="flex items-center gap-2 truncate">
                                                                {proj.subjectName && (
                                                                    <span className="truncate text-slate-600 font-bold">
                                                                        {proj.subjectName}
                                                                    </span>
                                                                )}
                                                                {proj.topicName && (
                                                                    <>
                                                                        <span>•</span>
                                                                        <span className="truncate">{proj.topicName}</span>
                                                                    </>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2 shrink-0 text-[10px]">
                                                                {proj.dueDate && (
                                                                    <span>Due: {formatShortDate(proj.dueDate)}</span>
                                                                )}
                                                                <span className="text-orange-500 font-bold group-hover:translate-x-0.5 transition flex items-center gap-0.5">
                                                                    View Details <MdArrowForward size={12} />
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 sm:p-8 text-center flex flex-col items-center justify-center min-h-[180px] sm:min-h-[220px]">
                                            <MdFolderSpecial className="text-slate-300 mb-2" size={32} />
                                            <p className="text-xs font-bold text-slate-700">No Projects Available</p>
                                            <p className="text-[11px] font-semibold text-slate-400 mt-1 max-w-[200px] leading-relaxed">
                                                No major capstone projects have been registered for this student yet.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* PLACEMENT STAGE INFO & RESUME SECTION */}
                        <div className={`${mobileTab === "overview" || mobileTab === "placement" || mobileTab === "documents" || mobileTab === "all" ? "grid" : "hidden lg:grid"} grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6`}>
                            {/* Placement Stage Info Card */}
                            <div className="lg:col-span-1 bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                                <div>
                                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2 mb-4">
                                        <MdWork className="text-orange-500" size={20} /> Placement Stage Info
                                    </h3>
                                    <div className="space-y-3.5 text-xs">
                                        <div>
                                            <span className="font-semibold text-slate-400 block uppercase tracking-wider text-[10px]">Placement Stage</span>
                                            <span className="font-extrabold text-slate-800 text-sm">{readinessStatus || "Not Ready"}</span>
                                        </div>
                                        {isNaturallyITEG(raw.course) && (
                                            <div>
                                                <span className="font-semibold text-slate-400 block uppercase tracking-wider text-[10px]">Technology / Track</span>
                                                <span className="font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md inline-block mt-0.5">{trackName}</span>
                                            </div>
                                        )}
                                        <div>
                                            <span className="font-semibold text-slate-400 block uppercase tracking-wider text-[10px]">Academic Level</span>
                                            <span className="font-bold text-orange-600 bg-orange-50 border border-orange-100 px-2.5 py-1 rounded-md inline-block mt-0.5">{subLevelName} ({levelName})</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Dedicated Resume Card */}
                            <div className="lg:col-span-2 bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-4 sm:p-6 shadow-sm flex flex-col justify-between">
                                <div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-slate-100 pb-3">
                                        <div>
                                            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                                <MdBadge className="text-blue-500" size={20} /> Resume
                                            </h3>
                                            <p className="text-xs font-medium text-slate-400 mt-0.5">Latest uploaded student resume document</p>
                                        </div>
                                        <span className={`text-[11px] font-extrabold px-3 py-1 rounded-full border ${resumeURL
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : "bg-amber-50 text-amber-700 border-amber-200"
                                            }`}>
                                            {resumeURL ? "Resume Available" : "Resume Not Available"}
                                        </span>
                                    </div>

                                    {resumeURL ? (
                                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-lg shrink-0">
                                                    <MdFileDownload size={22} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-extrabold text-slate-800 truncate">Latest Resume</p>
                                                    <p className="text-[11px] font-medium text-slate-400">PDF / Document File</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                                <button
                                                    type="button"
                                                    onClick={() => viewResume(resumeURL, name)}
                                                    className="flex-1 sm:flex-none justify-center px-3.5 py-2 bg-white hover:bg-blue-50 text-blue-600 border border-blue-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                                                >
                                                    <MdOpenInNew size={14} /> View Resume
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => downloadResume(resumeURL, name)}
                                                    className="flex-1 sm:flex-none justify-center px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                                                >
                                                    <MdFileDownload size={14} /> Download Resume
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                                            <p className="text-xs font-semibold text-slate-500">Resume not available</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* INTERNSHIP HISTORY SECTION */}
                        <div className={mobileTab === "overview" || mobileTab === "academics" || mobileTab === "placement" || mobileTab === "all" ? "block" : "hidden lg:block"}>
                            <InternshipHistorySection student={raw} />
                        </div>

                        {/* PLACEMENT HISTORY & COMPANY DRIVES SECTION */}
                        <div className={mobileTab === "placement" || mobileTab === "all" ? "block" : "hidden lg:block"}>
                            <PlacementHistorySection raw={raw} readinessStatus={readinessStatus} isDummy={isDummy} />
                        </div>

                        {/* DEDICATED STUDENT DOCUMENTS SECTION */}
                        <div className={`${mobileTab === "overview" || mobileTab === "documents" || mobileTab === "all" ? "block" : "hidden lg:block"} pt-2 pb-6`}>
                            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 p-4 sm:p-6 shadow-sm">
                                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 border-b border-slate-100 pb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl bg-orange-50 text-orange-500 border border-orange-100 flex items-center justify-center font-bold shrink-0">
                                            <MdFolderSpecial size={20} />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                                                Documents
                                            </h3>
                                            <p className="text-xs font-medium text-slate-400 mt-0.5">
                                                Uploaded student documents (marksheet, ID proofs, certificates)
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[11px] font-extrabold px-3 py-1 rounded-full border ${
                                            studentUploadedDocs.length > 0
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                : "bg-slate-50 text-slate-600 border-slate-200"
                                        }`}>
                                            {studentUploadedDocs.length} {studentUploadedDocs.length === 1 ? "file uploaded" : "files uploaded"}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setSectionModal("documents")}
                                            className="px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs transition shadow-2xs cursor-pointer flex items-center gap-1.5 active:scale-95"
                                        >
                                            <MdFileUpload size={15} /> Upload / Manage
                                        </button>
                                    </div>
                                </div>

                                {studentUploadedDocs.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {studentUploadedDocs.map((doc, idx) => (
                                            <div
                                                key={doc._id || doc.fileURL || idx}
                                                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100 hover:border-orange-200 hover:bg-white transition group"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold ${
                                                        doc.fileType === "pdf" ? "bg-red-50 text-red-500 border border-red-100" : "bg-blue-50 text-blue-600 border border-blue-100"
                                                    }`}>
                                                        <MdBadge size={20} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold text-slate-900 truncate group-hover:text-orange-600 transition" title={doc.title || "Document"}>
                                                            {doc.title || "Document"}
                                                        </p>
                                                        <p className="text-[11px] font-medium text-slate-400 mt-0.5 truncate">
                                                            {(doc.fileType || "File").toUpperCase()}{doc.uploadedAt ? ` • ${formatShortDate(doc.uploadedAt)}` : ""}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => openFile(doc.fileURL)}
                                                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-orange-50 text-slate-700 hover:text-orange-600 border border-slate-200 hover:border-orange-200 text-xs font-bold transition flex items-center gap-1 shadow-2xs cursor-pointer shrink-0"
                                                    title="Open Document"
                                                >
                                                    <MdOpenInNew size={13} />
                                                    <span>Open</span>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                                        <p className="text-xs font-semibold text-slate-500">No documents uploaded yet by the student</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">Documents uploaded by student or staff will appear here.</p>
                                    </div>
                                )}
                            </div>
                        </div>

            </div>
        </>
    );
};

export default StudentProfilePage;
