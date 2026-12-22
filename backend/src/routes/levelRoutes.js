const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { requirePermission } = require("../middlewares/permissionCheck");
const {
  validateLevelInput,
  validateLevelUpdateInput,
  validateObjectIdParam,
  validateSubDepartmentIdParam
} = require("../middlewares/levelValidation");
const { Joi, objectId, validate, idParamSchema } = require("../middlewares/validate");
const { levelCreateSchema, levelUpdateSchema } = require("../validators/academicValidators");
const levelController = require("../controllers/department/levelController");

const allowedRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];
const subDeptParamSchema = {
  params: Joi.object({ subDepartmentId: objectId().required().label("subDepartmentId") }),
};

// Level CRUD Routes
router.post(
  "/",
  verifyToken,
  checkRole(allowedRoles),
  validateLevelInput,
  validate(levelCreateSchema),
  levelController.createLevel
);

router.get(
  "/",
  verifyToken,
  checkRole(allowedRoles),
  levelController.getAllLevels
);

router.get(
  "/subdepartment/:subDepartmentId",
  verifyToken,
  checkRole(allowedRoles),
  validate(subDeptParamSchema),
  validateSubDepartmentIdParam,
  levelController.getLevelsBySubDepartment
);

router.get(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validate(idParamSchema),
  validateObjectIdParam,
  levelController.getLevelById
);

router.put(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validateObjectIdParam,
  validateLevelUpdateInput,
  validate(levelUpdateSchema),
  levelController.updateLevel
);

router.delete(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  requirePermission("Page_Level", "delete"),
  validate(idParamSchema),
  validateObjectIdParam,
  levelController.deleteLevel
);

module.exports = router;
