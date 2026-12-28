require("dotenv").config();
const bcrypt = require("bcrypt");
const { createMailTransporter } = require("./emailService");
const { logActivity } = require("./activityLoggerService");

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const FAILED_LOGIN_MS = 800;
const MAX_UNKNOWN_EMAILS = 10000;

const escapeHtml = (str = "") =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatTime = (date) => {
  try {
    return (
      new Date(date).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }) + " IST"
    );
  } catch (_) {
    return new Date(date).toISOString();
  }
};

// Atomically increments failed login attempts so concurrent guesses cannot bypass the lock.
const countAttempt = async (Model, docId) => {
  const now = new Date();
  const existing = await Model.findById(docId).select("loginFailedAttempts loginLockedUntil").lean();
  if (!existing) throw new Error("Account not found while counting login attempt");

  const previousLock = existing.loginLockedUntil ? new Date(existing.loginLockedUntil) : null;
  if (previousLock && previousLock.getTime() > now.getTime()) {
    return { blocked: true, lockedUntil: previousLock };
  }

  let updated;
  if (previousLock && previousLock.getTime() <= now.getTime()) {
    // Previous lock expired — start fresh from 1
    updated = await Model.findByIdAndUpdate(
      docId,
      { $set: { loginFailedAttempts: 1, loginLockedUntil: null } },
      { new: true, select: "loginFailedAttempts loginLockedUntil" }
    ).lean();
  } else {
    updated = await Model.findByIdAndUpdate(
      docId,
      { $inc: { loginFailedAttempts: 1 } },
      { new: true, select: "loginFailedAttempts loginLockedUntil" }
    ).lean();
  }

  if (updated && updated.loginLockedUntil && new Date(updated.loginLockedUntil).getTime() > now.getTime()) {
    return { blocked: true, lockedUntil: new Date(updated.loginLockedUntil) };
  }

  const attempts = Number(updated?.loginFailedAttempts || 0);
  if (attempts >= MAX_FAILED_LOGINS) {
    const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    await Model.findByIdAndUpdate(docId, { $set: { loginLockedUntil: lockedUntil } });
    return { blocked: false, lockedUntil };
  }

  return { blocked: false, lockedUntil: null };
};

const clearAttempts = async (Model, docId) => {
  await Model.findByIdAndUpdate(docId, {
    $set: { loginFailedAttempts: 0, loginLockedUntil: null },
  });
};

// Unknown emails also track attempts in-memory so lockout behavior does not reveal account existence.
const unknownEmails = new Map();
const countUnknownEmail = (email) => {
  const key = String(email || "").trim().toLowerCase();
  const previous = unknownEmails.get(key);
  const previousLock = previous && previous.lockedUntil;
  if (previousLock && previousLock.getTime() > Date.now()) {
    return { ok: false, lockedUntil: previousLock };
  }

  const attempts = (previous && !previousLock ? previous.attempts : 0) + 1;
  const lockedUntil =
    attempts >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : undefined;
  unknownEmails.delete(key);
  unknownEmails.set(key, { attempts, lockedUntil });
  if (unknownEmails.size > MAX_UNKNOWN_EMAILS) {
    unknownEmails.delete(unknownEmails.keys().next().value);
  }
  return { ok: false, lockedUntil };
};

const hideTiming = (startedAt) =>
  new Promise((resolve) => setTimeout(resolve, Math.max(0, startedAt + FAILED_LOGIN_MS - Date.now())));

const PASSWORD_ALERT = {
  subject: `Account locked: ${MAX_FAILED_LOGINS} wrong passwords`,
  text: `An SSISM Portal account was locked after ${MAX_FAILED_LOGINS} wrong passwords in a row.`,
};

const TWO_FACTOR_ALERT = {
  subject: "Account locked: too many wrong 2FA codes",
  text:
    "An SSISM Portal account was locked after too many wrong two-factor codes. The code is only asked for " +
    "after the correct password, so someone else may know this password. If it was not the account owner, " +
    "the password should be changed.",
};

