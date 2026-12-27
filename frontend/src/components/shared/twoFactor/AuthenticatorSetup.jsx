/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { Check, Copy, ChevronDown } from "lucide-react";
import CodeInput from "./CodeInput";
import { copyTextToClipboard, formatWait, isCompleteCode } from "./twoFactorErrors";

const AuthenticatorSetup = ({ idPrefix, setup, onSubmit, loading, isLocked, secondsLeft }) => {
  const [code, setCode] = useState("");
  const [keyCopied, setKeyCopied] = useState(false);
  const codeRef = useRef(null);
  const lockedId = `${idPrefix}-locked`;

  useEffect(() => {
    if (codeRef.current) codeRef.current.focus();
  }, []);

  const handleSubmit = (ev) => {
    ev.preventDefault();
    if (!isCompleteCode(code) || loading || isLocked) return;
    const submitted = code;
    setCode("");
    onSubmit(submitted);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-gray-700 leading-relaxed">
        <li>
          Install <strong>Google Authenticator</strong> on your phone and open it.
        </li>
        <li>
          Tap <strong>+</strong>, then <strong>Scan a QR code</strong>.
        </li>
      </ol>

      <div className="flex justify-center p-4 bg-white border border-gray-200 rounded-2xl shadow-2xs">
        <img
          src={setup.qr}
          alt="QR code to add this account to Google Authenticator"
          className="w-44 h-44 sm:w-48 sm:h-48 object-contain"
        />
      </div>

      <details className="group rounded-xl border border-gray-200 bg-gray-50/80 p-3 text-xs">
        <summary className="cursor-pointer font-semibold text-orange-600 hover:text-orange-700 flex items-center justify-between list-none">
          <span>Can&apos;t scan the QR code?</span>
          <ChevronDown size={14} className="transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2.5 space-y-2">
          <p className="text-gray-600">
            In the app, choose &ldquo;Enter a setup key&rdquo; and type this key:
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <code className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg font-mono text-xs font-bold text-gray-900 select-all break-all">
              {setup.manualKey}
            </code>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextToClipboard(setup.manualKey);
                setKeyCopied(ok);
                if (ok) setTimeout(() => setKeyCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 transition cursor-pointer"
            >
              {keyCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
              <span>{keyCopied ? "Copied" : "Copy key"}</span>
            </button>
          </div>
        </div>
      </details>

      <CodeInput
        id={`${idPrefix}-code`}
        ref={codeRef}
        label="Enter the 6-digit code from the app"
        value={code}
        onChange={setCode}
        disabled={loading || isLocked}
        describedBy={isLocked ? lockedId : undefined}
      />

      {isLocked && (
        <p id={lockedId} className="text-xs font-semibold text-red-600" role="status">
          Too many wrong codes. Try again in {formatWait(secondsLeft)}.
        </p>
      )}

      <button
        type="submit"
        disabled={loading || isLocked || !isCompleteCode(code)}
        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {loading ? "Verifying..." : "Verify and turn on"}
      </button>
    </form>
  );
};

export default AuthenticatorSetup;
