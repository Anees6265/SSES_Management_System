const jwt = require("jsonwebtoken");
const User = require("../models/user/user");
const Student = require("../models/student/Student");
const { getPermissionsForRole } = require("../config/permissions");
const { logActivity } = require("./activityLoggerService");

const STAFF_ROLES = [
  "superadmin",
  "admin",
  "faculty",
  "hod",
  "placement_officer",
  "coordinator",
  "cordinator",
];

const isStaffRole = (role) => {
  const normalized = String(role || "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  return STAFF_ROLES.includes(normalized);
};

const escapeRegex = (str) => (str ? str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "");

const SESSION_CACHE_MS = 30 * 1000;
const sessionCache = new Map();

const invalidateSessionCache = (id) => {
  if (!id) return;
  sessionCache.delete(String(id));
};

const getSessionState = async (subjectType, id) => {
  const cacheKey = String(id);
  const cached = sessionCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  let doc = null;
  if (subjectType === "Student") {
    doc = await Student.findById(id).select("sessionVersion status sessionEndReason").lean();
    const state = {
      exists: Boolean(doc),
      active: Boolean(doc) && doc.status !== "Dropped",
      version: doc ? Number(doc.sessionVersion || 0) : 0,
      reason: doc ? doc.sessionEndReason || null : null,
      expiresAt: Date.now() + SESSION_CACHE_MS,
    };
    sessionCache.set(cacheKey, state);
    return state;
  }

  doc = await User.findById(id).select("sessionVersion isActive sessionEndReason").lean();
  const state = {
    exists: Boolean(doc),
    active: Boolean(doc) && doc.isActive !== false,
    version: doc ? Number(doc.sessionVersion || 0) : 0,
    reason: doc ? doc.sessionEndReason || null : null,
    expiresAt: Date.now() + SESSION_CACHE_MS,
  };
  sessionCache.set(cacheKey, state);
  return state;
};

const mergeMissingDefaultPermissions = (user) => {
  if (!user || user.strictPermissions === true) return false;
  const defaultPerms = getPermissionsForRole(user?.role);
  if (!defaultPerms.length) return false;

  if (!Array.isArray(user.permissions) || user.permissions.length === 0) {
    user.permissions = defaultPerms;
    return true;
  }

  const existingFeatures = new Set(user.permissions.filter((p) => p && p.feature).map((p) => p.feature));
  let changed = false;
  for (const def of defaultPerms) {
    if (!existingFeatures.has(def.feature)) {
      user.permissions.push(def);
      changed = true;
    }
  }
  if (changed && typeof user.markModified === "function") {
    user.markModified("permissions");
  }
  return changed;
};

const buildUserTokenPayload = (user) => ({
  id: user._id,
  role: user.role,
  name: user.name,
  department: user.department,
  departmentId: user.departmentId || null,
  permissions: user.permissions,
  sv: Number(user.sessionVersion || 0),
});

const getJwtSecret = () => process.env.JWT_SECRET || (process.env.NODE_ENV === "test" ? "default_secret" : "");

const generateUserAccessToken = (user) =>
  jwt.sign({ ...buildUserTokenPayload(user), type: "access" }, getJwtSecret(), {
    expiresIn: "30m",
    algorithm: "HS256",
  });

const generateUserRefreshToken = (user) =>
  jwt.sign({ id: user._id, role: user.role, sv: Number(user.sessionVersion || 0), type: "refresh" }, getJwtSecret(), {
    expiresIn: "30m",
    algorithm: "HS256",
  });

const generateStudentAccessToken = (student) =>
  jwt.sign(
    {
      id: student._id,
      prkey: student.prkey,
      role: "student",
      sv: Number(student.sessionVersion || 0),
    },
    getJwtSecret(),
    { expiresIn: "30m", algorithm: "HS256" }
  );

const generateStudentRefreshToken = (student) =>
  jwt.sign(
    {
      id: student._id,
      role: "student",
      sv: Number(student.sessionVersion || 0),
      type: "refresh",
    },
    getJwtSecret(),
    { expiresIn: "30m", algorithm: "HS256" }
  );

const getModelForSubjectType = (subjectType) => (subjectType === "Student" ? Student : User);

const findSubjectById = async (subjectType, id, { includeSecrets = false } = {}) => {
  const Model = getModelForSubjectType(subjectType);
  let query = Model.findById(id);
  if (includeSecrets) {
    query = query.select("+twoFactorSecret +twoFactorPendingSecret +backupCodes");
  }
  if (subjectType === "Student") {
    query = query
      .populate("subDepartmentId", "name")
      .populate("sessionId", "name")
      .populate("currentLevelId", "name order")
      .populate("currentSubLevelId", "name order");
  }
  return query;
};

const findLoginSubjectByEmail = async (email) => {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return null;

  const user = await User.findOne({ email: cleanEmail });
  if (user) {
    return { subjectType: "User", doc: user };
  }

  const student = await Student.findOne({
    email: { $regex: new RegExp(`^${escapeRegex(cleanEmail)}$`, "i") },
  })
    .populate("subDepartmentId", "name")
    .populate("sessionId", "name")
    .populate("currentLevelId", "name order")
    .populate("currentSubLevelId", "name order");

  if (student) {
    return { subjectType: "Student", doc: student };
  }
  return null;
};

const resolveAuthSubject = async (reqUser, { includeSecrets = false } = {}) => {
  if (!reqUser || !reqUser.id) return null;
  const role = String(reqUser.role || "").toLowerCase().trim();
  if (role === "student") {
    const student = await findSubjectById("Student", reqUser.id, { includeSecrets });
    if (student) return { subjectType: "Student", doc: student };
  }
  const user = await findSubjectById("User", reqUser.id, { includeSecrets });
  if (user) return { subjectType: "User", doc: user };
  if (role !== "student") {
    const student = await findSubjectById("Student", reqUser.id, { includeSecrets });
    if (student) return { subjectType: "Student", doc: student };
  }
  return null;
};

const isSubjectActive = (subjectType, doc) => {
  if (!doc) return false;
  if (subjectType === "Student") return doc.status !== "Dropped";
  return doc.isActive !== false;
};

const getSubjectDisplayInfo = (subjectType, doc) => {
  if (subjectType === "Student") {
    return {
      id: doc._id,
      name: `${doc.firstName || ""} ${doc.lastName || ""}`.trim() || doc.email,
      email: doc.email,
      role: "student",
      department: doc.subDepartmentId?.name || "Student",
    };
  }
  return {
    id: doc._id,
    name: doc.name,
    email: doc.email,
    role: doc.role,
    department: ["superadmin", "admin"].includes(String(doc.role || "").toLowerCase())
      ? "SSISM"
      : doc.department,
  };
};

const buildLoginResponse = async ({ subjectType, doc, req = null, isDefaultPassword = false, logAction = true }) => {
  // Clear any prior forced-logout reason on a fresh successful login
  if (doc && doc.sessionEndReason) {
    const Model = getModelForSubjectType(subjectType);
    await Model.findByIdAndUpdate(doc._id, { $set: { sessionEndReason: null } }).catch(() => {});
    doc.sessionEndReason = null;
    invalidateSessionCache(doc._id);
  }

  if (subjectType === "User") {
    if (isStaffRole(doc.role)) {
      mergeMissingDefaultPermissions(doc);
      const token = generateUserAccessToken(doc);
      const refreshToken = generateUserRefreshToken(doc);
      doc.refreshToken = refreshToken;
      await doc.save();

      if (logAction && req) {
        logActivity({
          req,
          user: doc,
          action: "LOGIN",
          module: "Auth",
          description: `${(doc.role || "").toUpperCase()} ${doc.name} logged into the system`,
          status: "SUCCESS",
          severity: "INFO",
        });
      }

      return {
        message: "Login successful",
        token,
        refreshToken,
        isStudent: false,
        role: doc.role,
        user: {
          id: doc._id,
          name: doc.name,
          email: doc.email,
          role: doc.role,
          position: doc.position,
          department: ["superadmin", "admin"].includes(doc.role) ? "SSISM" : doc.department,
          departmentId: ["superadmin", "admin"].includes(doc.role) ? null : doc.departmentId,
          profileImage: doc.profileImage,
        },
      };
    }

    // Non-staff User routes to Student Portal
    const student = await Student.findOne({
      email: { $regex: new RegExp(`^${escapeRegex(doc.email)}$`, "i") },
    })
      .populate("subDepartmentId", "name")
      .populate("sessionId", "name")
      .populate("currentLevelId", "name order")
      .populate("currentSubLevelId", "name order");

    const studentId = student ? student._id : doc._id;
    const studentPrkey = student ? student.prkey : doc.email;
    const token = jwt.sign(
      { id: studentId, prkey: studentPrkey, role: "student", sv: Number((student || doc).sessionVersion || 0) },
      getJwtSecret(),
      { expiresIn: "30m", algorithm: "HS256" }
    );
    const refreshToken = jwt.sign(
      { id: studentId, role: "student", sv: Number((student || doc).sessionVersion || 0), type: "refresh" },
      getJwtSecret(),
      { expiresIn: "30m", algorithm: "HS256" }
    );

    if (logAction && req) {
      logActivity({
        req,
        user: {
          id: studentId,
          name: student ? `${student.firstName || ""} ${student.lastName || ""}`.trim() : doc.name,
          email: doc.email,
          role: "student",
          department: student?.subDepartmentId?.name || "Student",
        },
        action: "LOGIN",
        module: "Auth",
        description: `User ${doc.name} (${doc.email}) logged into the student portal`,
        status: "SUCCESS",
        severity: "INFO",
      });
    }

    return {
      message: "Login successful",
      token,
      studentToken: token,
      refreshToken,
      studentRefreshToken: refreshToken,
      isStudent: true,
      role: "student",
      student: student
        ? {
            _id: student._id,
            id: student._id,
            prkey: student.prkey,
            firstName: student.firstName,
            lastName: student.lastName,
            fatherName: student.fatherName || "",
            motherName: student.motherName || "",
            parentMobile: student.parentMobile || student.fatherContactNumber || "",
            email: student.email,
            mobileNumber: student.studentMobile || student.mobileNumber || "",
            studentMobile: student.studentMobile || "",
            department: student.subDepartmentId?.name || "Student",
            course: student.subDepartmentId?.name || student.course || "",
            session: student.sessionId?.name || "",
            currentLevel: student.currentLevelId?.name || "",
            currentSubLevel: student.currentSubLevelId?.name || "",
            image: student.image || "",
            profileImage: student.image || "",
            themePreference: student.themePreference || "light",
          }
        : {
            _id: doc._id,
            id: doc._id,
            prkey: doc.email,
            firstName: doc.name,
            lastName: "",
            fatherName: "",
            motherName: "",
            parentMobile: "",
            email: doc.email,
            mobileNumber: doc.mobileNo || "",
            studentMobile: doc.mobileNo || "",
            department: "Student",
            course: "",
            session: "",
            currentLevel: "",
            currentSubLevel: "",
            image: doc.profileImage || "",
            profileImage: doc.profileImage || "",
          },
      user: {
        id: doc._id,
        name: doc.name,
        email: doc.email,
        role: "student",
        department: "Student",
      },
    };
  }

  // Student document
  const token = generateStudentAccessToken(doc);
  const refreshToken = generateStudentRefreshToken(doc);
  const studentName = `${doc.firstName || ""} ${doc.lastName || ""}`.trim() || doc.email;

  if (logAction && req) {
    logActivity({
      req,
      user: {
        id: doc._id,
        name: studentName,
        email: doc.email,
        role: "student",
        department: doc.subDepartmentId?.name || "Student",
        departmentId: doc.subDepartmentId?._id || null,
      },
      action: "LOGIN",
      module: "Auth",
      description: `Student ${studentName} (${doc.email}) logged into the student portal`,
      status: "SUCCESS",
      severity: "INFO",
    });
  }

  return {
    message: "Login successful",
    token,
    studentToken: token,
    refreshToken,
    studentRefreshToken: refreshToken,
    isStudent: true,
    role: "student",
    mustChangePassword: Boolean(isDefaultPassword),
    isDefaultPassword: Boolean(isDefaultPassword),
    student: {
      _id: doc._id,
      id: doc._id,
      prkey: doc.prkey,
      firstName: doc.firstName,
      lastName: doc.lastName,
      fatherName: doc.fatherName || "",
      motherName: doc.motherName || "",
      parentMobile: doc.parentMobile || doc.fatherContactNumber || "",
      email: doc.email,
      mobileNumber: doc.studentMobile || doc.mobileNumber || "",
      studentMobile: doc.studentMobile || "",
      department: doc.subDepartmentId?.name || "Student",
      course: doc.subDepartmentId?.name || doc.course || "",
      session: doc.sessionId?.name || "",
      currentLevel: doc.currentLevelId?.name || "",
      currentSubLevel: doc.currentSubLevelId?.name || "",
      image: doc.image || "",
      profileImage: doc.image || "",
      status: doc.status,
      isFTP: doc.isFTP,
      subDepartmentId: doc.subDepartmentId,
      sessionId: doc.sessionId,
      currentLevelId: doc.currentLevelId,
      currentSubLevelId: doc.currentSubLevelId,
      canGiveFeedback: Boolean(doc.canGiveFeedback),
      themePreference: doc.themePreference || "light",
      mustChangePassword: Boolean(isDefaultPassword),
      isDefaultPassword: Boolean(isDefaultPassword),
    },
    user: {
      id: doc._id,
      name: studentName,
      email: doc.email,
      role: "student",
      department: doc.subDepartmentId?.name || "Student",
    },
  };
};

module.exports = {
  STAFF_ROLES,
  isStaffRole,
  escapeRegex,
  invalidateSessionCache,
  getSessionState,
  mergeMissingDefaultPermissions,
  buildUserTokenPayload,
  generateUserAccessToken,
  generateUserRefreshToken,
  generateStudentAccessToken,
  generateStudentRefreshToken,
  getModelForSubjectType,
  findSubjectById,
  findLoginSubjectByEmail,
  resolveAuthSubject,
  isSubjectActive,
  getSubjectDisplayInfo,
  buildLoginResponse,
};
