const Department = require("../../models/department/Department");
const mongoose = require("mongoose");
const cloudinary = require("../../config/cloudinaryConfig");
const { invalidateDeptCache } = require("../../middlewares/departmentFilter");

// Helper function to validate ObjectId
const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

// Helper function to validate allowedCourses structure
const validateAllowedCourses = (courses) => {
  if (!Array.isArray(courses)) return false;
  return courses.every(course => 
    course.courseName && 
    typeof course.courseName === 'string' &&
    course.durationInYears && 
    typeof course.durationInYears === 'number' &&
    course.durationInYears > 0
  );
};

const generateDeptCode = async (name) => {
  const initials = name.trim().split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase()).join("");
  let counter = 1, code, exists = true;
  while (exists) {
    code = `${initials}-${String(counter).padStart(3, "0")}`;
    exists = await Department.exists({ code });
    counter++;
  }
  return code;
};

// Create Department
exports.createDepartment = async (req, res) => {
  try {
    const { name, universityName, allowedCourses: rawCourses } = req.body;

    if (!name || !universityName) {
      return res.status(400).json({
        success: false,
        message: "Name and universityName are required"
      });
    }

    const autoCode = await generateDeptCode(name);

    let allowedCourses = rawCourses;
    if (typeof rawCourses === 'string') {
      try { allowedCourses = JSON.parse(rawCourses); } catch (_) {}
    }
    if (req.body.isActive !== undefined) {
      req.body.isActive = req.body.isActive === 'true' || req.body.isActive === true;
    }

    if (allowedCourses && !validateAllowedCourses(allowedCourses)) {
      return res.status(400).json({
        success: false,
        message: "Invalid allowedCourses structure"
      });
    }

    // 🌩️ Upload Logo
    let logoUrl = null;
    if (req.file) {
      if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
        try {
          const result = await new Promise((resolve, reject) => {
            cloudinary.uploader.upload_stream(
              { folder: "department_logos", resource_type: "image" },
              (error, result) => error ? reject(error) : resolve(result)
            ).end(req.file.buffer);
          });
          logoUrl = result.secure_url;
        } catch (uploadErr) {
          console.warn("Cloudinary upload failed, falling back to data URI:", uploadErr.message);
          const mimeType = req.file.mimetype || 'image/png';
          logoUrl = `data:${mimeType};base64,${req.file.buffer.toString('base64')}`;
        }
      } else {
        const mimeType = req.file.mimetype || 'image/png';
        logoUrl = `data:${mimeType};base64,${req.file.buffer.toString('base64')}`;
      }
    }

    let reportConfig = req.body.reportConfig;
    if (typeof reportConfig === 'string') {
      try { reportConfig = JSON.parse(reportConfig); } catch (_) {}
    }
    if (!reportConfig || !reportConfig.templateType) {
      reportConfig = {
        templateType: "ITEG_STANDARD",
        sections: {
          showTechnicalSkills: true,
          showSoftSkills: true,
          showDiscipline: true,
          showProjects: true,
          showCareerReadiness: true,
          showUniversityAcademicHistory: true,
          showTaskCompletionPercentage: true,
          showEvaluationBreakdown: true
        }
      };
    }

    const { description, headOfDepartment, levelPassingCriteria, isActive } = req.body;
    const departmentData = {
      name,
      ...(description !== undefined && { description }),
      universityName,
      ...(headOfDepartment !== undefined && { headOfDepartment }),
      ...(levelPassingCriteria !== undefined && { levelPassingCriteria }),
      ...(typeof isActive === "boolean" && { isActive }),
      reportConfig,
      allowedCourses: allowedCourses || [],
      code: autoCode
    };
    if (logoUrl) departmentData.logo = logoUrl;

    const department = await Department.create(departmentData);
    res.status(201).json({
      success: true,
      message: "Department created successfully",
      data: department
    });

  } catch (error) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      const msg = field === 'name' ? 'Department with this name already exists' : 'Department code already exists';
      return res.status(400).json({ success: false, message: msg });
    }
    res.status(400).json({ success: false, message: error.message });
  }
};

