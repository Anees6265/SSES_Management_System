import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch } from "react-redux";
import { ShieldOff } from "lucide-react";
import { logout } from "../../../redux/auth/authSlice";
import { clearAuthStoragePreservingTheme } from "../../../utils/studentTheme";
import { markLocalWebPasskey } from "../../../services/passkeyApi";
import { TWO_FACTOR_RESET_EVENT } from "../../../utils/twoFactorResetEvent";

const SYNC_CHANNEL = "sses_session_sync";
const SYNC_STORAGE_KEY = "sses_session_sync_event";

const TwoFactorResetModal = () => {
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState({ message: "", isSelf: false });

  useEffect(() => {
    const isOnAuthPage = () => {
      const p = window.location.pathname || "";
      return p === "/login" || p === "/forget-password" || p.startsWith("/reset-password");
    };

    const showAndLogout = (detail = {}) => {
      // Immediately clear credentials & passkey flag so the user is logged out right away
      try {
        dispatch(logout());
      } catch {
        // ignore
      }
      clearAuthStoragePreservingTheme();
      markLocalWebPasskey(false);

      try {
        localStorage.removeItem(SYNC_STORAGE_KEY);
      } catch {
        // ignore
      }

      // Never show the "2FA reset, log in again" popup on the login / auth pages
      if (isOnAuthPage() || detail.isSelf) {
        setOpen(false);
        if (!isOnAuthPage()) {
          window.location.href = "/login";
        }
        return;
      }

      setInfo({
        isSelf: false,
        message:
          detail.message ||
          "Your two-factor authentication has been reset. You have been logged out. Please log in again to set up 2FA.",
      });
      setOpen(true);
    };

    const handleCustomEvent = (ev) => showAndLogout(ev.detail || {});

    const handleSyncMsg = (msg) => {
      if (msg?.type === "TWO_FACTOR_RESET") {
        showAndLogout(msg);
      }
    };

    let channel = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(SYNC_CHANNEL);
        channel.onmessage = (ev) => handleSyncMsg(ev.data);
      }
    } catch {
      // ignore
    }

    const handleStorage = (ev) => {
      if (ev.key === SYNC_STORAGE_KEY && ev.newValue) {
        try {
          handleSyncMsg(JSON.parse(ev.newValue));
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener(TWO_FACTOR_RESET_EVENT, handleCustomEvent);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener(TWO_FACTOR_RESET_EVENT, handleCustomEvent);
      window.removeEventListener("storage", handleStorage);
      if (channel) {
        try {
          channel.close();
        } catch {
          // ignore
        }
      }
    };
  }, [dispatch]);

  if (!open) return null;

  const handleGoToLogin = () => {
    setOpen(false);
    window.location.href = "/login";
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10001] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tfa-reset-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-gray-100 p-6 space-y-5 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
          <ShieldOff size={28} />
        </div>
        <div className="space-y-1.5">
          <h2 id="tfa-reset-modal-title" className="text-lg font-bold text-gray-900">
            {info.isSelf ? "Your 2FA has been reset" : "Two-Factor Authentication Reset"}
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">{info.message}</p>
        </div>
        <button
          type="button"
          onClick={handleGoToLogin}
          className="w-full py-2.5 px-4 rounded-xl bg-[#E67E22] hover:bg-[#D35400] text-white text-sm font-bold shadow-xs transition cursor-pointer"
        >
          Log in again
        </button>
      </div>
    </div>,
    document.body
  );
};

export default TwoFactorResetModal;
