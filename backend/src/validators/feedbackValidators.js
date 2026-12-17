const { Joi, objectId, safeString } = require("../middlewares/validate");

const createQuestionSchema = {
  body: Joi.object({
    text: safeString(300).min(2).required().label("Question text"),
    isActive: Joi.boolean().optional(),
    departments: Joi.array().items(objectId()).max(100).optional().label("Departments"),
  }),
};

const updateQuestionSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    text: safeString(300).min(2).optional().label("Question text"),
    isActive: Joi.boolean().optional(),
    order: Joi.number().integer().min(0).optional(),
    departments: Joi.array().items(objectId()).max(100).optional().label("Departments"),
  }).or("text", "isActive", "order", "departments"),
};

const reorderQuestionsSchema = {
  body: Joi.object({
    orderedIds: Joi.array().items(objectId().required()).min(1).max(200).required(),
  }),
};

const submitFeedbackSchema = {
  body: Joi.object({
    teacherId: objectId().optional().label("teacherId"),
    teacherIds: Joi.array()
      .items(objectId().required())
      .min(1)
      .max(20)
      .optional()
      .label("teacherIds"),
    slotId: safeString(60).min(1).required().label("slotId"),
    feedbackDate: Joi.string()
      .pattern(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .label("feedbackDate"),
    subject: safeString(150).min(2).required().label("Topic / Subject"),
    rating: Joi.number().min(1).max(5).optional(),
    questionRatings: Joi.array()
      .items(
        Joi.object({
          questionId: Joi.string().trim().min(1).max(100).required(),
          questionText: Joi.string().trim().min(1).max(300).required(),
          rating: Joi.number().integer().min(1).max(5).required(),
        })
      )
      .max(50)
      .optional(),
    feedback: Joi.string()
      .trim()
      .max(2000)
      .allow("", null)
      .optional()
      .custom((value, helpers) => {
        const words = value ? String(value).trim().split(/\s+/).filter(Boolean).length : 0;
        if (words > 100) {
          return helpers.message("Feedback cannot exceed 100 words.");
        }
        return value;
      })
      .label("feedback"),
  }).or("teacherId", "teacherIds"),
};

const createSlotSchema = {
  body: Joi.object({
    departmentId: objectId().optional().label("departmentId"),
    title: safeString(80).min(2).required().label("Slot title"),
    lectureStartMinutes: Joi.number().integer().min(0).max(1438).required(),
    lectureEndMinutes: Joi.number()
      .integer()
      .min(1)
      .max(1440)
      .greater(Joi.ref("lectureStartMinutes"))
      .required()
      .messages({
        "number.greater": "Lecture end time must be after lecture start time",
      }),
    feedbackStartMinutes: Joi.number().integer().min(0).max(1438).required(),
    feedbackEndMinutes: Joi.number()
      .integer()
      .min(1)
      .max(1440)
      .greater(Joi.ref("feedbackStartMinutes"))
      .required()
      .messages({
        "number.greater": "Feedback end time must be after feedback start time",
      }),
    isActive: Joi.boolean().optional(),
  }),
};

const upsertDepartmentSlotSchema = {
  body: Joi.object({
    departmentId: objectId().required().label("departmentId"),
    key: safeString(60).min(1).required().label("Slot key"),
    title: safeString(80).min(2).required().label("Slot title"),
    lectureStartMinutes: Joi.number().integer().min(0).max(1438).required(),
    lectureEndMinutes: Joi.number()
      .integer()
      .min(1)
      .max(1440)
      .greater(Joi.ref("lectureStartMinutes"))
      .required()
      .messages({
        "number.greater": "Lecture end time must be after lecture start time",
      }),
    feedbackStartMinutes: Joi.number().integer().min(0).max(1438).required(),
    feedbackEndMinutes: Joi.number()
      .integer()
      .min(1)
      .max(1440)
      .greater(Joi.ref("feedbackStartMinutes"))
      .required()
      .messages({
        "number.greater": "Feedback end time must be after feedback start time",
      }),
    isActive: Joi.boolean().optional(),
    order: Joi.number().integer().min(0).optional(),
  }),
};

const syncDepartmentSlotsSchema = {
  body: Joi.object({
    departmentId: objectId().required().label("departmentId"),
  }),
};

const removeDepartmentSlotSchema = {
  body: Joi.object({
    departmentId: objectId().required().label("departmentId"),
    key: safeString(60).min(1).required().label("Slot key"),
  }),
};

const updateSlotSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    title: safeString(80).min(2).optional().label("Slot title"),
    lectureStartMinutes: Joi.number().integer().min(0).max(1438).optional(),
    lectureEndMinutes: Joi.number().integer().min(1).max(1440).optional(),
    feedbackStartMinutes: Joi.number().integer().min(0).max(1438).optional(),
    feedbackEndMinutes: Joi.number().integer().min(1).max(1440).optional(),
    isActive: Joi.boolean().optional(),
    order: Joi.number().integer().min(0).optional(),
  }).or(
    "title",
    "lectureStartMinutes",
    "lectureEndMinutes",
    "feedbackStartMinutes",
    "feedbackEndMinutes",
    "isActive",
    "order"
  ),
};

