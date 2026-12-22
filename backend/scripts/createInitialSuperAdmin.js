/**
 * One-time CLI script to bootstrap the initial SuperAdmin account.
 *
 * Usage (run manually on the server shell, NEVER exposed as an HTTP route):
 *   SUPERADMIN_NAME="Admin Name" \
 *   SUPERADMIN_EMAIL="admin@ssism.org" \
 *   SUPERADMIN_MOBILE="9876543210" \
 *   SUPERADMIN_AADHAR="123456789012" \
 *   SUPERADMIN_POSITION="Principal" \
 *   SUPERADMIN_PASSWORD="StrongPassword#123" \
 *   node scripts/createInitialSuperAdmin.js
 */
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../src/models/user/user");
const { getPermissionsForRole } = require("../src/config/permissions");

async function main() {
  const {
    MONGO_URI,
    SUPERADMIN_NAME,
    SUPERADMIN_EMAIL,
    SUPERADMIN_MOBILE,
    SUPERADMIN_AADHAR,
    SUPERADMIN_POSITION,
    SUPERADMIN_PASSWORD,
  } = process.env;

  if (!MONGO_URI) {
    console.error("Error: MONGO_URI is not set in environment.");
    process.exit(1);
  }

  const name = String(SUPERADMIN_NAME || "").trim();
  const email = String(SUPERADMIN_EMAIL || "").trim().toLowerCase();
  const mobileNo = String(SUPERADMIN_MOBILE || "").trim();
  const adharCard = String(SUPERADMIN_AADHAR || "").trim();
  const position = String(SUPERADMIN_POSITION || "Super Administrator").trim();
  const password = String(SUPERADMIN_PASSWORD || "");

  if (!name || !email || !mobileNo || !adharCard || !password) {
    console.error(
      "Error: Missing required env vars: SUPERADMIN_NAME, SUPERADMIN_EMAIL, SUPERADMIN_MOBILE, SUPERADMIN_AADHAR, SUPERADMIN_PASSWORD."
    );
    process.exit(1);
  }

  if (!/^[a-zA-Z0-9._%+-]+@ssism\.org$/.test(email)) {
    console.error("Error: SUPERADMIN_EMAIL must be a valid @ssism.org address.");
    process.exit(1);
  }
  if (!/^[6-9]\d{9}$/.test(mobileNo)) {
    console.error("Error: SUPERADMIN_MOBILE must be a valid 10-digit Indian mobile number.");
    process.exit(1);
  }
  if (!/^\d{12}$/.test(adharCard)) {
    console.error("Error: SUPERADMIN_AADHAR must be exactly 12 digits.");
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("Error: SUPERADMIN_PASSWORD must be at least 10 characters long.");
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI);

  const existingSuperAdmin = await User.findOne({ role: "superadmin" }).select("_id email").lean();
  if (existingSuperAdmin) {
    console.error(`Aborted: A SuperAdmin account already exists (${existingSuperAdmin.email}).`);
    await mongoose.connection.close();
    process.exit(1);
  }

  const existingConflict = await User.findOne({
    $or: [{ email }, { mobileNo }, { adharCard }],
  }).select("_id email").lean();
  if (existingConflict) {
    console.error("Aborted: A user with that email, mobile number, or Aadhar already exists.");
    await mongoose.connection.close();
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const superAdmin = await User.create({
    name,
    email,
    mobileNo,
    adharCard,
    position,
    department: "SSISM",
    departmentId: null,
    password: hashedPassword,
    role: "superadmin",
    permissions: getPermissionsForRole("superadmin"),
    isActive: true,
  });

  console.log(`Initial SuperAdmin created successfully: ${superAdmin.email} (id: ${superAdmin._id})`);
  await mongoose.connection.close();
}

main().catch(async (err) => {
  console.error("Failed to create initial SuperAdmin:", err.message || err);
  try {
    await mongoose.connection.close();
  } catch (_) {}
  process.exit(1);
});
