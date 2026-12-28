const { Joi, objectId } = require("../middlewares/validate");

const nonEmptyStr = (max = 512) => Joi.string().trim().min(1).max(max);

const passkeySchemas = {
  webRegisterOptions: {
    body: Joi.object({
      password: Joi.string().max(200).allow("", null).optional(),
      code: Joi.string()
        .trim()
        .pattern(/^\d{6}$/)
        .allow("", null)
        .optional()
        .messages({ "string.pattern.base": "code must be 6 digits" }),
    }),
  },

  webRegisterVerify: {
    body: Joi.object({
      response: Joi.object({
        id: nonEmptyStr(512).required(),
        rawId: nonEmptyStr(512).required(),
        type: Joi.string().valid("public-key").optional(),
        response: Joi.object({
          clientDataJSON: nonEmptyStr(4096).required(),
          attestationObject: nonEmptyStr(16384).required(),
        })
          .unknown(true)
          .required(),
      })
        .unknown(true)
        .required(),
      deviceName: Joi.string().trim().max(120).allow("", null).optional(),
    }),
  },

  webLoginOptions: {
    body: Joi.object({
      email: Joi.string().trim().email({ tlds: { allow: false } }).max(255).allow("", null).optional(),
      credentialId: Joi.string().trim().max(512).allow("", null).optional(),
    }),
  },

  webLoginVerify: {
    body: Joi.object({
      response: Joi.object({
        id: nonEmptyStr(512).required(),
        rawId: nonEmptyStr(512).required(),
        type: Joi.string().valid("public-key").optional(),
        response: Joi.object({
          clientDataJSON: nonEmptyStr(4096).required(),
          authenticatorData: nonEmptyStr(4096).required(),
          signature: nonEmptyStr(2048).required(),
        })
          .unknown(true)
          .required(),
      })
        .unknown(true)
        .required(),
    }),
  },

  revoke: {
    params: Joi.object({
      id: objectId().required().label("id"),
    }),
  },
};

const validatePasskey = (schema) => (req, res, next) => {
  for (const [part, joiSchema] of Object.entries(schema)) {
    const { error, value } = joiSchema.validate(req[part] || {}, { stripUnknown: true });
    if (error) {
      return res.status(400).json({ error: "VALIDATION_ERROR", message: error.details[0].message });
    }
    req[part] = value;
  }
  next();
};

module.exports = { passkeySchemas, validatePasskey };
