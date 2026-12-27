const request = require("supertest");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { generateSync } = require("../src/utils/totpFallback");

const app = require("../server");
const User = require("../src/models/user/user");
const Student = require("../src/models/student/Student");
const Department = require("../src/models/department/Department");
const SubDepartment = require("../src/models/department/SubDepartment");
const Session = require("../src/models/Session");
const Level = require("../src/models/department/Level");
const SubLevel = require("../src/models/department/SubLevel");
const UserPasskey = require("../src/models/auth/UserPasskey");
const PasskeyChallenge = require("../src/models/auth/PasskeyChallenge");
const { invalidateSessionCache } = require("../src/services/authSessionService");

describe("2FA, Passkey, Login Lockout, and Session Revocation", () => {
  let superAdmin;
  let superAdminToken;
  let staffUser;
  let student;
  let subDept;
  let sessionDoc;
  let levelDoc;
  let subLevelDoc;

  beforeEach(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || "default_secret";

    const dept = await Department.create({
      name: "ITEG",
      universityName: "SSISM",
      code: `ITEG-${Date.now()}`,
      isActive: true,
    });
    subDept = await SubDepartment.create({
      name: "TECH",
      departmentId: dept._id,
      isActive: true,
    });
    sessionDoc = await Session.create({
      name: "2026-27",
      startDate: new Date("2026-07-01"),
      endDate: new Date("2027-06-30"),
      isActive: true,
    });
    levelDoc = await Level.create({
      name: "Level 1",
      order: 1,
      subDepartmentId: subDept._id,
      isActive: true,
    });
    subLevelDoc = await SubLevel.create({
      name: "1A",
      order: 1,
      levelId: levelDoc._id,
      isActive: true,
    });

    const hashedAdminPass = await bcrypt.hash("AdminPass123", 10);
    superAdmin = await User.create({
      name: "Super Admin",
      email: "superadmin.2fa@ssism.org",
      mobileNo: "9876543211",
      adharCard: "123456789011",
      password: hashedAdminPass,
      department: "SSISM",
      position: "Principal",
      role: "superadmin",
      isActive: true,
    });
    superAdminToken = jwt.sign(
      { id: superAdmin._id.toString(), role: "superadmin", sv: 0 },
      process.env.JWT_SECRET,
      { algorithm: "HS256" }
    );

    const hashedStaffPass = await bcrypt.hash("StaffPass123", 10);
    staffUser = await User.create({
      name: "Faculty User",
      email: "faculty.2fa@ssism.org",
      mobileNo: "9876543212",
      adharCard: "123456789012",
      password: hashedStaffPass,
      department: "ITEG",
      departmentId: dept._id,
      position: "Lecturer",
      role: "faculty",
      isActive: true,
    });

    const hashedStudentPass = await bcrypt.hash("StudentPass123", 10);
    student = await Student.create({
      prkey: `PR-${Date.now()}`,
      firstName: "Aarav",
      lastName: "Sharma",
      email: "aarav.sharma@ssism.org",
      studentMobile: "9876543213",
      course: "BCA",
      subDepartmentId: subDept._id,
      sessionId: sessionDoc._id,
      currentLevelId: levelDoc._id,
      currentSubLevelId: subLevelDoc._id,
      password: hashedStudentPass,
      status: "Active",
    });

    invalidateSessionCache(superAdmin._id);
    invalidateSessionCache(staffUser._id);
    invalidateSessionCache(student._id);
  });

  describe("Mandatory First-Login 2FA Setup & Login Flow (Staff & Students)", () => {
    it("enforces mandatory 2FA setup on first login for staff and allows TOTP + backup code login afterwards", async () => {
      // 1. Password login requires 2FA setup
      const loginRes = await request(app)
        .post("/api/user/login")
        .send({ email: staffUser.email, password: "StaffPass123" })
        .expect(200);

      expect(loginRes.body.twoFactorSetupRequired).toBe(true);
      expect(loginRes.body.setupToken).toBeTruthy();

      // 2. Start 2FA setup using setupToken
      const setupRes = await request(app)
        .post("/api/login/2fa/setup")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({})
        .expect(200);

      expect(setupRes.body.qr).toMatch(/^data:image\/png;base64,/);
      expect(setupRes.body.manualKey).toBeTruthy();

      // 3. Complete 2FA setup with TOTP code
      const code1 = generateSync({ secret: setupRes.body.manualKey });
      const enableRes = await request(app)
        .post("/api/login/2fa/enable")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({ code: code1 })
        .expect(200);

      expect(Array.isArray(enableRes.body.backupCodes)).toBe(true);
      expect(enableRes.body.backupCodes).toHaveLength(10);
      expect(enableRes.body.login.token).toBeTruthy();

      // 4. Subsequent login asks for 2FA tempToken
      const secondLogin = await request(app)
        .post("/api/user/login")
        .send({ email: staffUser.email, password: "StaffPass123" })
        .expect(200);

      expect(secondLogin.body.twoFactorRequired).toBe(true);
      expect(secondLogin.body.tempToken).toBeTruthy();

      // 5. Verify with backup code (single use)
      const backupCode = enableRes.body.backupCodes[0];
      const verifyBackupRes = await request(app)
        .post("/api/login/2fa")
        .set("Authorization", `Bearer ${secondLogin.body.tempToken}`)
        .send({ backupCode })
        .expect(200);

      expect(verifyBackupRes.body.token).toBeTruthy();

      // 6. Reusing same backup code must fail
      const thirdLogin = await request(app)
        .post("/api/user/login")
        .send({ email: staffUser.email, password: "StaffPass123" })
        .expect(200);

      const reuseBackupRes = await request(app)
        .post("/api/login/2fa")
        .set("Authorization", `Bearer ${thirdLogin.body.tempToken}`)
        .send({ backupCode })
        .expect(401);

      expect(reuseBackupRes.body.error).toBe("WRONG_CODE");

      // 7. Check /2fa/status shows 9 backup codes remaining
      const statusRes = await request(app)
        .get("/api/2fa/status")
        .set("Authorization", `Bearer ${verifyBackupRes.body.token}`)
        .expect(200);

      expect(statusRes.body).toEqual({ enabled: true, backupCodesLeft: 9 });
    });

    it("enforces mandatory 2FA setup on first login for students and prevents TOTP code replay", async () => {
      // 1. Student login via unified /api/user/login
      const loginRes = await request(app)
        .post("/api/user/login")
        .send({ email: student.email, password: "StudentPass123" })
        .expect(200);

      expect(loginRes.body.twoFactorSetupRequired).toBe(true);
      expect(loginRes.body.setupToken).toBeTruthy();

      // 2. Setup + Enable 2FA
      const setupRes = await request(app)
        .post("/api/login/2fa/setup")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({})
        .expect(200);

      const code = generateSync({ secret: setupRes.body.manualKey });
      const enableRes = await request(app)
        .post("/api/login/2fa/enable")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({ code })
        .expect(200);

      expect(enableRes.body.login.isStudent).toBe(true);
      expect(enableRes.body.login.studentToken).toBeTruthy();

      // 3. Student login via /api/student-auth/login now requires 2FA
      const stuLoginRes = await request(app)
        .post("/api/student-auth/login")
        .send({ email: student.email, password: "StudentPass123" })
        .expect(200);

      expect(stuLoginRes.body.twoFactorRequired).toBe(true);
      expect(stuLoginRes.body.tempToken).toBeTruthy();

      // 4. Verify with TOTP code for the next 30s step (within epochTolerance, distinct from setup code)
      const totpCode = generateSync({ secret: setupRes.body.manualKey, stepOffset: 1 });
      const verifyRes = await request(app)
        .post("/api/login/2fa")
        .set("Authorization", `Bearer ${stuLoginRes.body.tempToken}`)
        .send({ code: totpCode })
        .expect(200);

      expect(verifyRes.body.isStudent).toBe(true);
      expect(verifyRes.body.studentToken).toBeTruthy();

      // 5. Replaying the exact same TOTP code in the same time step is rejected
      const stuLogin2 = await request(app)
        .post("/api/student-auth/login")
        .send({ email: student.email, password: "StudentPass123" })
        .expect(200);

      const replayRes = await request(app)
        .post("/api/login/2fa")
        .set("Authorization", `Bearer ${stuLogin2.body.tempToken}`)
        .send({ code: totpCode })
        .expect(401);

      expect(replayRes.body.error).toBe("WRONG_CODE");
    });
  });

  describe("Account Lockout (Password & 2FA)", () => {
    it("locks account for 15 minutes after 5 wrong password attempts", async () => {
      for (let i = 0; i < 4; i++) {
        await request(app)
          .post("/api/user/login")
          .send({ email: student.email, password: "WrongPassword1" })
          .expect(401);
      }

      // 5th wrong attempt triggers lock
      const lockRes = await request(app)
        .post("/api/user/login")
        .send({ email: student.email, password: "WrongPassword1" })
        .expect(429);

      expect(lockRes.body.error).toBe("ACCOUNT_LOCKED");
      expect(lockRes.headers["retry-after"]).toBeTruthy();

      // Even the correct password is blocked while locked
      const blockedRes = await request(app)
        .post("/api/user/login")
        .send({ email: student.email, password: "StudentPass123" })
        .expect(429);

      expect(blockedRes.body.error).toBe("ACCOUNT_LOCKED");
    });

    it("locks 2FA after 5 wrong verification codes", async () => {
      const loginRes = await request(app)
        .post("/api/user/login")
        .send({ email: staffUser.email, password: "StaffPass123" })
        .expect(200);

      const setupRes = await request(app)
        .post("/api/login/2fa/setup")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({})
        .expect(200);

      const validCode = generateSync({ secret: setupRes.body.manualKey });
      await request(app)
        .post("/api/login/2fa/enable")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({ code: validCode })
        .expect(200);

      const step1 = await request(app)
        .post("/api/user/login")
        .send({ email: staffUser.email, password: "StaffPass123" })
        .expect(200);

      for (let i = 0; i < 4; i++) {
        await request(app)
          .post("/api/login/2fa")
          .set("Authorization", `Bearer ${step1.body.tempToken}`)
          .send({ code: "000000" })
          .expect(401);
      }

      const lockRes = await request(app)
        .post("/api/login/2fa")
        .set("Authorization", `Bearer ${step1.body.tempToken}`)
        .send({ code: "000000" })
        .expect(429);

      expect(lockRes.body.error).toBe("LOCKED");
      expect(lockRes.headers["retry-after"]).toBeTruthy();
    });
  });

  describe("Passkey Management & Admin 2FA Reset / Session Revocation", () => {
    it("creates WebAuthn registration options, lists/revokes passkeys, and revokes sessions + passkeys on admin 2FA reset", async () => {
      // Enable 2FA for student
      const loginRes = await request(app)
        .post("/api/user/login")
        .send({ email: student.email, password: "StudentPass123" })
        .expect(200);

      const setupRes = await request(app)
        .post("/api/login/2fa/setup")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({})
        .expect(200);

      const code = generateSync({ secret: setupRes.body.manualKey });
      const enableRes = await request(app)
        .post("/api/login/2fa/enable")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({ code })
        .expect(200);

      const studentToken = enableRes.body.login.studentToken;

      // Request WebAuthn registration options
      const regOptRes = await request(app)
        .post("/api/passkey/web/register/options")
        .set("Authorization", `Bearer ${studentToken}`)
        .set("Origin", "http://localhost:5173")
        .send({})
        .expect(200);

      expect(regOptRes.body.challenge).toBeTruthy();
      expect(regOptRes.body.rp.id).toBe("localhost");

      const savedChallenge = await PasskeyChallenge.findOne({ challenge: regOptRes.body.challenge });
      expect(savedChallenge).toBeTruthy();
      expect(savedChallenge.flow).toBe("web_register");

      // Insert a registered passkey record for testing list/login-options/reset revocation
      const pk = await UserPasskey.create({
        subjectType: "Student",
        subjectId: student._id,
        credentialId: "cred-student-123",
        publicKey: Buffer.from("dummy-key").toString("base64"),
        counter: 1,
        platform: "web",
        deviceName: "Chrome on macOS",
      });

      const listRes = await request(app)
        .get("/api/passkey/list")
        .set("Authorization", `Bearer ${studentToken}`)
        .expect(200);

      expect(listRes.body.passkeys).toHaveLength(1);
      expect(listRes.body.passkeys[0].deviceName).toBe("Chrome on macOS");

      const loginOptRes = await request(app)
        .post("/api/passkey/web/login/options")
        .set("Origin", "http://localhost:5173")
        .send({ email: student.email })
        .expect(200);

      expect(loginOptRes.body.challenge).toBeTruthy();
      expect(loginOptRes.body.allowCredentials).toHaveLength(1);

      // Admin resets student's 2FA -> revokes sessionVersion & all passkeys
      await request(app)
        .post(`/api/2fa/admin/students/${student._id}/reset`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({})
        .expect(200);

      // Old student JWT must now be rejected (401)
      await request(app)
        .get("/api/student-auth/me")
        .set("Authorization", `Bearer ${studentToken}`)
        .expect(401);

      // Passkey must be revoked
      const updatedPk = await UserPasskey.findById(pk._id);
      expect(updatedPk.revokedAt).not.toBeNull();

      // Next login requires mandatory 2FA setup again
      const nextLoginRes = await request(app)
        .post("/api/student-auth/login")
        .send({ email: student.email, password: "StudentPass123" })
        .expect(200);

      expect(nextLoginRes.body.twoFactorSetupRequired).toBe(true);
    });

    it("rejects passkey login options for unknown email with 404 PASSKEY_NOT_FOUND", async () => {
      const res = await request(app)
        .post("/api/passkey/web/login/options")
        .set("Origin", "http://localhost:5173")
        .send({ email: "nobody@ssism.org" })
        .expect(404);

      expect(res.body.error).toBe("PASSKEY_NOT_FOUND");
    });

    it("allows superadmin to reset staff user 2FA and invalidates staff session", async () => {
      const loginRes = await request(app)
        .post("/api/user/login")
        .send({ email: staffUser.email, password: "StaffPass123" })
        .expect(200);

      const setupRes = await request(app)
        .post("/api/login/2fa/setup")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({})
        .expect(200);

      const code = generateSync({ secret: setupRes.body.manualKey });
      const enableRes = await request(app)
        .post("/api/login/2fa/enable")
        .set("Authorization", `Bearer ${loginRes.body.setupToken}`)
        .send({ code })
        .expect(200);

      const staffToken = enableRes.body.login.token;

      await request(app)
        .get("/api/2fa/status")
        .set("Authorization", `Bearer ${staffToken}`)
        .expect(200);

      await request(app)
        .post(`/api/2fa/admin/users/${staffUser._id}/reset`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({})
        .expect(200);

      await request(app)
        .get("/api/2fa/status")
        .set("Authorization", `Bearer ${staffToken}`)
        .expect(401);
    });
  });
});
