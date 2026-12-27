const { createMailTransporter } = require("../../services/emailService");
const twoFactorService = require("../../services/twoFactorService");
const loginLock = require("../../services/loginLockService");
const {
  getModelForSubjectType,
  resolveAuthSubject,
  findSubjectById,
  isSubjectActive,
  getSubjectDisplayInfo,
  buildLoginResponse,
} = require("../../services/authSessionService");

const { TwoFactorError } = twoFactorService;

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

const notifyTwoFactorEnabled = (subject, req) => {
  const email = subject?.doc?.email;
  if (!email || process.env.NODE_ENV === "test") return;
  const transporter = createMailTransporter();
  if (!transporter) return;

  const info = getSubjectDisplayInfo(subject.subjectType, subject.doc);
  const name = escapeHtml(info.name || "User");
  const ip = escapeHtml(req?.ip || "-");
  const time = escapeHtml(formatTimeIST(new Date()));
  const html = `
      <p>Hello ${name},</p>
      <p>Two-factor authentication was turned on for your SSISM Portal account.</p>
      <table cellpadding="4">
        <tr><td><b>Time</b></td><td>${time}</td></tr>
        <tr><td><b>IP address</b></td><td>${ip}</td></tr>
      </table>
      <p>If you did not do this, please contact your administrator immediately.</p>`;

  transporter
    .sendMail({
      from: `"SSISM Portal Security" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Two-factor authentication was turned on",
      html,
    })
    .catch((err) => {
      console.warn(`2FA enabled email failed for ${email}:`, err?.message);
    });
};

const sendError = (res, err) => {
  if (err instanceof TwoFactorError) {
    const body = { error: err.error, message: err.message, ...err.extra };
    if (err.extra && err.extra.retryAfterSeconds) {
      res.set("Retry-After", String(err.extra.retryAfterSeconds));
    }
    return res.status(err.status).json(body);
  }
  console.error(`2FA error: ${err && err.message}`);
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

const confirmPassword = async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw twoFactorService.ERR.userNotFound();

  const { subjectType, doc } = subject;
  const Model = getModelForSubjectType(subjectType);
  res.locals.loginSubject = subject;

  const { ok, lockedUntil } = await loginLock.checkPassword({
    Model,
    doc,
    password: req.body.password,
    req,
    isStudent: subjectType === "Student",
  });

  if (lockedUntil) {
    loginLock.sendLocked(res, lockedUntil);
    return null;
  }
  if (!ok) throw twoFactorService.ERR.wrongPassword();
  return subject;
};

const loadLoginSubject = async (req, res, verifyToken) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) throw twoFactorService.ERR.invalidTempToken();
  const decoded = verifyToken(token);

  const doc = await findSubjectById(decoded.subjectType, decoded.id);
  if (!doc || Number(doc.sessionVersion || 0) !== Number(decoded.sv || 0)) {
    throw twoFactorService.ERR.invalidTempToken();
  }
  if (!isSubjectActive(decoded.subjectType, doc)) {
    res.status(403).json({
      error: "USER_INACTIVE",
      message: "Your account has been deactivated. Contact admin.",
    });
    return null;
  }
  const subject = { subjectType: decoded.subjectType, doc, isDefaultPassword: Boolean(decoded.dp) };
  res.locals.loginSubject = subject;
  return subject;
};

const notifyReset = (target) => {
  if (!target?.email || process.env.NODE_ENV === "test") return;
  const transporter = createMailTransporter();
  if (!transporter) return;

  const name = escapeHtml(target.name || "User");
  const html = `
      <p>Hello ${name},</p>
      <p>An administrator has reset two-factor authentication on your SSISM Portal account.
      You have been signed out of all devices and any registered passkeys have been revoked.</p>
      <p>The next time you log in with your password, you will be asked to set up two-factor authentication again.
      If you did not ask for this, please contact your administrator immediately.</p>`;

  transporter
    .sendMail({
      from: `"SSISM Portal Security" <${process.env.EMAIL_USER}>`,
      to: target.email,
      subject: "Your two-factor authentication was reset",
      html,
    })
    .catch((err) => {
      console.warn(`2FA reset email failed for ${target.email}:`, err?.message);
    });
};

exports.status = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw twoFactorService.ERR.userNotFound();
  res.status(200).json(await twoFactorService.getStatus(subject.subjectType, subject.doc._id));
});

exports.setup = handle(async (req, res) => {
  const subject = await confirmPassword(req, res);
  if (!subject) return;
  res.status(200).json(await twoFactorService.setup(subject.subjectType, subject.doc._id));
});

exports.enable = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw twoFactorService.ERR.userNotFound();
  res.locals.loginSubject = subject;
  const result = await twoFactorService.enable(subject.subjectType, subject.doc._id, req.body.code);
  notifyTwoFactorEnabled(subject, req);
  res.status(200).json(result);
});

exports.regenerateBackupCodes = handle(async (req, res) => {
  const subject = await confirmPassword(req, res);
  if (!subject) return;
  res.status(200).json(
    await twoFactorService.regenerateBackupCodes(subject.subjectType, subject.doc._id, req.body.code)
  );
});

exports.loginSetup = handle(async (req, res) => {
  const subject = await loadLoginSubject(req, res, twoFactorService.verifySetupToken);
  if (!subject) return;
  res.status(200).json(await twoFactorService.setup(subject.subjectType, subject.doc._id));
});

exports.loginEnable = handle(async (req, res) => {
  const subject = await loadLoginSubject(req, res, twoFactorService.verifySetupToken);
  if (!subject) return;
  const { backupCodes } = await twoFactorService.enable(subject.subjectType, subject.doc._id, req.body.code);
  notifyTwoFactorEnabled(subject, req);
  const login = await buildLoginResponse({
    subjectType: subject.subjectType,
    doc: subject.doc,
    req,
    isDefaultPassword: subject.isDefaultPassword,
  });
  res.status(200).json({ backupCodes, login });
});

exports.loginWithTwoFactor = handle(async (req, res) => {
  const subject = await loadLoginSubject(req, res, twoFactorService.verifyTempToken);
  if (!subject) return;
  const { code, backupCode } = req.body;
  await twoFactorService.verifyLogin(subject.subjectType, subject.doc._id, { code, backupCode });
  const login = await buildLoginResponse({
    subjectType: subject.subjectType,
    doc: subject.doc,
    req,
    isDefaultPassword: subject.isDefaultPassword,
  });
  res.status(200).json(login);
});

const adminResetForType = (targetSubjectType) =>
  handle(async (req, res) => {
    const target = await twoFactorService.adminReset(targetSubjectType, req.params.id, req.user, req);
    notifyReset(target);
    const requesterId = req.user?.id || req.user?._id;
    const selfReset = Boolean(requesterId && target?.id && String(requesterId) === String(target.id));
    res.status(200).json({ success: true, message: "2FA has been reset", selfReset, target });
  });

exports.adminResetUser = adminResetForType("User");
exports.adminResetStudent = adminResetForType("Student");
