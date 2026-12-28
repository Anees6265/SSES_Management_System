require("dotenv").config();
const mongoose = require("mongoose");
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require("@simplewebauthn/server");
const UserPasskey = require("../models/auth/UserPasskey");
const PasskeyChallenge = require("../models/auth/PasskeyChallenge");
const { isAllowedOrigin } = require("../config/corsConfig");
const {
  findSubjectById,
  findLoginSubjectByEmail,
  isSubjectActive,
} = require("./authSessionService");

const CHALLENGE_TTL_MS = 2 * 60 * 1000;
const RP_NAME = process.env.WEBAUTHN_RP_NAME || "SSISM Student Portal";

class PasskeyError extends Error {
  constructor(status, error, message) {
    super(message);
    this.status = status;
    this.error = error;
  }
}

const ERR = {
  invalidChallenge: () =>
    new PasskeyError(400, "INVALID_CHALLENGE", "Passkey challenge is invalid or expired. Please try again."),
  invalidSignature: () =>
    new PasskeyError(401, "INVALID_PASSKEY", "Passkey verification failed. Please try again."),
  passkeyNotFound: () =>
    new PasskeyError(404, "PASSKEY_NOT_FOUND", "Passkey not found or has been revoked."),
  userNotFound: () =>
    new PasskeyError(404, "USER_NOT_FOUND", "Account not found."),
  userInactive: () =>
    new PasskeyError(403, "USER_INACTIVE", "Account is inactive, please contact your admin."),
  badInput: (msg) => new PasskeyError(400, "VALIDATION_ERROR", msg),
};

const requireActiveSubject = async (subjectType, subjectId) => {
  const doc = await findSubjectById(subjectType, subjectId);
  if (!doc) throw ERR.userNotFound();
  if (!isSubjectActive(subjectType, doc)) throw ERR.userInactive();
  return doc;
};

const findActivePasskey = async (credentialId, platform = "web") => {
  const pk = await UserPasskey.findOne({
    credentialId: String(credentialId).trim(),
    platform,
    revokedAt: null,
  });
  if (!pk) throw ERR.passkeyNotFound();
  return pk;
};

const formatPasskeySummary = (row) => ({
  id: row._id,
  credentialId: row.credentialId,
  platform: row.platform,
  deviceName: row.deviceName,
  lastUsedAt: row.lastUsedAt,
  createdAt: row.createdAt,
});

