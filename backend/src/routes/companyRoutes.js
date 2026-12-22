const express = require("express");
const router = express.Router();
const placementController = require("../controllers/placement/placementController");
const { verifyToken, checkRole } = require("../middlewares/authMiddleware");
const { requirePermission } = require("../middlewares/permissionCheck");
const { validate, idParamSchema } = require("../middlewares/validate");
const { companyCreateSchema, companyUpdateSchema } = require("../validators/operationsValidators");

const staffReadRoles = ["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"];
const auth = [verifyToken, checkRole(staffReadRoles)];
const canManageCompanies = [
  verifyToken,
  checkRole(["superadmin", "placement_officer", "admin", "hod", "faculty"])
];

// Authenticated Staff Read Routes
router.get("/", ...auth, placementController.getAllCompanies);
router.get("/check-duplicate", ...auth, placementController.checkCompanyDuplicate);
router.get("/by-name/:companyName", ...auth, placementController.getCompanyByName);
router.get("/:id", ...auth, validate(idParamSchema), placementController.getCompanyById);

// Placement Officer / Admin Management Routes
router.post("/", ...canManageCompanies, requirePermission("Page_CompanyDetails", "create"), validate(companyCreateSchema), placementController.createCompany);
router.put("/:id", ...canManageCompanies, requirePermission("Page_CompanyDetails", "update"), validate(companyUpdateSchema), placementController.updateCompany);
router.patch("/:id/status", ...canManageCompanies, requirePermission("Page_CompanyDetails", "update"), validate(idParamSchema), placementController.toggleCompanyStatus);

module.exports = router;
