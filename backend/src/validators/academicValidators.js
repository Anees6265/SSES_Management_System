const { Joi, objectId, safeString } = require("../middlewares/validate");

const departmentCreateSchema = {
  body: Joi.object({
    name: safeString(150).required(),
    universityName: safeString(200).required(),
    isActive: Joi.alternatives().try(Joi.boolean(), Joi.string().valid("true", "false")).optional(),
  }),
};

const departmentUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    name: safeString(150).optional(),
    universityName: safeString(200).optional(),
    isActive: Joi.alternatives().try(Joi.boolean(), Joi.string().valid("true", "false")).optional(),
  }),
};

const passingCriteriaSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    minCompletionPercent: Joi.number().min(0).max(100).optional(),
    minMarksPercent: Joi.number().min(0).max(100).optional(),
    passingPercentage: Joi.number().min(0).max(100).optional(),
  }),
};

const subDepartmentCreateSchema = {
  body: Joi.object({
    name: safeString(150).required(),
    departmentId: objectId().required().label("departmentId"),
    isActive: Joi.boolean().optional(),
  }),
};

const subDepartmentUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    name: safeString(150).optional(),
    departmentId: objectId().optional().label("departmentId"),
    isActive: Joi.boolean().optional(),
  }),
};

const levelCreateSchema = {
  body: Joi.object({
    name: safeString(150).required(),
    order: Joi.number().integer().min(1).required(),
    subDepartmentId: objectId().required().label("subDepartmentId"),
  }),
};

const levelUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    name: safeString(150).optional(),
    order: Joi.number().integer().min(1).optional(),
    subDepartmentId: objectId().optional().label("subDepartmentId"),
    isActive: Joi.boolean().optional(),
  }),
};

const subLevelCreateSchema = {
  body: Joi.object({
    name: safeString(150).required(),
    order: Joi.number().integer().min(1).required(),
    levelId: objectId().required().label("levelId"),
  }),
};

const subLevelUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    name: safeString(150).optional(),
    order: Joi.number().integer().min(1).optional(),
    levelId: objectId().optional().label("levelId"),
    isActive: Joi.boolean().optional(),
  }),
};

const sessionCreateSchema = {
  body: Joi.object({
    name: safeString(150).required(),
    startDate: Joi.date().required(),
    endDate: Joi.date().greater(Joi.ref("startDate")).required(),
    status: Joi.string().valid("active", "inactive", "upcoming", "completed", "archived").optional(),
    isActive: Joi.boolean().optional(),
    description: safeString(500).allow("", null).optional(),
    academicYear: safeString(50).allow("", null).optional(),
  }),
};

const sessionUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    name: safeString(150).optional(),
    startDate: Joi.date().optional(),
    endDate: Joi.date().optional(),
    status: Joi.string().valid("active", "inactive", "upcoming", "completed", "archived").optional(),
    isActive: Joi.boolean().optional(),
    description: safeString(500).allow("", null).optional(),
  }),
};

const sessionStatusSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    status: Joi.string().valid("active", "inactive", "upcoming", "completed", "archived").required(),
  }),
};

const sessionSyllabusCreateSchema = {
  body: Joi.object({
    sessionId: objectId().required().label("sessionId"),
    subLevelId: objectId().required().label("subLevelId"),
    syllabusVersionId: objectId().required().label("syllabusVersionId"),
  }),
};

const sessionSyllabusUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    syllabusVersionId: objectId().optional(),
    isActive: Joi.boolean().optional(),
  }),
};

const syllabusCreateSchema = {
  body: Joi.object({
    title: safeString(200).optional(),
    version: safeString(50).optional(),
    sessionId: objectId().allow(null, "").optional(),
    levelId: objectId().optional(),
    subLevelId: objectId().optional(),
    subjects: Joi.array().optional(),
  }),
};

const smartSyllabusParamsSchema = {
  params: Joi.object({
    sessionId: objectId().required().label("sessionId"),
    subLevelId: objectId().required().label("subLevelId"),
  }),
};

const smartSyllabusStudentParamsSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
    subLevelId: objectId().required().label("subLevelId"),
  }),
};