const resolveWebAuthnConfig = (req) => {
  const envOrigins = (process.env.WEBAUTHN_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const reqOrigin = req.headers.origin ? String(req.headers.origin).trim() : "";

  let expectedOrigins = [];
  if (envOrigins.length > 0) {
    expectedOrigins = envOrigins;
  } else if (reqOrigin) {
    if (!isAllowedOrigin(reqOrigin, { allowEmpty: false }) && process.env.NODE_ENV !== "test") {
      throw ERR.badInput("Origin is not allowed for WebAuthn");
    }
    expectedOrigins = [reqOrigin];
  } else if (process.env.NODE_ENV === "test") {
    expectedOrigins = ["http://localhost:5173"];
  }

  if (expectedOrigins.length === 0) {
    throw ERR.badInput("WebAuthn origin could not be determined");
  }

  let rpID = (process.env.WEBAUTHN_RP_ID || "").trim();
  if (!rpID) {
    try {
      rpID = new URL(reqOrigin || expectedOrigins[0]).hostname;
    } catch (_) {
      rpID = req.hostname || "localhost";
    }
  }

  return { rpID, rpName: RP_NAME, expectedOrigins };
};

const saveChallenge = async (challenge, flow, subjectType = null, subjectId = null) => {
  await PasskeyChallenge.create({
    challenge,
    subjectType,
    subjectId,
    flow,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
};

const consumeChallenge = async (challenge, flow, expectedSubjectType = null, expectedSubjectId = null) => {
  if (!challenge || typeof challenge !== "string") throw ERR.invalidChallenge();

  // Atomic findOneAndDelete prevents race-condition replay of a challenge
  const row = await PasskeyChallenge.findOneAndDelete({ challenge, flow });
  if (!row) throw ERR.invalidChallenge();

  const expired = new Date(row.expiresAt).getTime() <= Date.now();
  const typeMismatch = expectedSubjectType && row.subjectType && row.subjectType !== expectedSubjectType;
  const idMismatch =
    expectedSubjectId && row.subjectId && String(row.subjectId) !== String(expectedSubjectId);

  if (expired || typeMismatch || idMismatch) throw ERR.invalidChallenge();
  return row;
};

const getWebRegisterOptions = async (subjectType, subjectId, req) => {
  const doc = await requireActiveSubject(subjectType, subjectId);
  const existing = await UserPasskey.find({
    subjectType,
    subjectId: doc._id,
    platform: "web",
    revokedAt: null,
  })
    .select("credentialId transports")
    .lean();

  const displayName =
    subjectType === "Student"
      ? `${doc.firstName || ""} ${doc.lastName || ""}`.trim() || doc.email || doc.prkey
      : doc.name || doc.email;
  const userName = doc.email || doc.prkey || String(doc._id);

  const { rpID, rpName } = resolveWebAuthnConfig(req);
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userID: Buffer.from(`${subjectType}:${doc._id}`, "utf8"),
    userName,
    userDisplayName: displayName,
    attestationType: "none",
    excludeCredentials: existing.map((k) => ({
      id: k.credentialId,
      transports: Array.isArray(k.transports) && k.transports.length > 0 ? k.transports : undefined,
    })),
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "required",
      userVerification: "required",
    },
  });

  await saveChallenge(options.challenge, "web_register", subjectType, doc._id);
  return options;
};

const verifyWebRegister = async (subjectType, subjectId, body, req) => {
  const { response, deviceName } = body || {};
  let clientChallenge;
  try {
    const clientData = JSON.parse(
      Buffer.from(response.response.clientDataJSON, "base64url").toString("utf8")
    );
    clientChallenge = clientData.challenge;
  } catch (_) {
    throw ERR.invalidChallenge();
  }

  await consumeChallenge(clientChallenge, "web_register", subjectType, subjectId);

  const { rpID, expectedOrigins } = resolveWebAuthnConfig(req);
  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge: clientChallenge,
    expectedOrigin: expectedOrigins,
    expectedRPID: rpID,
    requireUserVerification: true,
  });

  if (!verification.verified || !verification.registrationInfo) {
    throw ERR.invalidSignature();
  }

  const { credential } = verification.registrationInfo;
  const saved = await UserPasskey.create({
    subjectType,
    subjectId,
    credentialId: credential.id,
    publicKey: Buffer.from(credential.publicKey).toString("base64"),
    counter: Number(credential.counter || 0),
    transports: Array.isArray(credential.transports) ? credential.transports : [],
    platform: "web",
    deviceName: deviceName ? String(deviceName).slice(0, 120) : "Web Browser",
    lastUsedAt: new Date(),
  });

  return formatPasskeySummary(saved);
};

