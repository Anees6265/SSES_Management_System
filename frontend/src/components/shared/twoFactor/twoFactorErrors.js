import { useCallback, useEffect, useState } from "react";

export const TWO_FACTOR_ERRORS = {
  WRONG_CODE: "WRONG_CODE",
  LOCKED: "LOCKED",
  TEMP_TOKEN_EXPIRED: "TEMP_TOKEN_EXPIRED",
  INVALID_TEMP_TOKEN: "INVALID_TEMP_TOKEN",
  ALREADY_ENABLED: "ALREADY_ENABLED",
  NOT_ENABLED: "NOT_ENABLED",
};

const FRIENDLY_MESSAGES = {
  WRONG_PASSWORD: "The password is incorrect.",
  WRONG_CODE: "The code is incorrect or has already been used. Please try again.",
  LOCKED: "Too many wrong codes. Please wait before trying again.",
  TEMP_TOKEN_EXPIRED: "Your login session expired. Please log in again.",
  INVALID_TEMP_TOKEN: "Your login session is no longer valid. Please log in again.",
  ALREADY_ENABLED: "Two-factor authentication is already turned on.",
  NOT_ENABLED: "Two-factor authentication is not turned on.",
};

export const getTwoFactorError = (err) => {
  if (!err || !err.response) {
    return { code: "NETWORK", message: "Network error. Please check your connection and try again." };
  }
  const data = err.response.data;
  const body = data && typeof data === "object" ? data : {};
  const rawCode = body.error || `HTTP_${err.response.status}`;
  const code = rawCode === "ACCOUNT_LOCKED" ? TWO_FACTOR_ERRORS.LOCKED : rawCode;
  let retryAfterSeconds = Number(body.retryAfterSeconds);
  if (!retryAfterSeconds) {
    const header = err.response.headers && err.response.headers["retry-after"];
    retryAfterSeconds = Number(header) || 0;
  }
  let message =
    (rawCode === "ACCOUNT_LOCKED" && body.message) ||
    FRIENDLY_MESSAGES[code] ||
    body.message ||
    (typeof data === "string" && data) ||
    "";
  if (!message) message = "Something went wrong. Please try again.";
  return { code, message, retryAfterSeconds };
};

export const isTempTokenError = (code) =>
  code === TWO_FACTOR_ERRORS.TEMP_TOKEN_EXPIRED || code === TWO_FACTOR_ERRORS.INVALID_TEMP_TOKEN;

export const formatWait = (totalSeconds) => {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}:${String(r).padStart(2, "0")}` : `${r}s`;
};

export const copyTextToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export const isCompleteCode = (value) => /^\d{6}$/.test(value || "");

export const useLockoutCountdown = () => {
  const [lockedUntil, setLockedUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!lockedUntil) return undefined;
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) setLockedUntil(0);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  const lock = useCallback((seconds) => {
    const s = Number(seconds) > 0 ? Number(seconds) : 60;
    setLockedUntil(Date.now() + s * 1000);
    setSecondsLeft(Math.ceil(s));
  }, []);

  return { isLocked: secondsLeft > 0, secondsLeft, lock };
};
