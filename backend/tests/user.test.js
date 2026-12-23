const request = require('supertest');
const app = require('../server'); // your Express app
const mongoose = require('mongoose');
const User = require('../src/models/user/user');
const bcrypt = require('bcrypt');
const { MongoMemoryServer } = require('mongodb-memory-server');

const emailService = require('../src/services/emailService');
const dns = require('dns');
const PendingUserSignup = require('../src/models/user/PendingUserSignup');

const Department = require('../src/models/department/Department');
const jwt = require('jsonwebtoken');

let user;
let superAdminUser;
let authToken;
let superAdminToken;

beforeEach(async () => {
  let dept = await Department.findOne({ name: 'IT' });
  if (!dept) {
    dept = await Department.create({
      name: 'IT',
      universityName: 'IT University',
      code: 'IT-001',
      reportConfig: {
        templateType: "ITEG_STANDARD"
      },
      isActive: true
    });
  }

  user = await User.create({
    name: 'Test User',
    email: `testuser${Date.now()}@ssism.org`,
    mobileNo: '9876543200', 
    password: 'hashedpassword',
    adharCard: `${Math.floor(100000000000 + Math.random() * 899999999999)}`,
    department: 'IT',
    departmentId: dept._id,
    position: 'Developer',
    role: 'admin',
    isActive: true,
  });

  superAdminUser = await User.create({
    name: 'Super Admin',
    email: `superadmin${Date.now()}@ssism.org`,
    mobileNo: '9876543201',
    password: 'hashedpassword',
    adharCard: `${Math.floor(100000000000 + Math.random() * 899999999999)}`,
    department: 'SSISM',
    departmentId: null,
    position: 'Principal',
    role: 'superadmin',
    isActive: true,
  });

  authToken = jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET || "default_secret"
  );

  superAdminToken = jwt.sign(
    { id: superAdminUser._id.toString(), role: superAdminUser.role },
    process.env.JWT_SECRET || "default_secret"
  );
});
  
 
beforeAll(async () => {
    // assume in-memory DB configured in setup.js
  });


  // After all tests, disconnect
  afterAll(async () => {
    await mongoose.connection.close();
  });

  // After each test, clear users
  afterEach(async () => {
    await User.deleteMany({});
    await Department.deleteMany({});
  });
  describe('User API - Create User', () => {

    const validPayload = {
      name: "John Doe",
      email: "john.doe@ssism.org",
      mobileNo: "9876543210",
      password: "Password123",
      adharCard: "123456789012",
      department: "IT",
      position: "Lecturer",
      role: "faculty",
      isActive: true,
      updatedAt: new Date(),
      createdAt: new Date()
    };
  
    let capturedOtp = null;
    let sendOtpSpy;
    let resolveMxSpy;

    beforeEach(() => {
      capturedOtp = null;
      sendOtpSpy = jest.spyOn(emailService, 'sendNewUserVerificationOtp').mockImplementation(async (email, otp) => {
        capturedOtp = otp;
        return { accepted: [email], rejected: [] };
      });
      resolveMxSpy = jest.spyOn(dns.promises, 'resolveMx').mockResolvedValue([{ exchange: 'aspmx.l.google.com', priority: 1 }]);
    });

    afterEach(() => {
      sendOtpSpy?.mockRestore();
      resolveMxSpy?.mockRestore();
    });

    it('should block anonymous signup even when DB is empty (401)', async () => {
      await User.deleteMany({});
      const res = await request(app)
        .post('/api/user/signup')
        .send({ ...validPayload, role: 'superadmin' });

      expect(res.statusCode).toBe(401);
    });

    it('should block public alias /api/public/user/signup (401)', async () => {
      const res = await request(app)
        .post('/api/public/user/signup')
        .send({ ...validPayload, role: 'superadmin' });

      expect(res.statusCode).toBe(401);
    });

    it('should reject direct POST /api/user/signup without OTP verification (400)', async () => {
      const res = await request(app)
        .post('/api/user/signup')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(validPayload);

      expect(res.statusCode).toBe(400);
      expect(res.body.otpRequired).toBe(true);
      const created = await User.findOne({ email: validPayload.email });
      expect(created).toBeNull();
    });

    it('should block admin from initiating creation of ANY user including faculty (403)', async () => {
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send(validPayload);

      expect(res.statusCode).toBe(403);
      expect(sendOtpSpy).not.toHaveBeenCalled();
    });

    it('should block admin from initiating creation of a superadmin account (403)', async () => {
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ ...validPayload, role: 'superadmin' });

      expect(res.statusCode).toBe(403);
      expect(sendOtpSpy).not.toHaveBeenCalled();
    });

    it('should block demoted/inactive superadmin token from initiating superadmin creation (403)', async () => {
      await User.findByIdAndUpdate(superAdminUser._id, { isActive: false });
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ ...validPayload, role: 'superadmin' });

      expect(res.statusCode).toBe(403);
      expect(sendOtpSpy).not.toHaveBeenCalled();
    });

    it('should reject non-existent email domain (MX check fails) without creating user', async () => {
      resolveMxSpy.mockRejectedValueOnce(Object.assign(new Error('not found'), { code: 'ENOTFOUND' }));
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(validPayload);

      expect(res.statusCode).toBe(400);
      expect(sendOtpSpy).not.toHaveBeenCalled();
      expect(await User.findOne({ email: validPayload.email })).toBeNull();
    });

    it('should send OTP first, create user with 0 permissions, and keep 0 permissions until SuperAdmin grants them', async () => {
      const initRes = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(validPayload);

      expect(initRes.statusCode).toBe(200);
      expect(initRes.body.otpRequired).toBe(true);
      expect(initRes.body.verificationId).toBeTruthy();
      expect(capturedOtp).toMatch(/^\d{6}$/);

      // User must NOT exist before OTP verification
      expect(await User.findOne({ email: validPayload.email })).toBeNull();
      expect(await PendingUserSignup.findOne({ verificationId: initRes.body.verificationId })).not.toBeNull();

      // Wrong OTP must fail and NOT create user
      const badOtp = capturedOtp === '000000' ? '111111' : '000000';
      const badVerify = await request(app)
        .post('/api/user/signup/verify')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ verificationId: initRes.body.verificationId, otp: badOtp });

      expect(badVerify.statusCode).toBe(400);
      expect(await User.findOne({ email: validPayload.email })).toBeNull();

      // Valid OTP creates user with ZERO permissions and strictPermissions: true
      const goodVerify = await request(app)
        .post('/api/user/signup/verify')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ verificationId: initRes.body.verificationId, otp: capturedOtp });

      expect(goodVerify.statusCode).toBe(201);
      expect(goodVerify.body.user).toHaveProperty('email', validPayload.email.toLowerCase());
      const createdUser = await User.findOne({ email: validPayload.email });
      expect(createdUser).not.toBeNull();
      expect(createdUser.permissions).toEqual([]);
      expect(createdUser.strictPermissions).toBe(true);
      expect(await PendingUserSignup.findOne({ verificationId: initRes.body.verificationId })).toBeNull();

      // Calling GET /api/user/me must NOT auto-populate default role permissions
      const newUserToken = jwt.sign(
        { id: createdUser._id.toString(), role: createdUser.role, type: 'access' },
        process.env.JWT_SECRET || "default_secret"
      );
      const meRes = await request(app)
        .get('/api/user/me')
        .set('Authorization', `Bearer ${newUserToken}`);
      expect(meRes.statusCode).toBe(200);
      expect(meRes.body.user.permissions).toEqual([]);

      // New user with 0 permissions must be denied permission-protected endpoints (403)
      const deniedCompany = await request(app)
        .post('/api/companies')
        .set('Authorization', `Bearer ${newUserToken}`)
        .send({ companyName: 'Test Corp' });
      expect(deniedCompany.statusCode).toBe(403);

      // Admin cannot grant permissions (403) — only SuperAdmin can
      const adminGrantAttempt = await request(app)
        .put(`/api/user/permissions/${createdUser._id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ permissions: [{ feature: 'Page_CompanyDetails', access: ['create'] }] });
      expect(adminGrantAttempt.statusCode).toBe(403);

      // SuperAdmin explicitly grants Page_CompanyDetails:create
      const grantRes = await request(app)
        .put(`/api/user/permissions/${createdUser._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ permissions: [{ feature: 'Page_CompanyDetails', access: ['create'] }] });
      expect(grantRes.statusCode).toBe(200);
      expect(grantRes.body.user.permissions).toHaveLength(1);

      // Reusing verificationId must fail
      const replayRes = await request(app)
        .post('/api/user/signup/verify')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ verificationId: initRes.body.verificationId, otp: capturedOtp });

      expect(replayRes.statusCode).toBe(404);
    });
  
    it('should fail if required fields are missing', async () => {
      const { name, ...incomplete } = validPayload;
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(incomplete);
  
      expect(res.statusCode).toBe(400);
    });
  
    it('should reject non-ssism.org email', async () => {
      const badEmailPayload = { ...validPayload, email: "john@gmail.com" };
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(badEmailPayload);
  
      expect(res.statusCode).toBe(400);
      expect(res.body.message).toMatch(/institutional emails/i);
    });
  
    it('should reject duplicate email or Aadhar', async () => {
      const initRes = await request(app).post('/api/user/signup/initiate').set('Authorization', `Bearer ${superAdminToken}`).send(validPayload);
      await request(app).post('/api/user/signup/verify').set('Authorization', `Bearer ${superAdminToken}`).send({ verificationId: initRes.body.verificationId, otp: capturedOtp });
  
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(validPayload); // duplicate
  
      expect(res.statusCode).toBe(400);
      expect(res.body.message).toMatch(/already exists/i);
    });

    it('should reject duplicate mobile number with 400 instead of 500', async () => {
      const initRes = await request(app).post('/api/user/signup/initiate').set('Authorization', `Bearer ${superAdminToken}`).send(validPayload);
      await request(app).post('/api/user/signup/verify').set('Authorization', `Bearer ${superAdminToken}`).send({ verificationId: initRes.body.verificationId, otp: capturedOtp });

      const duplicateMobilePayload = {
        ...validPayload,
        email: "different.email@ssism.org",
        adharCard: "998877665544",
        mobileNo: validPayload.mobileNo, // duplicate mobile
      };

      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send(duplicateMobilePayload);

      expect(res.statusCode).toBe(400);
      expect(res.body.message).toMatch(/mobile number already exists/i);
    });
  
    it('should reject invalid roles', async () => {
      const res = await request(app)
        .post('/api/user/signup/initiate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ ...validPayload, role: "student" });
  
      expect(res.statusCode).toBe(400);
    });
  
  });

  

    describe('User API - Login User', () => {

      // describe('POST /users/login', () => {
        const validUser = {
          name: 'John Doe',
          email: 'john.doe@ssism.org',
          password: 'TestPass123',
          mobileNo: '9876543210',
          adharCard: '123456789012',
          department: 'IT',
          position: 'Lecturer',
          role: 'faculty',
          isActive: true,
        };
      
        beforeEach(async () => {
          const hashedPassword = await bcrypt.hash(validUser.password, 10);
          await User.create({ ...validUser, password: hashedPassword });
        });
      
        it('should login successfully with valid credentials', async () => {
          const res = await request(app)
            .post('/api/user/login')
            .send({ email: validUser.email, password: validUser.password });
      
          expect(res.statusCode).toBe(200);
          expect(res.body).toHaveProperty('message', 'Login successful');
          expect(res.body).toHaveProperty('token');
          expect(res.body).toHaveProperty('refreshToken');
          expect(res.body.user.email).toBe(validUser.email.toLowerCase());
        });
      
        it('should fail with missing email or password', async () => {
          const res = await request(app)
            .post('/api/user/login')
            .send({ email: validUser.email });
      
          expect(res.statusCode).toBe(400);
          expect(res.body.message).toBe('Email and password are required');
        });
      
        it('should reject non-ssism.org email', async () => {
          const res = await request(app)
            .post('/api/user/login')
            .send({ email: 'john@gmail.com', password: 'anything' });
      
          expect(res.statusCode).toBe(403);
          expect(res.body.message).toMatch(/institutional emails/i);
        });
      
        it('should fail with incorrect email', async () => {
          const res = await request(app)
            .post('/api/user/login')
            .send({ email: 'wrong@ssism.org', password: validUser.password });
      
          expect(res.statusCode).toBe(401);
          expect(res.body.message).toBe('Invalid email or password');
        });
      
        it('should fail with incorrect password', async () => {
          const res = await request(app)
            .post('/api/user/login')
            .send({ email: validUser.email, password: 'WrongPass' });
      
          expect(res.statusCode).toBe(401);
          expect(res.body.message).toBe('Invalid email or password');
        });
      });
  
