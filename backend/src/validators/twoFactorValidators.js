const { Joi, objectId } = require("../middlewares/validate");

const password = Joi.string().max(200).required().messages({
  "any.required": "password is required",
  "string.empty": "password is required",
  "string.max": "password is too long",
  "*": "password is invalid",
});

const sixDigitCode = Joi.any()
  .empty(Joi.valid("", null))
  .custom((value, helpers) => {
    const code = typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
    return /^\d{6}$/.test(code) ? code : helpers.error("any.invalid");
  })
  .messages({ "any.required": "code is required", "any.invalid": "code must be 6 digits" });

const backupCode = Joi.string()
  .empty(Joi.valid("", null))
  .trim()
  .pattern(/^[A-Za-z0-9]{5}[-\s]?[A-Za-z0-9]{5}$/)
  .messages({ "*": "backupCode is not in a valid format" });

const twoFactorSchemas = {
  setup: { body: Joi.object({ password }) },
  loginSetup: { body: Joi.object({}) },
  enable: { body: Joi.object({ code: sixDigitCode.required() }) },
  regenerateBackupCodes: { body: Joi.object({ password, code: sixDigitCode.required() }) },
  loginWithTwoFactor: {
    body: Joi.object({ code: sixDigitCode, backupCode })
      .xor("code", "backupCode")
      .messages({
        "object.missing": "Send either code or backupCode",
        "object.xor": "Send either code or backupCode",
      }),
  },
  adminReset: {
    params: Joi.object({
      id: objectId().required().label("id"),
    }),
  },
};

const validateTwoFactor = (schema) => (req, res, next) => {
  for (const [part, joiSchema] of Object.entries(schema)) {
    const { error, value } = joiSchema.validate(req[part] || {}, { stripUnknown: true });
    if (error) {
      return res.status(400).json({ error: "VALIDATION_ERROR", message: error.details[0].message });
    }
    req[part] = value;
  }
  next();
};

module.exports = { twoFactorSchemas, validateTwoFactor };
