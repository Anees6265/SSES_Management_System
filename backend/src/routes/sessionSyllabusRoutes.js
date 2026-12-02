const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { Joi, objectId, validate, idParamSchema } = require("../middlewares/validate");
const {
  sessionSyllabusCreateSchema,
  sessionSyllabusUpdateSchema,
} = require("../validators/academicValidators");
const sessionSyllabusController = require("../controllers/department/sessionSyllabusController");

const adminRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];
const auth = [verifyToken, checkRole(adminRoles)];

const activeParamsSchema = {
  params: Joi.object({
    sessionId: objectId().required().label("sessionId"),
    subLevelId: objectId().required().label("subLevelId"),
  }),
};

const overviewParamsSchema = {
  params: Joi.object({
    sessionId: objectId().required().label("sessionId"),
  }),
};

// GET /api/session-syllabus — get all mappings
router.get("/", ...auth, sessionSyllabusController.getAllMappings);

// GET /api/session-syllabus/active/:sessionId/:subLevelId — get active syllabus for session and sublevel
router.get("/active/:sessionId/:subLevelId", ...auth, validate(activeParamsSchema), sessionSyllabusController.getActiveSyllabus);

// GET /api/session-syllabus/overview/:sessionId — get curriculum overview for session
router.get("/overview/:sessionId", ...auth, validate(overviewParamsSchema), sessionSyllabusController.getSessionCurriculumOverview);

// GET /api/session-syllabus/:id — get mapping by ID (keep after static routes)
router.get("/:id", ...auth, validate(idParamSchema), sessionSyllabusController.getMappingById);

// POST /api/session-syllabus — create mapping
router.post("/", ...auth, validate(sessionSyllabusCreateSchema), sessionSyllabusController.createMapping);

// PUT /api/session-syllabus/:id — update mapping
router.put("/:id", ...auth, validate(sessionSyllabusUpdateSchema), sessionSyllabusController.updateMapping);

// PATCH /api/session-syllabus/:id/deactivate — deactivate mapping
router.patch("/:id/deactivate", ...auth, validate(idParamSchema), sessionSyllabusController.deactivateMapping);

module.exports = router;
