const Role = require("../../models/role/role");
const User = require("../../models/user/user");
const { escapeRegex } = require("../../utils/securityHelpers");

const SYSTEM_ROLES = new Set(["superadmin", "admin", "hod", "faculty", "placement_officer", "coordinator"]);

const verifyActiveSuperAdmin = async (req) => {
  const callerId = req.user?.id || req.user?._id;
  if (!callerId) return false;
  const dbCaller = await User.findById(callerId).select("role isActive").lean();
  return Boolean(dbCaller && dbCaller.isActive !== false && String(dbCaller.role || "").toLowerCase().trim() === "superadmin");
};

// ✅ CREATE ROLE
exports.createRole = async (req, res) => {
  try {
    if (!(await verifyActiveSuperAdmin(req))) {
      return res.status(403).json({ success: false, message: "Forbidden: Active Superadmin privileges required." });
    }
    const { roleName, description } = req.body;

    if (!roleName || !description) {
      return res.status(400).json({ message: "Role name and description are required" });
    }

    // Check if role already exists
    const existingRole = await Role.findOne({ 
      roleName: { $regex: new RegExp(`^${escapeRegex(roleName.trim())}$`, 'i') } 
    });
    
    if (existingRole) {
      return res.status(400).json({ message: "Role with this name already exists" });
    }

    const newRole = new Role({
      roleName: roleName.toLowerCase(),
      description,
    });

    await newRole.save();

    res.status(201).json({
      message: "Role created successfully",
      role: {
        id: newRole._id,
        roleName: newRole.roleName,
        description: newRole.description,
        isActive: newRole.isActive,
      },
    });
  } catch (error) {
    console.error("Error creating role:", error);
    res.status(500).json({ message: "Server Error", error });
  }
};

// ✅ GET ALL ROLES
exports.getAllRoles = async (req, res) => {
  try {
    const roles = await Role.find({}).select("-__v");
    
    const formattedRoles = roles.map(role => ({
      ...role._doc,
      id: role._id,
    }));
    
    formattedRoles.forEach(role => {
      delete role._id;
    });

    res.status(200).json({ 
      success: true, 
      roles: formattedRoles,
      count: formattedRoles.length 
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ✅ GET ROLE BY ID
exports.getRoleById = async (req, res) => {
  try {
    const role = await Role.findById(req.params.id).select("-__v");
    if (!role) return res.status(404).json({ message: "Role not found" });

    const formattedRole = {
      ...role._doc,
      id: role._id,
    };
    delete formattedRole._id;

    res.status(200).json({ success: true, role: formattedRole });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ✅ UPDATE ROLE
exports.updateRole = async (req, res) => {
  try {
    if (!(await verifyActiveSuperAdmin(req))) {
      return res.status(403).json({ success: false, message: "Forbidden: Active Superadmin privileges required." });
    }
    const { id } = req.params;
    const { roleName, description, isActive } = req.body;

    const existingRoleDoc = await Role.findById(id).select("roleName").lean();
    if (!existingRoleDoc) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }
    if (SYSTEM_ROLES.has(String(existingRoleDoc.roleName || "").toLowerCase().trim()) && roleName && roleName.toLowerCase().trim() !== existingRoleDoc.roleName.toLowerCase().trim()) {
      return res.status(400).json({ success: false, message: "Built-in system role names cannot be changed." });
    }

    const updatedData = {
      ...(roleName && { roleName: roleName.toLowerCase() }),
      ...(description && { description }),
      ...(typeof isActive === "boolean" && { isActive }),
      updatedAt: new Date(),
    };

    const updatedRole = await Role.findByIdAndUpdate(id, updatedData, {
      new: true,
      runValidators: true,
    });

    if (!updatedRole) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }

    res.status(200).json({
      success: true,
      message: "Role updated successfully",
      role: updatedRole,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error });
  }
};

// ✅ DELETE ROLE
exports.deleteRole = async (req, res) => {
  try {
    if (!(await verifyActiveSuperAdmin(req))) {
      return res.status(403).json({ success: false, message: "Forbidden: Active Superadmin privileges required." });
    }
    const { id } = req.params;

    const targetRole = await Role.findById(id).select("roleName").lean();
    if (!targetRole) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }
    if (SYSTEM_ROLES.has(String(targetRole.roleName || "").toLowerCase().trim())) {
      return res.status(400).json({ success: false, message: "Built-in system roles cannot be deleted." });
    }

    const deletedRole = await Role.findByIdAndDelete(id);

    if (!deletedRole) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }

    res.status(200).json({
      success: true,
      message: "Role deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error });
  }
};