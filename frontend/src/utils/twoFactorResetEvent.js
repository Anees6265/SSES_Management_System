export const TWO_FACTOR_RESET_EVENT = "sses:two-factor-reset";
const SYNC_CHANNEL = "sses_session_sync";
const SYNC_STORAGE_KEY = "sses_session_sync_event";

export const triggerTwoFactorResetLogout = (
  message = "Your two-factor authentication has been reset. You have been logged out. Please log in again to set up 2FA.",
  isSelf = false
) => {
  const detail = { message, isSelf, ts: Date.now() };
  try {
    window.dispatchEvent(new CustomEvent(TWO_FACTOR_RESET_EVENT, { detail }));
  } catch {
    // ignore
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage({ type: "TWO_FACTOR_RESET", ...detail });
      ch.close();
    }
  } catch {
    // ignore
  }
  try {
    if (!isSelf) {
      localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify({ type: "TWO_FACTOR_RESET", ...detail }));
    }
  } catch {
    // ignore
  }
};