const reorderSlotsSchema = {
  body: Joi.object({
    orderedIds: Joi.array().items(objectId().required()).min(1).max(200).required(),
  }),
};

const feedbackQuestionsQuerySchema = {
  query: Joi.object({
    activeOnly: Joi.alternatives().try(Joi.boolean(), Joi.string().valid("true", "false", "")).optional(),
    departmentId: objectId().allow("", null).optional().label("departmentId"),
    teacherId: objectId().allow("", null).optional().label("teacherId"),
    teacherIds: Joi.string().trim().max(600).allow("", null).optional().label("teacherIds"),
  }),
};

const feedbackSlotsQuerySchema = {
  query: Joi.object({
    activeOnly: Joi.alternatives().try(Joi.boolean(), Joi.string().valid("true", "false", "")).optional(),
    departmentId: objectId().allow("", null).optional().label("departmentId"),
  }),
};

const departmentIdParamSchema = {
  params: Joi.object({
    departmentId: Joi.alternatives()
      .try(objectId(), Joi.string().valid("__general_leadership__"))
      .required()
      .label("departmentId"),
  }),
};

const adminFeedbackQuerySchema = {
  query: Joi.object({
    teacherId: objectId().optional().label("teacherId"),
    slotId: safeString(60).optional().label("slotId"),
    feedbackDate: Joi.string()
      .pattern(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .label("feedbackDate"),
  }),
};

const myFeedbackQuerySchema = {
  query: Joi.object({
    slotId: safeString(60).optional().label("slotId"),
    feedbackDate: Joi.alternatives()
      .try(
        Joi.string().valid("today"),
        Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)
      )
      .optional()
      .label("feedbackDate"),
    search: safeString(120).allow("", null).optional().label("search"),
  }),
};

const updateDepartmentStudentsFeedbackSchema = {
  params: departmentIdParamSchema.params,
  body: Joi.object({
    selectedStudentIds: Joi.array().items(objectId()).max(5000).required(),
  }),
};

const updateAdminFeedbackSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    subject: safeString(150).min(2).required().label("Topic / Subject"),
    rating: Joi.number().min(1).max(5).optional(),
    questionRatings: Joi.array()
      .items(
        Joi.object({
          questionId: safeString(100).min(1).required(),
          questionText: safeString(300).min(1).optional(),
          rating: Joi.number().integer().min(1).max(5).required(),
        })
      )
      .max(50)
      .optional(),
    feedback: Joi.string()
      .trim()
      .max(2000)
      .allow("", null)
      .optional()
      .custom((value, helpers) => {
        const words = value ? String(value).trim().split(/\s+/).filter(Boolean).length : 0;
        if (words > 100) {
          return helpers.message("Feedback cannot exceed 100 words.");
        }
        return value;
      })
      .label("feedback"),
  }),
};

module.exports = {
  createQuestionSchema,
  updateQuestionSchema,
  reorderQuestionsSchema,
  submitFeedbackSchema,
  createSlotSchema,
  upsertDepartmentSlotSchema,
  syncDepartmentSlotsSchema,
  removeDepartmentSlotSchema,
  updateSlotSchema,
  reorderSlotsSchema,
  feedbackQuestionsQuerySchema,
  feedbackSlotsQuerySchema,
  departmentIdParamSchema,
  adminFeedbackQuerySchema,
  myFeedbackQuerySchema,
  updateDepartmentStudentsFeedbackSchema,
  updateAdminFeedbackSchema,
};
