// controllers/otpController.js
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
require('dotenv').config();
const { generateOTP, sendEmailOtp } = require('../../services/emailService');
const User = require('../../models/user/user');
const Student = require('../../models/student/Student');
const mongoose = require('mongoose');

// Create a schema for storing OTPs in the database
const otpSchema = new mongoose.Schema({
    email: { type: String, required: true },
    otp: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    blockedUntil: { type: Date, default: null },
}, { timestamps: true });

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const OtpModel = mongoose.model('Otp', otpSchema);

// Send OTP Controller (stores in DB instead of in-memory)
const sendOtpToEmail = async (req, res) => {
    const rawEmail = req.body?.email;
    if (!rawEmail || typeof rawEmail !== 'string') return res.status(400).json({ message: 'Email is required' });
    const email = rawEmail.trim().toLowerCase();

    // Only allow organization email (e.g., ssism.org)
    const allowedDomain = "@ssism.org";
    if (!email.endsWith(allowedDomain)) {
        return res.status(403).json({ message: `Only ${allowedDomain} email addresses are allowed` });
    }

    try {
        let user = await User.findOne({ email });
        let student = null;
        if (user) {
          if (user.isActive === false) {
            return res.status(403).json({ message: 'Account is inactive. Please contact administrator.' });
          }
        } else {
          student = await Student.findOne({ email });
          if (!student) return res.status(404).json({ message: 'User not found' });
          if (student.status === 'Dropped') {
            return res.status(403).json({ message: 'Your account has been deactivated. Contact admin.' });
          }
        }

        const existingRecord = await OtpModel.findOne({ email });
        if (existingRecord && existingRecord.blockedUntil && existingRecord.blockedUntil > new Date()) {
            const remaining = Math.ceil((existingRecord.blockedUntil - new Date()) / 60000);
            return res.status(429).json({ message: `Too many attempts. Try again in ${remaining} min` });
        }

        const otp = generateOTP();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 mins

        // Securely hash OTP before storing in database to prevent plaintext exposure
        const hashedOtp = await bcrypt.hash(otp, 10);

        // Save or update OTP in DB, resetting attempts when generating a new OTP (unless blocked)
        await OtpModel.findOneAndUpdate(
            { email },
            { otp: hashedOtp, expiresAt, attempts: 0 },
            { upsert: true, new: true }
        );

        await sendEmailOtp(email, otp);
        res.status(200).json({ message: 'OTP sent to registered email' });
    } catch (err) {
        console.error('Error sending OTP:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
};

// Verify OTP Controller (checks OTP from DB)
const verifyEmailOtp = async (req, res) => {
    const rawEmail = req.body?.email;
    const rawOtp = req.body?.otp;
    if (!rawEmail || typeof rawEmail !== 'string' || !rawOtp || (typeof rawOtp !== 'string' && typeof rawOtp !== 'number')) {
      return res.status(400).json({ message: 'Email and OTP required' });
    }
    const email = rawEmail.trim().toLowerCase();
    const otp = String(rawOtp).trim();

    try {
        const otpRecord = await OtpModel.findOne({ email });
        if (!otpRecord) return res.status(400).json({ message: 'No OTP found' });

        if (otpRecord.blockedUntil && otpRecord.blockedUntil > new Date()) {
          const remaining = Math.ceil((otpRecord.blockedUntil - new Date()) / 60000);
          return res.status(429).json({ message: `Too many attempts. Try again in ${remaining} min` });
        }

        if (Date.now() > otpRecord.expiresAt.getTime()) {
            await OtpModel.deleteOne({ email });
            return res.status(400).json({ message: 'OTP expired' });
        }

        // Securely compare provided OTP against the hashed OTP in database
        const isMatch = await bcrypt.compare(String(otp).trim(), otpRecord.otp);
        if (!isMatch) {
          otpRecord.attempts += 1;

          if (otpRecord.attempts >= 5) {
            otpRecord.blockedUntil = new Date(Date.now() + 10 * 60 * 1000); // 10 min block
          }

          await otpRecord.save();
          return res.status(400).json({ message: 'Invalid OTP' });
        }

        let user = await User.findOne({ email });
        let student = null;
        if (user) {
          if (user.isActive === false) {
            await OtpModel.deleteOne({ email });
            return res.status(403).json({ message: 'Account is inactive. Please contact administrator.' });
          }
        } else {
          student = await Student.findOne({
            email: { $regex: new RegExp(`^${String(email).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, "i") }
          })
            .populate("subDepartmentId", "name")
            .populate("sessionId", "name")
            .populate("currentLevelId", "name order")
            .populate("currentSubLevelId", "name order");

          if (!student) return res.status(404).json({ message: 'User not found' });
          if (student.status === 'Dropped') {
            await OtpModel.deleteOne({ email });
            return res.status(403).json({ message: 'Your account has been deactivated. Contact admin.' });
          }
        }

        await OtpModel.deleteOne({ email }); // Clear used OTP from DB

        if (student) {
          const token = jwt.sign(
            { id: student._id, prkey: student.prkey, role: "student", sv: Number(student.sessionVersion || 0) },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
          );
          const refreshToken = jwt.sign(
            { id: student._id, role: "student", sv: Number(student.sessionVersion || 0) },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
          );

          return res.status(200).json({
            message: 'OTP verified successfully. Login success.',
            token,
            studentToken: token,
            refreshToken,
            studentRefreshToken: refreshToken,
            isStudent: true,
            role: "student",
            student: {
              id: student._id,
              prkey: student.prkey,
              firstName: student.firstName,
              lastName: student.lastName,
              fatherName: student.fatherName || "",
              motherName: student.motherName || "",
              parentMobile: student.parentMobile || student.fatherContactNumber || "",
              email: student.email,
              mobileNumber: student.studentMobile || student.mobileNumber || "",
              studentMobile: student.studentMobile || "",
              department: student.subDepartmentId?.name || "Student",
              course: student.subDepartmentId?.name || student.course || "",
              session: student.sessionId?.name || "",
              currentLevel: student.currentLevelId?.name || "",
              currentSubLevel: student.currentSubLevelId?.name || "",
              profileImage: student.image || "",
              themePreference: student.themePreference || "light",
            },
            user: {
              id: student._id,
              name: `${student.firstName || ""} ${student.lastName || ""}`.trim() || student.email,
              email: student.email,
              role: "student",
              department: student.subDepartmentId?.name || "Student",
            },
          });
        }

        // generate JWT token for staff user
        const token = jwt.sign(
            { 
                id: user._id, 
                role: user.role,
                name: user.name,
                department: user.department,
                departmentId: user.departmentId || null,
                permissions: user.permissions || [],
                sv: Number(user.sessionVersion || 0),
            }, process.env.JWT_SECRET, { expiresIn: '1h' });
        // Generate refresh token
        const refreshToken = jwt.sign(
            { 
                id: user._id, 
                role: user.role,
                sv: Number(user.sessionVersion || 0),
            }, process.env.JWT_SECRET, { expiresIn: '1h' });

        user.refreshToken = refreshToken;
        await user.save();

        res.status(200).json({
            message: 'OTP verified successfully. Login success.',
            token,
            refreshToken,
            isStudent: false,
            role: user.role,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                position: user.position,
                department: user.department,
            },
        });
    } catch (error) {
        console.error('OTP verify error:', error.message);
        res.status(500).json({ message: 'OTP verification failed', error: error.message });
    }
};

module.exports = { sendOtpToEmail, verifyEmailOtp };
