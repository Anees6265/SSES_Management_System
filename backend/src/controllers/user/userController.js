require("dotenv").config();
const User = require("../../models/user/user");
const PendingUserSignup = require("../../models/user/PendingUserSignup");
const Student = require("../../models/student/Student");
const Department = require("../../models/department/Department");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const dns = require("dns");
const CryptoJS = require("crypto-js");
const emailService = require("../../services/emailService");
const { getPermissionsForRole, allPermissions } = require("../../config/permissions");
const cloudinary = require("../../config/cloudinaryConfig");
const mongoose = require("mongoose");
const { logActivity } = require("../../services/activityLoggerService");
const { isAllowedOrigin } = require("../../config/corsConfig");

// In-memory brute force tracker (cleared every 15 minutes)
const failedAttemptsMap = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of failedAttemptsMap.entries()) {
    if (now - val.lastTime > 15 * 60 * 1000) {
      failedAttemptsMap.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();

const recordLoginFailure = (key) => {
  const existing = failedAttemptsMap.get(key) || { count: 0, lastTime: Date.now() };
  existing.count += 1;
  existing.lastTime = Date.now();
  failedAttemptsMap.set(key, existing);
  return existing.count;
};

const clearLoginFailure = (key) => {
  failedAttemptsMap.delete(key);
};

const escapeRegex = (str) => (str ? str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "");

// Builds the JWT payload — single source of truth used by login, refresh, and Google auth
const buildTokenPayload = (user) => ({
  id: user._id,
  role: user.role,
  name: user.name,
  department: user.department,
  departmentId: user.departmentId || null,
  permissions: user.permissions,
});

// Adds only newly introduced role default features that are completely absent from
// a user's stored permissions array. Existing entries (including explicit `access: []`
// revocations or restricted action subsets) are preserved verbatim.
const mergeMissingDefaultPermissions = (user) => {
  const defaultPerms = getPermissionsForRole(user?.role);
  if (!defaultPerms.length) return false;

  if (!Array.isArray(user.permissions) || user.permissions.length === 0) {
    user.permissions = defaultPerms;
    return true;
  }

  const existingFeatures = new Set(
    user.permissions.filter((p) => p && p.feature).map((p) => p.feature)
  );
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

const generateAccessToken = (user) =>
  jwt.sign({ ...buildTokenPayload(user), type: "access" }, process.env.JWT_SECRET, {
    expiresIn: "1h",
    algorithm: "HS256",
  });

const generateRefreshToken = (user) =>
  jwt.sign({ id: user._id, role: user.role, type: "refresh" }, process.env.JWT_SECRET, {
    expiresIn: "1h",
    algorithm: "HS256",
  });

const hashResetToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

// Helper: verify email domain has valid DNS MX records before attempting OTP delivery
const verifyEmailDomainHasMx = async (email) => {
  const domain = String(email || "").split("@")[1];
  if (!domain) {
    return { valid: false, reason: "Invalid email domain." };
  }
  try {
    const records = await dns.promises.resolveMx(domain);
    if (!Array.isArray(records) || records.length === 0) {
      return { valid: false, reason: `Email domain "${domain}" has no mail servers configured.` };
    }
    return { valid: true };
  } catch (err) {
    if (err && ["ENOTFOUND", "ENODATA", "NXDOMAIN", "ESERVFAIL"].includes(err.code)) {
      return { valid: false, reason: `Email domain "${domain}" cannot receive emails (MX lookup failed).` };
    }
    // Transient network/resolver timeout — allow SMTP send step to perform final check
    return { valid: true, warning: err?.message };
  }
};

// Helper: verify caller is active in DB and authorized to create target role
const verifyCreateUserPrivilege = async (req, targetRole, targetEmail = "") => {
  const callerId = req.user?.id || req.user?._id;
  if (!callerId) {
    return {
      ok: false,
      status: 401,
      message: "Authentication required to create a user account. Anonymous registration is disabled.",
    };
  }

  const dbCaller = await User.findById(callerId)
    .select("role isActive name email department departmentId")
    .lean();
  if (!dbCaller || dbCaller.isActive === false) {
    logActivity({
      req,
      user: req.user,
      action: "SECURITY_ALERT",
      module: "User Management",
      description: `Blocked user creation attempt by inactive or missing caller (${callerId})`,
      status: "BLOCKED",
      severity: "CRITICAL",
      isSecurityAlert: true,
      threatType: "UNAUTHORIZED_USER_CREATE",
    });
    return {
      ok: false,
      status: 403,
      message: "Access Denied. Active administrator account required.",
    };
  }

  const callerRole = String(dbCaller.role || "").toLowerCase().trim();
  if (targetRole === "superadmin" || targetRole === "admin") {
    if (callerRole !== "superadmin") {
      logActivity({
        req,
        user: dbCaller,
        action: "SECURITY_ALERT",
        module: "User Management",
        description: `Blocked privilege escalation attempt: ${dbCaller.email} (${callerRole}) tried to create ${targetRole} account (${targetEmail})`,
        status: "BLOCKED",
        severity: "CRITICAL",
        isSecurityAlert: true,
        threatType: "PRIVILEGE_ESCALATION",
      });
      return {
        ok: false,
        status: 403,
        message: "Only Superadmin can create admin or superadmin accounts.",
      };
    }
  } else if (!["superadmin", "admin"].includes(callerRole)) {
    logActivity({
      req,
      user: dbCaller,
      action: "SECURITY_ALERT",
      module: "User Management",
      description: `Blocked unauthorized account creation: ${dbCaller.email} (${callerRole}) tried to create ${targetRole} account (${targetEmail})`,
      status: "BLOCKED",
      severity: "CRITICAL",
      isSecurityAlert: true,
      threatType: "UNAUTHORIZED_USER_CREATE",
    });
    return {
      ok: false,
      status: 403,
      message: "Only administrators can create staff accounts.",
    };
  }

  return { ok: true, dbCaller, callerRole };
};

// Direct CREATE USER disabled — OTP verification via /signup/initiate + /signup/verify is mandatory
exports.createUser = async (req, res) => {
  return res.status(400).json({
    success: false,
    otpRequired: true,
    message: "Email OTP verification is required before creating a user account. Please send an OTP via /api/user/signup/initiate and verify via /api/user/signup/verify.",
  });
};

// STEP 1: INITIATE USER SIGNUP (Validate details + check email MX + send 6-digit OTP; does NOT create User yet)
exports.initiateUserSignup = async (req, res) => {
  try {
    let { profileImage, name, email, mobileNo, password, adharCard, department, position, role, isActive } = req.body;

    name = typeof name === "string" ? name.trim() : name;
    email = typeof email === "string" ? email.trim().toLowerCase() : email;
    mobileNo = mobileNo !== undefined && mobileNo !== null ? String(mobileNo).trim() : "";
    adharCard = adharCard !== undefined && adharCard !== null ? String(adharCard).trim() : "";
    position = typeof position === "string" ? position.trim() : position;
    role = typeof role === "string" ? role.trim().toLowerCase() : role;
    department = typeof department === "string" ? department.trim() : department;

    if (!name || !email || !mobileNo || !password || !adharCard || !position || !role) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (["faculty", "hod", "placement_officer", "coordinator"].includes(role) && (!department || department.toLowerCase() === "general")) {
      return res.status(400).json({ message: "Department is required for department staff roles" });
    }

    const mobileRegex = /^[6-9]\d{9}$/;
    if (!mobileRegex.test(mobileNo)) {
      return res.status(400).json({ message: "Mobile number must be a valid 10-digit number starting with 6, 7, 8, or 9." });
    }

    const aadharRegex = /^\d{12}$/;
    if (!aadharRegex.test(adharCard)) {
      return res.status(400).json({ message: "Aadhar card number must be exactly 12 digits." });
    }

    const collegeEmailRegex = /^[a-zA-Z0-9._%+-]+@ssism\.org$/;
    if (!collegeEmailRegex.test(email)) {
      return res.status(400).json({ message: "Only institutional emails (@ssism.org) are allowed." });
    }

    const allowedRoles = ["admin", "superadmin", "faculty", "hod", "placement_officer", "coordinator"];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: "Invalid role. Only admin, superadmin, faculty, HOD, Placement Officer, and Coordinator are allowed." });
    }

    // Check caller's live DB privilege BEFORE doing any email/DB writes
    const priv = await verifyCreateUserPrivilege(req, role, email);
    if (!priv.ok) {
      return res.status(priv.status).json({ success: false, message: priv.message });
    }
    const { dbCaller } = priv;

    // Resolve departmentId from department name for department-scoped roles
    let departmentId = null;
    let resolvedDepartment = department || "General";

    if (["superadmin", "admin"].includes(role)) {
      resolvedDepartment = "SSISM";
      departmentId = null;
    } else if (department && department.toLowerCase() !== "general") {
      const isObjId = mongoose.Types.ObjectId.isValid(department) && /^[0-9a-fA-F]{24}$/.test(department);
      const queryOr = isObjId
        ? [{ _id: department }, { name: new RegExp(`^${escapeRegex(department)}$`, "i") }]
        : [{ name: new RegExp(`^${escapeRegex(department)}$`, "i") }];

      if (/^b\.?tech$/i.test(department)) {
        queryOr.push({ name: new RegExp("^B\\.?Tech$", "i") });
      }

      const deptDoc = await Department.findOne({
        isActive: true,
        $or: queryOr,
      }).select("_id name");

      if (deptDoc) {
        departmentId = deptDoc._id;
        resolvedDepartment = deptDoc.name;
      } else if (["faculty", "hod", "placement_officer", "coordinator"].includes(role)) {
        return res.status(400).json({ message: `Selected department "${department}" does not exist or is inactive.` });
      }
    }

    // Check for duplicate user across all unique fields (email, mobileNo, adharCard)
    const existing = await User.findOne({
      $or: [{ email }, { mobileNo }, { adharCard }],
    });

    if (existing) {
      if (existing.email && existing.email.toLowerCase() === email) {
        return res.status(400).json({ message: "A user with this email address already exists." });
      }
      if (existing.mobileNo && existing.mobileNo === mobileNo) {
        return res.status(400).json({ message: "A user with this mobile number already exists." });
      }
      if (existing.adharCard && existing.adharCard === adharCard) {
        return res.status(400).json({ message: "A user with this Aadhar number already exists." });
      }
      return res.status(400).json({ message: "User with this email, mobile number, or Aadhar already exists." });
    }

    // Verify email domain can actually receive emails (DNS MX check)
    const mxCheck = await verifyEmailDomainHasMx(email);
    if (!mxCheck.valid) {
      return res.status(400).json({
        success: false,
        message: mxCheck.reason || "Email domain does not appear valid or cannot receive email.",
      });
    }

    // Generate cryptographically secure 6-digit OTP and send email
    const otp = emailService.generateOTP();
    try {
      await emailService.sendNewUserVerificationOtp(email, otp, name, dbCaller.name || "Administrator");
    } catch (mailErr) {
      console.error("Failed to send signup verification OTP:", mailErr.message);
      return res.status(400).json({
        success: false,
        message: `Could not deliver OTP to ${email}. Please verify that the email address exists and try again.`,
      });
    }

    // Store hashed OTP + hashed password in PendingUserSignup (auto-expires in 10 minutes)
    const otpHash = await bcrypt.hash(otp, 10);
    const passwordHash = await bcrypt.hash(String(password), 10);
    const verificationId = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Clear any previous pending signup initiated for the same email by this caller
    await PendingUserSignup.deleteMany({ email, createdBy: dbCaller._id });

    await PendingUserSignup.create({
      verificationId,
      otpHash,
      email,
      mobileNo,
      adharCard,
      createdBy: dbCaller._id,
      payload: {
        name,
        email,
        mobileNo,
        adharCard,
        passwordHash,
        department: resolvedDepartment,
        departmentId,
        position,
        role,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        profileImage: profileImage || null,
      },
      attempts: 0,
      maxAttempts: 5,
      resendCount: 0,
      lastSentAt: new Date(),
      expiresAt,
    });

    return res.status(200).json({
      success: true,
      otpRequired: true,
      verificationId,
      email,
      expiresInMinutes: 10,
      message: `Verification OTP sent to ${email}. Please verify the OTP to create this account.`,
    });
  } catch (error) {
    console.error("Error in initiateUserSignup:", error);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};

// STEP 1B: RESEND SIGNUP OTP
exports.resendUserSignupOtp = async (req, res) => {
  try {
    const { verificationId } = req.body;
    const callerId = req.user?.id || req.user?._id;
    const dbCaller = callerId
      ? await User.findById(callerId).select("role isActive name email").lean()
      : null;
    if (!dbCaller || dbCaller.isActive === false) {
      return res.status(403).json({ success: false, message: "Active administrator account required." });
    }

    const pending = await PendingUserSignup.findOne({ verificationId });
    if (!pending) {
      return res.status(404).json({ success: false, message: "Verification session expired or not found. Please start again." });
    }

    const callerRole = String(dbCaller.role || "").toLowerCase().trim();
    if (String(pending.createdBy) !== String(dbCaller._id) && callerRole !== "superadmin") {
      return res.status(403).json({ success: false, message: "Forbidden: You cannot resend OTP for another admin's request." });
    }

    if (Date.now() > pending.expiresAt.getTime()) {
      await PendingUserSignup.deleteOne({ _id: pending._id });
      return res.status(400).json({ success: false, message: "Verification session expired. Please submit the form again." });
    }

    if (pending.lastSentAt && Date.now() - pending.lastSentAt.getTime() < 30 * 1000) {
      const waitSec = Math.ceil((30 * 1000 - (Date.now() - pending.lastSentAt.getTime())) / 1000);
      return res.status(429).json({ success: false, message: `Please wait ${waitSec}s before requesting another OTP.` });
    }

    if (pending.resendCount >= 3) {
      await PendingUserSignup.deleteOne({ _id: pending._id });
      return res.status(429).json({ success: false, message: "Maximum OTP resend limit reached. Please start again." });
    }

    const otp = emailService.generateOTP();
    try {
      await emailService.sendNewUserVerificationOtp(pending.email, otp, pending.payload.name, dbCaller.name || "Administrator");
    } catch (mailErr) {
      console.error("Failed to resend signup verification OTP:", mailErr.message);
      return res.status(400).json({
        success: false,
        message: `Could not deliver OTP to ${pending.email}. Please check the email address and try again.`,
      });
    }

    pending.otpHash = await bcrypt.hash(otp, 10);
    pending.attempts = 0;
    pending.resendCount += 1;
    pending.lastSentAt = new Date();
    pending.expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await pending.save();

    return res.status(200).json({
      success: true,
      email: pending.email,
      expiresInMinutes: 10,
      message: `A new OTP has been sent to ${pending.email}.`,
    });
  } catch (error) {
    console.error("Error in resendUserSignupOtp:", error);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};

// STEP 2: VERIFY EMAIL OTP AND ACTUALLY CREATE USER
exports.verifyUserSignupOtp = async (req, res) => {
  try {
    const { verificationId } = req.body;
    const otp = String(req.body.otp || "").trim();

    const pending = await PendingUserSignup.findOne({ verificationId });
    if (!pending) {
      return res.status(404).json({
        success: false,
        message: "Verification session expired or not found. Please submit the form again.",
      });
    }

    // Re-check caller's live privilege (blocks demoted/deactivated admin mid-flow)
    const priv = await verifyCreateUserPrivilege(req, pending.payload.role, pending.payload.email);
    if (!priv.ok) {
      return res.status(priv.status).json({ success: false, message: priv.message });
    }
    const { dbCaller, callerRole } = priv;

    if (String(pending.createdBy) !== String(dbCaller._id) && callerRole !== "superadmin") {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Only the initiating administrator or a Superadmin can complete this verification.",
      });
    }

    if (Date.now() > pending.expiresAt.getTime()) {
      await PendingUserSignup.deleteOne({ _id: pending._id });
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please start user creation again.",
      });
    }

    if (pending.attempts >= pending.maxAttempts) {
      await PendingUserSignup.deleteOne({ _id: pending._id });
      return res.status(429).json({
        success: false,
        message: "Too many invalid OTP attempts. Please start user creation again.",
      });
    }

    const isOtpValid = await bcrypt.compare(otp, pending.otpHash);
    if (!isOtpValid) {
      pending.attempts += 1;
      if (pending.attempts >= pending.maxAttempts) {
        await PendingUserSignup.deleteOne({ _id: pending._id });
        return res.status(429).json({
          success: false,
          message: "Maximum invalid OTP attempts reached. Verification cancelled — please start again.",
        });
      }
      await pending.save();
      const remaining = pending.maxAttempts - pending.attempts;
      return res.status(400).json({
        success: false,
        message: `Invalid OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
      });
    }

    const {
      name,
      email,
      mobileNo,
      adharCard,
      passwordHash,
      department: resolvedDepartment,
      departmentId,
      position,
      role,
      isActive,
      profileImage,
    } = pending.payload;

    // Re-check duplicates right before creation (race-condition protection)
    const existing = await User.findOne({
      $or: [{ email }, { mobileNo }, { adharCard }],
    });
    if (existing) {
      await PendingUserSignup.deleteOne({ _id: pending._id });
      return res.status(400).json({
        success: false,
        message: "A user with this email, mobile number, or Aadhar already exists.",
      });
    }

    const newUserId = new mongoose.Types.ObjectId();
    let uploadedImageUrl = profileImage;
    if (profileImage && typeof profileImage === "string" && /^data:image\/[a-zA-Z0-9+.-]+;(?:[^;]+;)*base64,/i.test(profileImage)) {
      try {
        if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
          cloudinary.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET,
          });

          const uploadResponse = await cloudinary.uploader.upload(profileImage, {
            folder: "user_profiles",
            public_id: `user_${newUserId}`,
            overwrite: true,
          });
          uploadedImageUrl = uploadResponse.secure_url;
        }
      } catch (cloudErr) {
        console.warn("Cloudinary upload failed in verifyUserSignupOtp (proceeding without image):", cloudErr.message);
        uploadedImageUrl = null;
      }
    }

    const permissions = getPermissionsForRole(role);
    const newUser = new User({
      _id: newUserId,
      profileImage: uploadedImageUrl,
      name,
      email,
      mobileNo,
      password: passwordHash,
      adharCard,
      department: resolvedDepartment,
      departmentId,
      position,
      role,
      permissions,
      isActive: isActive !== undefined ? isActive : true,
    });

    await newUser.save();
    await PendingUserSignup.deleteOne({ _id: pending._id });

    logActivity({
      req,
      user: dbCaller,
      action: "CREATE",
      module: "User Management",
      description: `${callerRole.toUpperCase()} ${dbCaller.name} (${dbCaller.email}) created OTP-verified ${newUser.role} account for ${newUser.email}`,
      status: "SUCCESS",
      severity: ["superadmin", "admin"].includes(newUser.role) ? "WARNING" : "INFO",
      meta: {
        createdUserId: newUser._id,
        createdUserEmail: newUser.email,
        createdUserRole: newUser.role,
        emailOtpVerified: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} email verified and created successfully!`,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        isActive: newUser.isActive,
      },
    });
  } catch (error) {
    console.error("Error in verifyUserSignupOtp:", error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || "";
      const fieldMap = {
        email: "Email address",
        mobileNo: "Mobile number",
        adharCard: "Aadhar card number",
      };
      const label = fieldMap[field] || "A user with these details";
      return res.status(400).json({ message: `${label} already exists in the system.` });
    }
    if (error.name === "ValidationError") {
      const firstErr = Object.values(error.errors || {})[0];
      return res.status(400).json({ message: firstErr?.message || error.message });
    }
    return res.status(500).json({ message: "Server Error", error: error.message });
  }
};

