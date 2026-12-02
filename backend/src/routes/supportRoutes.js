const express = require("express");
const router = express.Router();
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { validate, idParamSchema } = require("../middlewares/validate");
const {
  supportTicketCreateSchema,
  supportTicketStatusSchema,
  supportTicketCommentSchema,
} = require("../validators/operationsValidators");
const supportController = require("../controllers/support/supportController");

const staffRoles = [
  "superadmin",
  "admin",
  "faculty",
  "hod",
  "placement_officer",
  "coordinator",
];

router.get("/developers", verifyToken, checkRole(staffRoles), supportController.getSupportOverview);
router.get("/tickets", verifyToken, checkRole(staffRoles), supportController.getSupportTickets);
router.post("/tickets", verifyToken, checkRole(staffRoles), validate(supportTicketCreateSchema), supportController.createSupportTicket);
router.post("/quick-mail", verifyToken, checkRole(staffRoles), validate(supportTicketCreateSchema), supportController.createSupportTicket);
router.patch("/tickets/:id/status", verifyToken, checkRole(staffRoles), validate(supportTicketStatusSchema), supportController.updateSupportTicketStatus);
router.post("/tickets/:id/comments", verifyToken, checkRole(staffRoles), validate(supportTicketCommentSchema), supportController.addSupportTicketComment);

module.exports = router;
