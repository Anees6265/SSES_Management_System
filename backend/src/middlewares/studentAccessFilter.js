const mongoose = require("mongoose");
const Student = require("../models/student/Student");

/**
 * Middleware to restrict non-admin users (Faculty and HOD) from accessing
 * student records, creating students, or viewing sub-departments outside
 * of their authorized sub-department boundaries.
 */
const studentAccessFilter = async (req, res, next) => {
  try {
    // If no restricted allowedSubDeptIds exist, the user is superadmin/admin and has full access
    if (!req.allowedSubDeptIds) {
      return next();
    }

    const allowedIds = req.allowedSubDeptIds.map(id => id.toString());

    // 1. Check if there is a student ID in route parameters (e.g. :id, :studentId) or request body
    const bodyStudentId =
      ["POST", "PUT", "PATCH"].includes(req.method) && req.body ? req.body.studentId : null;
    const studentId = req.params.id || req.params.studentId || bodyStudentId;
    if (studentId) {
      if (!mongoose.Types.ObjectId.isValid(studentId)) {
        return res.status(400).json({ message: "Invalid student ID" });
      }
      const student = await Student.findById(studentId).select("subDepartmentId");
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      if (!student.subDepartmentId || !allowedIds.includes(student.subDepartmentId.toString())) {
        return res.status(403).json({ message: "Access Denied: Student belongs to another department" });
      }
    }

    // 2. Check subDepartmentId in request body on create or update (prevents cross-department reassignment)
    if (["POST", "PUT", "PATCH"].includes(req.method) && req.body && req.body.subDepartmentId) {
      if (!allowedIds.includes(req.body.subDepartmentId.toString())) {
        return res.status(403).json({ message: "Access Denied: Cannot assign or move student to another department" });
      }
    }

    // 3. Check if there's a subDepartmentId in route parameters or query string
    const subDeptParam = req.params.subDepartmentId || req.query.subDepartmentId;
    if (subDeptParam) {
      if (!allowedIds.includes(subDeptParam.toString())) {
        return res.status(403).json({ message: "Access Denied: sub-department access not permitted" });
      }
    }

    next();
  } catch (error) {
    return res.status(500).json({ message: "Access filter error", error: error.message });
  }
};

module.exports = { studentAccessFilter };
