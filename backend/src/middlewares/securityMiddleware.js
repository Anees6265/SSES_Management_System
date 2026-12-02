const mongoSanitize = require("express-mongo-sanitize");
const hpp = require("hpp");
const { rateLimit } = require("express-rate-limit");
const { getClientIpKey } = require("./rateLimiters");

const SQLI_QUERY_PATTERNS = [
  /(\%27|\')\s*(?:or|and)\s+[\w'"]+\s*=\s*[\w'"]+/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\b(?:select\s+.+\s+from|insert\s+into|delete\s+from|drop\s+(?:table|database)|alter\s+table)\b/i,
  /(?:;|\/\*|\*\/|--)\s*(?:select|drop|delete|insert|update|exec|union)\b/i,
  /\b(?:sleep|benchmark|waitfor\s+delay)\s*\(/i,
];

const hasSqlInjectionPattern = (value) => {
  if (typeof value === "string") {
    return SQLI_QUERY_PATTERNS.some((re) => re.test(value));
  }
  if (Array.isArray(value)) {
    return value.some(hasSqlInjectionPattern);
  }
  if (value && typeof value === "object") {
    return Object.values(value).some(hasSqlInjectionPattern);
  }
  return false;
};

const hasDangerousMongoOperator = (value) => {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasDangerousMongoOperator);
  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".")) {
      return true;
    }
    if (hasDangerousMongoOperator(value[key])) return true;
  }
  return false;
};

/**
 * Blocks SQL injection signatures in query/params and any residual MongoDB `$`/`.` operator keys.
 */
const sqlAndNoSqlGuard = (req, res, next) => {
  if (hasSqlInjectionPattern(req.query) || hasSqlInjectionPattern(req.params)) {
    return res.status(400).json({
      success: false,
      message: "Blocked: Suspicious SQL/query pattern detected.",
    });
  }

  if (
    hasDangerousMongoOperator(req.query) ||
    hasDangerousMongoOperator(req.params)
  ) {
    return res.status(400).json({
      success: false,
      message: "Blocked: Invalid query operator detected.",
    });
  }

  next();
};

const mongoSanitizeMiddleware = mongoSanitize({
  replaceWith: "_",
});

const hppMiddleware = hpp({
  whitelist: ["status", "course", "courses", "sessionIds", "taskIds"],
});

const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1500,
  keyGenerator: (req) => `global:${getClientIpKey(req)}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this network. Please try again shortly.",
  },
});

module.exports = {
  mongoSanitizeMiddleware,
  hppMiddleware,
  sqlAndNoSqlGuard,
  globalApiLimiter,
};
