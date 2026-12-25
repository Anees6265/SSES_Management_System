import { useState, useRef, useEffect, useCallback } from "react";
import { ChevronUp } from "lucide-react";
import logo from "../../../../assets/images/logo-ssism.png";
import singajiBg from "../../../../assets/images/singaji_building.jpg";

const WELCOME_SEEN_KEY = "ssism_welcome_seen";
const DISMISS_DURATION_MS = 460;

/**
 * Minimal, animated mobile-only (lg:hidden) swipe-up splash curtain before LoginPage.
 * Features ambient aurora glow, breathing rings + orbiting halo around SSISM logo,
 * staggered entrance choreography, sequential chevron wave, and real finger drag physics.
 */
const MobileWelcomeOverlay = ({ onDismiss }) => {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);

  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const currentDragRef = useRef(0);
  const pointerIdRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const prevOverflow = document.body.style.overflow;
    const applyLock = () => {
      document.body.style.overflow = mq.matches ? "hidden" : "";
    };
    applyLock();
    mq.addEventListener?.("change", applyLock);
    return () => {
      mq.removeEventListener?.("change", applyLock);
      document.body.style.overflow = prevOverflow;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerDismiss = useCallback(() => {
    if (isDismissing) return;
    setIsDismissing(true);
    setIsDragging(false);
    try {
      sessionStorage.setItem(WELCOME_SEEN_KEY, "1");
    } catch {
      // ignore storage errors
    }
    timerRef.current = setTimeout(() => {
      onDismiss?.();
    }, DISMISS_DURATION_MS);
  }, [isDismissing, onDismiss]);

  const handlePointerDown = (e) => {
    if (isDismissing) return;
    pointerIdRef.current = e.pointerId;
    startYRef.current = e.clientY;
    startTimeRef.current = Date.now();
    currentDragRef.current = 0;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  const handlePointerMove = (e) => {
    if (!isDragging || isDismissing) return;
    if (pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current) return;

    const delta = e.clientY - startYRef.current;
    const clamped = delta > 0 ? Math.min(delta * 0.2, 42) : delta;
    currentDragRef.current = clamped;
    setDragY(clamped);
  };

  const finishDrag = (e) => {
    if (!isDragging || isDismissing) return;
    if (pointerIdRef.current !== null && e.pointerId !== pointerIdRef.current) return;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const totalDrag = currentDragRef.current;
    const elapsed = Math.max(Date.now() - startTimeRef.current, 1);
    const velocity = -totalDrag / elapsed;
    const distanceThreshold = Math.min(window.innerHeight * 0.18, 120);

    pointerIdRef.current = null;
    setIsDragging(false);

    if (-totalDrag > distanceThreshold || velocity > 0.42) {
      triggerDismiss();
    } else {
      currentDragRef.current = 0;
      setDragY(0);
    }
  };

  const progress = isDismissing ? 1 : Math.min(Math.max(-dragY / 240, 0), 1);
  const bottomRadius = isDismissing ? 40 : Math.round(progress * 40);

  return (
    <div
      role="dialog"
      aria-label="Welcome to Sant Singaji"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      style={{
        transform: isDismissing ? "translate3d(0, -106%, 0)" : `translate3d(0, ${dragY}px, 0)`,
        borderBottomLeftRadius: `${bottomRadius}px`,
        borderBottomRightRadius: `${bottomRadius}px`,
        transition: isDragging
          ? "none"
          : `transform ${DISMISS_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 320ms ease, opacity 380ms ease`,
        touchAction: "none",
        colorScheme: "only light",
      }}
      className="lg:hidden fixed inset-0 z-[200] overflow-hidden select-none bg-[#090d16] text-white shadow-[0_28px_70px_rgba(0,0,0,0.55)] cursor-grab active:cursor-grabbing"
    >
      {/* Inline Keyframe Animations (60fps GPU transform/opacity) */}
      <style>{`
        @keyframes mw-kenburns {
          0%, 100% { transform: scale(1.04) translate3d(0, 0, 0); }
          50% { transform: scale(1.12) translate3d(-1.5%, -1.5%, 0); }
        }
        @keyframes mw-orb-1 {
          0%, 100% { transform: translate3d(-15%, -10%, 0) scale(1); }
          50% { transform: translate3d(18%, 16%, 0) scale(1.18); }
        }
        @keyframes mw-orb-2 {
          0%, 100% { transform: translate3d(12%, 8%, 0) scale(1.05); }
          50% { transform: translate3d(-20%, -14%, 0) scale(0.92); }
        }
        @keyframes mw-float {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -10px, 0); }
        }
        @keyframes mw-ring-pulse {
          0% { transform: scale(0.92); opacity: 0.55; }
          100% { transform: scale(1.75); opacity: 0; }
        }
        @keyframes mw-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes mw-enter-logo {
          0% { opacity: 0; transform: scale(0.72) translate3d(0, 22px, 0); }
          100% { opacity: 1; transform: scale(1) translate3d(0, 0, 0); }
        }
        @keyframes mw-enter-up {
          0% { opacity: 0; transform: translate3d(0, 20px, 0); }
          100% { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes mw-chevron-wave {
          0%, 100% { opacity: 0.25; transform: translate3d(0, 4px, 0); }
          50% { opacity: 1; transform: translate3d(0, -4px, 0); }
        }
        @keyframes mw-shimmer {
          0% { transform: translateX(-140%); }
          48% { transform: translateX(280%); }
          100% { transform: translateX(280%); }
        }
        @keyframes mw-particle {
          0%, 100% { opacity: 0.15; transform: translate3d(0, 0, 0) scale(0.9); }
          50% { opacity: 0.75; transform: translate3d(0, -18px, 0) scale(1.2); }
        }
        @media (prefers-reduced-motion: reduce) {
          .mw-anim { animation: none !important; }
        }
      `}</style>

      {/* ── Cinematic Slow-Zoom Campus Photo Backdrop ── */}
      <div
        className="mw-anim absolute inset-0 bg-cover bg-no-repeat pointer-events-none opacity-40"
        style={{
          backgroundImage: `url(${singajiBg})`,
          backgroundPosition: "center 38%",
          animation: "mw-kenburns 18s ease-in-out infinite",
        }}
      />

      {/* ── Deep Gradient Scrim ── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(180deg, rgba(9, 13, 22, 0.88) 0%, rgba(9, 13, 22, 0.52) 45%, rgba(9, 13, 22, 0.88) 100%)",
        }}
      />

      {/* ── Drifting Ambient Aurora Orbs ── */}
      <div
        className="mw-anim absolute -top-24 -left-24 w-72 h-72 rounded-full pointer-events-none blur-[80px] opacity-45"
        style={{
          background: "radial-gradient(circle, #f97316 0%, rgba(249,115,22,0) 70%)",
          animation: "mw-orb-1 11s ease-in-out infinite",
        }}
      />
      <div
        className="mw-anim absolute -bottom-20 -right-20 w-80 h-80 rounded-full pointer-events-none blur-[90px] opacity-40"
        style={{
          background: "radial-gradient(circle, #f59e0b 0%, rgba(245,158,11,0) 70%)",
          animation: "mw-orb-2 13s ease-in-out infinite",
        }}
      />

      {/* ── Subtle Floating Light Dust Particles ── */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[
          { left: "14%", top: "24%", size: 4, delay: "0s", dur: "5.2s" },
          { left: "82%", top: "18%", size: 5, delay: "1.1s", dur: "6.4s" },
          { left: "26%", top: "68%", size: 3.5, delay: "0.6s", dur: "4.8s" },
          { left: "74%", top: "62%", size: 4, delay: "2.0s", dur: "5.8s" },
          { left: "58%", top: "28%", size: 3, delay: "1.5s", dur: "6.1s" },
          { left: "18%", top: "48%", size: 3, delay: "2.6s", dur: "5.4s" },
        ].map((p, i) => (
          <span
            key={i}
            className="mw-anim absolute rounded-full bg-amber-300"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              animation: `mw-particle ${p.dur} ease-in-out ${p.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* ── Center Animated Emblem & Minimal Brand Title (Dead Center) ── */}
      <div
        className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 pointer-events-none"
        style={{
          opacity: 1 - progress * 0.65,
          transform: `translate3d(0, ${-progress * 32}px, 0) scale(${1 - progress * 0.08})`,
          transition: isDragging ? "none" : "opacity 320ms ease, transform 320ms ease",
        }}
      >
        <div className="flex flex-col items-center text-center">
          {/* Logo Assembly with Pulsing Radar Rings + Orbiting Spark */}
          <div
            className="mw-anim relative flex items-center justify-center mb-6"
            style={{
              width: 160,
              height: 160,
              animation: "mw-enter-logo 750ms cubic-bezier(0.22, 1, 0.36, 1) both",
            }}
          >
            {/* Breathing concentric rings */}
            <span
              className="mw-anim absolute inset-3 rounded-full border border-orange-400/50"
              style={{ animation: "mw-ring-pulse 3s cubic-bezier(0.16, 1, 0.3, 1) infinite" }}
            />
            <span
              className="mw-anim absolute inset-3 rounded-full border border-amber-300/40"
              style={{ animation: "mw-ring-pulse 3s cubic-bezier(0.16, 1, 0.3, 1) 1.5s infinite" }}
            />

            {/* Orbiting dashed halo + bright orange spark dot */}
            <div
              className="mw-anim absolute inset-0 rounded-full border border-dashed border-white/20"
              style={{ animation: "mw-orbit 14s linear infinite" }}
            >
              <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-gradient-to-br from-amber-300 to-orange-500 shadow-[0_0_14px_#fb923c]" />
            </div>

            {/* Floating Transparent Emblem (offset corrected for PNG padding) */}
            <div
              className="mw-anim relative w-28 h-28 flex items-center justify-center"
              style={{ animation: "mw-float 4.2s ease-in-out infinite" }}
            >
              <img
                src={logo}
                alt="SSISM"
                className="w-full h-full object-contain drop-shadow-[0_14px_30px_rgba(249,115,22,0.45)]"
                style={{ transform: "scale(1.28) translate(2.58%, 1.59%)" }}
                draggable={false}
              />
            </div>
          </div>

          {/* Minimal Brand Title */}
          <h1
            className="mw-anim text-3xl sm:text-4xl font-black tracking-tight text-white leading-none"
            style={{ animation: "mw-enter-up 700ms cubic-bezier(0.22, 1, 0.36, 1) 180ms both" }}
          >
            Sant Singaji
          </h1>
          <p
            className="mw-anim text-[11px] font-bold uppercase tracking-[0.28em] pl-[0.28em] text-amber-300/95 mt-2.5"
            style={{ animation: "mw-enter-up 700ms cubic-bezier(0.22, 1, 0.36, 1) 300ms both" }}
          >
            Educational Society
          </p>
        </div>
      </div>

      {/* ── Bottom Animated Swipe-Up Cue ── */}
      <div
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center px-6"
        style={{
          paddingBottom: "max(2rem, env(safe-area-inset-bottom))",
          opacity: 1 - progress * 0.9,
          transform: `translate3d(0, ${-progress * 18}px, 0)`,
          transition: isDragging ? "none" : "opacity 280ms ease, transform 280ms ease",
        }}
      >
        <div
          className="mw-anim flex flex-col items-center gap-2.5"
          style={{ animation: "mw-enter-up 700ms cubic-bezier(0.22, 1, 0.36, 1) 420ms both" }}
        >
          {/* Subtle animated double chevron above button */}
          <div className="flex flex-col items-center -space-y-2.5 pointer-events-none" aria-hidden="true">
            {[0, 1].map((idx) => (
              <ChevronUp
                key={idx}
                size={18}
                strokeWidth={2.4}
                className="mw-anim text-amber-300"
                style={{
                  animation: `mw-chevron-wave 1.5s ease-in-out ${(1 - idx) * 0.18}s infinite`,
                }}
              />
            ))}
          </div>

          {/* Sleek Glass Pill Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (Math.abs(currentDragRef.current) > 12) return;
              triggerDismiss();
            }}
            aria-label="Swipe up to open Login"
            className="relative overflow-hidden inline-flex items-center justify-center min-h-[44px] px-7 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white shadow-[0_10px_28px_rgba(0,0,0,0.35)] active:scale-95 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 cursor-pointer"
          >
            <span
              className="mw-anim absolute inset-y-0 left-0 w-1/2 pointer-events-none"
              style={{
                background:
                  "linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.32) 50%, transparent 100%)",
                animation: "mw-shimmer 3.4s ease-in-out infinite",
              }}
            />
            <span className="relative z-10 text-xs font-bold uppercase leading-none tracking-[0.18em] pl-[0.18em]">
              Swipe up
            </span>
          </button>

          {/* Bottom Drag Handle */}
          <div className="w-10 h-1 rounded-full bg-white/35 mt-1.5 pointer-events-none" />
        </div>
      </div>
    </div>
  );
};

export const shouldShowMobileWelcome = () => {
  try {
    if (typeof window === "undefined") return false;
    const studentToken = localStorage.getItem("studentToken");
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    if ((studentToken && role === "student") || token) return false;
    return sessionStorage.getItem(WELCOME_SEEN_KEY) !== "1";
  } catch {
    return false;
  }
};

export default MobileWelcomeOverlay;
