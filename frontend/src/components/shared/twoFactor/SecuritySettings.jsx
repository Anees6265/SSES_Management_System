/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  AlertTriangle,
  Fingerprint,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
} from "lucide-react";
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

const formatLastUsed = (value) => {
  if (!value) return "Never used";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Never used";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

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
  const isSuperAdmin =
    String(currentUser?.role || localStorage.getItem("role") || "")
      .toLowerCase()
      .trim() === "superadmin";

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
  const enabled = Boolean(status?.enabled);
  const lowBackupCodes = enabled && status.backupCodesLeft <= 2;

  return (
    <div className={compact ? "space-y-4" : "space-y-4 sm:space-y-5"}>
      {/* Two-Factor Authentication Section */}
      <section className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-start sm:items-center justify-between gap-3 bg-orange-50/20">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <ShieldCheck size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 leading-snug">
                Two-Factor Authentication
              </h3>
              <p className="text-[11px] sm:text-xs text-gray-500 leading-snug mt-0.5">
                Protects your account with a 6-digit Google Authenticator code on login
              </p>
            </div>
          </div>
          {status && (
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 whitespace-nowrap ${
                enabled
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-gray-100 text-gray-600 border-gray-200"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  enabled ? "bg-emerald-500" : "bg-gray-400"
                }`}
              />
              {enabled ? "Active" : "Off"}
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse" role="status">
              <div className="h-16 rounded-xl bg-gray-100 border border-gray-200" />
              <div className="h-16 rounded-xl bg-gray-100 border border-gray-200" />
            </div>
          )}

          {!loading && error && (
            <div
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              role="alert"
            >
              <span className="leading-snug">{error}</span>
              <button
                type="button"
                onClick={loadStatus}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-bold cursor-pointer shrink-0 transition"
              >
                <RefreshCw size={12} />
                <span>Retry</span>
              </button>
            </div>
          )}

          {!loading && status && (
            <>
              <div className={`grid grid-cols-1 ${compact ? "" : "sm:grid-cols-2"} gap-3`}>
                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      enabled
                        ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                        : "bg-amber-50 text-amber-600 border-amber-200"
                    }`}
                  >
                    <Smartphone size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-gray-500">Authenticator App</p>
                    <p className="text-xs sm:text-sm font-bold text-gray-900 mt-0.5 leading-snug">
                      {enabled ? "Connected & Enabled" : "Not configured yet"}
                    </p>
                  </div>
                </div>

                {enabled && (
                  <div
                    className={`p-3.5 rounded-xl border flex items-center gap-3 min-w-0 ${
                      lowBackupCodes
                        ? "bg-amber-50 border-amber-200"
                        : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        lowBackupCodes
                          ? "bg-white text-amber-600 border-amber-200"
                          : "bg-orange-50 text-orange-600 border-orange-200"
                      }`}
                    >
                      {lowBackupCodes ? <AlertTriangle size={16} /> : <KeyRound size={16} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-gray-500">Backup Codes Left</p>
                      <p className="text-xs sm:text-sm font-bold text-gray-900 mt-0.5 leading-snug">
                        {status.backupCodesLeft} remaining
                        {lowBackupCodes && (
                          <span className="ml-1.5 text-[11px] font-semibold text-amber-700">
                            — generate new codes soon
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
                {!enabled ? (
                  <button
                    type="button"
                    onClick={() => setModal("enable")}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer"
                  >
                    <ShieldCheck size={15} />
                    <span>Turn on 2FA</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setModal("regenerate")}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700 transition cursor-pointer"
                    >
                      <KeyRound size={14} />
                      <span>Create new backup codes</span>
                    </button>
                    {isSuperAdmin && currentUserId && (
                      <button
                        type="button"
                        disabled={resettingSelf}
                        onClick={handleResetOwnTwoFactor}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-500 hover:text-white text-xs font-bold text-rose-600 transition disabled:opacity-50 cursor-pointer"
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
      <section className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-orange-50/20">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <Fingerprint size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 leading-snug">
                Passkeys
              </h3>
              <p className="text-[11px] sm:text-xs text-gray-500 leading-snug mt-0.5">
                Sign in faster with Fingerprint, Face ID, or Device PIN
              </p>
            </div>
          </div>

          {webAuthnSupported && (
            <button
              type="button"
              disabled={passkeyBusy}
              onClick={handleAddPasskey}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold shadow-sm transition disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus size={15} />
              <span>{passkeyBusy ? "Working..." : "Add Passkey"}</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {!webAuthnSupported && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs leading-snug">
              Your current browser does not support WebAuthn passkeys.
            </div>
          )}

          {passkeysLoading ? (
            <div className="space-y-2.5 animate-pulse" role="status">
              <div className="h-16 rounded-xl bg-gray-100 border border-gray-200" />
            </div>
          ) : passkeys.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-5 text-center space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-white border border-gray-200 text-gray-400 flex items-center justify-center mx-auto">
                <Fingerprint size={20} />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-gray-700">
                No passkeys registered yet
              </p>
              <p className="text-[11px] text-gray-500">
                Add a passkey on this device to skip typing your password and 2FA code next time.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {passkeys.map((pk) => (
                <li
                  key={pk.id}
                  className="p-3.5 rounded-xl border border-gray-200 bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white border border-gray-200 text-orange-600 flex items-center justify-center shrink-0">
                      <Fingerprint size={17} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-gray-900 break-words">
                          {pk.deviceName || pk.platform}
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-white text-gray-600 border border-gray-200 shrink-0">
                          {pk.platform}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                        Last used: {formatLastUsed(pk.lastUsedAt)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={passkeyBusy}
                    onClick={() => handleRevokePasskey(pk.id)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-500 hover:text-white text-rose-600 text-xs font-bold transition disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Trash2 size={13} />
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
