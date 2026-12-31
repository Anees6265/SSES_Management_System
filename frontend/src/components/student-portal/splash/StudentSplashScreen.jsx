/* eslint-disable react/prop-types */
import { useEffect, useState, useCallback, useRef } from "react";
import {
  GraduationCap,
  BookOpen,
  CheckSquare,
  Award,
  MapPin,
} from "lucide-react";
import logoSsism from "../../../assets/images/logo-ssism.png";
import singajiBg from "../../../assets/images/singaji_building.jpg";

const SPLASH_DURATION_MS = 2850;
const EXIT_DURATION_MS = 560;

const FEATURE_PILLS = [
  { icon: BookOpen, label: "Syllabus", delay: "680ms" },
  { icon: CheckSquare, label: "Tasks", delay: "780ms" },
  { icon: Award, label: "Placements", delay: "880ms" },
];

const PARTICLES = [
  { left: "12%", bottom: "18%", size: 4, delay: "0s", duration: "4.6s" },
  { left: "26%", bottom: "10%", size: 3, delay: "0.9s", duration: "5.2s" },
  { left: "44%", bottom: "22%", size: 5, delay: "0.4s", duration: "4.8s" },
  { left: "68%", bottom: "14%", size: 3, delay: "1.2s", duration: "5.4s" },
  { left: "84%", bottom: "20%", size: 4, delay: "0.6s", duration: "4.4s" },
  { left: "76%", bottom: "32%", size: 2.5, delay: "1.5s", duration: "5.8s" },
];

const STATUS_MESSAGES = [
  "Initializing portal...",
  "Syncing campus hub...",
  "Ready to sign in",
];

