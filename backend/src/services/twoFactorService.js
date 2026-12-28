require("dotenv").config();
const jwt = require("jsonwebtoken");
const QRCode = require("qrcode");
let otplib = null;
const loadOtplib = () => {
  if (!otplib) {
    try {
      otplib = require("otplib");
    } catch (err) {
      // Jest's CJS loader cannot require ESM dependencies (@scure/base) inside otplib v13
      otplib = require("../utils/totpFallback");
    }
  }
  return otplib;
};

const {
  encryptSecret,
  decryptSecret,
  generateBackupCode,
  hashBackupCode,
  findBackupCodeIndex,
  getTempTokenSecret,
} = require("../utils/twoFactorCrypto");
const {
  getModelForSubjectType,
  findSubjectById,
  invalidateSessionCache,
} = require("./authSessionService");
const { logActivity } = require("./activityLoggerService");

const ISSUER = process.env.TWO_FACTOR_ISSUER || "SSISM Student Portal";
const EPOCH_TOLERANCE_SECONDS = 30;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const BACKUP_CODE_COUNT = 10;
const TEMP_TOKEN_TTL_SECONDS = 5 * 60;
const TEMP_TOKEN_TYPE = "2fa_temp";
const SETUP_TOKEN_TTL_SECONDS = 15 * 60;
const SETUP_TOKEN_TYPE = "2fa_setup";

// Mandatory for all users (Staff, Admin, Faculty, and Students) on first login
const isRequiredForRole = () => true;

class TwoFactorError extends Error {
  constructor(status, error, message, extra = {}) {
    super(message);
    this.status = status;
    this.error = error;
    this.extra = extra;
  }
}

const ERR = {
  wrongPassword: () => new TwoFactorError(401, "WRONG_PASSWORD", "Password is incorrect"),
  wrongCode: () => new TwoFactorError(401, "WRONG_CODE", "The code is incorrect or has already been used"),
  locked: (retryAfterSeconds) =>
    new TwoFactorError(429, "LOCKED", "Too many wrong codes. Two-factor authentication is temporarily locked.", {
      retryAfterSeconds,
    }),
  alreadyEnabled: () => new TwoFactorError(409, "ALREADY_ENABLED", "Two-factor authentication is already enabled"),
  notEnabled: (message = "Two-factor authentication is not enabled") =>
    new TwoFactorError(400, "NOT_ENABLED", message),
  userNotFound: () => new TwoFactorError(404, "USER_NOT_FOUND", "User not found"),
  tempTokenExpired: () =>
    new TwoFactorError(401, "TEMP_TOKEN_EXPIRED", "Your login session expired. Please log in again."),
  invalidTempToken: () => new TwoFactorError(401, "INVALID_TEMP_TOKEN", "Invalid login session. Please log in again."),
};

const lockRemainingSeconds = (doc) => {
  if (!doc.twoFactorLockedUntil) return 0;
  const ms = new Date(doc.twoFactorLockedUntil).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 1000) : 0;
};

const createBackupCodes = () => {
  const codes = [];
  while (codes.length < BACKUP_CODE_COUNT) {
    const code = generateBackupCode();
    if (!codes.includes(code)) codes.push(code);
  }
  return { codes, hashes: codes.map(hashBackupCode) };
};

const verifyTotp = async (encryptedSecret, code, lastTimeStep) => {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const options = {
    secret: decryptSecret(encryptedSecret),
    token: code,
    epochTolerance: EPOCH_TOLERANCE_SECONDS,
  };
  if (lastTimeStep !== null && lastTimeStep !== undefined) {
    options.afterTimeStep = Number(lastTimeStep);
  }
  try {
    const result = await loadOtplib().verify(options);
    return result && result.valid ? result.timeStep : null;
  } catch (err) {
    console.warn(`2FA code verification error: ${err?.name || err?.message}`);
    return null;
  }
};

