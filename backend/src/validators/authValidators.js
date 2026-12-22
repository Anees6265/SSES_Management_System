const { Joi, objectId, safeString } = require("../middlewares/validate");

const ssismEmail = Joi.string()
  .trim()
  .lowercase()
  .email({ tlds: { allow: false } })
  .pattern(/^[a-zA-Z0-9._%+-]+@ssism\.org$/)
  .messages({
    "string.pattern.base": "Only institutional emails (@ssism.org) are allowed.",
  });

const staffRoles = ["admin", "superadmin", "faculty", "hod", "placement_officer", "coordinator"];

const signupSchema = {
  body: Joi.object({
    name: safeString(120).required(),
    email: ssismEmail.required(),
    mobileNo: Joi.alternatives()
      .try(
        Joi.string().trim().pattern(/^[6-9]\d{9}$/),
        Joi.number().integer().min(6000000000).max(9999999999)
      )
      .required()
      .messages({
        "alternatives.match": "Mobile number must be a valid 10-digit number starting with 6, 7, 8, or 9.",
      }),
    password: Joi.string().min(6).max(128).required(),
    adharCard: Joi.alternatives()
      .try(
        Joi.string().trim().pattern(/^\d{12}$/),
        Joi.number().integer().min(100000000000).max(999999999999)
      )
      .required()
      .messages({
        "alternatives.match": "Aadhar card number must be exactly 12 digits.",
      }),
    department: safeString(120).allow("", null),
    position: safeString(120).required(),
    role: Joi.string()
      .trim()
      .lowercase()
      .valid(...staffRoles)
      .required(),
    isActive: Joi.boolean(),
    profileImage: Joi.string().max(15 * 1024 * 1024).allow("", null),
  }).messages({
    "any.required": "All fields are required",
  }),
};

const signupVerifySchema = {
  body: Joi.object({
    verificationId: Joi.string().trim().min(16).max(128).required(),
    otp: Joi.alternatives()
      .try(Joi.string().trim().pattern(/^\d{6}$/), Joi.number().integer().min(100000).max(999999))
      .required()
      .messages({
        "alternatives.match": "OTP must be exactly 6 digits.",
      }),
  }),
};

const signupResendSchema = {
  body: Joi.object({
    verificationId: Joi.string().trim().min(16).max(128).required(),
  }),
};

const loginSchema = {
  body: Joi.object({
    email: ssismEmail.required(),
    password: Joi.string().min(1).max(128).required(),
  }),
};

const studentLoginSchema = {
  body: Joi.object({
    email: Joi.string().trim().lowercase().max(255),
    prkey: Joi.string().trim().max(100),
    password: Joi.string().min(1).max(128).required(),
  }).or("email", "prkey"),
};

const logoutSchema = {
  body: Joi.object({
    id: objectId().optional(),
    _id: objectId().optional(),
  }),
};

const refreshTokenSchema = {
  body: Joi.object({
    refreshToken: Joi.string().trim().min(10).max(4096).required(),
  }),
};

const extendSessionSchema = {
  body: Joi.object({
    token: Joi.string().trim().max(4096).allow("", null),
    refreshToken: Joi.string().trim().max(4096).allow("", null),
  }),
};

const forgotPasswordSchema = {
  body: Joi.object({
    email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required(),
  }),
};

const resetPasswordSchema = {
  params: Joi.object({
    token: Joi.string().trim().min(10).max(2048).required(),
  }),
  body: Joi.object({
    newPassword: Joi.string().min(6).max(128).required(),
    confirmPassword: Joi.string().min(6).max(128).required(),
  }),
};

const changePasswordSchema = {
  body: Joi.object({
    currentPassword: Joi.string().min(1).max(128).required(),
    newPassword: Joi.string().min(6).max(128).required(),
    confirmPassword: Joi.string().min(6).max(128).optional(),
  }),
};

const adminResetPasswordSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    newPassword: Joi.string().min(6).max(128).required(),
  }),
};

const updateUserSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    name: safeString(120).optional(),
    position: safeString(120).optional(),
    role: Joi.string().trim().lowercase().valid(...staffRoles).optional(),
    department: safeString(120).allow("", null).optional(),
    isActive: Joi.boolean().optional(),
    profileImage: Joi.string().max(15 * 1024 * 1024).allow("", null).optional(),
    mobileNo: Joi.alternatives()
      .try(Joi.string().trim().pattern(/^[6-9]\d{9}$/), Joi.allow("", null))
      .optional(),
    adharCard: Joi.alternatives()
      .try(Joi.string().trim().pattern(/^\d{12}$/), Joi.allow("", null))
      .optional(),
  }),
};

const updateUserPermissionsSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    permissions: Joi.array()
      .items(
        Joi.object({
          feature: Joi.string().trim().min(1).max(120).required(),
          description: Joi.string().max(500).allow("", null),
          access: Joi.array().items(Joi.string().trim().max(50)).required(),
        })
      )
      .required(),
  }),
};

const otpSendSchema = {
  body: Joi.object({
    email: ssismEmail.required(),
  }),
};

const otpVerifySchema = {
  body: Joi.object({
    email: ssismEmail.required(),
    otp: Joi.alternatives().try(Joi.string().trim().pattern(/^\d{4,8}$/), Joi.number().integer()).required(),
  }),
};

const setStudentPasswordSchema = {
  params: Joi.object({
    id: objectId().required().label("id"),
  }),
  body: Joi.object({
    password: Joi.string().min(6).max(128).required(),
  }),
};

const studentChangePasswordSchema = {
  body: Joi.object({
    currentPassword: Joi.string().min(1).max(128).required(),
    newPassword: Joi.string().min(6).max(128).required(),
  }),
};

const studentUpdateProfileSchema = {
  body: Joi.object({
    studentMobile: Joi.string().trim().max(20).allow("", null),
    mobileNumber: Joi.string().trim().max(20).allow("", null),
    fatherContactNumber: Joi.string().trim().max(20).allow("", null),
    parentMobile: Joi.string().trim().max(20).allow("", null),
    address: Joi.string().trim().max(500).allow("", null),
    motherName: Joi.string().trim().max(120).allow("", null),
    village: Joi.string().trim().max(200).allow("", null),
    themePreference: Joi.string().valid("light", "dark", "system").optional(),
    linkedin: Joi.string().trim().max(300).allow("", null),
    github: Joi.string().trim().max(300).allow("", null),
    portfolio: Joi.string().trim().max(300).allow("", null),
    bio: Joi.string().trim().max(1000).allow("", null),
  }),
};

const studentPermissionApplySchema = {
  body: Joi.object({
    reason: Joi.string().trim().min(1).max(1000).required(),
    fromDate: Joi.date().optional(),
    toDate: Joi.date().optional(),
    startDate: Joi.date().optional(),
    endDate: Joi.date().optional(),
    leaveType: Joi.string().trim().max(100).allow("", null),
    document: Joi.string().max(15 * 1024 * 1024).allow("", null),
  }),
};

const studentPermissionUpdateSchema = {
  params: Joi.object({
    permissionId: objectId().required().label("permissionId"),
  }),
  body: Joi.object({
    reason: Joi.string().trim().max(1000).optional(),
    fromDate: Joi.date().optional(),
    toDate: Joi.date().optional(),
    startDate: Joi.date().optional(),
    endDate: Joi.date().optional(),
    document: Joi.string().max(15 * 1024 * 1024).allow("", null),
  }),
};

const studentProfileImageSchema = {
  body: Joi.object({
    image: Joi.string().max(15 * 1024 * 1024).allow("", null).optional(),
    profileImage: Joi.string().max(15 * 1024 * 1024).allow("", null).optional(),
  }),
};

const studentTaskStatusUpdateSchema = {
  params: Joi.object({
    taskId: objectId().required().label("taskId"),
  }),
  body: Joi.object({
    status: Joi.string().valid("pending", "inProgress", "completed").optional(),
    notes: Joi.string().max(2000).allow("", null).optional(),
  }),
};

const studentExtraDocumentSchema = {
  body: Joi.object({
    title: safeString(200).allow("", null).optional(),
    name: safeString(200).allow("", null).optional(),
    document: Joi.string().max(20 * 1024 * 1024).allow("", null).optional(),
    fileUrl: Joi.string().max(2000).allow("", null).optional(),
  }),
};

module.exports = {
  signupSchema,
  signupVerifySchema,
  signupResendSchema,
  loginSchema,
  studentLoginSchema,
  logoutSchema,
  refreshTokenSchema,
  extendSessionSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  adminResetPasswordSchema,
  updateUserSchema,
  updateUserPermissionsSchema,
  otpSendSchema,
  otpVerifySchema,
  setStudentPasswordSchema,
  studentChangePasswordSchema,
  studentUpdateProfileSchema,
  studentPermissionApplySchema,
  studentPermissionUpdateSchema,
  studentProfileImageSchema,
  studentTaskStatusUpdateSchema,
  studentExtraDocumentSchema,
};
