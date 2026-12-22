const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { requirePermission } = require("../middlewares/permissionCheck");
const {
  validateSubLevelInput,
  validateSubLevelUpdateInput,
  validateObjectIdParam,
  validateLevelIdParam
} = require("../middlewares/subLevelValidation");
const { Joi, objectId, validate, idParamSchema } = require("../middlewares/validate");
const { subLevelCreateSchema, subLevelUpdateSchema } = require("../validators/academicValidators");
const subLevelController = require("../controllers/department/subLevelController");

const allowedRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];
const levelIdParamSchema = {
  params: Joi.object({ levelId: objectId().required().label("levelId") }),
};

// SubLevel CRUD Routes
router.post(
  "/",
  verifyToken,
  checkRole(allowedRoles),
  validateSubLevelInput,
  validate(subLevelCreateSchema),
  subLevelController.createSubLevel
);

router.get(
  "/",
  verifyToken,
  checkRole(allowedRoles),
  subLevelController.getAllSubLevels
);

router.get(
  "/level/:levelId",
  verifyToken,
  checkRole(allowedRoles),
  validate(levelIdParamSchema),
  validateLevelIdParam,
  subLevelController.getSubLevelsByLevel
);

router.get(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validate(idParamSchema),
  validateObjectIdParam,
  subLevelController.getSubLevelById
);

router.put(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  validateObjectIdParam,
  validateSubLevelUpdateInput,
  validate(subLevelUpdateSchema),
  subLevelController.updateSubLevel
);

router.delete(
  "/:id",
  verifyToken,
  checkRole(allowedRoles),
  requirePermission("Page_SubLevel", "delete"),
  validate(idParamSchema),
  validateObjectIdParam,
  subLevelController.deleteSubLevel
);

module.exports = router;
