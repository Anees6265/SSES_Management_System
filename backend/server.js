require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const helmet = require("helmet");
const setupSwagger = require("./src/swagger/swagger");
const { corsOptions } = require("./src/config/corsConfig");
const {
  mongoSanitizeMiddleware,
  hppMiddleware,
  sqlAndNoSqlGuard,
  globalApiLimiter,
} = require("./src/middlewares/securityMiddleware");
const {
  startFeedbackReminderScheduler,
  stopFeedbackReminderScheduler,
} = require("./src/services/feedbackReminderService");

const app = express();

// Trust reverse proxies (Nginx, AWS ALB, Cloudflare, Render, etc.) to accurately detect client IP (1 hop)
app.set("trust proxy", 1);

// Security HTTP headers (Helmet)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "https:"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: process.env.NODE_ENV === "production" ? { maxAge: 31536000, includeSubDomains: true } : false,
  })
);

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ limit: '20mb', extended: true }));

// NoSQL operator sanitization, HTTP Parameter Pollution guard, and SQL/query guard
app.use(mongoSanitizeMiddleware);
app.use(hppMiddleware);
app.use(sqlAndNoSqlGuard);

// SSES Security Shield & Activity Watchdog Middleware
const securityWatchdogMiddleware = require("./src/middlewares/securityWatchdogMiddleware");
app.use(securityWatchdogMiddleware);

// Import Routes & Passport
const routes = require("./src/routes");
const passport = require("./src/config/passport.js");

app.use(passport.initialize());

// Swagger setup (protected in production)
setupSwagger(app);

// Public Health Check Routes (supports root, /health, and /api/health-check for AWS load balancers & container checks)
app.get(['/', '/health', '/api/health-check'], (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Backend is alive',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// Fast-fail API requests if MongoDB is disconnected instead of hanging 10s on Mongoose buffering
app.use('/api', (req, res, next) => {
  if (req.path === '/health-check') return next();
  if (require.main === module && mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database connection unavailable. Please verify MongoDB Atlas network/IP access.',
    });
  }
  next();
});

// API Routes (with global rate limiter; public vs protected routes separated inside ./src/routes/index.js)
app.use('/api', globalApiLimiter, routes);

// Error handling middleware
app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith("CORS blocked")) {
    return res.status(403).json({ success: false, message: err.message });
  }
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON payload" });
  }
  res.status(err?.status || 500).json({
    success: false,
    message: err?.status && err.status < 500 ? err.message : 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// MongoDB Connection
module.exports = app;

// Start Server only if this is the main module (not when testing)
if (require.main === module) {
  try {
    const dns = require('dns');
    dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
  } catch (dnsErr) {
    console.warn("DNS server setup warning:", dnsErr.message);
  }
  
  const mongoOptions = {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    connectTimeoutMS: 15000,
    heartbeatFrequencyMS: 10000,
    family: 4, // Force IPv4 for MongoDB Atlas TLS stability on Node 24 dual-stack networks
  };

  let isConnecting = false;
  let isShuttingDown = false;
  let retryTimer = null;

  const scheduleReconnect = (delayMs) => {
    if (isShuttingDown) return;
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      connectWithRetry();
    }, delayMs);
    retryTimer.unref();
  };

  const connectWithRetry = async () => {
    const state = mongoose.connection.readyState;
    if (isShuttingDown || isConnecting || state === 1 || state === 2) return;
    isConnecting = true;
    try {
      await mongoose.connect(process.env.MONGO_URI, mongoOptions);
      console.log("MongoDB Connected Successfully");
      startFeedbackReminderScheduler();
      try {
        await mongoose.connection.collection("syllabusversions").dropIndex("sessionId_1_levelId_1_subLevelId_1_version_1");
      } catch (_) {}
    } catch (err) {
      console.error("MongoDB Connection Error:", err.message || err);
      console.warn("⚠️  Retrying MongoDB connection in 5 seconds... (App will NOT crash)");
      scheduleReconnect(5000);
    } finally {
      isConnecting = false;
    }
  };

  mongoose.connection.on("disconnected", () => {
    if (isShuttingDown) return;
    console.warn("MongoDB disconnected. Attempting reconnect...");
    scheduleReconnect(3000);
  });

  mongoose.connection.on("reconnected", () => {
    console.log("MongoDB Reconnected Successfully");
  });

  mongoose.connection.on("error", (err) => {
    if (isShuttingDown) return;
    console.warn("MongoDB runtime connection warning:", err?.message || err);
  });

  connectWithRetry();

  const PORT = parseInt(process.env.PORT, 10) || 5000;
  const HOST = '0.0.0.0';

  let activeServer = null;
  const startServer = (portToUse) => {
    const srv = app.listen(portToUse, HOST, () => {
      activeServer = srv;
      console.log(`Server running on http://${HOST}:${portToUse}`);
    });
    srv.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && portToUse === PORT) {
        const fallbackPort = PORT + 1;
        console.warn(`Port ${PORT} is in use, falling back to port ${fallbackPort}`);
        startServer(fallbackPort);
      } else {
        console.error('Server listen error:', err.message || err);
      }
    });
    return srv;
  };
  activeServer = startServer(PORT);

  // Graceful shutdown for Docker, nodemon restarts, and AWS container orchestrators (SIGTERM, SIGINT)
  const handleShutdown = (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    stopFeedbackReminderScheduler();
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    console.log(`\nReceived ${signal}. Gracefully stopping server...`);

    const forceTimer = setTimeout(() => {
      console.error('Graceful shutdown timeout exceeded. Force quitting.');
      process.exit(1);
    }, 10000);
    forceTimer.unref();

    const closeDatabase = async () => {
      try {
        if (mongoose.connection.readyState !== 0) {
          await mongoose.connection.close(true);
          console.log('MongoDB connection closed.');
        }
        clearTimeout(forceTimer);
        process.exit(0);
      } catch (err) {
        console.error('Error closing MongoDB connection:', err);
        clearTimeout(forceTimer);
        process.exit(1);
      }
    };

    if (activeServer && activeServer.listening) {
      activeServer.close(() => {
        console.log('HTTP server closed.');
        closeDatabase();
      });
      if (typeof activeServer.closeIdleConnections === 'function') {
        activeServer.closeIdleConnections();
      }
      if (typeof activeServer.closeAllConnections === 'function') {
        activeServer.closeAllConnections();
      }
    } else {
      closeDatabase();
    }
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

