/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, KeyRound, ShieldCheck } from "lucide-react";
import AuthenticatorSetup from "./AuthenticatorSetup";
import BackupCodes from "./BackupCodes";
import { enableLoginTwoFactor, startLoginTwoFactorSetup } from "../../../services/twoFactorApi";
import {
  TWO_FACTOR_ERRORS,
  formatWait,
  getTwoFactorError,
  isTempTokenError,
  useLockoutCountdown,
} from "./twoFactorErrors";

const ACTION = { LOGIN: "login", CLOSE: "close", RELOAD: "reload", FINISH: "finish" };

const getIssue = (e, retryAction) => {
  if (isTempTokenError(e.code)) {
    return {
      title: "Your session expired",
      message: "Setup took too long. Please enter your email and password again.",
      action: ACTION.LOGIN,
    };
  }
  switch (e.code) {
    case TWO_FACTOR_ERRORS.ALREADY_ENABLED:
      return {
        title: "Already set up",
        message: "Two-factor authentication is already on for this account. Please log in again.",
        action: ACTION.LOGIN,
      };
    case TWO_FACTOR_ERRORS.WRONG_CODE:
      return {
        title: "Incorrect code",
        message:
          "Enter the newest code shown in the app. If it still fails, set your phone's date and time to automatic.",
        action: ACTION.CLOSE,
      };
    case TWO_FACTOR_ERRORS.LOCKED:
      return { title: "Too many wrong codes", message: "Please wait before you try again.", action: ACTION.CLOSE };
    case "NETWORK":
      return { title: "Connection problem", message: e.message, action: retryAction };
    default:
      return { title: "Something went wrong", message: e.message, action: retryAction };
  }
};

const TwoFactorSetupStep = ({ setupToken, onBack, onAuthenticated }) => {
  const [setup, setSetup] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [issue, setIssue] = useState(null);
  const { isLocked, secondsLeft, lock } = useLockoutCountdown();
  const mounted = useRef(true);
  const requestedTokenRef = useRef(null);
  const setupRequestIdRef = useRef(0);

  const showIssue = useCallback(
    (err, retryAction) => {
      const e = getTwoFactorError(err);
      if (e.code === TWO_FACTOR_ERRORS.LOCKED) lock(e.retryAfterSeconds);
      setIssue(getIssue(e, retryAction));
      setLoading(false);
    },
    [lock]
  );

  const loadSetup = useCallback(async () => {
    const requestId = ++setupRequestIdRef.current;
    setLoading(true);
    setIssue(null);
    try {
      const data = await startLoginTwoFactorSetup(setupToken);
      if (!mounted.current || requestId !== setupRequestIdRef.current) return;
      setSetup({ qr: data.qr, manualKey: data.manualKey });
      setLoading(false);
    } catch (err) {
      if (mounted.current && requestId === setupRequestIdRef.current) {
        showIssue(err, ACTION.RELOAD);
      }
    }
  }, [setupToken, showIssue]);

  useEffect(() => {
    mounted.current = true;
    if (requestedTokenRef.current !== setupToken) {
      requestedTokenRef.current = setupToken;
      loadSetup();
    }
    return () => {
      mounted.current = false;
    };
  }, [setupToken, loadSetup]);

  const submitCode = async (code) => {
    setLoading(true);
    try {
      const data = await enableLoginTwoFactor(setupToken, code);
      if (!mounted.current) return;
      setResult(data);
      setSetup(null);
      setLoading(false);
    } catch (err) {
      if (mounted.current) showIssue(err, ACTION.CLOSE);
    }
  };

  const finish = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onAuthenticated(result.login);
    } catch {
      if (!mounted.current) return;
      setIssue({
        title: "Could not open your account",
        message: "Two-factor authentication is on, but loading your account failed. Please try again.",
        action: ACTION.FINISH,
      });
      setLoading(false);
    }
  };

  const handleIssueAction = () => {
    if (issue.action === ACTION.LOGIN) onBack();
    else if (issue.action === ACTION.RELOAD) loadSetup();
    else if (issue.action === ACTION.FINISH) finish();
    else setIssue(null);
  };

  const waiting = isLocked && issue && issue.action === ACTION.CLOSE;
  const canGoBack = !result && !(issue && issue.action === ACTION.LOGIN);

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md border border-gray-100 p-5 sm:p-7 my-auto max-h-[92vh] overflow-y-auto space-y-4">
        {issue ? (
          <div className="text-center space-y-4" role="alert">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-gray-900">{issue.title}</h2>
              <p className="text-xs sm:text-sm text-gray-600">{issue.message}</p>
            </div>
            <button
              type="button"
              onClick={handleIssueAction}
              disabled={loading || waiting}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? "Please wait..."
                : waiting
                ? `Try again in ${formatWait(secondsLeft)}`
                : issue.action === ACTION.LOGIN
                ? "Log in again"
                : "Try again"}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
                {result ? <KeyRound size={24} /> : <ShieldCheck size={24} />}
              </div>
              <h2 className="text-lg font-bold text-gray-900">
                {result ? "Save your backup codes" : "Set up two-factor authentication"}
              </h2>
              {!result && (
                <p className="text-xs sm:text-sm text-gray-500">
                  This is required to keep your account safe. It takes about a minute.
                </p>
              )}
            </div>

            <ol className="flex items-center justify-center gap-3 text-xs font-bold py-1">
              <li className={`flex items-center gap-1.5 ${result ? "text-emerald-600" : "text-orange-600"}`}>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${
                    result ? "bg-emerald-100 text-emerald-700" : "bg-orange-500 text-white"
                  }`}
                >
                  {result ? <Check size={12} /> : "1"}
                </span>
                <span>Scan and verify</span>
              </li>
              <span className="text-gray-300">—</span>
              <li className={`flex items-center gap-1.5 ${result ? "text-orange-600" : "text-gray-400"}`}>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${
                    result ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-500"
                  }`}
                >
                  2
                </span>
                <span>Save codes</span>
              </li>
            </ol>

            {!result && !setup && (
              <div className="py-10 text-center space-y-2" role="status">
                <div className="w-7 h-7 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-gray-500">Loading QR code...</p>
              </div>
            )}

            {setup && (
              <AuthenticatorSetup
                idPrefix="login-setup"
                setup={setup}
                onSubmit={submitCode}
                loading={loading}
                isLocked={isLocked}
                secondsLeft={secondsLeft}
              />
            )}

            {result && (
              <BackupCodes codes={result.backupCodes || []} onDone={finish} doneLabel="Continue to dashboard" />
            )}
          </div>
        )}

        {canGoBack && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => onBack()}
              disabled={loading}
              className="text-xs font-semibold text-gray-500 hover:text-orange-600 transition cursor-pointer"
            >
              Back to login
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default TwoFactorSetupStep;
