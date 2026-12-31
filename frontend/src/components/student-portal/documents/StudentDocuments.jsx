import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-toastify";
import {
    Folder, FileText, UploadCloud, Search, X, Plus,
    Eye, Trash2, ShieldCheck,
    Clock, RefreshCw, Sparkles,
    Download, RotateCcw
} from "lucide-react";
import {
    useGetMyStudentProfileQuery,
    useGetMyExtraDocumentsQuery,
    useUploadMyExtraDocumentMutation,
} from "../../../redux/api/studentApi";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";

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

const DOC_PRESETS = [
    "Resume / CV",
    "Internship Certificate",
    "Course Certification",
    "Academic Marksheet",
    "Identity / Aadhaar",
    "Project Report"
];

const DOC_FILTER_LABELS = {
    pdf: "PDFs",
    image: "Images",
    verified: "Verified Records",
    extra: "Uploads",
};

/**
 * Preview document directly in a new browser tab without triggering download.
 * Fetches the document as a typed Blob to bypass Cloudinary's Content-Disposition: attachment header,
 * with fallbacks to Google Docs Viewer.
 */
const previewDocumentInNewTab = async (doc) => {
    if (!doc?.fileURL) {
        toast.error("Document URL not found");
        return;
    }

    const fileUrl = doc.fileURL;
    const title = doc.title || "Document";
    const isImage = doc.fileType === "image" || /\.(png|jpe?g|webp|gif|svg)$/i.test(fileUrl);
    const isPdf = doc.fileType === "pdf" || /\.pdf$/i.test(fileUrl);

    // Pre-open new tab to avoid browser popup blockers
    const newTab = window.open("about:blank", "_blank");
    if (newTab) {
        try {
            newTab.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>${title} - Preview</title>
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <style>
                        * { box-sizing: border-box; }
                        body {
                            margin: 0;
                            height: 100vh;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            background-color: #0f172a;
                            color: #f8fafc;
                            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                        }
                        .loader-box { text-align: center; padding: 24px; }
                        .spinner {
                            width: 38px;
                            height: 38px;
                            border: 3.5px solid rgba(255,255,255,0.15);
                            border-top-color: #f97316;
                            border-radius: 50%;
                            animation: spin 0.8s linear infinite;
                            margin: 0 auto 14px;
                        }
                        @keyframes spin { to { transform: rotate(360deg); } }
                        p { margin: 0; font-size: 13.5px; font-weight: 600; color: #cbd5e1; }
                    </style>
                </head>
                <body>
                    <div class="loader-box">
                        <div class="spinner"></div>
                        <p>Opening ${title}...</p>
                    </div>
                </body>
                </html>
            `);
        } catch {
            // Document write can be restricted in sandboxed tabs
        }
    }

    try {
        const response = await fetch(fileUrl);
        if (!response.ok) throw new Error(`HTTP error ${response.status}`);
        const blob = await response.blob();

        let mimeType = "application/pdf";
        if (isImage) {
            mimeType = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
        } else if (isPdf) {
            mimeType = "application/pdf";
        } else {
            mimeType = blob.type || "application/pdf";
        }

        const fileBlob = new Blob([blob], { type: mimeType });
        const blobUrl = URL.createObjectURL(fileBlob);

        if (newTab && !newTab.closed) {
            newTab.location.href = blobUrl;
        } else {
            window.open(blobUrl, "_blank");
        }

        setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
    } catch (error) {
        console.warn("Direct blob preview failed, falling back:", error);

        let fallbackUrl = fileUrl;
        if (fallbackUrl.includes("/upload/") && !fallbackUrl.includes("/fl_inline/")) {
            fallbackUrl = fallbackUrl.replace("/upload/", "/upload/fl_inline/");
        }

        // For Cloudinary raw upload URLs or PDFs that force attachment, Google Docs Viewer renders inline
        if (fallbackUrl.includes("/raw/upload/") || isPdf) {
            fallbackUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(fallbackUrl)}&embedded=false`;
        }

        if (newTab && !newTab.closed) {
            newTab.location.href = fallbackUrl;
        } else {
            window.open(fallbackUrl, "_blank", "noopener,noreferrer");
        }
    }
};

/**
 * Dedicated download function with clean naming and fallback.
 */
const downloadDocumentFile = async (doc) => {
    if (!doc?.fileURL) {
        toast.error("Document URL not found");
        return;
    }

    const fileUrl = doc.fileURL;
    const title = doc.title || "Document";
    const isPdf = doc.fileType === "pdf" || /\.pdf$/i.test(fileUrl);
    const isImage = doc.fileType === "image" || /\.(png|jpe?g|webp|gif)$/i.test(fileUrl);

    try {
        toast.info("Downloading document...", { autoClose: 2000 });
        const response = await fetch(fileUrl);
        if (!response.ok) throw new Error(`HTTP error ${response.status}`);
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = blobUrl;

        // Clean file name
        let cleanTitle = (title || "Document")
            .trim()
            .replace(/[^a-zA-Z0-9_\s-]/g, "")
            .replace(/\s+/g, "_");

        let ext = "";
        if (isPdf && !cleanTitle.toLowerCase().endsWith(".pdf")) {
            ext = ".pdf";
        } else if (isImage && !/\.(png|jpe?g|webp|gif)$/i.test(cleanTitle)) {
            ext = blob.type?.includes("png") ? ".png" : ".jpg";
        }

        a.download = `${cleanTitle}${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
        toast.success("Download complete");
    } catch (err) {
        console.warn("Direct blob download failed, falling back to anchor:", err);

        // Fallback for download: Add fl_attachment if Cloudinary
        let dlUrl = fileUrl;
        if (dlUrl.includes("/upload/") && !dlUrl.includes("/fl_attachment")) {
            dlUrl = dlUrl.replace("/upload/", "/upload/fl_attachment/");
        }

        const a = document.createElement("a");
        a.href = dlUrl;
        a.download = title || "Document";
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
};

// ── Doc Card Component ────────────────────────────────────────────────────────
const DocCard = ({ doc, onPreview, onDownload }) => {
    const isPdf = doc.fileType === "pdf" || /\.pdf$/i.test(doc.fileURL || "");
    const isVerified = !doc.isExtra;

    return (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5 sm:p-4 shadow-2xs hover:shadow-md hover:border-orange-300 transition-all duration-200 flex flex-col justify-between group relative overflow-hidden">
            {/* Top decorative accent on hover */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 to-amber-500 opacity-0 group-hover:opacity-100 transition-opacity" />

            <div>
                {/* Header: File Icon + Badges */}
                <div className="flex items-start justify-between gap-2.5">
                    <button
                        type="button"
                        onClick={() => onPreview(doc)}
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 shadow-2xs cursor-pointer ${
                            isPdf ? "bg-red-50 text-red-600 border border-red-100 hover:bg-red-100" : "bg-orange-50 text-orange-600 border border-orange-100 hover:bg-orange-100"
                        }`}
                        title="Preview document"
                    >
                        <FileText size={19} />
                    </button>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {isVerified ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <ShieldCheck size={11} className="text-emerald-600" />
                                Verified
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                <Sparkles size={10} className="text-amber-500" />
                                Upload
                            </span>
                        )}
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            isPdf ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"
                        }`}>
                            {doc.fileType || (isPdf ? "PDF" : "FILE")}
                        </span>
                    </div>
                </div>

                {/* Title & Metadata */}
                <div className="mt-2.5">
                    <h4
                        onClick={() => onPreview(doc)}
                        className="text-xs sm:text-sm font-extrabold text-gray-900 leading-snug line-clamp-1 group-hover:text-orange-600 transition-colors cursor-pointer"
                        title={doc.title}
                    >
                        {doc.title || "Document"}
                    </h4>

                    <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1 min-w-0">
                        <Clock size={11} className="text-gray-400 shrink-0" />
                        <span className="shrink-0">{formatDate(doc.uploadedAt || doc.createdAt)}</span>
                        {doc.uploadedByName && (
                            <span className="truncate">· {doc.uploadedByName}</span>
                        )}
                    </p>

                    {doc.remark && (
                        <p className="text-[11px] text-gray-600 mt-2 p-2 rounded-xl bg-gray-50 border border-gray-100 line-clamp-2 italic break-words">
                            {doc.remark}
                        </p>
                    )}
                </div>
            </div>

            {/* Actions Bottom Bar — equal crisp buttons on mobile */}
            <div className="grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-gray-100">
                <button
                    type="button"
                    onClick={() => onPreview(doc)}
                    className="h-9 sm:h-8 px-2.5 rounded-xl bg-orange-50 hover:bg-orange-500 hover:text-white text-orange-600 border border-orange-200/70 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] whitespace-nowrap"
                    title="Preview document"
                >
                    <Eye size={13} />
                    <span>Preview</span>
                </button>

                <button
                    type="button"
                    onClick={() => onDownload(doc)}
                    className="h-9 sm:h-8 px-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 hover:text-gray-900 text-gray-700 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] whitespace-nowrap"
                    title="Download file"
                >
                    <Download size={13} />
                    <span>Download</span>
                </button>
            </div>
        </div>
    );
};

// ── Upload Modal (Smooth Bottom-Sheet on Mobile, Centered Modal on sm+) ───────
const UploadModal = ({ onClose, onSuccess }) => {
    const [title, setTitle] = useState("");
    const [remark, setRemark] = useState("");
    const [file, setFile] = useState(null);
    const [filePreview, setFilePreview] = useState(null);
    const [fileErr, setFileErr] = useState("");
    const [isVisible, setIsVisible] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const closeTimerRef = useRef(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const [uploadDoc, { isLoading }] = useUploadMyExtraDocumentMutation();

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

        if (f.type.startsWith("image/")) {
            const previewUrl = URL.createObjectURL(f);
            setFilePreview(previewUrl);
        } else {
            setFilePreview(null);
        }

        if (!title.trim()) {
            setTitle(f.name.replace(/\.[^/.]+$/, ""));
        }
    };

    const clearFile = () => {
        setFile(null);
        setFilePreview(null);
        setFileErr("");
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (isLoading) return;
        if (!title.trim()) {
            toast.error("Please enter a document title.");
            return;
        }
        if (!file) {
            toast.error("Please select a file to upload.");
            return;
        }

        const fileData = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve(ev.target.result);
            reader.readAsDataURL(file);
        });

        try {
            await uploadDoc({
                title: title.trim(),
                fileData,
                fileType: file.type === "application/pdf" ? "pdf" : "image",
                remark: remark.trim() || undefined,
            }).unwrap();
            toast.success("Document uploaded successfully!");
            onSuccess?.();
            requestClose();
        } catch (err) {
            toast.error(err?.data?.message || "Document upload failed.");
        }
    };

    const inputClasses = "w-full min-w-0 border border-gray-200 rounded-xl px-3 py-2.5 sm:py-2 text-sm text-gray-800 focus:outline-none focus:border-orange-400 focus:bg-white bg-gray-50 transition-all";
    const labelClasses = "block text-xs font-bold text-gray-700 mb-1 flex items-center justify-between";

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden sm:overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Upload Document"
        >
            {/* Backdrop */}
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

            {/* Sheet */}
            <div
                style={{
                    transition: isClosing
                        ? "transform 380ms cubic-bezier(0.4, 0, 0.2, 1), opacity 320ms ease-in"
                        : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease-out",
                }}
                className={`relative z-10 bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-md flex flex-col max-h-[92dvh] sm:max-h-[90vh] overflow-hidden border border-gray-100 sm:my-auto motion-reduce:!transition-none will-change-transform ${
                    isVisible
                        ? "translate-y-0 opacity-100 sm:scale-100"
                        : "translate-y-full opacity-100 sm:translate-y-6 sm:scale-95 sm:opacity-0"
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-4 sm:px-6 pt-2.5 sm:pt-3.5 pb-3 border-b border-gray-100 bg-gray-50/70 shrink-0">
                    <div className="sm:hidden w-10 h-1 rounded-full bg-gray-300 mx-auto mb-2.5" />
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                                <UploadCloud size={17} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-sm font-black text-gray-900 truncate leading-tight">
                                    Upload Document
                                </h3>
                                <p className="text-[11px] text-gray-400 truncate">
                                    Resume, certificate or record
                                </p>
                            </div>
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

                {/* Body Form */}
                <form onSubmit={handleUpload} className="overflow-y-auto flex-1 px-4 sm:px-6 py-4 space-y-4 overscroll-contain">
                    {/* Quick Presets — horizontal swipe strip on mobile */}
                    <div>
                        <label className="text-xs font-bold text-gray-700 block mb-1.5">
                            Quick Titles
                        </label>
                        <div className="flex overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap gap-1.5">
                            {DOC_PRESETS.map((p, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setTitle(p)}
                                    className="px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold bg-gray-100 hover:bg-orange-50 hover:text-orange-600 border border-transparent hover:border-orange-200 rounded-lg text-gray-600 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                    + {p}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Title Input */}
                    <div>
                        <label htmlFor="doc-title-input" className={labelClasses}>
                            <span>Title <span className="text-red-500">*</span></span>
                        </label>
                        <input
                            id="doc-title-input"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder="e.g. AWS Certificate"
                            className={inputClasses}
                        />
                        {/(resume|\bcv\b)/i.test(title.trim()) && (
                            <p className="text-[11px] font-semibold text-orange-600 mt-1.5">
                                Replaces your previous Resume automatically.
                            </p>
                        )}
                        {/certif/i.test(title.trim()) && (
                            <p className="text-[11px] font-semibold text-emerald-600 mt-1.5">
                                Also added to your Report Card Certifications.
                            </p>
                        )}
                    </div>

                    {/* File Dropzone */}
                    <div>
                        <label className={labelClasses}>
                            <span>File <span className="text-red-500">*</span></span>
                            <span className="text-[10px] text-gray-400 font-normal">Max 5 MB</span>
                        </label>

                        {!file ? (
                            <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl p-4 cursor-pointer hover:border-orange-400 hover:bg-orange-50/20 transition-all bg-gray-50/60">
                                <UploadCloud size={22} className="text-gray-400 mb-1" />
                                <span className="text-xs font-bold text-gray-700">
                                    Tap to select file
                                </span>
                                <span className="text-[10px] text-gray-400 mt-0.5">
                                    PNG, JPG, PDF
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
                                            className="w-9 h-9 rounded-lg object-cover border border-emerald-300 shrink-0"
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
                                    aria-label="Remove file"
                                    className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                        )}
                        {fileErr && <p className="text-[11px] font-semibold text-rose-500 mt-1">{fileErr}</p>}
                    </div>

                    {/* Remark Input */}
                    <div>
                        <label htmlFor="doc-remark-input" className={labelClasses}>
                            <span>Note <span className="text-gray-400 font-normal">(Optional)</span></span>
                        </label>
                        <input
                            id="doc-remark-input"
                            value={remark}
                            onChange={e => setRemark(e.target.value)}
                            placeholder="Optional short note..."
                            className={inputClasses}
                        />
                    </div>
                </form>

                {/* Footer — side-by-side thumb-friendly buttons */}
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
                        onClick={handleUpload}
                        disabled={isLoading}
                        className={`h-11 sm:h-10 text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                            isLoading
                                ? "bg-orange-300 text-white cursor-not-allowed"
                                : "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xs"
                        }`}
                    >
                        {isLoading ? (
                            <>
                                <RefreshCw size={13} className="animate-spin" />
                                <span>Uploading...</span>
                            </>
                        ) : (
                            <>
                                <UploadCloud size={14} />
                                <span>Upload</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// ── Main StudentDocuments Component ───────────────────────────────────────────
export default function StudentDocuments() {
    const [uploadOpen, setUploadOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [filterType, setFilterType] = useState("all"); // "all" | "pdf" | "image" | "verified" | "extra"

    const { data: profileData, isLoading: profileLoading } = useGetMyStudentProfileQuery();
    const { data: extraData, isLoading: extraLoading, refetch } = useGetMyExtraDocumentsQuery();

    const profileDocs = profileData?.data?.documents || [];
    const extraDocs = extraData?.data || [];

    // Unified deduplicated documents list sorted by newest first
    const allDocs = useMemo(() => {
        const list = [];
        const seen = new Set();

        (profileDocs || []).forEach(doc => {
            const key = String(doc._id || doc.id || doc.fileURL);
            if (!seen.has(key)) {
                seen.add(key);
                list.push({ ...doc, isExtra: doc.isExtra ?? false });
            }
        });

        (extraDocs || []).forEach(doc => {
            const key = String(doc._id || doc.id || doc.fileURL);
            if (!seen.has(key)) {
                seen.add(key);
                list.push({ ...doc, isExtra: true });
            }
        });

        return list.sort((a, b) => new Date(b.uploadedAt || b.createdAt || 0) - new Date(a.uploadedAt || a.createdAt || 0));
    }, [profileDocs, extraDocs]);

    const total = allDocs.length;
    const verifiedCount = useMemo(() => allDocs.filter(d => !d.isExtra).length, [allDocs]);
    const extraCount = useMemo(() => allDocs.filter(d => d.isExtra).length, [allDocs]);
    const pdfCount = useMemo(() => allDocs.filter(d => d.fileType === "pdf" || /\.pdf$/i.test(d.fileURL || "")).length, [allDocs]);
    const imgCount = useMemo(() => allDocs.filter(d => d.fileType === "image" || /\.(png|jpe?g|webp|gif)$/i.test(d.fileURL || "")).length, [allDocs]);

    // Search and filter logic
    const filteredDocs = useMemo(() => {
        let list = allDocs;

        if (filterType === "pdf") {
            list = list.filter(d => d.fileType === "pdf" || /\.pdf$/i.test(d.fileURL || ""));
        } else if (filterType === "image") {
            list = list.filter(d => d.fileType === "image" || /\.(png|jpe?g|webp|gif)$/i.test(d.fileURL || ""));
        } else if (filterType === "verified") {
            list = list.filter(d => !d.isExtra);
        } else if (filterType === "extra") {
            list = list.filter(d => d.isExtra);
        }

        if (search.trim()) {
            const q = search.trim().toLowerCase();
            list = list.filter(d =>
                d.title?.toLowerCase().includes(q) ||
                d.remark?.toLowerCase().includes(q) ||
                d.fileType?.toLowerCase().includes(q) ||
                d.uploadedByName?.toLowerCase().includes(q)
            );
        }

        return list;
    }, [allDocs, filterType, search]);

    const filterOptions = useMemo(() => [
        { value: "all", label: `All (${total})` },
        { value: "pdf", label: `PDFs (${pdfCount})` },
        { value: "image", label: `Images (${imgCount})` },
        { value: "verified", label: `Verified (${verifiedCount})` },
        { value: "extra", label: `Uploads (${extraCount})` },
    ], [total, pdfCount, imgCount, verifiedCount, extraCount]);

    const hasActiveFilters = filterType !== "all" || Boolean(search.trim());

    const activeDocChips = useMemo(() => {
        const chips = [];
        if (filterType !== "all") {
            chips.push({
                key: "type",
                label: "Filter",
                value: filterType,
                displayValue: DOC_FILTER_LABELS[filterType] || filterType,
                onRemove: () => setFilterType("all"),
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
    }, [filterType, search]);

    const isLoading = profileLoading || extraLoading;

    if (isLoading) {
        return <Loader page />;
    }

    return (
        <div className="max-w-[1600px] mx-auto w-full space-y-3.5 sm:space-y-4 pb-4 sm:pb-6">

            {/* Modals */}
            {uploadOpen && (
                <UploadModal
                    onClose={() => setUploadOpen(false)}
                    onSuccess={refetch}
                />
            )}

            {/* ── Compact Header Card ── */}
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
                <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
                <div className="p-3.5 sm:p-5">
                    {/* Top Row: Title + Upload button on one line */}
                    <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                            <h1 className="text-base sm:text-xl font-black text-gray-900 tracking-tight truncate">
                                My Documents
                            </h1>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 shrink-0">
                                {total}
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setUploadOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 rounded-xl transition-all duration-200 whitespace-nowrap shadow-xs cursor-pointer active:scale-[0.98] shrink-0"
                        >
                            <Plus size={15} />
                            <span>Upload</span>
                        </button>
                    </div>

                    {/* Stat Pills */}
                    <div className="grid grid-cols-2 sm:flex sm:items-center sm:flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100/80">
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100 min-w-0">
                            <div className="w-2 h-2 rounded-full bg-orange-500 shrink-0 hidden sm:block" />
                            <span className="text-[11px] sm:text-xs font-bold text-orange-700 truncate">
                                {total} Total
                            </span>
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100 min-w-0">
                            <ShieldCheck size={13} className="text-emerald-500 shrink-0 hidden sm:block" />
                            <span className="text-[11px] sm:text-xs font-bold text-emerald-700 truncate">
                                {verifiedCount} Verified
                            </span>
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-gray-100/80 border border-gray-200 min-w-0">
                            <FileText size={13} className="text-gray-600 shrink-0 hidden sm:block" />
                            <span className="text-[11px] sm:text-xs font-bold text-gray-700 truncate">
                                {pdfCount} PDFs
                            </span>
                        </div>
                        <div className="flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-100 min-w-0">
                            <Sparkles size={13} className="text-amber-500 shrink-0 hidden sm:block" />
                            <span className="text-[11px] sm:text-xs font-bold text-amber-700 truncate">
                                {extraCount} Uploads
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Search & Filter Bar ── */}
            <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-3.5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1 max-w-full sm:max-w-md min-w-0">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search documents..."
                            className="w-full h-10 pl-9 pr-9 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/10 transition placeholder:text-gray-400 font-medium text-gray-800"
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                aria-label="Clear search"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition cursor-pointer"
                            >
                                <X size={15} />
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <SelectDropdown
                            value={filterType}
                            onChange={(val) => setFilterType(val || "all")}
                            options={filterOptions}
                            placeholder="All"
                            align="right"
                            usePortal
                            className="flex-1 sm:w-44"
                            menuClassName="min-w-[160px] max-w-[calc(100vw-1rem)]"
                            buttonClassName="h-10 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
                        />

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={() => {
                                    setFilterType("all");
                                    setSearch("");
                                }}
                                className="inline-flex h-10 px-3 items-center justify-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-xl border border-orange-200/80 transition cursor-pointer active:scale-95 shrink-0"
                                title="Reset filters"
                            >
                                <RotateCcw size={13} />
                                <span className="hidden sm:inline">Reset</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {activeDocChips.length > 0 && (
                <ActiveFilterChips
                    chips={activeDocChips}
                    onClearAll={() => {
                        setFilterType("all");
                        setSearch("");
                    }}
                />
            )}

            {/* ── All Documents Grid ── */}
            <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col">
                <div className="px-3.5 sm:px-5 py-3 border-b border-gray-100 bg-gray-50/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <Folder size={16} className="text-orange-500 shrink-0" />
                        <h2 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight truncate">
                            All Documents
                        </h2>
                    </div>
                    <span className="text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shrink-0">
                        {filteredDocs.length}
                    </span>
                </div>

                <div className="p-3.5 sm:p-5 flex-1">
                    {filteredDocs.length === 0 ? (
                        <EmptyState
                            icon={Folder}
                            title={search || filterType !== "all" ? "No matching documents" : "No documents yet"}
                            subtitle={
                                search || filterType !== "all"
                                    ? "Try clearing your search or filter."
                                    : "Upload your resume or certificates to get started."
                            }
                            actionText={search || filterType !== "all" ? "Reset Filter" : "Upload Document"}
                            onAction={
                                search || filterType !== "all"
                                    ? () => { setSearch(""); setFilterType("all"); }
                                    : () => setUploadOpen(true)
                            }
                        />
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                            {filteredDocs.map((doc, i) => (
                                <DocCard
                                    key={doc._id || doc.id || i}
                                    doc={doc}
                                    onPreview={previewDocumentInNewTab}
                                    onDownload={downloadDocumentFile}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>

        </div>
    );
}
