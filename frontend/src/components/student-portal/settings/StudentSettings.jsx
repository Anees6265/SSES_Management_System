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
    <div className="space-y-3 sm:space-y-5 pb-6 sm:pb-10">

      {/* ── Compact Header Card ── */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
        <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
        <div className="px-3.5 py-3 sm:p-5 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base sm:text-lg font-black sm:font-bold text-gray-900 truncate">
              Settings
            </h2>
            <p className="text-[11px] sm:text-xs text-gray-400 mt-0.5 truncate">
              Theme &amp; appearance
              <span className="hidden sm:inline"> customization</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={isDefault}
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold text-gray-700 transition cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RotateCcw size={13} />
            <span>Reset<span className="hidden sm:inline"> to Default</span></span>
          </button>
        </div>
      </div>

      {/* ── Section 1: Display Theme (Light / Dark / System) ── */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-orange-50/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Sun size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                Appearance Mode
              </h3>
              <p className="hidden sm:block text-[11px] text-gray-400 truncate">
                Switch between Light, Dark, or System mode
              </p>
            </div>
          </div>

          <span className="text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200 capitalize shrink-0 whitespace-nowrap">
            {resolvedTheme}
          </span>
        </div>

        <div className="p-3 sm:p-5 grid grid-cols-3 gap-2 sm:gap-3">
          {DISPLAY_MODES.map((mode) => {
            const Icon = mode.icon;
            const isSelected = preference === mode.id;

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleModeChange(mode.id)}
                className={`relative p-2.5 sm:p-4 rounded-2xl border text-center sm:text-left transition-all duration-150 active:scale-[0.98] cursor-pointer flex flex-col sm:flex-row items-center sm:justify-between gap-2 sm:gap-3 ${
                  isSelected
                    ? "border-orange-500 bg-orange-50/40 ring-2 ring-orange-500/20 shadow-xs"
                    : "border-gray-200 bg-gray-50/50 hover:bg-white hover:border-gray-300"
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 min-w-0">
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
                    <p className="hidden sm:block text-[11px] text-gray-400 leading-snug mt-0.5">
                      {mode.id === "system"
                        ? `Device default (${systemScheme})`
                        : mode.description}
                    </p>
                    {mode.id === "system" && (
                      <p className="sm:hidden text-[9.5px] text-gray-400 leading-tight capitalize">
                        ({systemScheme})
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={`absolute top-2 right-2 sm:static w-4 h-4 sm:w-5 sm:h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
                    isSelected
                      ? "bg-orange-500 border-orange-500 text-white"
                      : "border-gray-300 bg-white hidden sm:flex"
                  }`}
                >
                  {isSelected && <Check size={10} className="sm:w-3 sm:h-3" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Section 2: Accent Color Palette ── */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-gray-100 flex items-center justify-between gap-2 bg-orange-50/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <Palette size={16} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                Theme Color
              </h3>
              <p className="hidden sm:block text-[11px] text-gray-400 truncate">
                Choose your preferred accent color
              </p>
            </div>
          </div>
        </div>

        <div className="p-3 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {DISPLAY_ACCENTS.map((theme) => {
            const isSelected = accentTheme === theme.id;

            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleAccentChange(theme.id)}
                className={`p-3 sm:p-3.5 rounded-2xl border text-left transition-all duration-150 active:scale-[0.98] flex flex-col justify-between gap-2 sm:gap-2.5 cursor-pointer min-w-0 ${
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
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-orange-600 bg-white px-1.5 py-0.5 rounded-md border border-orange-200 shrink-0">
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

    </div>
  );
}
