/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import CodeInput from "./CodeInput";
import { loginWithTwoFactor } from "../../../services/twoFactorApi";
import {
  TWO_FACTOR_ERRORS,
  formatWait,
  getTwoFactorError,
  isCompleteCode,
  isTempTokenError,
  useLockoutCountdown,
} from "./twoFactorErrors";

const TwoFactorLoginStep = ({ tempToken, onBack, onAuthenticated }) => {
  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { isLocked, secondsLeft, lock } = useLockoutCountdown();
  const codeRef = useRef(null);
  const backupRef = useRef(null);

  useEffect(() => {
    const el = useBackup ? backupRef.current : codeRef.current;
    if (el) el.focus();
  }, [useBackup]);

  const cleanedBackup = backupCode.trim();
  const canSubmit = useBackup ? cleanedBackup.length > 0 : isCompleteCode(code);

  const submit = async (ev) => {
    ev.preventDefault();
    if (!canSubmit || loading || isLocked) return;
    setLoading(true);
    setError("");

    let data;
    try {
      data = await loginWithTwoFactor(tempToken, useBackup ? { backupCode: cleanedBackup } : { code });
    } catch (err) {
      const e = getTwoFactorError(err);
      setLoading(false);
      if (isTempTokenError(e.code)) {
        onBack("Your login session expired. Please enter your email and password again.");
        return;
      }
      if (e.code === TWO_FACTOR_ERRORS.LOCKED) lock(e.retryAfterSeconds);
      setCode("");
      setBackupCode("");
      setError(e.message);
      return;
    }

    try {
      await onAuthenticated(data);
    } catch {
      setLoading(false);
      setError("Logged in, but loading your account failed. Please try again.");
    }
  };

  const toggleMode = () => {
    setUseBackup((v) => !v);
    setError("");
    setCode("");
    setBackupCode("");
  };

  return (
    <div className="space-y-3.5 text-left">
      <div className="text-center space-y-1">
        <h3 className="text-base sm:text-lg font-bold text-slate-800">Two-Factor Authentication</h3>
        <p className="text-xs text-slate-500">
          {useBackup
            ? "Enter one of your backup codes."
            : "Enter the 6-digit code from Google Authenticator on your phone."}
        </p>
      </div>

      {error && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium text-center" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={submit} noValidate className="space-y-3.5">
        {useBackup ? (
          <div className="space-y-1.5">
            <label htmlFor="login-backup-code" className="block text-xs font-bold text-gray-700">
              Backup code
            </label>
            <input
              ref={backupRef}
              id="login-backup-code"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-base font-mono text-gray-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              value={backupCode}
              maxLength={30}
              placeholder="XXXXX-XXXXX"
              onChange={(e) => setBackupCode(e.target.value)}
              disabled={loading || isLocked}
              aria-describedby={isLocked ? "login-2fa-locked" : undefined}
            />
          </div>
        ) : (
          <CodeInput
            id="login-2fa-code"
            ref={codeRef}
            label="6-digit code"
            value={code}
            onChange={setCode}
            disabled={loading || isLocked}
            describedBy={isLocked ? "login-2fa-locked" : undefined}
          />
        )}

        {isLocked && (
          <p id="login-2fa-locked" className="text-xs font-semibold text-red-600" role="status">
            Too many wrong codes. Try again in {formatWait(secondsLeft)}.
          </p>
        )}

        <button
          type="submit"
          disabled={loading || isLocked || !canSubmit}
          className="w-full bg-[#E67E22] hover:bg-[#D35400] text-white font-semibold py-2.5 px-4 rounded-lg shadow-sm transition duration-200 text-sm disabled:opacity-60 cursor-pointer"
        >
          {loading ? "Verifying..." : "Verify"}
        </button>
      </form>

      <div className="flex items-center justify-between pt-1 text-xs font-medium">
        <button
          type="button"
          onClick={toggleMode}
          disabled={loading}
          className="text-[#E67E22] hover:text-[#D35400] transition cursor-pointer"
        >
          {useBackup ? "Use authenticator code" : "Use backup code"}
        </button>
        <button
          type="button"
          onClick={() => onBack()}
          disabled={loading}
          className="text-[#E67E22] hover:text-[#D35400] transition cursor-pointer"
        >
          Back to login
        </button>
      </div>
    </div>
  );
};

export default TwoFactorLoginStep;
