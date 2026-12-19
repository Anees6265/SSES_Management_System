import { useState, useEffect, useCallback } from "react";
import { useUpdateMyStudentProfileMutation } from "../redux/api/studentApi";

export const STUDENT_THEME_STORAGE_KEY = "student_color_scheme";
const THEME_EVENT = "student-theme-change";
const VALID_PREFS = new Set(["light", "dark", "system"]);

let lastLocalThemeMutationAt = 0;

const getMetaEl = () => document.querySelector('meta[name="color-scheme"]');

const readStudentFromStorage = () => {
  try {
    const rawStudent = localStorage.getItem("studentData");
    if (rawStudent) {
      const parsed = JSON.parse(rawStudent);
      if (parsed && typeof parsed === "object") return parsed;
    }
    const rawUser = localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed && parsed.role === "student") return parsed;
    }
  } catch {
    // ignore storage/JSON errors
  }
  return null;
};

export const getCurrentStudentId = () => {
  const stu = readStudentFromStorage();
  const id = stu?._id || stu?.id || null;
  return id ? String(id) : null;
};

export const getStudentThemeStorageKey = (studentId = getCurrentStudentId()) =>
  studentId ? `${STUDENT_THEME_STORAGE_KEY}_${studentId}` : STUDENT_THEME_STORAGE_KEY;

export const getSystemColorScheme = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

export const getStoredStudentScheme = (studentId = getCurrentStudentId()) => {
  try {
    if (studentId) {
      const perStudent = localStorage.getItem(getStudentThemeStorageKey(studentId));
      if (VALID_PREFS.has(perStudent)) return perStudent;
    }

    const stu = readStudentFromStorage();
    if (stu && VALID_PREFS.has(stu.themePreference)) {
      return stu.themePreference;
    }

    if (!studentId) {
      const fallback = localStorage.getItem(STUDENT_THEME_STORAGE_KEY);
      if (VALID_PREFS.has(fallback)) return fallback;
    }
  } catch {
    return null;
  }
  return null;
};

const writeStudentThemeToStorage = (pref, studentId = getCurrentStudentId()) => {
  try {
    if (VALID_PREFS.has(pref)) {
      localStorage.setItem(getStudentThemeStorageKey(studentId), pref);
    }
    const rawStudent = localStorage.getItem("studentData");
    if (rawStudent) {
      const parsed = JSON.parse(rawStudent);
      if (parsed && typeof parsed === "object") {
        parsed.themePreference = pref;
        localStorage.setItem("studentData", JSON.stringify(parsed));
      }
    }
  } catch {
    // ignore storage errors
  }
};

export const resolveStudentTheme = (pref, sys = getSystemColorScheme()) => {
  if (pref === "dark") return "dark";
  if (pref === "system") return sys === "dark" ? "dark" : "light";
  return "light";
};

export const applyStudentPortalTheme = (override = getStoredStudentScheme()) => {
  if (typeof document === "undefined") return "light";
  if (
    typeof window !== "undefined" &&
    !window.location.pathname.startsWith("/student-portal")
  ) {
    resetStudentPortalTheme();
    return "light";
  }

  const root = document.documentElement;
  const validPref = VALID_PREFS.has(override) ? override : "light";
  const resolved = resolveStudentTheme(validPref);

  root.style.colorScheme = "";
  root.dataset.studentPortal = "true";
  root.dataset.studentTheme = resolved;
  root.classList.toggle("student-dark", resolved === "dark");

  const meta = getMetaEl();
  if (meta) {
    meta.setAttribute("content", resolved);
  }

  return resolved;
};

export const resetStudentPortalTheme = () => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  delete root.dataset.studentPortal;
  delete root.dataset.studentTheme;
  root.classList.remove("student-dark");
  root.style.colorScheme = "only light";

  const meta = getMetaEl();
  if (meta) {
    meta.setAttribute("content", "only light");
  }
};

