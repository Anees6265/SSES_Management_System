const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middlewares/authMiddleware");
const { passkeySchemas, validatePasskey } = require("../validators/passkeyValidators");
const passkeyController = require("../controllers/auth/passkeyController");

router.post(
  "/web/register/options",
  verifyToken,
  validatePasskey(passkeySchemas.webRegisterOptions),
  passkeyController.webRegisterOptions
);
router.post(
  "/web/register/verify",
  verifyToken,
  validatePasskey(passkeySchemas.webRegisterVerify),
  passkeyController.webRegisterVerify
);
router.get("/list", verifyToken, passkeyController.list);
router.delete("/:id", verifyToken, validatePasskey(passkeySchemas.revoke), passkeyController.revoke);

module.exports = router;
