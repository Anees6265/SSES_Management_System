const { Joi, objectId, safeString } = require("../middlewares/validate");

const createQuestionSchema = {
  body: Joi.object({
    text: safeString(300).min(2).required().label("Question text"),
    isActive: Joi.boolean().optional(),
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
  }).or("text", "isActive", "order"),
};

const reorderQuestionsSchema = {
  body: Joi.object({
    orderedIds: Joi.array().items(objectId().required()).min(1).required(),
  }),
};

const submitFeedbackSchema = {
  body: Joi.object({
    teacherId: objectId().required().label("teacherId"),
    slotId: Joi.string().valid("slot_1", "slot_2", "slot_3").required().label("slotId"),
    feedbackDate: Joi.string()
      .pattern(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .label("feedbackDate"),
    subject: Joi.string().trim().max(150).allow("", null).optional(),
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
    feedback: Joi.string().trim().min(3).max(2000).required().label("feedback"),
  }),
};

const updateDepartmentStudentsFeedbackSchema = {
  params: Joi.object({
    departmentId: Joi.alternatives()
      .try(objectId(), Joi.string().valid("__general_leadership__"))
      .required()
      .label("departmentId"),
  }),
  body: Joi.object({
    selectedStudentIds: Joi.array().items(objectId()).required(),
  }),
};

module.exports = {
  createQuestionSchema,
  updateQuestionSchema,
  reorderQuestionsSchema,
  submitFeedbackSchema,
  updateDepartmentStudentsFeedbackSchema,
};