// // Update

describe('User API - Udate User', () => {
it('1 should update the user\'s position successfully', async () => {
  const res = await request(app)
    .patch(`/api/user/update/${user._id}`)
    .set('Authorization', `Bearer ${authToken}`)
    .send({ position: 'Senior Developer' });

  expect(res.statusCode).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.user.position).toBe('Senior Developer');
});

it('2 should update multiple fields successfully', async () => {
  const res = await request(app)
    .patch(`/api/user/update/${user._id}`)
    .set('Authorization', `Bearer ${authToken}`)
    .send({
      position: 'Team Lead',
      department: 'Engineering',
      role: 'faculty',
      isActive: false,
    });

  expect(res.statusCode).toBe(200);
  expect(res.body.user.position).toBe('Team Lead');
  expect(res.body.user.department).toBe('Engineering');
  expect(res.body.user.role).toBe('faculty');
  expect(res.body.user.isActive).toBe(false);
});
  

it('3 should return 404 if ID is invalid', async () => {
  const invalidId = '12345';

  const res = await request(app)
    .patch(`/api/user/update/${invalidId}`)
    .set('Authorization', `Bearer ${authToken}`)
    .send({ position: 'Senior Developer' });

  expect(res.statusCode).toBe(404);
  expect(res.body.message).toBe('User not found');
});


it('4 should return 404 if user does not exist', async () => {
  const validNonExistentId = new mongoose.Types.ObjectId();

  const res = await request(app)
    .patch(`/api/user/update/${validNonExistentId}`)
    .set('Authorization', `Bearer ${authToken}`)
    .send({ position: 'Senior Developer' });

  expect(res.statusCode).toBe(404);
  expect(res.body.message).toBe('User not found');
});

it('5 should return 200 even if no fields are updated (optional behavior)', async () => {
  const res = await request(app)
    .patch(`/api/user/update/${user._id}`)
    .set('Authorization', `Bearer ${authToken}`)
    .send({});

  expect(res.statusCode).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message).toBe('User updated successfully');
});

