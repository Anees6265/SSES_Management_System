const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validateDepartmentInput, validateObjectId } = require("../middlewares/departmentValidation");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  departmentCreateSchema,
  departmentUpdateSchema,
  passingCriteriaSchema,
} = require("../validators/academicValidators");
const departmentController = require("../controllers/department/departmentController");
const imageUpload = require("../config/imageUploadConfig");

const allowedRoles = ["superadmin", "admin"];
const staffRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];

const conditionalUpload = (req, res, next) => {
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    return imageUpload.single('logo')(req, res, next);
  }
  next();
};

// Department CRUD Routes
router.post(
  "/",
  verifyToken,
  checkRole(allowedRoles),
  conditionalUpload,
  validateDepartmentInput,
  validate(departmentCreateSchema),
  departmentController.createDepartment
);

router.get(
  "/",
  verifyToken,
  checkRole(staffRoles),
  departmentController.getAllDepartments
);

router.get(
  "/:id",
  verifyToken,
  checkRole(staffRoles),
  validate(idParamSchema),
  validateObjectId,
  departmentController.getDepartmentById
);

router.put(
  "/:id/passing-criteria",
  verifyToken,
  checkRole(staffRoles),
  validate(passingCriteriaSchema),
  validateObjectId,
  departmentController.updateDepartmentPassingCriteria
);

router.put(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validate(idParamSchema),
  validateObjectId,
  conditionalUpload,
  validateDepartmentInput,
  validate(departmentUpdateSchema),
  departmentController.updateDepartment
);

router.delete(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validate(idParamSchema),
  validateObjectId,
  departmentController.deleteDepartment
);

module.exports = router;
