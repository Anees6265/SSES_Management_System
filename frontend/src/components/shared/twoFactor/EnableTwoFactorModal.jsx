/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck, X } from "lucide-react";
import AuthenticatorSetup from "./AuthenticatorSetup";
import BackupCodes from "./BackupCodes";
import { enableTwoFactor, setupTwoFactor } from "../../../services/twoFactorApi";
import { TWO_FACTOR_ERRORS, getTwoFactorError, useLockoutCountdown } from "./twoFactorErrors";

const STEP = { PASSWORD: "password", SCAN: "scan", CODES: "codes" };

const EnableTwoFactorModal = ({ visible, onClose, onEnabled }) => {
  const [step, setStep] = useState(STEP.PASSWORD);
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState(null);
  const [backupCodes, setBackupCodes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { isLocked, secondsLeft, lock } = useLockoutCountdown();

  useEffect(() => {
    if (!visible) {
      setStep(STEP.PASSWORD);
      setPassword("");
      setSetup(null);
      setBackupCodes([]);
      setError("");
      setLoading(false);
    }
  }, [visible]);

  if (!visible) return null;

  const handleError = (err) => {
    const e = getTwoFactorError(err);
    if (e.code === TWO_FACTOR_ERRORS.LOCKED) lock(e.retryAfterSeconds);
    if (e.code === TWO_FACTOR_ERRORS.ALREADY_ENABLED) {
      onEnabled && onEnabled();
      onClose();
      return;
    }
    setError(e.message);
  };

  const submitPassword = async (ev) => {
    ev.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError("");
    try {
      const data = await setupTwoFactor(password);
      setSetup({ qr: data.qr, manualKey: data.manualKey });
      setPassword("");
      setStep(STEP.SCAN);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  const submitCode = async (code) => {
    setLoading(true);
    setError("");
    try {
      const data = await enableTwoFactor(code);
      setBackupCodes(data.backupCodes || []);
      setSetup(null);
      setStep(STEP.CODES);
      onEnabled && onEnabled();
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  const onCodesStep = step === STEP.CODES;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md border border-gray-100 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <ShieldCheck size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Turn on Two-Factor Auth</h3>
              <p className="text-[11px] text-gray-400">
                Step {step === STEP.PASSWORD ? 1 : step === STEP.SCAN ? 2 : 3} of 3
              </p>
            </div>
          </div>
          {!onCodesStep && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-400 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium" role="alert">
              {error}
            </div>
          )}

          {step === STEP.PASSWORD && (
            <form onSubmit={submitPassword} className="space-y-4">
              <div>
                <label htmlFor="enable-2fa-password" className="block text-xs font-bold text-gray-700 mb-1.5">
                  Confirm your password
                </label>
                <input
                  id="enable-2fa-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  autoFocus
                  placeholder="Enter your current password"
                  className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !password}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Checking..." : "Continue"}
              </button>
            </form>
          )}

          {step === STEP.SCAN && setup && (
            <AuthenticatorSetup
              idPrefix="enable-2fa"
              setup={setup}
              onSubmit={submitCode}
              loading={loading}
              isLocked={isLocked}
              secondsLeft={secondsLeft}
            />
          )}

          {onCodesStep && <BackupCodes codes={backupCodes} onDone={onClose} doneLabel="Finish" />}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default EnableTwoFactorModal;
