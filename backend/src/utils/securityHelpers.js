/**
 * Escapes RegExp special characters from untrusted user input to prevent ReDoS / regex injection.
 */
const escapeRegex = (str = "") =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Picks only whitelisted keys from an object to prevent mass-assignment.
 */
const pickAllowed = (source = {}, allowedKeys = []) => {
  const result = {};
  if (!source || typeof source !== "object") return result;
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
};

module.exports = {
  escapeRegex,
  pickAllowed,
};
