/* eslint-disable react/prop-types */
import { createPortal } from "react-dom";
import { ShieldOff, X } from "lucide-react";

const TwoFactorResetConfirmModal = ({
  isOpen,
  title = "Reset 2FA",
  message = "Are you sure you want to reset two-factor authentication?",
  confirmText = "Reset 2FA",
  cancelText = "Cancel",
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tfa-confirm-modal-title"
      onClick={() => !loading && onCancel?.()}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md border border-gray-100 p-6 space-y-5 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          aria-label="Close"
          className="absolute right-4 top-4 p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition cursor-pointer disabled:opacity-50"
        >
          <X size={18} />
        </button>

        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
          <ShieldOff size={28} />
        </div>

        <div className="space-y-1.5">
          <h2 id="tfa-confirm-modal-title" className="text-lg font-bold text-gray-900">
            {title}
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">{message}</p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold transition disabled:opacity-50 cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Resetting..." : confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TwoFactorResetConfirmModal;
