/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { KeyRound, X } from "lucide-react";
import CodeInput from "./CodeInput";
import BackupCodes from "./BackupCodes";
import { regenerateBackupCodes } from "../../../services/twoFactorApi";
import { TWO_FACTOR_ERRORS, formatWait, getTwoFactorError, isCompleteCode, useLockoutCountdown } from "./twoFactorErrors";

const RegenerateCodesModal = ({ visible, onClose, onSuccess }) => {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newCodes, setNewCodes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { isLocked, secondsLeft, lock } = useLockoutCountdown();

  useEffect(() => {
    if (!visible) {
      setPassword("");
      setCode("");
      setNewCodes(null);
      setError("");
      setLoading(false);
    }
  }, [visible]);

  if (!visible) return null;

  const submit = async (ev) => {
    ev.preventDefault();
    if (!password || !isCompleteCode(code) || loading || isLocked) return;
    setLoading(true);
    setError("");
    try {
      const data = await regenerateBackupCodes(password, code);
      setPassword("");
      setCode("");
      setNewCodes(data.backupCodes || []);
      onSuccess && onSuccess();
    } catch (err) {
      const e = getTwoFactorError(err);
      if (e.code === TWO_FACTOR_ERRORS.LOCKED) lock(e.retryAfterSeconds);
      if (e.code === TWO_FACTOR_ERRORS.NOT_ENABLED) {
        onSuccess && onSuccess();
      }
      setCode("");
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const showingCodes = !!newCodes;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md border border-gray-100 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <KeyRound size={16} />
            </div>
            <h3 className="text-sm font-bold text-gray-900">Create New Backup Codes</h3>
          </div>
          {!showingCodes && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="p-5 overflow-y-auto">
          {showingCodes ? (
            <BackupCodes codes={newCodes} onDone={onClose} doneLabel="Done" />
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <p className="text-xs sm:text-sm text-gray-600">
                Your old backup codes will stop working. Enter your password and a code from Google Authenticator.
              </p>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium" role="alert">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="regenerate-password" className="block text-xs font-bold text-gray-700 mb-1.5">
                  Password
                </label>
                <input
                  id="regenerate-password"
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

              <CodeInput
                id="regenerate-code"
                label="6-digit code from Google Authenticator"
                value={code}
                onChange={setCode}
                disabled={loading || isLocked}
                describedBy={isLocked ? "regenerate-locked" : undefined}
              />

              {isLocked && (
                <p id="regenerate-locked" className="text-xs font-semibold text-red-600" role="status">
                  Too many wrong codes. Try again in {formatWait(secondsLeft)}.
                </p>
              )}

              <button
                type="submit"
                disabled={loading || isLocked || !password || !isCompleteCode(code)}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? "Generating..." : "Create new codes"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default RegenerateCodesModal;
