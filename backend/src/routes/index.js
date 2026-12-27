const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middlewares/authMiddleware');

// 1. Public / Open Routes (Explicitly isolated — no JWT barrier)
const publicRoutes = require('./publicRoutes');
router.use('/', publicRoutes);
router.use('/public', publicRoutes);

// 2. Protected Routes (Fail-safe default-deny JWT barrier for ALL remaining endpoints)
const protectedRouter = express.Router();
protectedRouter.use(verifyToken);

const userRoutes = require('./userRoutes');
const studentRoutes = require('./studentRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const faceAuthRoutes = require('./faceAuthRoutes');
const reportCardRoutes = require('./reportCardRoutes');
const protectedRoutes = require('./protectedRoutes');
const roleRoutes = require('./roleRoutes');
const syllabusRoutes = require('./syllabusRoutes');
const sessionRoutes = require('./sessionRoutes');
const sessionSyllabusRoutes = require('./sessionSyllabusRoutes');
const superAdminDashboardRoutes = require('./superAdminDashboardRoutes');
const deptPlacementRoutes = require('./deptPlacementRoutes');
const placementDriveRoutes = require('./placementDriveRoutes');
const companyRoutes = require('./companyRoutes');
const taskRoutes = require('./taskRoutes');
const studentAuthRoutes = require('./studentAuthRoutes');
const smartSyllabusRoutes = require('./smartSyllabusRoutes');
const departmentRoutes = require('./departmentRoutes');
const subDepartmentRoutes = require('./subDepartmentRoutes');
const levelRoutes = require('./levelRoutes');
const subLevelRoutes = require('./subLevelRoutes');
const notificationRoutes = require('./notificationRoutes');
const activityLogRoutes = require('./activityLogRoutes');
const supportRoutes = require('./supportRoutes');
const releaseNotesRoutes = require('./releaseNotesRoutes');
const dailyScheduleRoutes = require('./dailyScheduleRoutes');
const feedbackRoutes = require('./feedbackRoutes');
const twoFactorRoutes = require('./twoFactorRoutes');
const passkeyRoutes = require('./passkeyRoutes');

protectedRouter.use('/activity-logs', activityLogRoutes);
protectedRouter.use('/support', supportRoutes);
protectedRouter.use('/release-notes', releaseNotesRoutes);
protectedRouter.use('/release_notes', releaseNotesRoutes);
protectedRouter.use('/user', userRoutes);
protectedRouter.use('/users', userRoutes);
protectedRouter.use('/dashboard', dashboardRoutes);
protectedRouter.use('/students', studentRoutes);
protectedRouter.use('/admitted/students', studentRoutes);
protectedRouter.use('/face-auth', faceAuthRoutes);
protectedRouter.use('/reportcards', reportCardRoutes);
protectedRouter.use('/protected', protectedRoutes);
protectedRouter.use('/roles', roleRoutes);
protectedRouter.use('/syllabus/versions', syllabusRoutes);
protectedRouter.use('/sessions', sessionRoutes);
protectedRouter.use('/session-syllabus', sessionSyllabusRoutes);
protectedRouter.use('/superadmin/dashboard', superAdminDashboardRoutes);
protectedRouter.use('/placements/department', deptPlacementRoutes);
protectedRouter.use('/placements/drives', placementDriveRoutes);
protectedRouter.use('/companies', companyRoutes);
protectedRouter.use('/tasks', taskRoutes);
protectedRouter.use('/student-auth', studentAuthRoutes);
protectedRouter.use('/departments', departmentRoutes);
protectedRouter.use('/subdepartments', subDepartmentRoutes);
protectedRouter.use('/levels', levelRoutes);
protectedRouter.use('/sublevels', subLevelRoutes);
protectedRouter.use('/notifications', notificationRoutes);
protectedRouter.use('/schedules', dailyScheduleRoutes);
protectedRouter.use('/feedback', feedbackRoutes);
protectedRouter.use('/2fa', twoFactorRoutes);
protectedRouter.use('/passkey', passkeyRoutes);
protectedRouter.use('/', smartSyllabusRoutes);

router.use('/', protectedRouter);

module.exports = router;
