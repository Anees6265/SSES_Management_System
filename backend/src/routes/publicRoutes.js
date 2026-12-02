const express = require("express");
const passport = require("passport");
const rateLimit = require("express-rate-limit");
const userController = require("../controllers/user/userController");
const studentAuthController = require("../controllers/student/studentAuthController");
const { sendOtpToEmail, verifyEmailOtp } = require("../controllers/user/otpController");
const { isAllowedOrigin } = require("../config/corsConfig");
const { validate } = require("../middlewares/validate");
const {
  createLoginRateLimiters,
  createPasswordResetLimiter,
} = require("../middlewares/rateLimiters");
const {
  signupSchema,
  loginSchema,
  studentLoginSchema,
  refreshTokenSchema,
  extendSessionSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  otpSendSchema,
  otpVerifySchema,
} = require("../validators/authValidators");

const router = express.Router();

// ============================================================================
// PUBLIC / OPEN APIs (Explicitly separated from authenticated/RBAC routes)
// ============================================================================

const loginLimiters = createLoginRateLimiters({
  windowMs: 15 * 60 * 1000,
  accountMax: 10,
  ipFailedCeiling: 100,
});

const forgotPasswordLimiter = createPasswordResetLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many password reset requests for this account. Please try again after 15 minutes.",
});

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: { message: "Too many OTP requests from this IP. Please try again after 10 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

const getGoogleCallbackUrl = (req) => {
  const configured = process.env.GOOGLE_CALLBACK_URL;
  const host = req.get("host") || `localhost:${process.env.PORT || 5001}`;
  const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const dynamicCallback = `${protocol}://${host}/api/user/google/callback`;

  if (configured && !configured.includes("your-backend-vercel-url")) {
    const isReqLocal = host.includes("localhost") || host.includes("127.0.0.1");
    const isConfigLocal = configured.includes("localhost") || configured.includes("127.0.0.1");
    if (isReqLocal === isConfigLocal) {
      return configured;
    }
  }
  return dynamicCallback;
};

// Staff & Portal Login / Registration (signup requires superadmin/admin JWT once users exist)
for (const prefix of ["/user", "/users"]) {
  router.post(`${prefix}/signup`, validate(signupSchema), userController.createUser);
  router.post(`${prefix}/login`, ...loginLimiters, validate(loginSchema), userController.login);
  router.post(`${prefix}/refresh_token`, validate(refreshTokenSchema), userController.refreshAccessToken);
  router.post(`${prefix}/extend-session`, validate(extendSessionSchema), userController.extendSession);
  router.post(`${prefix}/extend_session`, validate(extendSessionSchema), userController.extendSession);
  router.post(`${prefix}/forgot_password`, forgotPasswordLimiter, validate(forgotPasswordSchema), userController.forgotPassword);
  router.post(`${prefix}/reset_password/:token`, forgotPasswordLimiter, validate(resetPasswordSchema), userController.resetPassword);

  // Google OAuth
  router.get(`${prefix}/google`, (req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      return res.status(503).json({
        success: false,
        message: "Google OAuth is not configured on the server. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the .env file.",
      });
    }

    let origin = req.query.origin;
    if (!origin && req.headers.referer) {
      try {
        origin = new URL(req.headers.referer).origin;
      } catch (_) {
        origin = null;
      }
    }
    if (origin && !isAllowedOrigin(origin, { allowEmpty: false })) {
      origin = null;
    }

    const state = Buffer.from(JSON.stringify({ origin })).toString("base64");
    const callbackURL = getGoogleCallbackUrl(req);

    passport.authenticate("google", {
      scope: ["profile", "email"],
      prompt: "select_account",
      callbackURL,
      state,
    })(req, res, next);
  });

  router.get(`${prefix}/google/callback`, (req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      return res.status(503).json({
        success: false,
        message: "Google OAuth is not configured on the server.",
      });
    }

    let redirectBase = "";
    if (req.query.state) {
      try {
        const decodedState = JSON.parse(Buffer.from(req.query.state, "base64").toString("utf-8"));
        if (decodedState?.origin && isAllowedOrigin(decodedState.origin, { allowEmpty: false })) {
          redirectBase = `${decodedState.origin}/google-success`;
        }
      } catch (_) {}
    }
    if (!redirectBase) {
      redirectBase = process.env.GOOGLE_REDIRECT_URI || "http://localhost:5173/google-success";
    }

    const callbackURL = getGoogleCallbackUrl(req);
    passport.authenticate("google", { session: false, callbackURL }, (err, user, info) => {
      if (err || !user) {
        console.error("Passport Google Auth Failed:", err || info);
        const errorMsg = err?.message || info?.message || "Google authentication failed";
        return res.redirect(`${redirectBase}?error=auth_failed&message=${encodeURIComponent(errorMsg)}`);
      }
      req.user = user;
      return userController.googleAuthCallback(req, res, next);
    })(req, res, next);
  });
}

// OTP Authentication
router.post("/user/otp/send", otpLimiter, validate(otpSendSchema), sendOtpToEmail);
router.post("/user/otp/verify", otpLimiter, validate(otpVerifySchema), verifyEmailOtp);

// Student Portal Login
router.post("/student-auth/login", ...loginLimiters, validate(studentLoginSchema), studentAuthController.studentLogin);

module.exports = router;
