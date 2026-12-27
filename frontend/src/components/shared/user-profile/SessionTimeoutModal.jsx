/* eslint-disable react/prop-types */
import { Fingerprint, Clock, AlertCircle } from "lucide-react";
import { createPortal } from "react-dom";

const SessionTimeoutModal = ({
  isOpen,
  isExpired = false,
  hasPasskey = false,
  isExtending = false,
  errorMessage = "",
  onContinueWithPasskey,
  onBackToWork,
  onContinueSession,
  onLogout,
}) => {
  if (!isOpen) return null;

  const title = isExpired ? "Your session has ended" : "Your session is about to end";

  const description = isExpired
    ? hasPasskey
      ? "Use your passkey to continue right where you left off without losing your work, or log in again."
      : "Your session has ended. Please log in again to continue."
    : hasPasskey
      ? "Your session will end in less than 2 minutes. Continue with your passkey to stay signed in, or go back to save your work."
      : "You will be signed out in less than 2 minutes. Please save your work.";

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-gray-100 p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-3">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
              isExpired ? "bg-red-50 text-red-600" : "bg-orange-50 text-orange-500"
            }`}
          >
            {isExpired ? <AlertCircle size={28} /> : <Clock size={28} />}
          </div>
          <div className="space-y-1.5">
            <h2 id="session-timeout-title" className="text-lg font-bold text-gray-900">
              {title}
            </h2>
            <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
          </div>
        </div>

        {errorMessage && (
          <div
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium text-center"
            role="alert"
          >
            {errorMessage}
          </div>
        )}

        <div className="space-y-2.5">
          {hasPasskey && (
            <button
              type="button"
              disabled={isExtending}
              onClick={onContinueWithPasskey}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#E67E22] hover:bg-[#D35400] text-white text-sm font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
            >
              <Fingerprint size={17} />
              <span>{isExtending ? "Verifying..." : "Continue with passkey"}</span>
            </button>
          )}

          {!isExpired && !hasPasskey && (
            <button
              type="button"
              disabled={isExtending}
              onClick={onContinueSession}
              className="w-full py-2.5 px-4 rounded-xl bg-[#E67E22] hover:bg-[#D35400] text-white text-sm font-bold shadow-xs transition disabled:opacity-60 cursor-pointer"
            >
              {isExtending ? "Extending..." : "Continue Session"}
            </button>
          )}

          {isExpired ? (
            <button
              type="button"
              disabled={isExtending}
              onClick={onLogout}
              className="w-full py-2.5 px-4 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
            >
              Log in again
            </button>
          ) : (
            <button
              type="button"
              disabled={isExtending}
              onClick={onBackToWork}
              className="w-full py-2.5 px-4 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
            >
              Back to my work
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SessionTimeoutModal;
