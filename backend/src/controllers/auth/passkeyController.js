const passkeyService = require("../../services/passkeyService");
const twoFactorService = require("../../services/twoFactorService");
const loginLock = require("../../services/loginLockService");
const { createMailTransporter } = require("../../services/emailService");
const {
  getModelForSubjectType,
  resolveAuthSubject,
  findSubjectById,
  isSubjectActive,
  getSubjectDisplayInfo,
  buildLoginResponse,
} = require("../../services/authSessionService");

const { PasskeyError } = passkeyService;
const { TwoFactorError } = twoFactorService;
const STEP_UP_MAX_AGE_SECONDS = 10 * 60;

const escapeHtml = (str = "") =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatTimeIST = (date = new Date()) => {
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

const notifyPasskeyAdded = (subject, deviceName, req) => {
  const email = subject?.doc?.email;
  if (!email || process.env.NODE_ENV === "test") return;
  const transporter = createMailTransporter();
  if (!transporter) return;

  const info = getSubjectDisplayInfo(subject.subjectType, subject.doc);
  const name = escapeHtml(info.name || "User");
  const device = escapeHtml(deviceName || "Web Browser");
  const ip = escapeHtml(req?.ip || "-");
  const time = escapeHtml(formatTimeIST(new Date()));
  const html = `
      <p>Hello ${name},</p>
      <p>A passkey was added to your SSISM Portal account.</p>
      <table cellpadding="4">
        <tr><td><b>Device</b></td><td>${device}</td></tr>
        <tr><td><b>Time</b></td><td>${time}</td></tr>
        <tr><td><b>IP address</b></td><td>${ip}</td></tr>
      </table>
      <p>If you did not add this passkey, revoke it from Security (2FA) and contact your administrator immediately.</p>`;

  transporter
    .sendMail({
      from: `"SSISM Portal Security" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "A passkey was added to your account",
      html,
    })
    .catch((err) => {
      console.warn(`Passkey added email failed for ${email}:`, err?.message);
    });
};

const sendError = (res, err) => {
  if (err instanceof PasskeyError) {
    return res.status(err.status).json({ error: err.error, message: err.message });
  }
  if (err instanceof TwoFactorError) {
    const body = { error: err.error, message: err.message, ...err.extra };
    if (err.extra && err.extra.retryAfterSeconds) {
      res.set("Retry-After", String(err.extra.retryAfterSeconds));
    }
    return res.status(err.status).json(body);
  }
  console.error(`Passkey error: ${err && err.message}`);
  return res.status(500).json({ error: "INTERNAL_ERROR", message: "Something went wrong, please try again" });
};

const handle = (action) => async (req, res) => {
  try {
    await action(req, res);
  } catch (err) {
    if (err && err.newLockUntil && res.locals.loginSubject) {
      const { subjectType, doc } = res.locals.loginSubject;
      loginLock.sendTwoFactorLockAlert(getSubjectDisplayInfo(subjectType, doc), req, err.newLockUntil);
    }
    sendError(res, err);
  }
};

const remainingLockSeconds = (lockedUntil) => {
  if (!lockedUntil) return 0;
  const ms = new Date(lockedUntil).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 1000) : 0;
};

exports.webRegisterOptions = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user, { includeSecrets: true });
  if (!subject) throw passkeyService.ERR.userNotFound();
  res.locals.loginSubject = subject;

  const { subjectType, doc } = subject;
  const tokenIat = Number(req.user?.iat || 0);
  const tokenAgeSeconds = tokenIat > 0 ? Math.floor(Date.now() / 1000) - tokenIat : 0;

  if (tokenAgeSeconds > STEP_UP_MAX_AGE_SECONDS) {
    const requiresTwoFactor = Boolean(doc.twoFactorEnabled);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const code =
      req.body?.code !== undefined && req.body?.code !== null ? String(req.body.code).trim() : "";

    if (!password || (requiresTwoFactor && !code)) {
      return res.status(403).json({
        error: "REAUTH_REQUIRED",
        requiresPassword: true,
        requiresTwoFactor,
        message: requiresTwoFactor
          ? "Please confirm your password and 6-digit code to add a passkey."
          : "Please confirm your password to add a passkey.",
      });
    }

    const Model = getModelForSubjectType(subjectType);
    const { ok, lockedUntil } = await loginLock.checkPassword({
      Model,
      doc,
      password,
      req,
      isStudent: subjectType === "Student",
    });
    if (lockedUntil) {
      return loginLock.sendLocked(res, lockedUntil);
    }
    if (!ok) {
      throw twoFactorService.ERR.wrongPassword();
    }

    if (requiresTwoFactor) {
      if (!/^\d{6}$/.test(code)) {
        throw twoFactorService.ERR.wrongCode();
      }
      await twoFactorService.verifyLogin(subjectType, doc._id, { code });
    }
  }

  res.status(200).json(await passkeyService.getWebRegisterOptions(subjectType, doc._id, req));
});

exports.webRegisterVerify = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw passkeyService.ERR.userNotFound();
  const saved = await passkeyService.verifyWebRegister(subject.subjectType, subject.doc._id, req.body, req);
  notifyPasskeyAdded(subject, saved?.deviceName, req);
  res.status(200).json(saved);
});

exports.webLoginOptions = handle(async (req, res) => {
  res.status(200).json(await passkeyService.getWebLoginOptions(req.body || {}, req));
});

exports.webLoginVerify = handle(async (req, res) => {
  const { subjectType, subjectId } = await passkeyService.verifyWebLogin(req.body, req);
  const doc = await findSubjectById(subjectType, subjectId);
  if (!doc) {
    return res.status(404).json({ error: "USER_NOT_FOUND", message: "Account not found" });
  }
  if (!isSubjectActive(subjectType, doc)) {
    return res.status(403).json({
      error: "USER_INACTIVE",
      message: "Your account has been deactivated. Contact admin.",
    });
  }

  // Enforce active password lockout (cannot bypass with passkey)
  if (remainingLockSeconds(doc.loginLockedUntil) > 0) {
    return loginLock.sendLocked(res, doc.loginLockedUntil);
  }

  // Enforce active 2FA lockout (cannot bypass with passkey — fixes MAIL-05 note)
  const twoFactorLockSecs = remainingLockSeconds(doc.twoFactorLockedUntil);
  if (twoFactorLockSecs > 0) {
    res.set("Retry-After", String(twoFactorLockSecs));
    return res.status(429).json({
      error: "LOCKED",
      message: "Too many wrong codes. Two-factor authentication is temporarily locked.",
      retryAfterSeconds: twoFactorLockSecs,
    });
  }

  // Enforce mandatory 2FA setup (cannot bypass setup with passkey — fixes KEY-13)
  const role = subjectType === "Student" ? "student" : doc.role;
  if (doc.twoFactorEnabled !== true && twoFactorService.isRequiredForRole(role)) {
    const setupToken = twoFactorService.issueSetupToken({
      subjectType,
      id: doc._id,
      sessionVersion: doc.sessionVersion,
    });
    return res.status(200).json({ twoFactorSetupRequired: true, setupToken });
  }

  const login = await buildLoginResponse({ subjectType, doc, req });
  res.status(200).json(login);
});

exports.list = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw passkeyService.ERR.userNotFound();
  const passkeys = await passkeyService.listSubjectPasskeys(subject.subjectType, subject.doc._id);
  res.status(200).json({ passkeys });
});

exports.revoke = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw passkeyService.ERR.userNotFound();
  res.status(200).json(await passkeyService.revokeSubjectPasskey(subject.subjectType, subject.doc._id, req.params.id));
});
