/* eslint-disable react/prop-types */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ExternalLink, X } from "lucide-react";

/**
 * Formats an API error into a clear error popup payload, highlighting date/day conflicts.
 */
export const buildScheduleErrorInfo = (
  error,
  fallbackTitle = "Action Failed",
  fallbackMessage = "Something went wrong. Please try again."
) => {
  const resp = error?.response?.data;
  const conflictType = resp?.conflictType;
  const title =
    conflictType === "date"
      ? "Schedule Already Exists for This Date"
      : conflictType === "dayNumber"
      ? "Schedule Already Exists for This Day"
      : fallbackTitle;
  const subtitle =
    conflictType === "date" || conflictType === "dayNumber"
      ? "Duplicate schedule is not allowed"
      : "Please review the error details";

  return {
    title,
    subtitle,
    message: resp?.message || fallbackMessage,
    existingScheduleId: resp?.existingScheduleId || null,
  };
};

/**
 * Centered error/conflict alert popup used in Daily Schedule Create/Edit/List
 * instead of transient toast notifications so faculty clearly understand blocking errors.
 */
const ScheduleErrorModal = ({ errorInfo, onClose, onViewExisting }) => {
  useEffect(() => {
    if (!errorInfo) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [errorInfo, onClose]);

  if (!errorInfo) return null;

  const {
    title = "Action Cannot Be Completed",
    subtitle = "Please review the issue below",
    message = "Something went wrong. Please check your schedule details and try again.",
    existingScheduleId = null,
  } = errorInfo;

  return createPortal(
    <div
      className="drawer-no-blur fixed inset-0 z-[99999] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-rose-100 w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-rose-100 flex items-center justify-between bg-gradient-to-r from-rose-50/80 via-white to-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200/70">
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                {title}
              </h3>
              <p className="text-xs font-semibold text-rose-600 truncate">
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close error popup"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          <div className="bg-rose-50/60 border border-rose-200/70 rounded-2xl p-4 text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed">
            {message}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 pb-5 flex flex-wrap items-center justify-end gap-2.5">
          {existingScheduleId && typeof onViewExisting === "function" && (
            <button
              type="button"
              onClick={() => onViewExisting(existingScheduleId)}
              className="px-4 py-2.5 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <ExternalLink size={14} />
              <span>Open Existing Schedule</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            OK, Got It
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ScheduleErrorModal;