it('6 should block admin from modifying or deactivating a superadmin account (403)', async () => {
  const res = await request(app)
    .patch(`/api/user/update/${superAdminUser._id}`)
    .set('Authorization', `Bearer ${authToken}`)
    .send({ isActive: false, role: 'faculty' });

  expect(res.statusCode).toBe(403);
  const unchanged = await User.findById(superAdminUser._id);
  expect(unchanged.isActive).toBe(true);
  expect(unchanged.role).toBe('superadmin');
});

it('7 should block admin from modifying superadmin permissions (403)', async () => {
  const res = await request(app)
    .put(`/api/user/permissions/${superAdminUser._id}`)
    .set('Authorization', `Bearer ${authToken}`)
    .send({ permissions: [] });

  expect(res.statusCode).toBe(403);
});

it('8 should block non-admin staff from accessing /api/superadmin/dashboard/overview (403)', async () => {
  const faculty = await User.create({
    name: 'Faculty User',
    email: `faculty${Date.now()}@ssism.org`,
    mobileNo: '9876543202',
    password: 'hashedpassword',
    adharCard: `${Math.floor(100000000000 + Math.random() * 899999999999)}`,
    department: 'IT',
    position: 'Lecturer',
    role: 'faculty',
    isActive: true,
  });
  const facultyToken = jwt.sign(
    { id: faculty._id.toString(), role: faculty.role },
    process.env.JWT_SECRET || "default_secret"
  );

  const res = await request(app)
    .get('/api/superadmin/dashboard/overview')
    .set('Authorization', `Bearer ${facultyToken}`);

  expect(res.statusCode).toBe(403);
});

});
