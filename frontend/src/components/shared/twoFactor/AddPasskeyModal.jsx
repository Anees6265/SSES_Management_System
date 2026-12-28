/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Fingerprint, X } from "lucide-react";
import CodeInput from "./CodeInput";
import { registerWebPasskey } from "../../../services/passkeyApi";
import {
  TWO_FACTOR_ERRORS,
  formatWait,
  getTwoFactorError,
  isCompleteCode,
  useLockoutCountdown,
} from "./twoFactorErrors";

const AddPasskeyModal = ({ visible, requiresTwoFactor = true, onClose, onSuccess }) => {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { isLocked, secondsLeft, lock } = useLockoutCountdown();

  useEffect(() => {
    if (!visible) {
      setPassword("");
      setCode("");
      setError("");
      setLoading(false);
    }
  }, [visible]);

  if (!visible) return null;

  const canSubmit = password.length > 0 && (!requiresTwoFactor || isCompleteCode(code));

  const submit = async (ev) => {
    ev.preventDefault();
    if (!canSubmit || loading || isLocked) return;
    setLoading(true);
    setError("");
    try {
      await registerWebPasskey(undefined, undefined, {
        password,
        ...(requiresTwoFactor ? { code } : {}),
      });
      setPassword("");
      setCode("");
      onSuccess && onSuccess();
    } catch (err) {
      if (err?.name === "InvalidStateError") {
        setError("This device already has a passkey for your account.");
      } else if (err?.name === "NotAllowedError") {
        setError("Passkey prompt was cancelled or timed out.");
      } else {
        const e = getTwoFactorError(err);
        if (e.code === TWO_FACTOR_ERRORS.LOCKED) lock(e.retryAfterSeconds);
        setCode("");
        setError(e.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md border border-gray-100 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <Fingerprint size={16} />
            </div>
            <h3 className="text-sm font-bold text-gray-900">Add a passkey</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          <form onSubmit={submit} className="space-y-4">
            <p className="text-xs sm:text-sm text-gray-600">
              {requiresTwoFactor
                ? "Confirm your password and a 6-digit code from Google Authenticator to add a passkey on this device."
                : "Confirm your password to add a passkey on this device."}
            </p>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium" role="alert">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="add-passkey-password" className="block text-xs font-bold text-gray-700 mb-1.5">
                Password
              </label>
              <input
                id="add-passkey-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                autoFocus
                placeholder="Enter your password"
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            {requiresTwoFactor && (
              <CodeInput
                id="add-passkey-code"
                label="6-digit code from Google Authenticator"
                value={code}
                onChange={setCode}
                disabled={loading || isLocked}
                describedBy={isLocked ? "add-passkey-locked" : undefined}
              />
            )}

            {isLocked && (
              <p id="add-passkey-locked" className="text-xs font-semibold text-red-600" role="status">
                Too many wrong codes. Try again in {formatWait(secondsLeft)}.
              </p>
            )}

            <button
              type="submit"
              disabled={loading || isLocked || !canSubmit}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? "Verifying..." : "Continue"}
            </button>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default AddPasskeyModal;
