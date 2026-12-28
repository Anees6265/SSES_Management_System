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
    description: "Bright and crisp daytime interface",
    icon: Sun,
    iconBg: "bg-amber-50 text-amber-600 border-amber-100",
  },
  {
    id: "dark",
    label: "Dark",
    description: "Low-glare dark interface for night comfort",
    icon: Moon,
    iconBg: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    id: "system",
    label: "System",
    description: "Matches your device settings automatically",
    icon: Monitor,
    iconBg: "bg-orange-50 text-orange-600 border-orange-100",
  },
];

// Clean 6-item symmetrical palette (matches staff Settings & fits 2x3 / 3x2 / 6x1 with zero gaps)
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
    const label = DISPLAY_ACCENTS.find((a) => a.id === accentId)?.label || accentId;
    toast.success(`Accent updated to ${label}`, { autoClose: 1500 });
  };

  const handleReset = () => {
    resetAppearance();
    toast.info("Theme reset to default", { autoClose: 1500 });
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-10">

      {/* ── Header Card (Matches Student Portal pages) ── */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
        <div className="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-gray-900">
              Settings
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Customize your Student Portal appearance &amp; account security
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={isDefault}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold text-gray-700 transition cursor-pointer shrink-0 active:scale-98"
          >
            <RotateCcw size={13} />
            <span>Reset to Default</span>
          </button>
        </div>
      </div>

      {/* ── Section 1: Display Theme (Light / Dark / System) ── */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-orange-50/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Sun size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                Appearance Mode
              </h3>
              <p className="text-[11px] text-gray-400 truncate">
                Switch between Light, Dark, or System mode
              </p>
            </div>
          </div>

          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 capitalize shrink-0">
            {resolvedTheme}
          </span>
        </div>

        <div className="p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {DISPLAY_MODES.map((mode) => {
            const Icon = mode.icon;
            const isSelected = preference === mode.id;

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleModeChange(mode.id)}
                className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? "border-orange-500 bg-orange-50/40 ring-2 ring-orange-500/20 shadow-xs"
                    : "border-gray-200 bg-gray-50/50 hover:bg-white hover:border-gray-300"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      isSelected ? "bg-orange-500 text-white border-orange-500" : mode.iconBg
                    }`}
                  >
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                      {mode.label}
                    </p>
                    <p className="text-[11px] text-gray-400 leading-snug mt-0.5">
                      {mode.id === "system"
                        ? `Device default (${systemScheme})`
                        : mode.description}
                    </p>
                  </div>
                </div>

                <span
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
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
      </div>

      {/* ── Section 2: Accent Color Palette ── */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-orange-50/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Palette size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                Theme Color
              </h3>
              <p className="text-[11px] text-gray-400 truncate">
                Choose your preferred accent color
              </p>
            </div>
          </div>
        </div>

        <div className="p-3.5 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {DISPLAY_ACCENTS.map((theme) => {
            const isSelected = accentTheme === theme.id;

            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleAccentChange(theme.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all duration-150 flex flex-col justify-between gap-2.5 cursor-pointer ${
                  isSelected
                    ? "border-orange-500 bg-orange-50/40 ring-2 ring-orange-500/20 shadow-xs"
                    : "border-gray-200 bg-gray-50/50 hover:bg-white hover:border-gray-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center shadow-xs shrink-0"
                    style={{ backgroundColor: theme.color }}
                  >
                    {isSelected && <Check size={14} className="text-white" />}
                  </span>
                  {isSelected && (
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-orange-600 bg-white px-1.5 py-0.5 rounded-md border border-orange-200">
                      Active
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-900 truncate">
                    {theme.label}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5 truncate">
                    {theme.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Section 3: Account Security (2FA & Passkeys) ── */}
      <SecuritySettings />

    </div>
  );
}
