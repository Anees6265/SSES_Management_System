require("dotenv").config();
const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const FORMAT_VERSION = "v1";

const getMasterKey = () => {
  const raw = process.env.TWO_FACTOR_ENCRYPTION_KEY;
  if (!raw) {
    if (process.env.NODE_ENV === "test") {
      return crypto.createHash("sha256").update("sses-test-two-factor-key").digest();
    }
    throw new Error("TWO_FACTOR_ENCRYPTION_KEY is not configured");
  }
  const key = /^[0-9a-fA-F]{64}$/.test(raw.trim())
    ? Buffer.from(raw.trim(), "hex")
    : Buffer.from(raw.trim(), "base64");
  if (key.length !== 32) {
    throw new Error("TWO_FACTOR_ENCRYPTION_KEY must be 32 bytes (64 hex chars or base64)");
  }
  return key;
};

const deriveKey = (base, info) =>
  Buffer.from(crypto.hkdfSync("sha256", base, Buffer.alloc(0), Buffer.from(info), 32));

const encryptSecret = (plainText) => {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getMasterKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [FORMAT_VERSION, iv.toString("base64"), tag.toString("base64"), encrypted.toString("base64")].join(":");
};

const decryptSecret = (payload) => {
  const parts = String(payload || "").split(":");
  if (parts.length !== 4 || parts[0] !== FORMAT_VERSION) {
    throw new Error("Invalid encrypted secret format");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const decipher = crypto.createDecipheriv(ALGORITHM, getMasterKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
};

const BACKUP_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const generateBackupCode = () => {
  let code = "";
  for (let i = 0; i < 10; i++) {
    code += BACKUP_CODE_ALPHABET[crypto.randomInt(BACKUP_CODE_ALPHABET.length)];
  }
  return `${code.slice(0, 5)}-${code.slice(5)}`;
};

const normalizeBackupCode = (code) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

const hashBackupCode = (code) =>
  crypto
    .createHmac("sha256", deriveKey(getMasterKey(), "sses-2fa-backup-codes"))
    .update(normalizeBackupCode(code))
    .digest("hex");

const findBackupCodeIndex = (hashes, code) => {
  const candidate = Buffer.from(hashBackupCode(code), "hex");
  let found = -1;
  (hashes || []).forEach((h, i) => {
    const stored = Buffer.from(String(h), "hex");
    if (stored.length === candidate.length && crypto.timingSafeEqual(stored, candidate) && found === -1) {
      found = i;
    }
  });
  return found;
};

const getTempTokenSecret = () => {
  const base = process.env.JWT_SECRET || (process.env.NODE_ENV === "test" ? "default_secret" : "");
  if (!base) {
    throw new Error("JWT_SECRET is not configured");
  }
  return deriveKey(Buffer.from(base), "sses-2fa-temp-token").toString("hex");
};

module.exports = {
  encryptSecret,
  decryptSecret,
  generateBackupCode,
  hashBackupCode,
  findBackupCodeIndex,
  getTempTokenSecret,
};
