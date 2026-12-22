const { Joi, objectId, safeString } = require("../middlewares/validate");

const roleCreateSchema = {
  body: Joi.object({
    roleName: safeString(80).required(),
    description: safeString(500).required(),
  }),
};

const roleUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    roleName: safeString(80).optional(),
    description: safeString(500).optional(),
    isActive: Joi.boolean().optional(),
  }),
};

const companyCreateSchema = {
  body: Joi.object({
    companyName: safeString(200).required(),
    hrEmail: Joi.string().trim().email({ tlds: { allow: false } }).allow("", null).optional(),
    companyEmail: Joi.string().trim().email({ tlds: { allow: false } }).allow("", null).optional(),
    status: safeString(50).optional(),
  }),
};

const companyUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    companyName: safeString(200).optional(),
    hrEmail: Joi.string().trim().email({ tlds: { allow: false } }).allow("", null).optional(),
    companyEmail: Joi.string().trim().email({ tlds: { allow: false } }).allow("", null).optional(),
    status: safeString(50).optional(),
  }),
};

const placementDriveCreateSchema = {
  body: Joi.object({
    companyName: safeString(200).optional(),
    companyId: objectId().optional(),
    title: safeString(200).optional(),
    driveDate: Joi.date().optional(),
  }),
};

const placementDriveResumeStatusSchema = {
  params: Joi.object({
    driveId: objectId().required().label("driveId"),
    studentId: objectId().required().label("studentId"),
  }),
  body: Joi.object({
    status: Joi.string().trim().min(1).max(60).required(),
  }),
};

const supportTicketCreateSchema = {
  body: Joi.object({
    title: safeString(250).optional(),
    subject: safeString(250).optional(),
    description: Joi.string().trim().min(1).max(5000).required(),
    type: Joi.string().valid("bug", "ui_ux", "data_issue", "access_issue", "feature_request", "direct_query", "other").optional(),
    severity: Joi.string().valid("low", "medium", "high", "critical").optional(),
    screenshots: Joi.array().items(Joi.string().max(10 * 1024 * 1024)).max(5).optional(),
  }),
};

const supportTicketStatusSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    status: Joi.string().valid("open", "in_progress", "resolved", "closed").required(),
  }),
};

const supportTicketCommentSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    comment: Joi.string().trim().max(3000).optional(),
    message: Joi.string().trim().max(3000).optional(),
  }).or("comment", "message"),
};

const releaseNoteCreateSchema = {
  body: Joi.object({
    version: safeString(50).required(),
    title: safeString(250).required(),
    date: safeString(80).required(),
    developer: safeString(120).optional(),
    author: safeString(120).optional(),
    badge: safeString(50).optional(),
    archiveMonth: safeString(80).optional(),
    features: Joi.array().optional(),
    bugFixes: Joi.array().items(Joi.string().max(1000)).optional(),
  }),
};

const releaseNoteUpdateSchema = {
  params: Joi.object({
    id: Joi.string().trim().min(1).max(120).required(),
  }),
  body: releaseNoteCreateSchema.body,
};

const dailyScheduleCreateSchema = {
  body: Joi.object({
    scheduleDate: Joi.date().required(),
    formattedDate: safeString(80).required(),
    dayName: safeString(40).required(),
    dayNumber: safeString(60).allow("", null).optional(),
    monthYear: safeString(80).required(),
    title: safeString(250).allow("", null).optional(),
    subTitle: safeString(250).allow("", null).optional(),
    academicSession: safeString(80).allow("", null).optional(),
    departmentId: objectId().allow("", null).optional(),
    department: safeString(100).allow("", null).optional(),
    templateType: Joi.string().valid("ITEG", "MEG", "BEG", "BTECH").optional(),
    status: Joi.string().valid("draft", "published").optional(),
    slotsConfig: Joi.array().max(30).optional(),
    rows: Joi.array().max(100).optional(),
    megColumns: Joi.array().max(30).optional(),
    megCells: Joi.object().max(40).optional(),
    btechColumns: Joi.array().max(30).optional(),
    btechCells: Joi.object().max(40).optional(),
    footerNotes: Joi.string().max(2000).allow("", null).optional(),
    notes: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const dailyScheduleUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    scheduleDate: Joi.date().optional(),
    formattedDate: safeString(80).optional(),
    dayName: safeString(40).optional(),
    dayNumber: safeString(60).allow("", null).optional(),
    monthYear: safeString(80).optional(),
    title: safeString(250).allow("", null).optional(),
    subTitle: safeString(250).allow("", null).optional(),
    academicSession: safeString(80).allow("", null).optional(),
    departmentId: objectId().allow("", null).optional(),
    department: safeString(100).allow("", null).optional(),
    templateType: Joi.string().valid("ITEG", "MEG", "BEG", "BTECH").optional(),
    status: Joi.string().valid("draft", "published").optional(),
    slotsConfig: Joi.array().max(30).optional(),
    rows: Joi.array().max(100).optional(),
    megColumns: Joi.array().max(30).optional(),
    megCells: Joi.object().max(40).optional(),
    btechColumns: Joi.array().max(30).optional(),
    btechCells: Joi.object().max(40).optional(),
    footerNotes: Joi.string().max(2000).allow("", null).optional(),
    notes: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const dailyScheduleDuplicateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    targetDate: Joi.date().optional(),
    formattedDate: safeString(80).allow("", null).optional(),
    dayName: safeString(40).allow("", null).optional(),
    dayNumber: safeString(60).allow("", null).optional(),
    monthYear: safeString(80).allow("", null).optional(),
  }),
};

const dailyScheduleMarkExportedSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    mode: Joi.string().valid("download", "copy").optional(),
  }),
};

const dailyScheduleQuerySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).max(10000).optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
    search: Joi.string().trim().max(100).allow("", null).optional(),
    startDate: Joi.date().allow("", null).optional(),
    endDate: Joi.date().allow("", null).optional(),
    status: Joi.string().valid("draft", "published", "all", "").optional(),
    dayName: safeString(30).allow("", null).optional(),
    dayNumber: safeString(40).allow("", null).optional(),
    department: safeString(100).allow("", null).optional(),
    departmentId: objectId().allow("", null).optional(),
    templateType: Joi.string().valid("ITEG", "MEG", "BEG", "BTECH", "").optional(),
  }),
};

const dailyScheduleHelperQuerySchema = {
  query: Joi.object({
    department: safeString(100).allow("", null).optional(),
    departmentId: objectId().allow("", null).optional(),
    templateType: Joi.string().valid("ITEG", "MEG", "BEG", "BTECH", "").optional(),
  }),
};

const studentCreateSchema = {
  body: Joi.object({
    firstName: safeString(100).optional(),
    name: safeString(150).optional(),
    lastName: safeString(100).allow("", null).optional(),
    email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).allow("", null).optional(),
    emailId: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).allow("", null).optional(),
    studentMobile: Joi.alternatives().try(Joi.string().trim().max(20), Joi.number()).optional(),
    mobileNumber: Joi.alternatives().try(Joi.string().trim().max(20), Joi.number()).optional(),
    password: Joi.string().min(6).max(128).allow("", null).optional(),
    subDepartmentId: objectId().allow("", null).optional(),
    sessionId: objectId().allow("", null).optional(),
  }),
};

const studentUpdateSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    firstName: safeString(100).optional(),
    lastName: safeString(100).allow("", null).optional(),
    email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).allow("", null).optional(),
  }),
};

const studentIdParamSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
  }),
};

const notificationQuerySchema = {
  query: Joi.object({
    limit: Joi.number().integer().min(1).max(100).optional(),
    studentId: objectId().optional(),
  }),
};

const activityLogQuerySchema = {
  query: Joi.object({
    page: Joi.number().integer().min(1).max(10000).optional(),
    limit: Joi.alternatives().try(Joi.number().integer().min(1).max(500), Joi.string().valid("all")).optional(),
    departmentId: objectId().allow("", null).optional(),
    userId: objectId().allow("", null).optional(),
  }),
};

const emptyMutationSchema = {
  body: Joi.object().optional(),
  query: Joi.object().optional(),
};

const studentImportSchema = {
  body: Joi.object({
    subDepartmentId: objectId().allow("", null).optional(),
    sessionId: objectId().allow("", null).optional(),
    students: Joi.array().items(Joi.object()).optional(),
  }),
};

const placementPostSchema = {
  body: Joi.object({
    studentId: objectId().allow("", null).optional(),
    caption: Joi.string().max(3000).allow("", null).optional(),
    companyName: safeString(200).allow("", null).optional(),
    package: Joi.alternatives().try(safeString(100), Joi.number()).allow("", null).optional(),
    salary: Joi.alternatives().try(safeString(100), Joi.number()).allow("", null).optional(),
  }),
};

const placementPostUpdateSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
  }),
  body: Joi.object().optional(),
};

const uploadResumeBase64Schema = {
  body: Joi.object({
    studentId: objectId().allow("", null).optional(),
    resumeBase64: Joi.string().max(20 * 1024 * 1024).allow("", null).optional(),
    fileName: safeString(255).allow("", null).optional(),
  }),
};

const updateJobTypeSchema = {
  body: Joi.object({
    studentId: objectId().allow("", null).optional(),
    jobType: safeString(100).allow("", null).optional(),
  }),
};

const studentOptionalBodyByIdSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object().optional(),
};

const studentProfileImageByIdSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    image: Joi.string().max(15 * 1024 * 1024).allow("", null).optional(),
    profileImage: Joi.string().max(15 * 1024 * 1024).allow("", null).optional(),
  }),
};

const studentReasonByIdSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    reason: Joi.string().max(2000).allow("", null).optional(),
    remarks: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const driveActionByIdSchema = {
  params: Joi.object({
    driveId: objectId().required().label("driveId"),
  }),
  body: Joi.object({
    studentIds: Joi.array().items(objectId()).optional(),
  }),
};

const taskCreateForStudentSchema = {
  params: Joi.object({
    studentId: objectId().required().label("studentId"),
  }),
  body: Joi.object({
    title: safeString(300).optional(),
    name: safeString(300).optional(),
    description: Joi.string().max(5000).allow("", null).optional(),
  }),
};

module.exports = {
  roleCreateSchema,
  roleUpdateSchema,
  companyCreateSchema,
  companyUpdateSchema,
  placementDriveCreateSchema,
  placementDriveResumeStatusSchema,
  supportTicketCreateSchema,
  supportTicketStatusSchema,
  supportTicketCommentSchema,
  releaseNoteCreateSchema,
  releaseNoteUpdateSchema,
  dailyScheduleCreateSchema,
  dailyScheduleUpdateSchema,
  dailyScheduleDuplicateSchema,
  dailyScheduleMarkExportedSchema,
  dailyScheduleQuerySchema,
  dailyScheduleHelperQuerySchema,
  studentCreateSchema,
  studentUpdateSchema,
  studentIdParamSchema,
  notificationQuerySchema,
  activityLogQuerySchema,
  emptyMutationSchema,
  studentImportSchema,
  placementPostSchema,
  placementPostUpdateSchema,
  uploadResumeBase64Schema,
  updateJobTypeSchema,
  studentOptionalBodyByIdSchema,
  studentProfileImageByIdSchema,
  studentReasonByIdSchema,
  driveActionByIdSchema,
  taskCreateForStudentSchema,
};
