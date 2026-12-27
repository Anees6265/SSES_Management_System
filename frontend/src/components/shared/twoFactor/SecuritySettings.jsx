/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Fingerprint, KeyRound, ShieldCheck, ShieldOff, Trash2, Plus } from "lucide-react";
import { adminResetUserTwoFactor, getTwoFactorStatus } from "../../../services/twoFactorApi";
import { triggerTwoFactorResetLogout } from "../../../utils/twoFactorResetEvent";
import TwoFactorResetConfirmModal from "./TwoFactorResetConfirmModal";
import {
  getUserPasskeys,
  markLocalWebPasskey,
  registerWebPasskey,
  revokeUserPasskey,
  supportsWebPasskey,
} from "../../../services/passkeyApi";
import { getTwoFactorError } from "./twoFactorErrors";
import EnableTwoFactorModal from "./EnableTwoFactorModal";
import RegenerateCodesModal from "./RegenerateCodesModal";
import AddPasskeyModal from "./AddPasskeyModal";

const SecuritySettings = ({ compact = false }) => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);

  const [passkeys, setPasskeys] = useState([]);
  const [passkeysLoading, setPasskeysLoading] = useState(true);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [resettingSelf, setResettingSelf] = useState(false);
  const [confirmSelfResetOpen, setConfirmSelfResetOpen] = useState(false);
  const [addPasskeyRequires2FA, setAddPasskeyRequires2FA] = useState(true);
  const webAuthnSupported = supportsWebPasskey();

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();
  const currentUserId = currentUser?.id || currentUser?._id;
  const isSuperAdmin = String(currentUser?.role || localStorage.getItem("role") || "").toLowerCase().trim() === "superadmin";

  const handleResetOwnTwoFactor = () => {
    if (!currentUserId || resettingSelf) return;
    setConfirmSelfResetOpen(true);
  };

  const confirmResetOwnTwoFactor = async () => {
    if (!currentUserId || resettingSelf) return;
    setResettingSelf(true);
    try {
      await adminResetUserTwoFactor(currentUserId);
      setConfirmSelfResetOpen(false);
      triggerTwoFactorResetLogout(
        "Your two-factor authentication has been reset. You have been logged out. Please log in again to set up 2FA.",
        true
      );
    } catch (err) {
      toast.error(getTwoFactorError(err).message);
      setResettingSelf(false);
    }
  };

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getTwoFactorStatus();
      setStatus({ enabled: !!data.enabled, backupCodesLeft: Number(data.backupCodesLeft) || 0 });
    } catch (err) {
      setError(getTwoFactorError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPasskeys = useCallback(async () => {
    setPasskeysLoading(true);
    try {
      const list = await getUserPasskeys();
      setPasskeys(list);
      const hasWeb = list.some((p) => p.platform === "web");
      if (!hasWeb) markLocalWebPasskey(false);
    } catch {
      setPasskeys([]);
    } finally {
      setPasskeysLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
    loadPasskeys();
  }, [loadStatus, loadPasskeys]);

  const handleAddPasskey = async () => {
    setPasskeyBusy(true);
    try {
      await registerWebPasskey();
      toast.success("Passkey registered on this browser!");
      await loadPasskeys();
    } catch (err) {
      if (err?.response?.data?.error === "REAUTH_REQUIRED") {
        setAddPasskeyRequires2FA(err.response.data.requiresTwoFactor !== false);
        setModal("addPasskey");
      } else if (err?.name === "InvalidStateError") {
        toast.info("This device already has a passkey for your account.");
      } else if (err?.name === "NotAllowedError") {
        toast.warn("Passkey prompt was cancelled or timed out.");
      } else {
        toast.error(err?.response?.data?.message || "Passkey registration failed or was cancelled.");
      }
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleRevokePasskey = async (id) => {
    setPasskeyBusy(true);
    try {
      await revokeUserPasskey(id);
      toast.success("Passkey revoked.");
      await loadPasskeys();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not revoke passkey.");
    } finally {
      setPasskeyBusy(false);
    }
  };

  const closeModal = () => setModal(null);
  const enabled = status && status.enabled;

  return (
    <div className={compact ? "space-y-4" : "space-y-4 sm:space-y-5"}>
      {/* Two-Factor Authentication Section */}
      <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-orange-50/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                Two-Factor Authentication (Google Authenticator)
              </h3>
              <p className="text-[11px] text-gray-400 truncate">
                Protects your account with a 6-digit verification code on login
              </p>
            </div>
          </div>
          {status && (
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                enabled
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-gray-100 text-gray-600 border-gray-200"
              }`}
            >
              {enabled ? "On" : "Off"}
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {loading && (
            <p className="text-xs text-gray-500" role="status">
              Loading security status...
            </p>
          )}

          {!loading && error && (
            <div
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2"
              role="alert"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={loadStatus}
                className="px-2.5 py-1 rounded-lg border border-red-300 bg-white hover:bg-red-50 text-xs font-bold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {!loading && status && (
            <>
              {enabled && (
                <p className="text-xs sm:text-sm text-gray-700">
                  Backup codes left: <strong>{status.backupCodesLeft}</strong>
                  {status.backupCodesLeft <= 2 && (
                    <span className="text-red-600 font-semibold"> — create new codes soon.</span>
                  )}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {!enabled ? (
                  <button
                    type="button"
                    onClick={() => setModal("enable")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <ShieldCheck size={14} />
                    <span>Turn on 2FA</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setModal("regenerate")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700 transition cursor-pointer"
                    >
                      <KeyRound size={14} />
                      <span>Create new backup codes</span>
                    </button>
                    {isSuperAdmin && currentUserId && (
                      <button
                        type="button"
                        disabled={resettingSelf}
                        onClick={handleResetOwnTwoFactor}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-500 hover:text-white text-xs font-bold text-rose-600 transition disabled:opacity-50 cursor-pointer"
                      >
                        <ShieldOff size={14} />
                        <span>{resettingSelf ? "Resetting..." : "Reset my 2FA"}</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Passkeys Section */}
      <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-orange-50/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Fingerprint size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                Passkeys (Fingerprint / Face ID / Device PIN)
              </h3>
              <p className="text-[11px] text-gray-400 truncate">
                Sign in directly without typing password or authenticator code
              </p>
            </div>
          </div>

          {webAuthnSupported && (
            <button
              type="button"
              disabled={passkeyBusy}
              onClick={handleAddPasskey}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold shadow-xs transition disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Plus size={14} />
              <span>{passkeyBusy ? "Working..." : "Add Passkey"}</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5">
          {!webAuthnSupported && (
            <p className="text-xs text-gray-500 mb-2">
              Your current browser does not support WebAuthn passkeys.
            </p>
          )}

          {passkeysLoading ? (
            <p className="text-xs text-gray-400">Loading passkeys...</p>
          ) : passkeys.length === 0 ? (
            <p className="text-xs text-gray-400">No passkeys registered yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {passkeys.map((pk) => (
                <li
                  key={pk.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-gray-800 truncate">
                        {pk.deviceName || pk.platform}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 border border-gray-200">
                        {pk.platform}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Last used: {pk.lastUsedAt ? new Date(pk.lastUsedAt).toLocaleString() : "Never"}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={passkeyBusy}
                    onClick={() => handleRevokePasskey(pk.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-500 hover:text-white text-rose-600 text-xs font-bold transition disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Trash2 size={12} />
                    <span>Revoke</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <EnableTwoFactorModal visible={modal === "enable"} onClose={closeModal} onEnabled={loadStatus} />
      <RegenerateCodesModal visible={modal === "regenerate"} onClose={closeModal} onSuccess={loadStatus} />
      <AddPasskeyModal
        visible={modal === "addPasskey"}
        requiresTwoFactor={addPasskeyRequires2FA}
        onClose={closeModal}
        onSuccess={async () => {
          closeModal();
          toast.success("Passkey registered on this browser!");
          await loadPasskeys();
        }}
      />
      <TwoFactorResetConfirmModal
        isOpen={confirmSelfResetOpen}
        title="Reset my 2FA"
        message="Reset your own two-factor authentication? You will be logged out immediately from all devices and all passkeys will be revoked. You must set up 2FA again when you log in."
        confirmText="Reset my 2FA"
        loading={resettingSelf}
        onConfirm={confirmResetOwnTwoFactor}
        onCancel={() => !resettingSelf && setConfirmSelfResetOpen(false)}
      />
    </div>
  );
};

export default SecuritySettings;
