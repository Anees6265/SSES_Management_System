const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { Joi, validate } = require("../middlewares/validate");
const {
  releaseNoteCreateSchema,
  releaseNoteUpdateSchema,
} = require("../validators/operationsValidators");
const controller = require("../controllers/release/releaseNotesController");

const STAFF_ROLES = [
  "superadmin",
  "admin",
  "faculty",
  "hod",
  "placement_officer",
  "coordinator",
];

const releaseIdParamSchema = {
  params: Joi.object({
    id: Joi.string().trim().min(1).max(120).required(),
  }),
};

// Visible to all authenticated staff / admin roles
router.get("/", verifyToken, checkRole(STAFF_ROLES), controller.getReleaseNotes);

// Add new release note (controller additionally verifies authorized developer / superadmin)
router.post("/", verifyToken, checkRole(STAFF_ROLES), validate(releaseNoteCreateSchema), controller.addReleaseNote);

// Edit existing release note
router.put("/:id", verifyToken, checkRole(STAFF_ROLES), validate(releaseNoteUpdateSchema), controller.updateReleaseNote);

// Delete release note
router.delete("/:id", verifyToken, checkRole(STAFF_ROLES), validate(releaseIdParamSchema), controller.deleteReleaseNote);

module.exports = router;
