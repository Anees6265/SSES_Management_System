const Joi = require("joi");

const objectId = () =>
  Joi.string()
    .trim()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .messages({
      "string.pattern.base": "{{#label}} must be a valid 24-character ObjectId",
    });

const safeString = (max = 500) => Joi.string().trim().max(max);

const validate = (schemas = {}) => (req, res, next) => {
  const targets = ["params", "query", "body"];
  const errors = [];

  for (const target of targets) {
    const schema = schemas[target];
    if (!schema) continue;

    const { error, value } = schema.validate(req[target], {
      abortEarly: false,
      allowUnknown: target === "params" ? false : true,
      stripUnknown: false,
      convert: true,
    });

    if (error) {
      for (const detail of error.details) {
        errors.push({
          location: target,
          field: detail.path.join("."),
          message: detail.message.replace(/"/g, ""),
        });
      }
    } else {
      req[target] = value;
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: errors[0].message || "Validation error",
      errors,
    });
  }

  next();
};

const idParamSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
};

module.exports = {
  Joi,
  objectId,
  safeString,
  validate,
  idParamSchema,
};