// Get All Departments
exports.getAllDepartments = async (req, res) => {
  try {
    const SubDepartment = require("../../models/department/SubDepartment");
    const Student = require("../../models/student/Student");

    const filter = { isActive: { $ne: false } };
    if (!["superadmin", "admin"].includes(req.user?.role)) {
      let departmentId = req.user?.departmentId || null;

      if (!departmentId && req.user?.department) {
        const deptDoc = await Department.findOne({ name: req.user.department, isActive: true }).select("_id");
        departmentId = deptDoc?._id || null;
      }

      if (!departmentId) {
        return res.status(403).json({
          success: false,
          message: "Department not assigned to your account."
        });
      }

      filter._id = departmentId;
    }

    const departments = await Department.find(filter);

    const departmentsWithCounts = await Promise.all(
      departments.map(async (dept) => {
        const subDepts = await SubDepartment.find({ departmentId: dept._id, isActive: true }).select('_id');
        const subDeptIds = subDepts.map(s => s._id);
        const totalStudents = await Student.countDocuments({ subDepartmentId: { $in: subDeptIds } });
        return { ...dept.toObject(), totalStudents };
      })
    );

    res.status(200).json({
      success: true,
      data: departmentsWithCounts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get Department by ID
exports.getDepartmentById = async (req, res) => {
  try {
    // Validate ObjectId format
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID format"
      });
    }

    if (!["superadmin", "admin"].includes(req.user?.role)) {
      let userDeptId = req.user?.departmentId?.toString();
      if (!userDeptId && req.user?.department) {
        const deptDoc = await Department.findOne({ name: req.user.department, isActive: true }).select("_id");
        userDeptId = deptDoc?._id?.toString();
      }
      if (userDeptId !== req.params.id) {
        return res.status(403).json({
          success: false,
          message: "Access denied for this department"
        });
      }
    }

    const department = await Department.findOne({ 
      _id: req.params.id, 
      isActive: true 
    });
    
    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found"
      });
    }
    
    res.status(200).json({
      success: true,
      data: department
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update Department
exports.updateDepartment = async (req, res) => {
  try {
    // Validate ObjectId format
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID format"
      });
    }

    // Explicit allowlist prevents mass assignment of unexpected schema fields
    const allowedUpdateFields = [
      "name",
      "code",
      "description",
      "universityName",
      "logo",
      "allowedCourses",
      "reportConfig",
      "headOfDepartment",
      "levelPassingCriteria",
      "isActive",
    ];
    let updateData = {};
    for (const field of allowedUpdateFields) {
      if (req.body && req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }
    if (updateData.allowedCourses && typeof updateData.allowedCourses === 'string') {
      try { updateData.allowedCourses = JSON.parse(updateData.allowedCourses); } catch (_) {}
    }
    if (updateData.isActive !== undefined) updateData.isActive = updateData.isActive === 'true' || updateData.isActive === true;

    if (Array.isArray(updateData.allowedCourses)) {
      updateData.allowedCourses = updateData.allowedCourses
        .filter(c => c && c.courseName)
        .map(c => ({
          courseName: String(c.courseName).trim(),
          durationInYears: Number(c.durationInYears) || 3
        }));
    }

    // Don't overwrite code with empty string to avoid unique index violation
    if (!updateData.code || String(updateData.code).trim() === "") {
      delete updateData.code;
    }
    if (req.file) {
      if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
        try {
          const result = await new Promise((resolve, reject) => {
            cloudinary.uploader.upload_stream(
              { folder: "department_logos", resource_type: "image" },
              (error, result) => error ? reject(error) : resolve(result)
            ).end(req.file.buffer);
          });
          updateData.logo = result.secure_url;
        } catch (uploadErr) {
          console.warn("Cloudinary update upload failed, falling back to data URI:", uploadErr.message);
          const mimeType = req.file.mimetype || 'image/png';
          updateData.logo = `data:${mimeType};base64,${req.file.buffer.toString('base64')}`;
        }
      } else {
        const mimeType = req.file.mimetype || 'image/png';
        updateData.logo = `data:${mimeType};base64,${req.file.buffer.toString('base64')}`;
      }
    }

    const department = await Department.findOneAndUpdate(
      { _id: req.params.id },
      updateData,
      { new: true, runValidators: true }
    );
    
    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    invalidateDeptCache(req.params.id);
    res.status(200).json({
      success: true,
      message: "Department updated successfully",
      data: department
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: "Department code already exists" });
    }
    res.status(400).json({ success: false, message: error.message });
  }
};