const StudentSplashScreen = ({ onFinish }) => {
  const [isExiting, setIsExiting] = useState(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const finishedRef = useRef(false);
  const exitTimerRef = useRef(null);
  const autoTimerRef = useRef(null);

  const triggerExit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimeout(autoTimerRef.current);
    setStatusIndex(2);
    setIsExiting(true);
    exitTimerRef.current = setTimeout(() => {
      if (onFinish) onFinish();
    }, EXIT_DURATION_MS);
  }, [onFinish]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const statusT1 = setTimeout(() => setStatusIndex(1), 980);
    const statusT2 = setTimeout(() => setStatusIndex(2), 2100);

    autoTimerRef.current = setTimeout(() => {
      triggerExit();
    }, SPLASH_DURATION_MS);

    return () => {
      clearTimeout(statusT1);
      clearTimeout(statusT2);
      clearTimeout(autoTimerRef.current);
      clearTimeout(exitTimerRef.current);
      document.body.style.overflow = prevOverflow;
    };
  }, [triggerExit]);

  const radius = 76;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="SSISM Student Portal"
      onClick={triggerExit}
      className={`fixed inset-0 z-[100000] h-[100dvh] w-full overflow-hidden flex flex-col justify-between select-none touch-none ${
        isExiting ? "pointer-events-none" : ""
      }`}
      style={{
        background:
          "radial-gradient(ellipse 85% 55% at 50% 34%, rgba(254, 215, 170, 0.42) 0%, rgba(251, 146, 60, 0.14) 48%, transparent 78%), radial-gradient(circle at 12% 8%, rgba(253, 224, 71, 0.18) 0%, transparent 40%), linear-gradient(168deg, #F97316 0%, #EA580C 42%, #C2410C 72%, #7C2D12 100%)",
        opacity: isExiting ? 0 : 1,
        transition: `opacity ${EXIT_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      {/* Rich Warm Campus Hero Backdrop */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] overflow-hidden"
        style={{
          WebkitMaskImage:
            "linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.58) 46%, rgba(0,0,0,0.12) 78%, transparent 100%)",
          maskImage:
            "linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.58) 46%, rgba(0,0,0,0.12) 78%, transparent 100%)",
        }}
      >
        <img
          src={singajiBg}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover object-center opacity-[0.34] splash-bg-zoom"
          style={{
            filter: "saturate(0.72) sepia(0.22) contrast(1.08) brightness(0.88)",
          }}
        />
        {/* Warm Dark Bottom Gradient for Dock Readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to top, rgba(67, 20, 7, 0.86) 0%, rgba(124, 45, 18, 0.45) 45%, transparent 100%)",
          }}
        />
      </div>

      {/* Subtle Vignette for OLED Depth */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, transparent 40%, rgba(67, 20, 7, 0.34) 100%)",
        }}
      />

      {/* Ultra-light Dot Matrix Pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255, 255, 255, 0.9) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />

      {/* Floating Aurora Glow Orbs */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full splash-orb-float"
        style={{
          background:
            "radial-gradient(circle, rgba(254, 240, 138, 0.28) 0%, rgba(253, 186, 116, 0.1) 45%, transparent 72%)",
        }}
      />
      <div
        className="pointer-events-none absolute top-[26%] -left-28 w-72 h-72 rounded-full splash-orb-float-slow"
        style={{
          background:
            "radial-gradient(circle, rgba(255, 237, 213, 0.24) 0%, transparent 70%)",
        }}
      />

      {/* Subtle Architectural Arcs */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 w-[560px] h-[560px] rounded-full border border-white/[0.11]"
        style={{ transform: "translate(-50%, -64%)" }}
      />
      <div
        className="pointer-events-none absolute top-0 left-1/2 w-[420px] h-[420px] rounded-full border border-white/[0.08]"
        style={{ transform: "translate(-50%, -58%)" }}
      />

      {/* Floating Warm Light Motes */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full bg-white/60 splash-particle-rise"
          style={{
            left: p.left,
            bottom: p.bottom,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
            boxShadow: "0 0 8px rgba(254, 243, 199, 0.85)",
          }}
        />
      ))}

      {/* Top Safe-Area Bar */}
      <div
        className="relative z-10 flex items-center justify-start px-5"
        style={{ paddingTop: "max(1.1rem, env(safe-area-inset-top))" }}
      >
        <div
          className="splash-fade-in inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/20 backdrop-blur-md"
          style={{
            backgroundColor: "rgba(67, 20, 7, 0.16)",
            animationDelay: "220ms",
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: "#FDE68A" }}
          />
          <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-white/95">
            SSISM
          </span>
        </div>
      </div>

      {/* Centerpiece Brand Stack */}
      <div
        className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center -mt-4"
        style={{
          transform: isExiting
            ? "translateY(-18px) scale(1.045)"
            : "translateY(0) scale(1)",
          transition: `transform ${EXIT_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
      >
        {/* Precision Jewel Logo with Rotating Orbit & SVG Progress Ring */}
        <div className="relative flex items-center justify-center w-[180px] h-[180px] mb-5">
          {/* Concentric Pulse Ring */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-1.5 rounded-full border border-white/25 splash-pulse-ring"
          />

          {/* Slow Rotating Dashed Orbit Ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-dashed border-white/30 splash-spin-slow"
          >
            <span
              className="absolute -top-[3.5px] left-1/2 -translate-x-1/2 w-[7px] h-[7px] rounded-full"
              style={{
                backgroundColor: "#FEF3C7",
                boxShadow: "0 0 10px 2px rgba(254, 243, 199, 0.9)",
              }}
            />
          </div>

          {/* Animated SVG Progress Ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 168 168"
            className="pointer-events-none absolute inset-[6px] w-[168px] h-[168px] -rotate-90"
          >
            <defs>
              <linearGradient id="splashRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <circle
              cx="84"
              cy="84"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="2.5"
            />
            <circle
              cx="84"
              cy="84"
              r={radius}
              fill="none"
              stroke="url(#splashRingGrad)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              className="splash-ring-draw"
              style={{
                "--splash-circ": circumference,
                filter: "drop-shadow(0 0 6px rgba(254, 243, 199, 0.65))",
              }}
            />
          </svg>

          {/* Soft Champagne Halo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-36 h-36 rounded-full blur-2xl opacity-55"
            style={{ backgroundColor: "#FFEDD5" }}
          />

          {/* Glossy Beveled White App Icon Squircle */}
          <div className="splash-icon-float relative">
            <div
              className="splash-icon-pop relative w-[108px] h-[108px] rounded-[30px] bg-white flex items-center justify-center overflow-hidden"
              style={{
                boxShadow:
                  "0 26px 56px rgba(67, 20, 7, 0.42), 0 8px 20px rgba(67, 20, 7, 0.24), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -5px 12px rgba(234,88,12,0.14), 0 0 0 5px rgba(255,255,255,0.18)",
              }}
            >
              <img
                src={logoSsism}
                alt="SSISM Logo"
                className="w-[80px] h-[80px] object-contain relative z-10"
              />
              {/* Gloss Sheen Sweep */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-full w-2/3 skew-x-[-22deg] splash-sheen z-20"
                style={{
                  background:
                    "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.72) 50%, transparent 100%)",
                }}
              />
            </div>
          </div>
        </div>

        {/* Frosted Portal Badge */}
        <div
          className="splash-slide-up inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border border-white/30 backdrop-blur-md mb-3.5 shadow-sm"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.16)",
            animationDelay: "280ms",
          }}
        >
          <GraduationCap className="w-3.5 h-3.5 text-white" strokeWidth={2.4} />
          <span className="text-[10px] font-bold tracking-[0.22em] text-white uppercase">
            Student Portal
          </span>
        </div>

        {/* Wordmark */}
        <h1
          className="splash-slide-up text-[32px] font-black text-white tracking-[0.06em] leading-none"
          style={{
            textShadow: "0 4px 20px rgba(67, 20, 7, 0.36)",
            animationDelay: "390ms",
          }}
        >
          SANT SINGAJI
        </h1>

        {/* Expanding Accent Rule */}
        <div
          className="splash-line-expand h-[1.5px] w-28 rounded-full mt-2.5 mb-2"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(254, 240, 138, 0.92) 50%, transparent 100%)",
          }}
        />

        <p
          className="splash-slide-up text-[11.5px] font-bold tracking-[0.28em] uppercase"
          style={{
            color: "rgba(255, 237, 213, 0.98)",
            animationDelay: "490ms",
          }}
        >
          Educational Society
        </p>

        <p
          className="splash-slide-up text-[12.5px] font-medium text-white/90 tracking-wide mt-2.5"
          style={{ animationDelay: "580ms" }}
        >
          Empowering Rural Youth
        </p>

        {/* Mini Feature Peek Pills */}
        <div className="mt-6 flex items-center justify-center gap-2 flex-wrap">
          {FEATURE_PILLS.map(({ icon: Icon, label, delay }) => (
            <div
              key={label}
              className="splash-slide-up inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 backdrop-blur-md"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.13)",
                animationDelay: delay,
              }}
            >
              <Icon className="w-3 h-3" style={{ color: "#FEF08A" }} strokeWidth={2.4} />
              <span className="text-[11px] font-semibold text-white/95 tracking-wide">
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Clean Progress Bar */}
      <div
        className="relative z-10 px-6 flex flex-col items-center"
        style={{
          paddingBottom: "max(2rem, env(safe-area-inset-bottom))",
          transform: isExiting ? "translateY(16px)" : "translateY(0)",
          opacity: isExiting ? 0 : 1,
          transition: `transform ${EXIT_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${EXIT_DURATION_MS - 120}ms ease-out`,
        }}
      >
        <div
          className="splash-slide-up w-full max-w-[210px] flex flex-col items-center gap-2.5"
          style={{ animationDelay: "420ms" }}
        >
          <div
            className="relative w-full h-[4px] rounded-full overflow-hidden"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.24)" }}
          >
            <div
              className="h-full rounded-full relative overflow-hidden splash-progress-fill"
              style={{
                background:
                  "linear-gradient(90deg, #FED7AA 0%, #FFFFFF 55%, #FEF08A 100%)",
                boxShadow: "0 0 12px rgba(254, 240, 138, 0.72)",
              }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 splash-bar-shimmer"
                style={{
                  background:
                    "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.85) 50%, transparent 100%)",
                }}
              />
            </div>
          </div>

          <span className="text-[11px] font-medium text-white/85 tracking-wide transition-opacity duration-300">
            {STATUS_MESSAGES[statusIndex]}
          </span>
        </div>

        {/* Location / Campus Footer */}
        <div
          className="splash-fade-in mt-3.5 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.14em] uppercase"
          style={{
            color: "rgba(255, 237, 213, 0.85)",
            animationDelay: "600ms",
          }}
        >
          <MapPin className="w-3 h-3 opacity-80" strokeWidth={2.4} />
          <span>SSISM &bull; Sandalpur, M.P.</span>
        </div>
      </div>
    </div>
  );
};

export default StudentSplashScreen;
