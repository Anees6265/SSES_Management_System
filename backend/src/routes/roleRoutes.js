const express = require("express");
const roleController = require("../controllers/role/roleController");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validate, idParamSchema } = require("../middlewares/validate");
const { roleCreateSchema, roleUpdateSchema } = require("../validators/operationsValidators");

const router = express.Router();

const superAdminOnly = [verifyToken, checkRole(["superadmin"])];
const staffOnly = [verifyToken, checkRole(["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"])];

// Read — authenticated staff roles only
router.get("/all", ...staffOnly, roleController.getAllRoles);
router.get("/get/:id", ...staffOnly, validate(idParamSchema), roleController.getRoleById);

// Write — superadmin only
router.post("/create", ...superAdminOnly, validate(roleCreateSchema), roleController.createRole);
router.patch("/update/:id", ...superAdminOnly, validate(roleUpdateSchema), roleController.updateRole);
router.delete("/delete/:id", ...superAdminOnly, validate(idParamSchema), roleController.deleteRole);

module.exports = router;
