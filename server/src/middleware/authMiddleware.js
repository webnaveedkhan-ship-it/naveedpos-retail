const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const memoryStore = require('../config/memoryStore');
const { loadPlatformSettings, evaluateLoginAuthorization } = require('../utils/platformSettingsHelper');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token || token === 'null' || token === 'undefined') {
    return res.status(401).json({
      success: false,
      code: 'NO_TOKEN',
      message: 'Access denied. No authorization token provided.',
    });
  }

  let decoded;

  // Handle demo tokens only when explicitly enabled for store demo accounts; never bypass Super Admin JWT
  if (token.startsWith('demo-')) {
    if (token.includes('superadmin')) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'Super Admin access requires a verified authentication session.',
      });
    }
    const demoSettings = await loadPlatformSettings();
    if (demoSettings.allowDemoAccounts === false) {
      return res.status(403).json({
        success: false,
        code: 'DEMO_DISABLED',
        message: 'Demo accounts are disabled by Super Admin. Please sign in with an approved store email.',
      });
    }
    decoded = { id: 'usr_admin_1', email: 'admin@naveedpos.com', role: 'STORE_OWNER' };
  } else {
    try {
      decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'naveedpos_super_secret_jwt_key_2026_production'
      );
    } catch (jwtErr) {
      if (jwtErr.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          code: 'TOKEN_EXPIRED',
          message: 'Your login session has expired. Please log in again.',
        });
      }
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Authentication token is invalid. Please log in again.',
      });
    }
  }

  try {
    let user = null;
    const isMongoConnected = mongoose.connection && mongoose.connection.readyState === 1;

    // 1. If not using memoryStore and Mongo is connected, attempt findById if it is a valid hex ObjectId
    if (!global.useMemoryStore && isMongoConnected && decoded.id && mongoose.Types.ObjectId.isValid(decoded.id)) {
      try {
        user = await User.findById(decoded.id).select('-password');
      } catch (err) {
        console.warn('User findById error (handled):', err.message);
      }
    }

    // 2. If not found yet and Mongo is connected, attempt lookup by email
    if (!user && !global.useMemoryStore && isMongoConnected && decoded.email) {
      try {
        user = await User.findOne({ email: decoded.email.toLowerCase() }).select('-password');
      } catch (err) {
        console.warn('User findOne email error (handled):', err.message);
      }
    }

    // 3. Fallback to memoryStore
    if (!user && memoryStore && memoryStore.users) {
      if (decoded.id) {
        user = memoryStore.users.find((u) => String(u._id) === String(decoded.id));
      }
      if (!user && decoded.email) {
        user = memoryStore.users.find(
          (u) => u.email && u.email.toLowerCase() === decoded.email.toLowerCase()
        );
      }
      if (!user && (decoded.role === 'SUPER_ADMIN' || decoded.id === 'usr_super_1')) {
        user = memoryStore.users.find((u) => u.role === 'SUPER_ADMIN');
      }
      if (!user && (decoded.role === 'STORE_ADMIN' || decoded.role === 'STORE_OWNER') && decoded.id === 'usr_admin_1') {
        user = memoryStore.users.find((u) => u._id === 'usr_admin_1');
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'The user belonging to this token no longer exists. Please log in again.',
      });
    }

    // Standardize role to uppercase
    user.role = (user.role || 'CASHIER').toUpperCase();
    if (user.role === 'ADMIN' || user.role === 'STORE_ADMIN') user.role = 'STORE_OWNER';

    // Strict Super Admin Enforcement:
    // ONLY authorized platform master emails with NO tenantId can EVER have SUPER_ADMIN role!
    // Any other user with SUPER_ADMIN role is immediately demoted to STORE_OWNER!
    const userEmail = (user.email || '').toLowerCase().trim();
    const MASTER_EMAIL = (process.env.ADMIN_EMAIL || 'web.naveedkhan@gmail.com').toLowerCase().trim();
    const allowedSuperAdminEmails = new Set([
      'web.naveedkhan@gmail.com',
      'web.naveedkha@gmail.com',
      MASTER_EMAIL,
      'naveed@naveedpos.com',
    ]);
    if (user.role === 'SUPER_ADMIN' && (!allowedSuperAdminEmails.has(userEmail) || user.tenantId)) {
      console.warn(`[Security Notice]: Demoted unauthorized account (${user.email}) from SUPER_ADMIN to STORE_OWNER.`);
      user.role = 'STORE_OWNER';
    }

    let tenant = null;
    if (user.tenantId) {
      if (!global.useMemoryStore && isMongoConnected && mongoose.Types.ObjectId.isValid(user.tenantId)) {
        try {
          tenant = await Tenant.findById(user.tenantId);
        } catch (tenantErr) {
          console.warn('Tenant lookup error (handled):', tenantErr.message);
        }
      }
      if (!tenant && memoryStore && memoryStore.tenants) {
        tenant = memoryStore.tenants.find((t) => String(t._id) === String(user.tenantId));
      }
    }

    const platformSettings = await loadPlatformSettings();
    const authDecision = evaluateLoginAuthorization({
      user,
      tenant,
      settings: platformSettings,
    });
    if (!authDecision.allowed) {
      return res.status(authDecision.statusCode || 403).json({
        success: false,
        code: authDecision.code || 'UNAUTHORIZED_ACCESS',
        message: authDecision.message || 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
      });
    }

    if (decoded && decoded.demoBusinessType) {
      req.demoBusinessType = decoded.demoBusinessType;
    }
    req.user = user;
    next();
  } catch (error) {
    console.error('Unhandled protect middleware error:', error);
    return res.status(500).json({
      success: false,
      code: 'AUTH_SERVER_ERROR',
      message: 'Internal authentication server error. Please try again.',
    });
  }
};

const authorize = (...roles) => {
  const allowedSet = new Set();
  roles.forEach((r) => {
    const u = r.toUpperCase();
    allowedSet.add(u);
    if (u === 'STORE_ADMIN' || u === 'STORE_OWNER' || u === 'ADMIN') {
      allowedSet.add('STORE_OWNER');
      allowedSet.add('STORE_ADMIN');
      allowedSet.add('ADMIN');
    }
  });

  return (req, res, next) => {
    if (!req.user) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: User authentication required.',
      });
    }

    const userRole = (req.user.role || '').toUpperCase();

    // SUPER_ADMIN has access to everything
    if (userRole === 'SUPER_ADMIN') {
      return next();
    }

    if (!allowedSet.has(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: User role '${userRole}' is not authorized to perform this action.`,
      });
    }
    next();
  };
};

const superAdminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Access denied: Authentication required.',
    });
  }

  const userRole = (req.user.role || '').toUpperCase();
  const userEmail = (req.user.email || '').toLowerCase().trim();
  const MASTER_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'web.naveedkhan@gmail.com').toLowerCase().trim();
  const allowedSuperAdminEmails = new Set([
    'web.naveedkhan@gmail.com',
    'web.naveedkha@gmail.com',
    MASTER_ADMIN_EMAIL,
    'naveed@naveedpos.com',
  ]);

  const isMasterAuthorized =
    userRole === 'SUPER_ADMIN' &&
    allowedSuperAdminEmails.has(userEmail) &&
    !req.user.tenantId;

  if (!isMasterAuthorized) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Principal Master Admin (web.naveedkhan@gmail.com) credentials required.',
    });
  }

  next();
};

module.exports = { protect, authorize, superAdminOnly };
