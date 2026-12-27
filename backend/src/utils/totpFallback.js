const crypto = require("crypto");

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIOD_SECONDS = 30;

const base32Encode = (buf) => {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
};

const base32Decode = (str) => {
  const clean = String(str || "").toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("Invalid base32 character");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
};

const totpAtStep = (secret, step) => {
  const key = base32Decode(secret);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, "0");
};

const generateSecret = () => base32Encode(crypto.randomBytes(20));

const generateSync = ({ secret, stepOffset = 0 }) =>
  totpAtStep(secret, Math.floor(Date.now() / 1000 / PERIOD_SECONDS) + stepOffset);

const generateURI = ({ issuer, label, secret }) => {
  const encIssuer = encodeURIComponent(issuer);
  const encLabel = encodeURIComponent(`${issuer}:${label}`);
  return `otpauth://totp/${encLabel}?secret=${encodeURIComponent(secret)}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=${PERIOD_SECONDS}`;
};

const verify = async ({ secret, token, epochTolerance = 30, afterTimeStep = null }) => {
  const nowSec = Math.floor(Date.now() / 1000);
  const minStep = Math.floor((nowSec - epochTolerance) / PERIOD_SECONDS);
  const maxStep = Math.floor((nowSec + epochTolerance) / PERIOD_SECONDS);

  for (let step = minStep; step <= maxStep; step++) {
    if (afterTimeStep !== null && afterTimeStep !== undefined && step <= Number(afterTimeStep)) {
      continue;
    }
    const expected = totpAtStep(secret, step);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(token)))) {
      return { valid: true, timeStep: step };
    }
  }
  return { valid: false };
};

module.exports = {
  generateSecret,
  generateSync,
  generateURI,
  verify,
};
