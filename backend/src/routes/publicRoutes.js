const express = require("express");
const userController = require("../controllers/user/userController");
const studentAuthController = require("../controllers/student/studentAuthController");
const twoFactorController = require("../controllers/auth/twoFactorController");
const passkeyController = require("../controllers/auth/passkeyController");
const { validate } = require("../middlewares/validate");
const { twoFactorSchemas, validateTwoFactor } = require("../validators/twoFactorValidators");
const { passkeySchemas, validatePasskey } = require("../validators/passkeyValidators");
const {
  createLoginRateLimiters,
  createPasswordResetLimiter,
  createCampusSafePublicAuthLimiters,
} = require("../middlewares/rateLimiters");
const {
  loginSchema,
  studentLoginSchema,
  refreshTokenSchema,
  extendSessionSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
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

const twoFactorPublicLimiters = createCampusSafePublicAuthLimiters({
  windowMs: 15 * 60 * 1000,
  perActorMax: 30,
  ipCeilingMax: 300,
  keyPrefix: "2fa-public",
  message: "Too many two-factor authentication requests. Please wait 15 minutes before trying again.",
});

const passkeyPublicLimiters = createCampusSafePublicAuthLimiters({
  windowMs: 15 * 60 * 1000,
  perActorMax: 40,
  ipCeilingMax: 300,
  keyPrefix: "passkey-public",
  message: "Too many passkey requests. Please wait 15 minutes before trying again.",
});

// Staff & Portal Login (user signup is strictly protected inside userRoutes.js)
for (const prefix of ["/user", "/users"]) {
  router.post(`${prefix}/login`, ...loginLimiters, validate(loginSchema), userController.login);
  router.post(`${prefix}/refresh_token`, validate(refreshTokenSchema), userController.refreshAccessToken);
  router.post(`${prefix}/extend-session`, validate(extendSessionSchema), userController.extendSession);
  router.post(`${prefix}/extend_session`, validate(extendSessionSchema), userController.extendSession);
  router.post(`${prefix}/forgot_password`, forgotPasswordLimiter, validate(forgotPasswordSchema), userController.forgotPassword);
  router.post(`${prefix}/reset_password/:token`, forgotPasswordLimiter, validate(resetPasswordSchema), userController.resetPassword);
}

// Student Portal Login
router.post("/student-auth/login", ...loginLimiters, validate(studentLoginSchema), studentAuthController.studentLogin);

// Two-Factor Login & First-Login Mandatory Setup (temp/setup bearer tokens)
router.post("/login/2fa", ...twoFactorPublicLimiters, validateTwoFactor(twoFactorSchemas.loginWithTwoFactor), twoFactorController.loginWithTwoFactor);
router.post("/login/2fa/setup", ...twoFactorPublicLimiters, validateTwoFactor(twoFactorSchemas.loginSetup), twoFactorController.loginSetup);
router.post("/login/2fa/enable", ...twoFactorPublicLimiters, validateTwoFactor(twoFactorSchemas.enable), twoFactorController.loginEnable);

// WebAuthn Passkey Login (public challenge/assertion)
router.post("/passkey/web/login/options", ...passkeyPublicLimiters, validatePasskey(passkeySchemas.webLoginOptions), passkeyController.webLoginOptions);
router.post("/passkey/web/login/verify", ...passkeyPublicLimiters, validatePasskey(passkeySchemas.webLoginVerify), passkeyController.webLoginVerify);

module.exports = router;
