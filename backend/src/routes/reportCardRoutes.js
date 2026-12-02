const express = require('express');
const router = express.Router();
const { verifyToken, checkRole } = require('../middlewares/authMiddleware');
const { departmentFilter } = require('../middlewares/departmentFilter');
const { validate, idParamSchema } = require('../middlewares/validate');
const {
  reportCardCreateSchema,
  reportCardUpdateSchema,
} = require('../validators/academicValidators');
const { studentIdParamSchema } = require('../validators/operationsValidators');
const {
  saveStudentReportCard,
  getStudentReportCard,
  getStudentReportCardForEdit,
  getAllReportCards,
  updateStudentReportCard,
  generateAiFeedback,
} = require('../controllers/student/studentReportCardController');

const allowedRoles = ['superadmin', 'admin', 'faculty', 'hod', 'placement_officer'];
const auth = [verifyToken, checkRole(allowedRoles), departmentFilter];

router.post('/generate-ai-feedback', ...auth, generateAiFeedback);
router.post('/', ...auth, validate(reportCardCreateSchema), saveStudentReportCard);
router.get('/', ...auth, getAllReportCards);
router.get('/:studentId/edit', ...auth, validate(studentIdParamSchema), getStudentReportCardForEdit);
router.get('/:studentId', ...auth, validate(studentIdParamSchema), getStudentReportCard);
router.put('/:id', ...auth, validate(reportCardUpdateSchema), updateStudentReportCard);

module.exports = router;