// LOGIN
exports.login = async (req, res) => {
  try {
    let { email, password } = req.body;

    const collegeEmailRegex = /^[a-zA-Z0-9._%+-]+@ssism\.org$/;
    if (!collegeEmailRegex.test(email)) {
      return res.status(403).json({ message: "Only institutional emails (@ssism.org) are allowed to login." });
    }

    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    email = email.toLowerCase().trim();
    let user = await User.findOne({ email });

    // 1. If found in User collection
    if (user) {
      if (!user.isActive) {
        logActivity({
          req,
          user,
          action: "LOGIN",
          module: "Auth",
          description: `Inactive user ${user.email} attempted login`,
          status: "FAILED",
          severity: "WARNING",
        });
        return res.status(401).json({ message: "Account is inactive. Please contact administrator." });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        const fails = recordLoginFailure(email);
        logActivity({
          req,
          user: { name: user.name, email: user.email, role: user.role, department: user.department, departmentId: user.departmentId },
          action: fails >= 5 ? "SECURITY_ALERT" : "LOGIN",
          module: "Auth",
          description: fails >= 5 ? `Repeated incorrect password attempts (${fails}) for user: ${user.email}` : `Incorrect password attempt for user: ${user.email}`,
          status: fails >= 5 ? "BLOCKED" : "FAILED",
          severity: fails >= 5 ? "CRITICAL" : "WARNING",
          isSecurityAlert: fails >= 5,
          threatType: fails >= 5 ? "BRUTE_FORCE" : null,
        });
        return res.status(401).json({ message: "Invalid email or password" });
      }

      clearLoginFailure(email);

      const staffRoles = ["superadmin", "admin", "faculty", "hod", "placement_officer", "coordinator", "cordinator"];
      const normalizedRole = (user.role || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
      const isStaff = staffRoles.includes(normalizedRole);

      if (isStaff) {
        // Initialize any newly added default features without overwriting admin customizations
        mergeMissingDefaultPermissions(user);

        const token = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);
        user.refreshToken = refreshToken;
        await user.save();

        logActivity({
          req,
          user,
          action: "LOGIN",
          module: "Auth",
          description: `${(user.role || "").toUpperCase()} ${user.name} logged into the system`,
          status: "SUCCESS",
          severity: "INFO",
        });

        return res.status(200).json({
          message: "Login successful",
          token,
          refreshToken,
          isStudent: false,
          role: user.role,
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            position: user.position,
            department: ["superadmin", "admin"].includes(user.role) ? "SSISM" : user.department,
            departmentId: ["superadmin", "admin"].includes(user.role) ? null : user.departmentId,
            profileImage: user.profileImage,
          },
        });
      } else {
        // Non-staff registered user -> route by default to student portal
        const student = await Student.findOne({
          email: { $regex: new RegExp(`^${escapeRegex(email)}$`, "i") }
        })
          .populate("subDepartmentId", "name")
          .populate("sessionId", "name")
          .populate("currentLevelId", "name order")
          .populate("currentSubLevelId", "name order");

        const studentId = student ? student._id : user._id;
        const studentPrkey = student ? student.prkey : email;

        const token = jwt.sign(
          { id: studentId, prkey: studentPrkey, role: "student" },
          process.env.JWT_SECRET,
          { expiresIn: "1h" }
        );
        const refreshToken = jwt.sign(
          { id: studentId, role: "student" },
          process.env.JWT_SECRET,
          { expiresIn: "1h" }
        );

        logActivity({
          req,
          user: {
            id: studentId,
            name: student ? `${student.firstName || ""} ${student.lastName || ""}`.trim() : user.name,
            email: user.email,
            role: "student",
            department: student?.subDepartmentId?.name || "Student",
          },
          action: "LOGIN",
          module: "Auth",
          description: `User ${user.name} (${user.email}) logged into the student portal`,
          status: "SUCCESS",
          severity: "INFO",
        });

        return res.status(200).json({
          message: "Login successful",
          token,
          studentToken: token,
          refreshToken,
          studentRefreshToken: refreshToken,
          isStudent: true,
          role: "student",
          student: student ? {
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
            profileImage: student.image || "",
            themePreference: student.themePreference || "light",
          } : {
            id: user._id,
            prkey: email,
            firstName: user.name,
            lastName: "",
            fatherName: "",
            motherName: "",
            parentMobile: "",
            email: user.email,
            mobileNumber: user.mobileNo || "",
            studentMobile: user.mobileNo || "",
            department: "Student",
            course: "",
            session: "",
            currentLevel: "",
            currentSubLevel: "",
            profileImage: user.profileImage || "",
          },
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: "student",
            department: "Student",
          },
        });
      }
    }

    // 2. Not in User collection: check Student collection
    const student = await Student.findOne({
      email: { $regex: new RegExp(`^${escapeRegex(email)}$`, "i") }
    })
      .populate("subDepartmentId", "name")
      .populate("sessionId", "name")
      .populate("currentLevelId", "name order")
      .populate("currentSubLevelId", "name order");

    if (!student) {
      const fails = recordLoginFailure(email);
      logActivity({
        req,
        action: fails >= 5 ? "SECURITY_ALERT" : "LOGIN",
        module: "Auth",
        description: fails >= 5 ? `Repeated login failure (${fails} attempts) for email: ${email}` : `Failed login attempt for non-existent email: ${email}`,
        status: fails >= 5 ? "BLOCKED" : "FAILED",
        severity: fails >= 5 ? "CRITICAL" : "WARNING",
        isSecurityAlert: fails >= 5,
        threatType: fails >= 5 ? "BRUTE_FORCE" : null,
      });
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (student.status === "Dropped") {
      return res.status(403).json({ message: "Your account has been deactivated. Contact admin." });
    }

    let isMatch = false;
    if (student.password) {
      isMatch = await bcrypt.compare(password, student.password);
    } else {
      if (password === "ssism@123") {
        isMatch = true;
      }
    }

    if (!isMatch) {
      const fails = recordLoginFailure(email);
      logActivity({
        req,
        user: {
          id: student._id,
          name: `${student.firstName || ""} ${student.lastName || ""}`.trim() || student.email,
          email: student.email,
          role: "student",
          department: student.subDepartmentId?.name || "Student",
        },
        action: fails >= 5 ? "SECURITY_ALERT" : "LOGIN",
        module: "Auth",
        description: fails >= 5 ? `Repeated incorrect password attempts (${fails}) for student: ${student.email}` : `Incorrect password attempt for student: ${student.email}`,
        status: fails >= 5 ? "BLOCKED" : "FAILED",
        severity: fails >= 5 ? "CRITICAL" : "WARNING",
        isSecurityAlert: fails >= 5,
        threatType: fails >= 5 ? "BRUTE_FORCE" : null,
      });
      return res.status(401).json({ message: "Invalid email or password" });
    }

    clearLoginFailure(email);

    const token = jwt.sign(
      { id: student._id, prkey: student.prkey, role: "student" },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const refreshToken = jwt.sign(
      { id: student._id, role: "student" },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    logActivity({
      req,
      user: {
        id: student._id,
        name: `${student.firstName || ""} ${student.lastName || ""}`.trim() || student.email,
        email: student.email,
        role: "student",
        department: student.subDepartmentId?.name || "Student",
        departmentId: student.subDepartmentId?._id || null,
      },
      action: "LOGIN",
      module: "Auth",
      description: `Student ${student.firstName || ""} ${student.lastName || ""} (${student.email}) logged into the student portal`,
      status: "SUCCESS",
      severity: "INFO",
    });

    return res.status(200).json({
      message: "Login successful",
      token,
      studentToken: token,
      refreshToken,
      studentRefreshToken: refreshToken,
      isStudent: true,
      role: "student",
      isDefaultPassword: password === "ssism@123",
      student: {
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
        profileImage: student.image || "",
        themePreference: student.themePreference || "light",
        isDefaultPassword: password === "ssism@123",
      },
      user: {
        id: student._id,
        name: `${student.firstName || ""} ${student.lastName || ""}`.trim() || student.email,
        email: student.email,
        role: "student",
        department: student.subDepartmentId?.name || "Student",
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// REFRESH ACCESS TOKEN
exports.refreshAccessToken = async (req, res) => {
  try {
    let { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ message: "Refresh token required" });

    // Handle encrypted refreshToken from frontend if passed
    let user = await User.findOne({ refreshToken });
    if (!user) {
      try {
        const decryptKey = process.env.REFRESH_DECRYPT_KEY || "ITEG@123";
        const bytes = CryptoJS.AES.decrypt(refreshToken, decryptKey);
        const dec = bytes.toString(CryptoJS.enc.Utf8);
        if (dec) {
          user = await User.findOne({ refreshToken: dec });
          if (user) refreshToken = dec;
        }
      } catch (_) {}
    }

    if (!user || user.isActive === false) return res.status(403).json({ message: "Invalid refresh token or inactive account" });

    jwt.verify(refreshToken, process.env.JWT_SECRET, { algorithms: ["HS256"] }, async (err, decoded) => {
      if (err || (decoded && decoded.type === "access")) {
        return res.status(403).json({ message: "Invalid or expired refresh token" });
      }

      // Include full payload so frontend has permissions after refresh
      const newAccessToken = generateAccessToken(user);
      const newRefreshToken = generateRefreshToken(user);
      user.refreshToken = newRefreshToken;
      await user.save().catch(() => {});

      res.status(200).json({
        message: "Access token refreshed",
        accessToken: newAccessToken,
        token: newAccessToken,
        refreshToken: newRefreshToken,
        role: user.role
      });
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// EXTEND SESSION (Called when user clicks "Continue Session" on the timeout modal)
exports.extendSession = async (req, res) => {
  try {
    const authHeader = req.header("Authorization");
    const rawBearer = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    const bodyToken = req.body?.token;
    let bodyRefreshToken = req.body?.refreshToken;

    const tokenToInspect = rawBearer || bodyToken;
    let userId = null;
    let userRole = null;

    let usedGraceToken = false;

    if (tokenToInspect && typeof tokenToInspect === "string") {
      try {
        const decoded = jwt.verify(tokenToInspect, process.env.JWT_SECRET, { algorithms: ["HS256"] });
        if (decoded?.type !== "refresh") {
          userId = decoded.id;
          userRole = decoded.role;
        }
      } catch (verifyErr) {
        // Allow up to 15 minutes grace period ONLY for cryptographically verified expired access tokens
        if (verifyErr && verifyErr.name === "TokenExpiredError") {
          try {
            const decoded = jwt.verify(tokenToInspect, process.env.JWT_SECRET, {
              algorithms: ["HS256"],
              ignoreExpiration: true,
            });
            if (decoded?.id && decoded?.exp && decoded?.type !== "refresh") {
              const now = Math.floor(Date.now() / 1000);
              if (now - decoded.exp >= 0 && now - decoded.exp < 900) {
                userId = decoded.id;
                userRole = decoded.role;
                usedGraceToken = true;
              }
            }
          } catch (_) {}
        }
      }
    }

    // Fallback: check by cryptographically verified refreshToken if available
    if (!userId && bodyRefreshToken && typeof bodyRefreshToken === "string") {
      let plainRefresh = bodyRefreshToken;
      try {
        const decryptKey = process.env.REFRESH_DECRYPT_KEY || "ITEG@123";
        const bytes = CryptoJS.AES.decrypt(bodyRefreshToken, decryptKey);
        const dec = bytes.toString(CryptoJS.enc.Utf8);
        if (dec) plainRefresh = dec;
      } catch (_) {}

      try {
        const decodedRefresh = jwt.verify(plainRefresh, process.env.JWT_SECRET, { algorithms: ["HS256"] });
        if (decodedRefresh?.id && decodedRefresh?.type !== "access") {
          if (decodedRefresh.role === "student") {
            userId = decodedRefresh.id;
            userRole = "student";
          } else {
            const userByRefresh = await User.findOne({ _id: decodedRefresh.id, refreshToken: plainRefresh });
            if (userByRefresh) {
              userId = userByRefresh._id;
              userRole = userByRefresh.role;
            }
          }
        }
      } catch (_) {}
    }

    if (!userId) {
      return res.status(401).json({ success: false, message: "Invalid or expired session. Please login again." });
    }

    // If student
    if (userRole === "student") {
      const student = await Student.findById(userId);
      if (!student || student.status !== "Active") {
        return res.status(403).json({ success: false, message: "Student account not active" });
      }

      const newToken = jwt.sign(
        { id: student._id, prkey: student.prkey, role: "student" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );
      const newRefreshToken = jwt.sign(
        { id: student._id, role: "student" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );

      return res.status(200).json({
        success: true,
        message: "Session extended successfully",
        token: newToken,
        accessToken: newToken,
        refreshToken: newRefreshToken,
        role: "student"
      });
    }

    // For staff / admin / faculty
    const user = await User.findById(userId);
    if (!user || user.isActive === false) {
      return res.status(403).json({ success: false, message: "Account not active" });
    }
    // Block session extension if user logged out or had refreshToken revoked (e.g., password/role change)
    if (!user.refreshToken) {
      return res.status(401).json({ success: false, message: "Session has been revoked. Please login again." });
    }
    if (usedGraceToken && bodyRefreshToken) {
      let plainCheck = bodyRefreshToken;
      try {
        const decryptKey = process.env.REFRESH_DECRYPT_KEY || "ITEG@123";
        const bytes = CryptoJS.AES.decrypt(bodyRefreshToken, decryptKey);
        const dec = bytes.toString(CryptoJS.enc.Utf8);
        if (dec) plainCheck = dec;
      } catch (_) {}
      if (user.refreshToken !== plainCheck) {
        return res.status(401).json({ success: false, message: "Session has been revoked. Please login again." });
      }
    }

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);
    user.refreshToken = newRefreshToken;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Session extended successfully",
      token: newAccessToken,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      role: user.role
    });
  } catch (err) {
    console.error("Extend session error:", err);
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
};

// LOGOUT
exports.logout = async (req, res) => {
  try {
    const authUserId = req.user?.id || req.user?._id;
    const requestedId = req.body?.id || req.body?._id;
    const requesterRole = String(req.user?.role || "").toLowerCase().trim();
    const isAdmin = ["superadmin", "admin"].includes(requesterRole);

    if (authUserId && requestedId && String(requestedId) !== String(authUserId) && !isAdmin) {
      return res.status(403).json({ message: "Forbidden: You can only log out your own session." });
    }

    const userId = (isAdmin && requestedId) ? requestedId : (authUserId || requestedId);
    if (!userId) return res.status(400).json({ message: "User ID is required" });

    const user = await User.findById(userId);
    if (user) {
      logActivity({
        req,
        user,
        action: "LOGOUT",
        module: "Auth",
        description: `${(user.role || "").toUpperCase()} ${user.name} logged out`,
        status: "SUCCESS",
        severity: "INFO",
      });

      user.refreshToken = null;
      await user.save();
      return res.status(200).json({ message: "Logged out successfully" });
    }

    // Check if it's a student logging out
    const student = await Student.findById(userId).populate("subDepartmentId", "name");
    if (student) {
      const studentName = `${student.firstName || ""} ${student.lastName || ""}`.trim() || student.email;
      logActivity({
        req,
        user: {
          id: student._id,
          name: studentName,
          email: student.email,
          role: "student",
          department: student.subDepartmentId?.name || "Student",
          departmentId: student.subDepartmentId?._id || null,
        },
        action: "LOGOUT",
        module: "Auth",
        description: `Student ${studentName} (${student.email}) logged out`,
        status: "SUCCESS",
        severity: "INFO",
      });

      return res.status(200).json({ message: "Logged out successfully" });
    }

    return res.status(404).json({ message: "User or Student not found" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// GET USER BY ID
exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    const requesterId = req.user?.id || req.user?._id;
    const requesterRole = String(req.user?.role || "").toLowerCase().trim();
    const isSelf = requesterId && String(requesterId) === String(id);
    const isGlobalAdmin = ["superadmin", "admin"].includes(requesterRole);
    const isDeptStaff = ["hod", "faculty", "placement_officer", "coordinator"].includes(requesterRole);

    if (!isGlobalAdmin && !isSelf && !isDeptStaff) {
      return res.status(403).json({ success: false, message: "Forbidden: Unauthorized to view this user." });
    }

    const user = await User.findById(id).select("-password -refreshToken -resetPasswordToken");
    if (!user) return res.status(404).json({ message: "User not found" });

    if (isDeptStaff && !isSelf) {
      const callerUser = await User.findById(requesterId).select("department departmentId");
      const callerDept = (callerUser?.department || req.user?.department || "").toLowerCase().trim();
      const callerDeptId = callerUser?.departmentId || req.user?.departmentId;
      const targetDept = (user.department || "").toLowerCase().trim();
      const isSameDept =
        (callerDeptId && user.departmentId && String(callerDeptId) === String(user.departmentId)) ||
        (callerDept && targetDept && callerDept === targetDept);

      if (!isSameDept || user.role === "superadmin") {
        return res.status(403).json({ success: false, message: "Forbidden: Cannot view user from another department." });
      }
    }

    if (mergeMissingDefaultPermissions(user)) {
      await user.save();
    }

    res.status(200).json({ success: true, user });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// UPDATE USER FIELDS
// When role changes, permissions are automatically synced to the new role's defaults
exports.updateUserFields = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const requesterId = req.user ? (req.user.id || req.user._id) : null;
    if (!requesterId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const dbCaller = await User.findById(requesterId).select("role isActive name email department departmentId").lean();
    if (!dbCaller || dbCaller.isActive === false) {
      return res.status(403).json({ success: false, message: "Forbidden: Active account required." });
    }

    const requesterRole = String(dbCaller.role || "").toLowerCase().trim();
    const isSuperAdmin = requesterRole === "superadmin";
    const isAdmin = requesterRole === "admin";
    const isSelf = requesterId.toString() === id.toString();

    // If caller is neither an administrator nor the account owner, forbid
    if (!isSuperAdmin && !isAdmin && !isSelf) {
      return res.status(403).json({ success: false, message: "Forbidden: You are not authorized to update another user's profile." });
    }

    const existingTargetUser = await User.findById(id).select("role department isActive email").lean();
    if (!existingTargetUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Non-superadmins cannot modify, demote, or deactivate a superadmin account
    const targetCurrentRole = String(existingTargetUser.role || "").toLowerCase().trim();
    if (targetCurrentRole === "superadmin" && !isSuperAdmin) {
      logActivity({
        req,
        user: dbCaller,
        action: "SECURITY_ALERT",
        module: "User Management",
        description: `Blocked attempt by ${dbCaller.email} (${requesterRole}) to modify Superadmin account (${existingTargetUser.email})`,
        status: "BLOCKED",
        severity: "CRITICAL",
        isSecurityAlert: true,
        threatType: "PRIVILEGE_ESCALATION",
      });
      return res.status(403).json({ success: false, message: "Forbidden: Only Superadmin can modify a Superadmin account." });
    }

    let { name, position, role, department, isActive, profileImage, mobileNo, adharCard } = req.body;
    if (role !== undefined && typeof role === "string") {
      role = role.trim().toLowerCase();
    }

    if (mobileNo !== undefined && mobileNo !== null && String(mobileNo).trim() !== "") {
      const cleanMobile = String(mobileNo).trim();
      if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
        return res.status(400).json({ success: false, message: "Mobile number must be a valid 10-digit number starting with 6, 7, 8, or 9." });
      }
      const existingMobile = await User.findOne({ mobileNo: cleanMobile, _id: { $ne: id } });
      if (existingMobile) {
        return res.status(400).json({ success: false, message: "A user with this mobile number already exists." });
      }
    }

    if (adharCard !== undefined && adharCard !== null && String(adharCard).trim() !== "") {
      const cleanAdhar = String(adharCard).trim();
      if (!/^\d{12}$/.test(cleanAdhar)) {
        return res.status(400).json({ success: false, message: "Aadhar card number must be exactly 12 digits." });
      }
      const existingAdhar = await User.findOne({ adharCard: cleanAdhar, _id: { $ne: id } });
      if (existingAdhar) {
        return res.status(400).json({ success: false, message: "A user with this Aadhar number already exists." });
      }
    }

    // Privilege Escalation Protection:
    // Only superadmin or admin can change roles or status
    if (role !== undefined || isActive !== undefined) {
      if (!isSuperAdmin && !isAdmin) {
        return res.status(403).json({ success: false, message: "Forbidden: Only administrators can change role or account status." });
      }
      // Non-superadmins cannot grant or escalate to superadmin role
      if (role === "superadmin" && !isSuperAdmin) {
        return res.status(403).json({ success: false, message: "Forbidden: Only Superadmin can grant superadmin role." });
      }
    }

    let uploadedImageUrl = profileImage;
    if (profileImage && typeof profileImage === "string" && /^data:image\/[a-zA-Z0-9+.-]+;(?:[^;]+;)*base64,/i.test(profileImage)) {
      try {
        if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
          cloudinary.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET,
          });

          const uploadResponse = await cloudinary.uploader.upload(profileImage, {
            folder: "user_profiles",
            public_id: `user_${id}`,
            overwrite: true,
          });
          uploadedImageUrl = uploadResponse.secure_url;
        }
      } catch (cloudErr) {
        console.warn("Cloudinary upload failed in updateUserFields:", cloudErr.message);
      }
    }

    const updateData = {
      ...(name && { name: typeof name === "string" ? name.trim() : name }),
      ...(mobileNo !== undefined && mobileNo !== null && { mobileNo: String(mobileNo).trim() }),
      ...(adharCard !== undefined && adharCard !== null && { adharCard: String(adharCard).trim() }),
      ...(position && { position: typeof position === "string" ? position.trim() : position }),
      ...(role && { role: typeof role === "string" ? role.trim().toLowerCase() : role }),
      ...(department !== undefined && { department: typeof department === "string" ? department.trim() : department }),
      ...(typeof isActive === "boolean" && { isActive }),
      ...(profileImage !== undefined && { profileImage: uploadedImageUrl || "" }),
    };

    // When role changes, sync permissions to new role defaults and revoke active refresh token
    if (role && role !== targetCurrentRole) {
      updateData.permissions = getPermissionsForRole(role);
      updateData.refreshToken = null;
    } else if (role) {
      updateData.permissions = getPermissionsForRole(role);
    }

    // Revoke refresh token immediately when account is deactivated
    if (isActive === false) {
      updateData.refreshToken = null;
    }

    // Resolve departmentId if role becomes department-scoped or department name changes
    let targetRole = role || existingTargetUser.role;
    let targetDept = department || existingTargetUser.department;

    if (["superadmin", "admin"].includes(targetRole)) {
      updateData.department = "SSISM";
      updateData.departmentId = null;
    } else if (["faculty", "hod", "placement_officer", "coordinator"].includes(targetRole)) {
      if (targetDept) {
        const deptDoc = await Department.findOne({
          isActive: true,
          name: new RegExp(`^${escapeRegex(targetDept)}$`, "i")
        }).select("_id");
        if (deptDoc) {
          updateData.departmentId = deptDoc._id;
        } else {
          updateData.departmentId = null;
        }
      }
    } else {
      updateData.departmentId = null;
    }

    const updatedUser = await User.findByIdAndUpdate(id, updateData, { new: true, runValidators: true })
      .select("-password -refreshToken -resetPasswordToken");

    if (!updatedUser) return res.status(404).json({ success: false, message: "User not found" });

    res.status(200).json({ success: true, message: "User updated successfully", user: updatedUser });
  } catch (error) {
    console.error("Error in updateUserFields:", error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || "";
      const fieldMap = {
        email: "Email address",
        mobileNo: "Mobile number",
        adharCard: "Aadhar card number",
      };
      const label = fieldMap[field] || "A user with these details";
      return res.status(400).json({
        success: false,
        message: `${label} already exists in the system.`,
      });
    }
    if (error.name === "ValidationError") {
      const firstErr = Object.values(error.errors || {})[0];
      return res.status(400).json({ success: false, message: firstErr?.message || error.message });
    }
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// DELETE USER
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const requesterId = req.user ? (req.user.id || req.user._id) : null;
    if (!requesterId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const dbCaller = await User.findById(requesterId).select("role isActive name email").lean();
    if (!dbCaller || dbCaller.isActive === false || String(dbCaller.role || "").toLowerCase().trim() !== "superadmin") {
      return res.status(403).json({ success: false, message: "Forbidden: Active Superadmin privileges required." });
    }
    if (requesterId.toString() === id.toString()) {
      return res.status(400).json({ success: false, message: "You cannot delete your own account." });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) return res.status(404).json({ success: false, message: "User not found" });

    if (targetUser.role === "superadmin") {
      const superAdminCount = await User.countDocuments({ role: "superadmin" });
      if (superAdminCount <= 1) {
        return res.status(400).json({ success: false, message: "Cannot delete the only Superadmin in the system." });
      }
    }

    await User.findByIdAndDelete(id);
    res.status(200).json({ success: true, message: "User deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// FORGOT PASSWORD
exports.forgotPassword = async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== "string" || !email.trim()) {
    return res.status(400).json({ message: "Email is required" });
  }

  const cleanEmail = email.trim().toLowerCase();

  try {
    // 1. Search in User collection (case-insensitive regex)
    const escapedEmail = cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let target = await User.findOne({
      email: { $regex: new RegExp(`^${escapedEmail}$`, "i") },
    });

    let isStudent = false;

    // 2. If not found in User, search in Student collection
    if (!target) {
      try {
        const Student = require("../../models/student/Student");
        target = await Student.findOne({
          email: { $regex: new RegExp(`^${escapedEmail}$`, "i") },
        });
        if (target) isStudent = true;
      } catch (findErr) {
        console.warn("Student lookup error in forgotPassword:", findErr.message);
      }
    }

    if (!target) {
      // Generic response prevents email/account enumeration
      return res.status(200).json({
        success: true,
        message: "If an account exists with this email address, a password reset link has been sent.",
      });
    }

    const rawResetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = hashResetToken(rawResetToken);

    target.resetPasswordToken = hashedToken;
    target.resetPasswordExpires = Date.now() + 15 * 60 * 1000;
    target.resetTokenUsed = false;
    await target.save();

    let candidateOrigin = req.headers?.origin || null;
    if (!candidateOrigin && req.headers?.referer) {
      try {
        candidateOrigin = new URL(req.headers.referer).origin;
      } catch (_) {
        candidateOrigin = null;
      }
    }
    const origin = candidateOrigin && isAllowedOrigin(candidateOrigin, { allowEmpty: false }) ? candidateOrigin : null;

    await emailService.sendResetLinkEmail(cleanEmail, rawResetToken, origin);

    return res.status(200).json({
      success: true,
      message: "If an account exists with this email address, a password reset link has been sent.",
    });
  } catch (err) {
    console.error("Forgot Password Error:", err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
};

// RESET PASSWORD
exports.resetPassword = async (req, res) => {
  const { token } = req.params;
  const { newPassword, confirmPassword } = req.body;

  if (!newPassword || !confirmPassword) {
    return res.status(400).json({ message: "Both fields are required" });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ message: "Passwords do not match" });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }

  try {
    const hashedToken = hashResetToken(token);
    let target = await User.findOne({ resetPasswordToken: hashedToken });
    let isStudent = false;

    if (!target) {
      try {
        const Student = require("../../models/student/Student");
        target = await Student.findOne({ resetPasswordToken: hashedToken });
        if (target) isStudent = true;
      } catch (err) {
        console.warn("Student reset lookup error:", err.message);
      }
    }

    if (!target || target.resetTokenUsed) {
      return res.status(400).json({ message: "Invalid or already used reset token" });
    }
    if (target.resetPasswordExpires && target.resetPasswordExpires < Date.now()) {
      return res.status(400).json({ message: "Reset token has expired. Please request a new link." });
    }

    target.password = await bcrypt.hash(newPassword, 10);
    target.resetTokenUsed = true;
    target.resetPasswordToken = null;
    target.resetPasswordExpires = null;
    if (!isStudent) {
      target.refreshToken = null;
    }
    await target.save();

    return res.status(200).json({
      success: true,
      message: "Password successfully reset! You can now log in.",
    });
  } catch (error) {
    console.error("Reset Password Error:", error);
    return res.status(400).json({ message: "Invalid or expired token" });
  }
};

// CHANGE MY PASSWORD (Authenticated User)
exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized. Please log in again." });
    }

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Current password and new password are required." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: "New password must be at least 6 characters long." });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: "New passwords do not match." });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Current password is incorrect." });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.refreshToken = null;
    await user.save();

    return res.status(200).json({ success: true, message: "Password changed successfully." });
  } catch (error) {
    console.error("Change Password Error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// ADMIN RESET USER PASSWORD (Admin / Superadmin only)
exports.adminResetPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: "New password must be at least 6 characters long." });
    }

    const callerId = req.user?.id || req.user?._id;
    const dbCaller = callerId ? await User.findById(callerId).select("role isActive name email").lean() : null;
    const requesterRole = String(dbCaller?.role || "").toLowerCase().trim();
    if (!dbCaller || dbCaller.isActive === false || !["superadmin", "admin"].includes(requesterRole)) {
      return res.status(403).json({ success: false, message: "Forbidden: Only active administrators can reset user passwords." });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    // Non-superadmins cannot reset a superadmin's password
    if (targetUser.role === "superadmin" && requesterRole !== "superadmin") {
      return res.status(403).json({ success: false, message: "Forbidden: Only a Superadmin can reset another Superadmin's password." });
    }

    targetUser.password = await bcrypt.hash(newPassword, 10);
    targetUser.resetTokenUsed = true;
    targetUser.resetPasswordToken = null;
    targetUser.resetPasswordExpires = null;
    targetUser.refreshToken = null;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: `Password for ${targetUser.name} has been reset successfully.`,
    });
  } catch (error) {
    console.error("Admin Reset Password Error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// GOOGLE AUTH CALLBACK
exports.googleAuthCallback = async (req, res) => {
  try {
    const profile = req.user || {};
    const _json = profile._json || {};
    const email = _json.email || (profile.emails && profile.emails[0]?.value);
    const sub = _json.sub || profile.id;
    const picture = _json.picture || (profile.photos && profile.photos[0]?.value) || "";

    if (!email) {
      const fallback = process.env.GOOGLE_REDIRECT_URI || "http://localhost:5173/google-success";
      return res.redirect(`${fallback}?error=missing_profile&message=${encodeURIComponent("Could not retrieve profile/email from Google.")}`);
    }

    const cleanEmail = email.toLowerCase().trim();

    // Determine redirect base from state (validated against CORS origin allowlist) or env
    let redirectBase = "";
    if (req.query.state) {
      try {
        const decodedState = JSON.parse(Buffer.from(req.query.state, "base64").toString("utf-8"));
        if (decodedState?.origin && isAllowedOrigin(decodedState.origin, { allowEmpty: false })) {
          redirectBase = `${decodedState.origin}/google-success`;
        }
      } catch (e) {
        // ignore state decode error
      }
    }

    if (!redirectBase) {
      redirectBase = process.env.GOOGLE_REDIRECT_URI;
      if (!redirectBase || redirectBase.includes("your-backend-vercel-url")) {
        redirectBase = "http://localhost:5173/google-success";
      }
    }

    const emailRegex = new RegExp(`^${escapeRegex(cleanEmail)}$`, "i");

    // 1. Check if user exists in User collection
    const user = await User.findOne({ email: emailRegex });

    // 2. Check if student exists in Student collection
    let student = null;
    if (!user) {
      student = await Student.findOne({ email: emailRegex });
    }

    // Disallow Google OAuth sign-up or auto-provisioning for any unregistered email (including @ssism.org)
    if (!user && !student) {
      logActivity({
        req,
        action: "LOGIN",
        module: "Auth",
        description: `Blocked Google OAuth login for unregistered email: ${cleanEmail}`,
        status: "FAILED",
        severity: "WARNING",
      });
      return res.redirect(
        `${redirectBase}?error=unauthorized&message=${encodeURIComponent(
          "Your Google email is not registered in the system. Please contact your administrator."
        )}`
      );
    }

    // A. Student Login
    if (student) {
      if (student.status === "Dropped") {
        return res.redirect(
          `${redirectBase}?error=inactive&message=${encodeURIComponent(
            "Your account has been deactivated. Contact admin."
          )}`
        );
      }
      if (!student.googleId && sub) {
        student.googleId = sub;
        await student.save();
      }
      const token = jwt.sign(
        { id: student._id, prkey: student.prkey, role: "student" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );
      const refreshToken = jwt.sign(
        { id: student._id, role: "student" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );
      const studentName = `${student.firstName || ""} ${student.lastName || ""}`.trim() || student.email;
      const redirectUrl = `${redirectBase}?token=${token}&refreshToken=${refreshToken}&userId=${student._id}&name=${encodeURIComponent(studentName)}&role=student&email=${encodeURIComponent(student.email)}&isStudent=true&profileImage=${encodeURIComponent(student.image || picture || "")}&themePreference=${encodeURIComponent(student.themePreference || "light")}`;
      return res.redirect(redirectUrl);
    }

    // B. Existing Staff/Admin/Faculty Login Only
    if (user.isActive === false) {
      return res.redirect(`${redirectBase}?error=inactive&message=${encodeURIComponent("Your account is deactivated. Contact administrator.")}`);
    }

    if (!user.googleId && sub) {
      user.googleId = sub;
    }

    mergeMissingDefaultPermissions(user);

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    user.refreshToken = refreshToken;
    await user.save();

    const redirectUrl = `${redirectBase}?token=${token}&refreshToken=${refreshToken}&userId=${user._id}&name=${encodeURIComponent(user.name)}&role=${user.role}&email=${encodeURIComponent(user.email)}&positionRole=${encodeURIComponent(user.position || user.role || "")}&department=${encodeURIComponent(user.department || "SSISM")}&profileImage=${encodeURIComponent(user.profileImage || "")}`;
    return res.redirect(redirectUrl);
  } catch (error) {
    console.error("Google Auth Callback Error:", error);
    const fallbackBase = process.env.GOOGLE_REDIRECT_URI || "http://localhost:5173/google-success";
    return res.redirect(`${fallbackBase}?error=server_error&message=${encodeURIComponent("Login failed due to server error: " + (error?.message || ""))}`);
  }
};

// GET CURRENT USER
exports.getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password -refreshToken -resetPasswordToken");
    if (!user) return res.status(404).json({ message: "User not found" });
    if (mergeMissingDefaultPermissions(user)) {
      await user.save();
    }
    res.status(200).json({ success: true, user });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// GET ALL USERS
exports.getAllUsers = async (req, res) => {
  try {
    let filter = {};
    const requesterRole = String(req.user?.role || "").toLowerCase().trim();
    const isDeptStaff = ["hod", "faculty", "placement_officer", "coordinator"].includes(requesterRole);

    if (isDeptStaff) {
      // Find staff department info from DB to guarantee freshest data
      const callerUser = await User.findById(req.user.id || req.user._id).select("department departmentId");
      const deptName = callerUser?.department || req.user.department;
      const deptId = callerUser?.departmentId || req.user.departmentId;

      const deptConditions = [];
      if (deptId) {
        deptConditions.push({ departmentId: deptId });
      }
      if (deptName && deptName.toLowerCase() !== "general") {
        deptConditions.push({ department: new RegExp(`^${escapeRegex(deptName)}$`, "i") });
      }

      filter = {
        role: { $ne: "superadmin" },
        ...(deptConditions.length > 0 ? { $or: deptConditions } : { department: deptName })
      };
    }

    const users = await User.find(filter).select("-password -refreshToken -resetPasswordToken");
    res.status(200).json({ success: true, users, count: users.length });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// GET ALL POSSIBLE PERMISSIONS
exports.getAllPossiblePermissions = async (req, res) => {
  try {
    const requesterRole = String(req.user?.role || "").toLowerCase().trim();
    const isDeptStaff = ["hod", "faculty", "placement_officer", "coordinator"].includes(requesterRole);

    if (isDeptStaff) {
      // Fetch caller's own current permissions (syncing newly added default features if absent)
      const callerUser = await User.findById(req.user.id || req.user._id).select("permissions role");
      if (callerUser && mergeMissingDefaultPermissions(callerUser)) {
        await callerUser.save();
      }
      const userPerms = callerUser?.permissions || [];
      const masterList = allPermissions.superadmin || [];

      // Build master list strictly bounded by caller's own features and access types
      const deptBoundList = [];

      for (const uPerm of userPerms) {
        if (!uPerm.access || !Array.isArray(uPerm.access) || uPerm.access.length === 0) continue;
        const meta = masterList.find((m) => m.feature === uPerm.feature);
        const allowedAccess = meta
          ? uPerm.access.filter((a) => meta.access.includes(a))
          : uPerm.access;

        if (allowedAccess.length > 0) {
          deptBoundList.push({
            feature: uPerm.feature,
            name: meta?.name || uPerm.feature.replace(/^(Page|Tab|Button|Action)_/, '').replace(/([A-Z])/g, ' $1').trim(),
            category: meta?.category || "Other Features",
            description: meta?.description || uPerm.description || "",
            access: allowedAccess,
          });
        }
      }

      return res.status(200).json({
        success: true,
        permissions: {
          superadmin: deptBoundList,
          hod: deptBoundList,
          faculty: deptBoundList,
          placement_officer: deptBoundList,
          coordinator: deptBoundList,
        },
      });
    }

    res.status(200).json({ success: true, permissions: allPermissions });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// GET USER PERMISSIONS
exports.getUserPermissions = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: "User not found" });
    }

    const targetUser = await User.findById(id).select("permissions role department departmentId");
    if (!targetUser) return res.status(404).json({ message: "User not found" });

    const requesterRole = String(req.user?.role || "").toLowerCase().trim();
    const isDeptStaff = ["hod", "faculty", "placement_officer", "coordinator"].includes(requesterRole);

    // Department Scoping Check
    if (isDeptStaff) {
      const callerUser = await User.findById(req.user.id || req.user._id).select("department departmentId");
      const callerDept = (callerUser?.department || req.user.department || "").toLowerCase().trim();
      const callerDeptId = callerUser?.departmentId || req.user.departmentId;

      const targetDept = (targetUser.department || "").toLowerCase().trim();
      const isSameDept =
        (callerDeptId && targetUser.departmentId && String(callerDeptId) === String(targetUser.departmentId)) ||
        (callerDept && targetDept && callerDept === targetDept);

      if (!isSameDept || targetUser.role === "superadmin") {
        return res.status(403).json({
          success: false,
          message: "You can only view permissions for staff members within your department."
        });
      }
    }

    if (mergeMissingDefaultPermissions(targetUser)) {
      await targetUser.save();
    }

    res.status(200).json({ success: true, permissions: targetUser.permissions });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// UPDATE USER PERMISSIONS (per-user override)
exports.updateUserPermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const { permissions } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) return res.status(404).json({ success: false, message: "User not found" });

    let finalPermissions = permissions;
    const callerId = req.user?.id || req.user?._id;
    if (!callerId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const callerUser = await User.findById(callerId).select("role isActive name email department departmentId permissions");
    if (!callerUser || callerUser.isActive === false) {
      return res.status(403).json({ success: false, message: "Unauthorized or inactive account." });
    }

    const requesterRole = String(callerUser.role || "").toLowerCase().trim();
    const targetRole = String(targetUser.role || "").toLowerCase().trim();
    const isDeptStaff = ["hod", "faculty", "placement_officer", "coordinator"].includes(requesterRole);

    // Only Superadmin can modify a Superadmin's permissions
    if (targetRole === "superadmin" && requesterRole !== "superadmin") {
      logActivity({
        req,
        user: callerUser,
        action: "SECURITY_ALERT",
        module: "User Management",
        description: `Blocked attempt by ${callerUser.email} (${requesterRole}) to modify Superadmin permissions (${targetUser.email})`,
        status: "BLOCKED",
        severity: "CRITICAL",
        isSecurityAlert: true,
        threatType: "PRIVILEGE_ESCALATION",
      });
      return res.status(403).json({
        success: false,
        message: "Forbidden: Only Superadmin can modify Superadmin permissions."
      });
    }

    // Strict Privilege Ceiling for non-superadmins (including admin and dept staff):
    // Nobody except a live Superadmin can grant features/actions they do not hold themselves.
    if (requesterRole !== "superadmin") {
      const callerPermissionMap = new Map();
      (callerUser.permissions || []).forEach((p) => {
        if (p.feature && Array.isArray(p.access) && p.access.length > 0) {
          callerPermissionMap.set(p.feature, new Set(p.access));
        }
      });

      for (const pReq of (permissions || [])) {
        if (!pReq.feature || !Array.isArray(pReq.access) || pReq.access.length === 0) continue;
        const callerAllowedActions = callerPermissionMap.get(pReq.feature);
        if (!callerAllowedActions || callerAllowedActions.size === 0) {
          return res.status(403).json({
            success: false,
            message: `Forbidden: You cannot grant access to "${pReq.feature}" as you do not possess permissions for this feature.`
          });
        }
        for (const action of pReq.access) {
          if (!callerAllowedActions.has(action)) {
            return res.status(403).json({
              success: false,
              message: `Forbidden: You cannot grant "${action}" access for "${pReq.feature}" as you do not possess this privilege.`
            });
          }
        }
      }

      if (!isDeptStaff) {
        const preservedPermissions = (targetUser.permissions || []).filter(
          (p) => !callerPermissionMap.has(p.feature)
        );
        const updatedScopedPermissions = [];
        for (const pReq of (permissions || [])) {
          if (!pReq.feature || !callerPermissionMap.has(pReq.feature)) continue;
          const callerAllowedActions = callerPermissionMap.get(pReq.feature);
          const validAccess = (pReq.access || []).filter((a) => callerAllowedActions.has(a));
          updatedScopedPermissions.push({
            feature: pReq.feature,
            description: pReq.description || "",
            access: validAccess,
          });
        }
        finalPermissions = [...preservedPermissions, ...updatedScopedPermissions];
      }
    }

    // Department Staff Privilege & Boundary Check
    if (isDeptStaff) {

      const callerDept = (callerUser.department || req.user.department || "").toLowerCase().trim();
      const callerDeptId = callerUser.departmentId || req.user.departmentId;

      const targetDept = (targetUser.department || "").toLowerCase().trim();
      const isSameDept =
        (callerDeptId && targetUser.departmentId && String(callerDeptId) === String(targetUser.departmentId)) ||
        (callerDept && targetDept && callerDept === targetDept);

      if (!isSameDept || ["superadmin", "admin"].includes(targetUser.role)) {
        return res.status(403).json({
          success: false,
          message: "You can only manage permissions for staff members within your department."
        });
      }

      // Map caller's own permissions into a map of feature -> Set of allowed actions
      const callerPermissionMap = new Map();
      (callerUser.permissions || []).forEach((p) => {
        if (p.feature && Array.isArray(p.access) && p.access.length > 0) {
          callerPermissionMap.set(p.feature, new Set(p.access));
        }
      });

      // Strict Ceiling Enforcement:
      // Verify that no requested permission contains any feature or action that the caller does not possess
      for (const pReq of (permissions || [])) {
        if (!pReq.feature || !Array.isArray(pReq.access) || pReq.access.length === 0) continue;
        const callerAllowedActions = callerPermissionMap.get(pReq.feature);
        if (!callerAllowedActions || callerAllowedActions.size === 0) {
          return res.status(403).json({
            success: false,
            message: `Forbidden: You cannot grant access to "${pReq.feature}" as you do not possess permissions for this feature.`
          });
        }
        for (const action of pReq.access) {
          if (!callerAllowedActions.has(action)) {
            return res.status(403).json({
              success: false,
              message: `Forbidden: You cannot grant "${action}" access for "${pReq.feature}" as you do not possess this privilege.`
            });
          }
        }
      }

      // Preserve any permissions the target user has for features outside the caller's authority
      const preservedPermissions = (targetUser.permissions || []).filter(
        (p) => !callerPermissionMap.has(p.feature)
      );

      // Filter incoming permissions to valid scoped permissions (keep empty access array so explicit revocations persist)
      const updatedScopedPermissions = [];
      for (const pReq of (permissions || [])) {
        if (!pReq.feature || !callerPermissionMap.has(pReq.feature)) continue;
        const callerAllowedActions = callerPermissionMap.get(pReq.feature);
        const validAccess = (pReq.access || []).filter((a) => callerAllowedActions.has(a));
        updatedScopedPermissions.push({
          feature: pReq.feature,
          description: pReq.description || "",
          access: validAccess,
        });
      }

      finalPermissions = [...preservedPermissions, ...updatedScopedPermissions];
    }

    targetUser.permissions = finalPermissions;
    await targetUser.save();

    logActivity({
      req,
      user: callerUser,
      action: "UPDATE",
      module: "User Management",
      description: `${requesterRole.toUpperCase()} ${callerUser.name} (${callerUser.email}) updated permissions for ${targetUser.email}`,
      status: "SUCCESS",
      severity: "WARNING",
      meta: { targetUserId: targetUser._id, targetUserEmail: targetUser.email, event: "PERMISSION_CHANGE" },
    });

    res.status(200).json({
      success: true,
      message: "User permissions updated successfully",
      user: {
        id: targetUser._id,
        name: targetUser.name,
        role: targetUser.role,
        permissions: targetUser.permissions,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};
