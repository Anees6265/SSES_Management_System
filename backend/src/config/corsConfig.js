const defaultAllowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  "http://localhost:5000",
  "http://localhost:5001",
  "https://sp-central.ssism.org",
  "http://sp-central.ssism.org",
  "https://iteg.ssism.org",
  "https://iteg-management-system.vercel.app",
  "https://iteg-management-system-nth9.vercel.app",
  "https://sses-management-system.vercel.app",
];

const envOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((u) => u.trim().replace(/\/api\/?$/, ""))
  .filter(Boolean);

const clientOrigins = (process.env.CLIENT_BASE_URL || "")
  .split(",")
  .map((u) => {
    try {
      return new URL(u.trim()).origin;
    } catch {
      return u.trim();
    }
  })
  .filter(Boolean);

const extraOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((u) => u.trim().replace(/\/api\/?$/, ""))
  .filter(Boolean);

const allowedOriginsSet = new Set([
  ...defaultAllowedOrigins,
  ...envOrigins,
  ...clientOrigins,
  ...extraOrigins,
]);

const isAllowedOrigin = (origin, { allowEmpty = true } = {}) => {
  if (!origin) return allowEmpty;
  if (process.env.CORS_ALLOW_ALL === "true") return true;
  if (allowedOriginsSet.has(origin)) return true;
  if (/^https?:\/\/iteg-management-system.*\.vercel\.app$/.test(origin)) return true;
  if (/^https?:\/\/sses-management-system.*\.vercel\.app$/.test(origin)) return true;
  if (/^https?:\/\/.*\.ssism\.org(:[0-9]+)?$/.test(origin)) return true;
  if (/^https?:\/\/.*\.elb\.amazonaws\.com(:[0-9]+)?$/.test(origin)) return true;
  if (/^https?:\/\/.*\.compute\.amazonaws\.com(:[0-9]+)?$/.test(origin)) return true;
  if (/^https?:\/\/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(:[0-9]+)?$/.test(origin)) return true;
  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin, { allowEmpty: true })) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for unauthorized origin: ${origin}`));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-Client-Public-IP"],
};

module.exports = {
  isAllowedOrigin,
  corsOptions,
  allowedOriginsSet,
};
