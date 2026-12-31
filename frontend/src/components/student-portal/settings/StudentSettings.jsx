import {
  Check,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sun,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  STUDENT_ACCENT_THEMES,
  useStudentTheme,
} from "../../../utils/studentTheme";
import SecuritySettings from "../../shared/twoFactor/SecuritySettings";

const DISPLAY_MODES = [
  {
    id: "light",
    label: "Light",
    description: "Bright daytime view",
    icon: Sun,
    iconBg: "bg-amber-50 text-amber-600 border-amber-100",
  },
  {
    id: "dark",
    label: "Dark",
    description: "Low-glare night view",
    icon: Moon,
    iconBg: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    id: "system",
    label: "System",
    description: "Matches device theme",
    icon: Monitor,
    iconBg: "bg-orange-50 text-orange-600 border-orange-100",
  },
];

const SHORT_ACCENT_LABELS = {
  orange: "Orange",
  blue: "Blue",
  green: "Green",
  purple: "Purple",
  rose: "Rose",
  indigo: "Indigo",
};

// Symmetrical 6-item palette (3x2 mobile/tablet, 6x1 desktop)
const DISPLAY_ACCENTS = STUDENT_ACCENT_THEMES.filter((t) => t.id !== "teal");

export default function StudentSettings() {
  const {
    preference,
    systemScheme,
    resolvedTheme,
    accentTheme,
    setThemePreference,
    setAccentTheme,
    resetAppearance,
  } = useStudentTheme();

  const isDefault = preference === "light" && accentTheme === "orange";

  const handleModeChange = (modeId) => {
    setThemePreference(modeId);
    const label = DISPLAY_MODES.find((m) => m.id === modeId)?.label || modeId;
    toast.success(`${label} theme applied`, { autoClose: 1500 });
  };

  const handleAccentChange = (accentId) => {
    setAccentTheme(accentId);
    const label = SHORT_ACCENT_LABELS[accentId] || accentId;
    toast.success(`${label} accent applied`, { autoClose: 1500 });
  };

  const handleReset = () => {
    resetAppearance();
    toast.info("Theme reset to default", { autoClose: 1500 });
  };

  return (
    <div className="max-w-[1600px] mx-auto w-full space-y-3.5 sm:space-y-4 pb-4 sm:pb-6">
      {/* ── Compact Header Card ── */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
        <div
          className="h-1 sm:h-1.5 w-full"
          style={{
            background:
              "linear-gradient(90deg, var(--primary-darker) 0%, var(--primary) 55%, var(--primary-dark) 100%)",
          }}
        />
        <div className="p-3.5 sm:p-5 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-gray-900 tracking-tight truncate">
              Settings
            </h1>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={isDefault}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-gray-700 transition cursor-pointer shrink-0 active:scale-[0.98] whitespace-nowrap"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* ── Section 1: Appearance Mode ── */}
      <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-3.5 sm:px-5 py-3 border-b border-gray-100 flex items-center justify-between gap-2 bg-gray-50/60">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Sun size={15} />
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
              Appearance
            </h2>
          </div>

          <span className="text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 capitalize shrink-0">
            {resolvedTheme}
          </span>
        </div>

        <div className="p-3 sm:p-4 lg:p-5 grid grid-cols-3 gap-2 sm:gap-3">
          {DISPLAY_MODES.map((mode) => {
            const Icon = mode.icon;
            const isSelected = preference === mode.id;

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleModeChange(mode.id)}
                className={`p-3 sm:p-4 rounded-2xl border transition-all duration-150 cursor-pointer flex flex-col sm:flex-row items-center sm:items-center justify-center sm:justify-between gap-2 sm:gap-3 text-center sm:text-left ${
                  isSelected
                    ? "border-orange-500 bg-orange-50/40 ring-2 ring-orange-500/20 shadow-xs"
                    : "border-gray-200 bg-gray-50/50 hover:bg-white hover:border-gray-300"
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isSelected ? "bg-orange-500 text-white border-orange-500" : mode.iconBg
                    }`}
                  >
                    <Icon size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                      {mode.label}
                    </p>
                    <p className="hidden sm:block text-[11px] text-gray-400 leading-snug mt-0.5 truncate">
                      {mode.id === "system"
                        ? `Device (${systemScheme})`
                        : mode.description}
                    </p>
                  </div>
                </div>

                <span
                  className={`hidden sm:flex w-5 h-5 rounded-full border items-center justify-center shrink-0 transition ${
                    isSelected
                      ? "bg-orange-500 border-orange-500 text-white"
                      : "border-gray-300 bg-white"
                  }`}
                >
                  {isSelected && <Check size={12} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Section 2: Accent Color Palette ── */}
      <section className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-3.5 sm:px-5 py-3 border-b border-gray-100 flex items-center justify-between gap-2 bg-gray-50/60">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Palette size={15} />
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
              Theme Color
            </h2>
          </div>

          <span className="text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 shrink-0">
            {SHORT_ACCENT_LABELS[accentTheme] || accentTheme}
          </span>
        </div>

        <div className="p-3 sm:p-4 lg:p-5 grid grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
          {DISPLAY_ACCENTS.map((theme) => {
            const isSelected = accentTheme === theme.id;
            const shortLabel = SHORT_ACCENT_LABELS[theme.id] || theme.label;

            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleAccentChange(theme.id)}
                className={`p-3 sm:p-3.5 rounded-2xl border transition-all duration-150 flex flex-col items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${
                  isSelected
                    ? "border-orange-500 bg-orange-50/40 ring-2 ring-orange-500/20 shadow-xs"
                    : "border-gray-200 bg-gray-50/50 hover:bg-white hover:border-gray-300"
                }`}
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center shadow-xs shrink-0"
                  style={{ backgroundColor: theme.color }}
                >
                  {isSelected && <Check size={15} strokeWidth={3} className="text-white" />}
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-gray-800 truncate max-w-full">
                  {shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Section 3: Account Security (2FA & Passkeys) ── */}
      <SecuritySettings />
    </div>
  );
}
