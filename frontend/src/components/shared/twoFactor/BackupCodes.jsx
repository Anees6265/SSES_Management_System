/* eslint-disable react/prop-types */
import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { copyTextToClipboard } from "./twoFactorErrors";

const BackupCodes = ({ codes, onDone, doneLabel = "Continue" }) => {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = (codes || []).join("\n");

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(text);
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    const content =
      "SSISM Student Portal - Two-Factor Backup Codes\n" +
      "Each code can be used once if you cannot use your authenticator app.\n\n" +
      text +
      "\n";
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ssism-portal-backup-codes.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
        Save these backup codes somewhere safe. Each code works <strong>once</strong> if you lose access
        to your phone. You will not see them again.
      </p>

      <ul
        aria-label="Backup codes"
        className="grid grid-cols-2 gap-2 p-3 sm:p-3.5 bg-gray-50 border border-gray-200 rounded-2xl font-mono text-xs sm:text-sm font-bold text-gray-800 text-center"
      >
        {(codes || []).map((c) => (
          <li key={c} className="py-1.5 px-1.5 sm:px-2 bg-white rounded-lg border border-gray-200 select-all whitespace-nowrap">
            {c}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition cursor-pointer"
        >
          {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
          <span>{copied ? "Copied!" : "Copy codes"}</span>
        </button>

        <button
          type="button"
          onClick={handleDownload}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition cursor-pointer"
        >
          <Download size={13} />
          <span>Download .txt</span>
        </button>
      </div>

      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
          className="w-4 h-4 rounded border-gray-300 text-orange-500 focus:ring-orange-500 cursor-pointer"
        />
        <span className="text-xs sm:text-sm font-semibold text-gray-800">
          I saved my backup codes
        </span>
      </label>

      <button
        type="button"
        disabled={!saved}
        onClick={onDone}
        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {doneLabel}
      </button>
    </div>
  );
};

export default BackupCodes;
