const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  sessionCreateSchema,
  sessionUpdateSchema,
  sessionStatusSchema,
} = require("../validators/academicValidators");
const sessionController = require("../controllers/department/sessionController");

const adminRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];
const auth = [verifyToken, checkRole(adminRoles)];

// GET /api/sessions — all sessions (active + inactive for admin/staff view)
router.get("/", ...auth, sessionController.getAllSessions);

// GET /api/sessions/active — get current active session
router.get("/active", ...auth, sessionController.getActiveSession);

// GET /api/sessions/:id — get session by ID
router.get("/:id", ...auth, validate(idParamSchema), sessionController.getSessionById);

// POST /api/sessions — create session
router.post("/", ...auth, validate(sessionCreateSchema), sessionController.createSession);

// PUT /api/sessions/:id — update session
router.put("/:id", ...auth, validate(sessionUpdateSchema), sessionController.updateSession);

// PATCH /api/sessions/:id/activate — set this session as active
router.patch("/:id/activate", ...auth, validate(idParamSchema), async (req, res) => {
  try {
    const Session = require("../models/Session");
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: "Session not found" });

    session.isActive = true;
    session.status = 'active';
    await session.save();

    res.status(200).json({ success: true, message: "Session activated successfully", data: session });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/sessions/:id/deactivate — deactivate a session
router.patch("/:id/deactivate", ...auth, validate(idParamSchema), async (req, res) => {
  try {
    const Session = require("../models/Session");
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: "Session not found" });

    session.isActive = false;
    session.status = req.body?.status || 'completed';
    await session.save();

    res.status(200).json({ success: true, message: "Session deactivated successfully", data: session });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/sessions/:id/status — update session status
router.patch("/:id/status", ...auth, validate(sessionStatusSchema), sessionController.updateSessionStatus);

// DELETE /api/sessions/:id — soft delete
router.delete("/:id", ...auth, validate(idParamSchema), sessionController.deleteSession);

module.exports = router;