const checkSecondFactor = async (Model, doc, input, opts = {}) => {
  const { allowBackupCode = false, secretField = "twoFactorSecret", ignoreLastTimeStep = false } = opts;

  const remaining = lockRemainingSeconds(doc);
  if (remaining > 0) return { ok: false, error: ERR.locked(remaining) };

  const updates = {};
  let method = null;

  if (input.code !== undefined && input.code !== null && input.code !== "") {
    const lastTimeStep = ignoreLastTimeStep ? null : doc.lastTimeStep;
    const timeStep = await verifyTotp(doc[secretField], String(input.code), lastTimeStep);
    if (timeStep !== null) {
      method = "totp";
      updates.lastTimeStep = timeStep;
    }
  } else if (allowBackupCode && input.backupCode) {
    const hashes = Array.isArray(doc.backupCodes) ? [...doc.backupCodes] : [];
    const index = findBackupCodeIndex(hashes, input.backupCode);
    if (index !== -1) {
      method = "backup_code";
      hashes.splice(index, 1);
      updates.backupCodes = hashes;
    }
  }

  if (method) {
    updates.twoFactorFailedAttempts = 0;
    updates.twoFactorLockedUntil = null;
    await Model.findByIdAndUpdate(doc._id, { $set: updates });
    return { ok: true, method };
  }

  // Atomic increment so parallel requests cannot exceed MAX_FAILED_ATTEMPTS
  const updated = await Model.findByIdAndUpdate(
    doc._id,
    { $inc: { twoFactorFailedAttempts: 1 } },
    { new: true, select: "twoFactorFailedAttempts twoFactorLockedUntil" }
  ).lean();

  const attempts = Number(updated?.twoFactorFailedAttempts || 0);
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = new Date(Date.now() + LOCK_DURATION_MS);
    await Model.findByIdAndUpdate(doc._id, {
      $set: { twoFactorFailedAttempts: 0, twoFactorLockedUntil: lockedUntil },
    });
    const error = ERR.locked(Math.ceil(LOCK_DURATION_MS / 1000));
    error.newLockUntil = lockedUntil;
    return { ok: false, error };
  }

  return { ok: false, error: ERR.wrongCode() };
};

const getStatus = async (subjectType, subjectId) => {
  const doc = await findSubjectById(subjectType, subjectId, { includeSecrets: true });
  if (!doc) throw ERR.userNotFound();
  const enabled = Boolean(doc.twoFactorEnabled);
  const codes = Array.isArray(doc.backupCodes) ? doc.backupCodes : [];
  return { enabled, backupCodesLeft: enabled ? codes.length : 0 };
};

const setup = async (subjectType, subjectId) => {
  const Model = getModelForSubjectType(subjectType);
  const doc = await findSubjectById(subjectType, subjectId, { includeSecrets: true });
  if (!doc) throw ERR.userNotFound();
  if (doc.twoFactorEnabled) throw ERR.alreadyEnabled();

  const { generateSecret, generateURI } = loadOtplib();
  const secret = generateSecret();
  const accountLabel = doc.email || doc.prkey || String(doc._id);
  const otpauthUri = generateURI({ issuer: ISSUER, label: accountLabel, secret });
  const qr = await QRCode.toDataURL(otpauthUri);

  await Model.findByIdAndUpdate(doc._id, {
    $set: { twoFactorPendingSecret: encryptSecret(secret) },
  });

  return { qr, manualKey: secret };
};

const enable = async (subjectType, subjectId, code) => {
  const Model = getModelForSubjectType(subjectType);
  const doc = await findSubjectById(subjectType, subjectId, { includeSecrets: true });
  if (!doc) throw ERR.userNotFound();
  if (doc.twoFactorEnabled) throw ERR.alreadyEnabled();
  if (!doc.twoFactorPendingSecret) {
    throw ERR.notEnabled("Two-factor setup has not been started. Call /2fa/setup first.");
  }

  const check = await checkSecondFactor(Model, doc, { code }, {
    secretField: "twoFactorPendingSecret",
    ignoreLastTimeStep: true,
  });
  if (!check.ok) throw check.error;

  const { codes, hashes } = createBackupCodes();
  await Model.findByIdAndUpdate(doc._id, {
    $set: {
      twoFactorEnabled: true,
      twoFactorSecret: doc.twoFactorPendingSecret,
      twoFactorPendingSecret: null,
      backupCodes: hashes,
    },
  });

  return { backupCodes: codes };
};

const verifyLogin = async (subjectType, subjectId, { code, backupCode }) => {
  const Model = getModelForSubjectType(subjectType);
  const doc = await findSubjectById(subjectType, subjectId, { includeSecrets: true });
  if (!doc) throw ERR.userNotFound();
  if (!doc.twoFactorEnabled) throw ERR.notEnabled();

  const check = await checkSecondFactor(Model, doc, { code, backupCode }, { allowBackupCode: true });
  if (!check.ok) throw check.error;
  return { method: check.method };
};