// Delete Department (soft delete)
exports.deleteDepartment = async (req, res) => {
  try {
    // Validate ObjectId format
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID format"
      });
    }

    const department = await Department.findOneAndUpdate(
      { _id: req.params.id, isActive: true },
      { isActive: false },
      { new: true }
    );
    
    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    invalidateDeptCache(req.params.id);
    res.status(200).json({ success: true, message: "Department deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update Department Level Passing Criteria (Only HOD for their department, or Superadmin)
exports.updateDepartmentPassingCriteria = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid department ID format" });
    }

    const userRole = (req.user?.role || "").toLowerCase();
    const userPosition = (req.user?.position || "").toLowerCase();
    const isSuperAdmin = userRole === "superadmin" || userRole === "admin";
    const isHOD = userRole === "hod" || userPosition.includes("hod");

    if (!isSuperAdmin && !isHOD) {
      return res.status(403).json({
        success: false,
        message: "Only Department HOD or Superadmin can update level passing criteria"
      });
    }

    // Verify department exists
    const dept = await Department.findById(id);
    if (!dept || !dept.isActive) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    // If HOD, verify department ownership
    if (!isSuperAdmin && isHOD) {
      const userDeptId = req.user?.departmentId ? req.user.departmentId.toString() : null;
      const userDeptName = req.user?.department || "";

      const isMatchingId = userDeptId && userDeptId === id;
      const isMatchingName = userDeptName && userDeptName.trim().toLowerCase() === dept.name.trim().toLowerCase();

      if (!isMatchingId && !isMatchingName) {
        return res.status(403).json({
          success: false,
          message: `HOD can only update level passing criteria for their own department (${userDeptName || "assigned department"})`
        });
      }
    }

    const { minGpa, minAttendance, backlogLimit, minTaskCompletion } = req.body;
    const update = {};

    if (minGpa !== undefined) {
      const gpa = Number(minGpa);
      if (isNaN(gpa) || gpa < 0 || gpa > 10) {
        return res.status(400).json({ success: false, message: "Minimum GPA must be a number between 0 and 10" });
      }
      update["levelPassingCriteria.minGpa"] = gpa;
    }

    if (minAttendance !== undefined) {
      const att = Number(minAttendance);
      if (isNaN(att) || att < 0 || att > 100) {
        return res.status(400).json({ success: false, message: "Attendance percentage must be between 0 and 100" });
      }
      update["levelPassingCriteria.minAttendance"] = att;
    }

    if (backlogLimit !== undefined) {
      update["levelPassingCriteria.backlogLimit"] = String(backlogLimit).trim();
    }

    if (minTaskCompletion !== undefined) {
      const taskComp = Number(minTaskCompletion);
      if (isNaN(taskComp) || taskComp < 0 || taskComp > 100) {
        return res.status(400).json({ success: false, message: "Task completion percentage must be between 0 and 100" });
      }
      update["levelPassingCriteria.minTaskCompletion"] = taskComp;
    }

    const updatedDept = await Department.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true }
    );

    invalidateDeptCache(id);

    res.status(200).json({
      success: true,
      message: `Level passing criteria for ${updatedDept.name} updated successfully`,
      data: updatedDept.levelPassingCriteria
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};