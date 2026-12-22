const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { requirePermission } = require("../middlewares/permissionCheck");
const { validateSubDepartmentInput, validateObjectId } = require("../middlewares/subDepartmentValidation");
const { Joi, objectId, validate, idParamSchema } = require("../middlewares/validate");
const {
  subDepartmentCreateSchema,
  subDepartmentUpdateSchema,
} = require("../validators/academicValidators");
const subDepartmentController = require("../controllers/department/subDepartmentController");

const allowedRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];
const deptIdParamSchema = {
  params: Joi.object({ departmentId: objectId().required().label("departmentId") }),
};

// SubDepartment CRUD Routes
router.post(
  "/",
  verifyToken,
  checkRole(allowedRoles),
  validateSubDepartmentInput,
  validate(subDepartmentCreateSchema),
  subDepartmentController.createSubDepartment
);

router.get(
  "/",
  verifyToken,
  checkRole(allowedRoles),
  subDepartmentController.getAllSubDepartments
);

router.get(
  "/department/:departmentId",
  verifyToken,
  checkRole(allowedRoles),
  validate(deptIdParamSchema),
  validateObjectId,
  subDepartmentController.getSubDepartmentsByDepartment
);

router.get(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validate(idParamSchema),
  validateObjectId,
  subDepartmentController.getSubDepartmentById
);

router.put(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validateObjectId,
  validateSubDepartmentInput,
  validate(subDepartmentUpdateSchema),
  subDepartmentController.updateSubDepartment
);

router.delete(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  requirePermission("Page_SubDepartment", "delete"),
  validate(idParamSchema),
  validateObjectId,
  subDepartmentController.deleteSubDepartment
);

module.exports = router;