const sendLockAlert = (subjectInfo, req, lockedUntil, alert = PASSWORD_ALERT) => {
  // Always record a security audit log entry
  try {
    logActivity({
      req,
      user: {
        id: subjectInfo.id || subjectInfo._id,
        name: subjectInfo.name || subjectInfo.email,
        email: subjectInfo.email,
        role: subjectInfo.role || "unknown",
        department: subjectInfo.department || "SSISM",
      },
      action: "SECURITY_ALERT",
      module: "Auth",
      description: `${alert.subject} for ${subjectInfo.email} (${subjectInfo.role || "user"})`,
      status: "BLOCKED",
      severity: "CRITICAL",
      isSecurityAlert: true,
      threatType: "BRUTE_FORCE",
    });
  } catch (_) {}

  const to = process.env.SECURITY_ALERT_EMAIL;
  if (!to || process.env.NODE_ENV === "test") {
    return;
  }

  const transporter = createMailTransporter();
  if (!transporter) return;

  const rows = [
    ["Name", subjectInfo.name],
    ["Email", subjectInfo.email],
    ["Role", subjectInfo.role],
    ["Time", formatTime(new Date())],
    ["IP address", req?.ip || "-"],
    ["Browser", String(req?.headers?.["user-agent"] || "unknown").slice(0, 300)],
    ["Unlocks at", formatTime(lockedUntil)],
  ];

  const html = `
      <p>${escapeHtml(alert.text)}</p>
      <table cellpadding="4">${rows
        .map(([label, value]) => `<tr><td><b>${escapeHtml(label)}</b></td><td>${escapeHtml(String(value || "-"))}</td></tr>`)
        .join("")}</table>
      <p>The lock ends by itself after ${LOCK_MINUTES} minutes.</p>`;

  transporter
    .sendMail({
      from: `"SSISM Portal Security" <${process.env.EMAIL_USER}>`,
      to,
      subject: alert.subject,
      html,
    })
    .catch((err) => {
      console.warn(`Account lock alert email failed for ${subjectInfo.email}:`, err?.message);
    });
};

/**
 * Checks password and applies 5-attempt / 15-min lockout for either a User or Student document.
 */
const checkPassword = async ({ Model, doc, password, req, isStudent = false }) => {
  if (typeof password !== "string" || !password) return { ok: false };

  const attempt = await countAttempt(Model, doc._id);
  if (attempt.blocked) return { ok: false, lockedUntil: attempt.lockedUntil };

  let match = false;
  if (doc.password) {
    match = await bcrypt.compare(password, doc.password);
  } else if (isStudent) {
    match = password === "ssism@123";
  }

  if (match) {
    await clearAttempts(Model, doc._id);
    return { ok: true };
  }

  if (attempt.lockedUntil) {
    const displayName = isStudent
      ? `${doc.firstName || ""} ${doc.lastName || ""}`.trim() || doc.email
      : doc.name;
    sendLockAlert(
      {
        id: doc._id,
        name: displayName,
        email: doc.email,
        role: isStudent ? "student" : doc.role,
        department: doc.department || "SSISM",
      },
      req,
      attempt.lockedUntil
    );
    return { ok: false, lockedUntil: attempt.lockedUntil };
  }

  return { ok: false };
};

const sendLocked = (res, lockedUntil) => {
  const retryAfterSeconds = Math.max(1, Math.ceil((new Date(lockedUntil).getTime() - Date.now()) / 1000));
  const minutes = Math.ceil(retryAfterSeconds / 60);
  res.set("Retry-After", String(retryAfterSeconds));
  return res.status(429).json({
    error: "ACCOUNT_LOCKED",
    message: `Too many wrong passwords. Your account is locked. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    retryAfterSeconds,
  });
};

const sendTwoFactorLockAlert = (subjectInfo, req, lockedUntil) =>
  sendLockAlert(subjectInfo, req, lockedUntil, TWO_FACTOR_ALERT);

module.exports = {
  MAX_FAILED_LOGINS,
  LOCK_MINUTES,
  checkPassword,
  countUnknownEmail,
  hideTiming,
  sendLocked,
  sendTwoFactorLockAlert,
};