/**
 * Clears localStorage auth/session entries while preserving per-student theme preferences.
 */
export const clearAuthStoragePreservingTheme = () => {
  try {
    const preserved = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`${STUDENT_THEME_STORAGE_KEY}_`)) {
        preserved.push([key, localStorage.getItem(key)]);
      }
    }
    localStorage.clear();
    for (const [key, value] of preserved) {
      if (value !== null) {
        localStorage.setItem(key, value);
      }
    }
  } catch {
    try {
      localStorage.clear();
    } catch {}
  }
};

const emitThemeChange = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(THEME_EVENT));
  }
};

export const syncStudentThemeFromServer = (serverPref, studentId = getCurrentStudentId()) => {
  if (!VALID_PREFS.has(serverPref)) return;
  // Avoid overwriting a recent local toggle with an in-flight GET response
  if (Date.now() - lastLocalThemeMutationAt < 3000) return;

  writeStudentThemeToStorage(serverPref, studentId);
  applyStudentPortalTheme(serverPref);
  emitThemeChange();
};

/**
 * React hook for Student Portal light/dark/system color scheme.
 * Defaults to "light" on first-time login and persists user choice per student (localStorage + DB).
 */
export function useStudentTheme() {
  const [preference, setPreferenceState] = useState(() => getStoredStudentScheme() || "light");
  const [systemScheme, setSystemScheme] = useState(() => getSystemColorScheme());
  const [updateMyStudentProfile] = useUpdateMyStudentProfileMutation();

  const resolvedTheme = resolveStudentTheme(preference, systemScheme);
  const isDark = resolvedTheme === "dark";

  const syncFromStorage = useCallback(() => {
    const stored = getStoredStudentScheme() || "light";
    const sys = getSystemColorScheme();
    setSystemScheme(sys);
    setPreferenceState(stored);
    applyStudentPortalTheme(stored);
  }, []);

  useEffect(() => {
    applyStudentPortalTheme(getStoredStudentScheme() || "light");

    const mql = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

    const handleSystemChange = (e) => {
      const nextSys = e.matches ? "dark" : "light";
      setSystemScheme(nextSys);
      applyStudentPortalTheme(getStoredStudentScheme() || "light");
    };

    const handleStorage = (e) => {
      if (!e.key || e.key.startsWith(STUDENT_THEME_STORAGE_KEY) || e.key === "studentData") {
        syncFromStorage();
      }
    };

    const handleLocalEvent = () => {
      syncFromStorage();
    };

    mql?.addEventListener("change", handleSystemChange);
    window.addEventListener("storage", handleStorage);
    window.addEventListener(THEME_EVENT, handleLocalEvent);

    return () => {
      mql?.removeEventListener("change", handleSystemChange);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(THEME_EVENT, handleLocalEvent);
    };
  }, [syncFromStorage]);

  const setThemePreference = useCallback(
    (nextPref) => {
      const valid = VALID_PREFS.has(nextPref) ? nextPref : "light";
      lastLocalThemeMutationAt = Date.now();
      writeStudentThemeToStorage(valid);
      applyStudentPortalTheme(valid);
      setPreferenceState(valid);
      emitThemeChange();

      updateMyStudentProfile({ themePreference: valid }).unwrap().catch(() => {});
    },
    [updateMyStudentProfile]
  );

  // Two-state toggle for persistent header control: explicitly saves "light" or "dark"
  const toggleTheme = useCallback(() => {
    const currentSys = getSystemColorScheme();
    const currentPref = getStoredStudentScheme() || "light";
    const currentRendered = resolveStudentTheme(currentPref, currentSys);
    const target = currentRendered === "dark" ? "light" : "dark";
    setThemePreference(target);
  }, [setThemePreference]);

  return {
    preference,      // "light" | "dark" | "system"
    systemScheme,    // "light" | "dark"
    resolvedTheme,   // "light" | "dark"
    isDark,
    toggleTheme,
    setThemePreference,
  };
}
