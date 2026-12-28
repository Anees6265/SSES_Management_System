const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { getSessionState } = require("../services/authSessionService");

// Middleware to verify JWT token and enforce live sessionVersion & active status
const verifyToken = async (req, res, next) => {
  const authHeader = req.header("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Access Denied. No token provided." });
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access Denied. No token provided." });
  }

  let decoded;
  try {
    const secret = process.env.JWT_SECRET || (process.env.NODE_ENV === "test" ? "default_secret" : "");
    decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (decoded && decoded.type === "refresh") {
      return res.status(401).json({ message: "Invalid token type" });
    }
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expired" });
    }
    return res.status(401).json({ message: "Invalid token" });
  }

  // Enforce sessionVersion & active account check when DB is connected
  if (mongoose.connection.readyState === 1 && decoded?.id && mongoose.Types.ObjectId.isValid(decoded.id)) {
    try {
      const role = String(decoded.role || "").toLowerCase().trim();
      const primaryType = role === "student" ? "Student" : "User";
      let session = await getSessionState(primaryType, decoded.id);
      if (!session.exists && primaryType === "Student") {
        session = await getSessionState("User", decoded.id);
      }

      if (decoded.sv !== undefined) {
        if (!session.exists || !session.active || Number(decoded.sv) !== session.version) {
          if (session.reason === "TWO_FACTOR_RESET") {
            return res.status(401).json({
              error: "TWO_FACTOR_RESET",
              message: "Your two-factor authentication was reset. Please log in again to set up 2FA.",
            });
          }
          return res.status(401).json({
            message: "Your session has ended. Please login again.",
          });
        }
      } else if (session.exists) {
        if (!session.active || session.version > 0) {
          if (session.reason === "TWO_FACTOR_RESET") {
            return res.status(401).json({
              error: "TWO_FACTOR_RESET",
              message: "Your two-factor authentication was reset. Please log in again to set up 2FA.",
            });
          }
          return res.status(401).json({
            message: "Your session has ended. Please login again.",
          });
        }
      } else if (process.env.NODE_ENV !== "test") {
        return res.status(401).json({
          message: "Your session has ended. Please login again.",
        });
      }
    } catch (err) {
      console.error("Session verification error:", err.message);
      return res.status(503).json({ message: "Could not verify session, please try again" });
    }
  }

  req.user = decoded;
  next();
};

// Alternative name for compatibility
const authenticateToken = verifyToken;

const normalizeRole = (role) => {
  const cleaned = String(role || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  return cleaned === "cordinator" ? "coordinator" : cleaned;
};

// Middleware to check required role
const checkRole = (roles) => {
  const allowed = roles.map(normalizeRole);
  return (req, res, next) => {
    const userRole = normalizeRole(req.user?.role);
    if (!req.user || !allowed.includes(userRole)) {
      return res.status(403).json({ message: "Access Denied. Unauthorized Role." });
    }
    next();
  };
};

module.exports = { verifyToken, authenticateToken, checkRole };