const smartSyllabusUpdateSchema = {
  params: smartSyllabusParamsSchema.params,
  body: Joi.object({
    subjects: Joi.array().optional(),
    title: safeString(200).optional(),
    changeLog: safeString(1000).allow("", null).optional(),
  }),
};

const taskGeneralCreateSchema = {
  body: Joi.object({
    levelId: objectId().required().label("levelId"),
    subLevelId: objectId().required().label("subLevelId"),
    title: safeString(250).required(),
    description: Joi.string().max(5000).allow("", null).optional(),
    type: Joi.string().trim().max(50).optional(),
    priority: Joi.string().trim().valid("low", "medium", "high", "critical").optional(),
    maxMarks: Joi.number().min(1).max(100).optional(),
    timeDays: Joi.alternatives().try(Joi.string().max(20), Joi.number()).allow("", null).optional(),
    dueDate: Joi.date().allow(null, "").optional(),
    sessionId: objectId().allow(null, "").optional(),
    sessionIds: Joi.array().items(objectId()).optional(),
    assignTo: Joi.string().valid("all", "specific").optional(),
    studentIds: Joi.array().items(objectId()).optional(),
  }),
};

const taskUpdateSchema = {
  params: Joi.object({
    taskId: objectId().required().label("taskId"),
  }),
  body: Joi.object({
    title: safeString(250).optional(),
    taskTitle: safeString(250).optional(),
    description: Joi.string().max(5000).allow("", null).optional(),
    type: Joi.string().trim().max(50).optional(),
    priority: Joi.string().trim().valid("low", "medium", "high", "critical").optional(),
    maxMarks: Joi.number().min(0).max(100).optional(),
    status: Joi.alternatives().try(Joi.boolean(), Joi.string().valid("active", "inactive")).optional(),
    isActive: Joi.boolean().optional(),
  }),
};

const studentTaskBulkUpdateSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
  }),
  body: Joi.object({
    taskIds: Joi.array().items(objectId()).min(1).required(),
    status: Joi.string().valid("pending", "inProgress", "completed").required(),
    marks: Joi.number().min(0).max(100).allow(null).optional(),
    notes: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const studentTaskSingleUpdateSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
    taskId: objectId().required().label("taskId"),
  }),
  body: Joi.object({
    status: Joi.string().valid("pending", "inProgress", "completed").optional(),
    marks: Joi.number().min(0).max(100).allow(null).optional(),
    notes: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const reportCardCreateSchema = {
  body: Joi.object({
    studentRef: objectId().required().label("studentRef"),
    batchYear: safeString(50).allow("", null).optional(),
    overallGrade: safeString(20).allow("", null).optional(),
    facultyRemark: Joi.string().max(3000).allow("", null).optional(),
    isFinalReport: Joi.boolean().optional(),
  }),
};

const reportCardUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    batchYear: safeString(50).allow("", null).optional(),
    overallGrade: safeString(20).allow("", null).optional(),
    facultyRemark: Joi.string().max(3000).allow("", null).optional(),
    isFinalReport: Joi.boolean().optional(),
  }),
};

const generateAiFeedbackSchema = {
  body: Joi.object({
    studentId: objectId().allow("", null).optional(),
    studentName: safeString(150).allow("", null).optional(),
    department: safeString(120).allow("", null).optional(),
    course: safeString(120).allow("", null).optional(),
    scores: Joi.object().optional(),
    metrics: Joi.object().optional(),
  }),
};

// ── Syllabus & Task Assignment Joi Schemas ──
const syllabusBodyObjectSchema = {
  body: Joi.object().min(0),
};

const syllabusIdAndOptionalBodySchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object().optional(),
};

const syllabusSubjectParamsSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
    subjectId: objectId().required().label("subjectId"),
  }),
  body: Joi.object().optional(),
};

const syllabusTopicParamsSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
    subjectId: objectId().required().label("subjectId"),
    topicId: objectId().required().label("topicId"),
  }),
  body: Joi.object().optional(),
};

const syllabusTopicOnlyParamsSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
    topicId: objectId().required().label("topicId"),
  }),
  body: Joi.object().optional(),
};

const syllabusSubTopicParamsSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
    subjectId: objectId().required().label("subjectId"),
    topicId: objectId().required().label("topicId"),
    subTopicId: objectId().required().label("subTopicId"),
  }),
  body: Joi.object().optional(),
};

const syllabusTaskParamsSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
    taskId: objectId().required().label("taskId"),
  }),
  body: Joi.object().optional(),
};

const syllabusBulkDeleteTopicsSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    topicIds: Joi.array().items(objectId()).min(1).required(),
  }),
};

const syllabusAssignmentStudentSchema = {
  body: Joi.object({
    studentId: objectId().required().label("studentId"),
    syllabusVersionId: objectId().required().label("syllabusVersionId"),
  }),
};

const syllabusAssignmentBulkSchema = {
  body: Joi.object({
    studentIds: Joi.array().items(objectId()).min(1).required(),
    syllabusVersionId: objectId().required().label("syllabusVersionId"),
  }),
};

const syllabusAssignmentManualSchema = {
  body: Joi.object({
    studentIds: Joi.array().items(objectId()).min(1).optional(),
    studentId: objectId().optional(),
    taskIds: Joi.array().items(objectId()).min(1).required(),
    syllabusVersionId: objectId().optional(),
  }),
};

const syllabusAssignmentSessionLevelSchema = {
  body: Joi.object({
    sessionId: objectId().required().label("sessionId"),
    levelId: objectId().optional(),
    subLevelId: objectId().optional(),
    syllabusVersionId: objectId().optional(),
  }),
};

const syllabusStudentTasksBulkSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
  }),
  body: Joi.object({
    taskIds: Joi.array().items(objectId()).min(1).required(),
    status: Joi.string().valid("pending", "inProgress", "completed").required(),
    marks: Joi.number().min(0).max(1000).allow(null).optional(),
    notes: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const syllabusStudentTaskSingleSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
    taskId: objectId().required().label("taskId"),
  }),
  body: Joi.object({
    status: Joi.string().valid("pending", "inProgress", "completed").optional(),
    marks: Joi.number().min(0).max(1000).allow(null).optional(),
    notes: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const syllabusStudentTaskDeleteSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
    taskId: objectId().required().label("taskId"),
  }),
};

const syllabusToggleActiveSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    isActive: Joi.boolean().optional(),
  }),
};

const syllabusCreateTaskSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    title: safeString(300).optional(),
    name: safeString(300).optional(),
    description: Joi.string().max(5000).allow("", null).optional(),
  }),
};

const syllabusSubjectCreateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    name: safeString(200).optional(),
    title: safeString(200).optional(),
    code: safeString(50).allow("", null).optional(),
  }),
};

module.exports = {
  departmentCreateSchema,
  departmentUpdateSchema,
  passingCriteriaSchema,
  subDepartmentCreateSchema,
  subDepartmentUpdateSchema,
  levelCreateSchema,
  levelUpdateSchema,
  subLevelCreateSchema,
  subLevelUpdateSchema,
  sessionCreateSchema,
  sessionUpdateSchema,
  sessionStatusSchema,
  sessionSyllabusCreateSchema,
  sessionSyllabusUpdateSchema,
  syllabusCreateSchema,
  smartSyllabusParamsSchema,
  smartSyllabusStudentParamsSchema,
  smartSyllabusUpdateSchema,
  taskGeneralCreateSchema,
  taskUpdateSchema,
  studentTaskBulkUpdateSchema,
  studentTaskSingleUpdateSchema,
  reportCardCreateSchema,
  reportCardUpdateSchema,
  generateAiFeedbackSchema,
  syllabusBodyObjectSchema,
  syllabusIdAndOptionalBodySchema,
  syllabusSubjectParamsSchema,
  syllabusTopicParamsSchema,
  syllabusTopicOnlyParamsSchema,
  syllabusSubTopicParamsSchema,
  syllabusTaskParamsSchema,
  syllabusBulkDeleteTopicsSchema,
  syllabusAssignmentStudentSchema,
  syllabusAssignmentBulkSchema,
  syllabusAssignmentManualSchema,
  syllabusAssignmentSessionLevelSchema,
  syllabusStudentTasksBulkSchema,
  syllabusStudentTaskSingleSchema,
  syllabusStudentTaskDeleteSchema,
  syllabusToggleActiveSchema,
  syllabusCreateTaskSchema,
  syllabusSubjectCreateSchema,
};