const getWebLoginOptions = async (input, req) => {
  const { email, credentialId } = input && typeof input === "object" ? input : { email: input };
  let allowCredentials;
  let targetSubjectType = null;
  let targetSubjectId = null;

  if (credentialId) {
    const pk = await findActivePasskey(credentialId, "web");
    const doc = await findSubjectById(pk.subjectType, pk.subjectId);
    if (!doc || !isSubjectActive(pk.subjectType, doc)) throw ERR.passkeyNotFound();
    targetSubjectType = pk.subjectType;
    targetSubjectId = pk.subjectId;
    allowCredentials = [
      {
        id: pk.credentialId,
        transports: Array.isArray(pk.transports) && pk.transports.length > 0 ? pk.transports : undefined,
      },
    ];
  } else if (email) {
    const found = await findLoginSubjectByEmail(email);
    if (!found || !isSubjectActive(found.subjectType, found.doc)) throw ERR.passkeyNotFound();
    targetSubjectType = found.subjectType;
    targetSubjectId = found.doc._id;

    const passkeys = await UserPasskey.find({
      subjectType: targetSubjectType,
      subjectId: targetSubjectId,
      platform: "web",
      revokedAt: null,
    })
      .select("credentialId transports")
      .lean();

    if (passkeys.length === 0) throw ERR.passkeyNotFound();

    allowCredentials = passkeys.map((k) => ({
      id: k.credentialId,
      transports: Array.isArray(k.transports) && k.transports.length > 0 ? k.transports : undefined,
    }));
  }

  const { rpID } = resolveWebAuthnConfig(req);
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "required",
    ...(allowCredentials ? { allowCredentials } : {}),
  });
  options.hints = ["client-device"];

  await saveChallenge(options.challenge, "web_login", targetSubjectType, targetSubjectId);
  return options;
};

const verifyWebLogin = async (body, req) => {
  const { response } = body || {};
  let clientChallenge;
  try {
    const clientData = JSON.parse(
      Buffer.from(response.response.clientDataJSON, "base64url").toString("utf8")
    );
    clientChallenge = clientData.challenge;
  } catch (_) {
    throw ERR.invalidChallenge();
  }

  const passkey = await findActivePasskey(response.id, "web");
  await consumeChallenge(clientChallenge, "web_login", passkey.subjectType, passkey.subjectId);

  const { rpID, expectedOrigins } = resolveWebAuthnConfig(req);
  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: clientChallenge,
    expectedOrigin: expectedOrigins,
    expectedRPID: rpID,
    requireUserVerification: true,
    credential: {
      id: passkey.credentialId,
      publicKey: new Uint8Array(Buffer.from(passkey.publicKey, "base64")),
      counter: Number(passkey.counter || 0),
      transports:
        Array.isArray(passkey.transports) && passkey.transports.length > 0 ? passkey.transports : undefined,
    },
  });

  if (!verification.verified) throw ERR.invalidSignature();

  passkey.counter = Number(verification.authenticationInfo.newCounter ?? passkey.counter);
  passkey.lastUsedAt = new Date();
  await passkey.save();

  return { subjectType: passkey.subjectType, subjectId: passkey.subjectId };
};

const listSubjectPasskeys = async (subjectType, subjectId) => {
  const rows = await UserPasskey.find({
    subjectType,
    subjectId,
    revokedAt: null,
  })
    .select("_id credentialId platform deviceName lastUsedAt createdAt")
    .sort({ createdAt: -1 })
    .lean();

  return rows.map((row) => ({
    id: row._id,
    credentialId: row.credentialId,
    platform: row.platform,
    deviceName: row.deviceName,
    lastUsedAt: row.lastUsedAt,
    createdAt: row.createdAt,
  }));
};

const revokeSubjectPasskey = async (subjectType, subjectId, passkeyId) => {
  if (!mongoose.Types.ObjectId.isValid(passkeyId)) {
    throw ERR.badInput("Invalid passkey id");
  }
  const row = await UserPasskey.findOneAndUpdate(
    { _id: passkeyId, subjectType, subjectId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );
  if (!row) throw ERR.passkeyNotFound();
  return { success: true };
};

const revokeAllSubjectPasskeys = async (subjectType, subjectId) => {
  if (!subjectType || !subjectId) return;
  await UserPasskey.updateMany(
    { subjectType, subjectId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

module.exports = {
  PasskeyError,
  ERR,
  getWebRegisterOptions,
  verifyWebRegister,
  getWebLoginOptions,
  verifyWebLogin,
  listSubjectPasskeys,
  revokeSubjectPasskey,
  revokeAllSubjectPasskeys,
};