const regenerateBackupCodes = async (subjectType, subjectId, code) => {
  const Model = getModelForSubjectType(subjectType);
  const doc = await findSubjectById(subjectType, subjectId, { includeSecrets: true });
  if (!doc) throw ERR.userNotFound();
  if (!doc.twoFactorEnabled) throw ERR.notEnabled();

  const check = await checkSecondFactor(Model, doc, { code });
  if (!check.ok) throw check.error;

  const { codes, hashes } = createBackupCodes();
  await Model.findByIdAndUpdate(doc._id, { $set: { backupCodes: hashes } });
  return { backupCodes: codes };
};

const adminReset = async (targetSubjectType, targetId, adminUser, req = null) => {
  const Model = getModelForSubjectType(targetSubjectType);
  const target = await Model.findById(targetId);
  if (!target) throw ERR.userNotFound();

  const updateFields = {
    twoFactorEnabled: false,
    twoFactorSecret: null,
    twoFactorPendingSecret: null,
    lastTimeStep: null,
    backupCodes: [],
    twoFactorFailedAttempts: 0,
    twoFactorLockedUntil: null,
    sessionEndReason: "TWO_FACTOR_RESET",
  };
  if (targetSubjectType === "User") {
    updateFields.refreshToken = null;
  }

  await Model.findByIdAndUpdate(target._id, {
    $set: updateFields,
    $inc: { sessionVersion: 1 },
  });
  invalidateSessionCache(target._id);

  const passkeyService = require("./passkeyService");
  await passkeyService.revokeAllSubjectPasskeys(targetSubjectType, target._id);

  const targetName =
    targetSubjectType === "Student"
      ? `${target.firstName || ""} ${target.lastName || ""}`.trim() || target.email
      : target.name;

  try {
    logActivity({
      req,
      user: adminUser,
      action: "UPDATE",
      module: targetSubjectType === "Student" ? "Students" : "User Management",
      description: `Admin ${adminUser.name || adminUser.email} reset 2FA & passkeys for ${targetSubjectType.toLowerCase()} ${targetName} (${target.email || target._id})`,
      status: "SUCCESS",
      severity: "WARNING",
      meta: {
        event: "ADMIN_RESET_2FA",
        targetSubjectType,
        targetId: target._id,
        targetEmail: target.email,
      },
    });
  } catch (_) {}

  return {
    id: target._id,
    email: target.email,
    name: targetName,
    subjectType: targetSubjectType,
  };
};

const issueLoginToken = (typ, expiresIn) => ({
  subjectType,
  id,
  sessionVersion,
  isDefaultPassword = false,
}) =>
  jwt.sign(
    {
      typ,
      subjectType,
      id: String(id),
      sv: Number(sessionVersion || 0),
      ...(isDefaultPassword ? { dp: true } : {}),
    },
    getTempTokenSecret(),
    { expiresIn }
  );

const verifyLoginToken = (typ) => (token) => {
  try {
    const decoded = jwt.verify(token, getTempTokenSecret());
    if (decoded.typ !== typ || !decoded.id || !decoded.subjectType) {
      throw ERR.invalidTempToken();
    }
    return decoded;
  } catch (err) {
    if (err instanceof TwoFactorError) throw err;
    if (err.name === "TokenExpiredError") throw ERR.tempTokenExpired();
    throw ERR.invalidTempToken();
  }
};

const issueTempToken = issueLoginToken(TEMP_TOKEN_TYPE, TEMP_TOKEN_TTL_SECONDS);
const verifyTempToken = verifyLoginToken(TEMP_TOKEN_TYPE);
const issueSetupToken = issueLoginToken(SETUP_TOKEN_TYPE, SETUP_TOKEN_TTL_SECONDS);
const verifySetupToken = verifyLoginToken(SETUP_TOKEN_TYPE);

module.exports = {
  TwoFactorError,
  ERR,
  getStatus,
  setup,
  isRequiredForRole,
  enable,
  verifyLogin,
  regenerateBackupCodes,
  adminReset,
  issueTempToken,
  verifyTempToken,
  issueSetupToken,
  verifySetupToken,
};
