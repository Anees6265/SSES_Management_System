const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { departmentFilter } = require("../middlewares/departmentFilter");
const { Joi, objectId, validate, idParamSchema } = require("../middlewares/validate");
const {
  placementDriveCreateSchema,
  placementDriveResumeStatusSchema,
  driveActionByIdSchema,
} = require("../validators/operationsValidators");
const ctrl = require("../controllers/placement/placementDriveController");

const allowedRoles = ["superadmin", "admin", "faculty", "hod", "placement_officer"];
const auth = [verifyToken, checkRole(allowedRoles), departmentFilter];

const driveIdParamSchema = {
  params: Joi.object({
    driveId: objectId().required().label("driveId"),
  }),
};

router.post("/", ...auth, validate(placementDriveCreateSchema), ctrl.createDrive);
router.get("/", ...auth, ctrl.getAllDrives);
router.get("/:id", ...auth, validate(idParamSchema), ctrl.getDriveById);
router.post("/:driveId/shortlist", ...auth, validate(driveActionByIdSchema), ctrl.shortlistStudents);
router.post("/:driveId/share-resumes", ...auth, validate(driveActionByIdSchema), ctrl.shareResumes);
router.patch("/:driveId/resumes/:studentId/status", ...auth, validate(placementDriveResumeStatusSchema), ctrl.updateResumeShareStatus);

module.exports = router;
