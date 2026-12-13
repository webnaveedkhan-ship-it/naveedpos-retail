const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const memoryStore = require('../config/memoryStore');
const { getPlanLimits, resolveEffectivePlanLimits } = require('../config/plans');
const { getDummyProducts } = require('../config/dummyProducts');
const { resolveTenantModuleContext, normalizeBusinessType } = require('../config/businessModules');
const otpStore = require('../utils/otpStore');
const { sendOtpEmail } = require('../utils/sendEmail');
const {
  loadPlatformSettings,
  evaluateLoginAuthorization,
  parseAllowlistEntries,
  isMasterSuperAdminEmail,
} = require('../utils/platformSettingsHelper');

const isMemoryMode = () => Boolean(global.useMemoryStore || !mongoose.connection || mongoose.connection.readyState !== 1);

const generateToken = (userOrId, emailParam, roleParam, extraPayload = {}) => {
  let id = userOrId;
  let email = emailParam;
  let role = roleParam;
  if (typeof userOrId === 'object' && userOrId !== null) {
    id = userOrId._id || userOrId.id;
    email = userOrId.email;
    role = userOrId.role;
  }
  const payload = {
    id: String(id),
    email: email ? String(email).toLowerCase() : undefined,
    role: role ? String(role).toUpperCase() : undefined,
  };
  if (extraPayload && extraPayload.demoBusinessType) {
    payload.demoBusinessType = extraPayload.demoBusinessType;
  }
  return jwt.sign(
    payload,
    process.env.JWT_SECRET || 'naveedpos_super_secret_jwt_key_2026_production',
    {
      expiresIn: process.env.JWT_EXPIRE || '30d',
    }
  );
};

const DEMO_OVERRIDE_EMAILS = new Set(['admin@naveedpos.com', 'store@naveedpos.com']);

const sendTokenResponse = async (user, statusCode, res, extra = {}, req = null) => {
  const userEmailLower = (user.email || '').toLowerCase().trim();
  const reqBusinessType = req?.body?.businessType || req?.headers?.['x-business-type'];
  const normalizedReqBType = reqBusinessType ? normalizeBusinessType(reqBusinessType) : null;
  const demoBusinessTypeOverride =
    DEMO_OVERRIDE_EMAILS.has(userEmailLower) && normalizedReqBType
      ? normalizedReqBType
      : undefined;

  const token = generateToken(user, undefined, undefined, {
    demoBusinessType: demoBusinessTypeOverride,
  });

  let tenantName = 'Super Admin Control';
  let tenantData = null;
  if (user.tenantId) {
    if (isMemoryMode()) {
      const t = memoryStore.tenants.find((item) => item._id === user.tenantId);
      tenantName = t ? t.name : 'Retail Store';
      tenantData = t
        ? {
            id: t._id,
            _id: t._id,
            name: t.name,
            storeName: t.name,
            status: t.status,
            plan: t.plan || 'trial',
            businessType: t.businessType || 'GENERAL_STORE',
            planLimits: resolveEffectivePlanLimits(t.plan, t.planLimits, t.businessType || 'GENERAL_STORE'),
            taxRate: t.settings?.taxRate ?? 0,
            subscriptionExpiresAt: t.subscriptionExpiresAt,
            trialEndsAt: t.subscriptionExpiresAt,
          }
        : null;
    } else {
      const t = await Tenant.findById(user.tenantId);
      tenantName = t ? t.name : 'Retail Store';
      tenantData = t
        ? {
            id: t._id,
            _id: t._id,
            name: t.name,
            storeName: t.name,
            status: t.status,
            plan: t.plan || 'trial',
            businessType: t.businessType || 'GENERAL_STORE',
            planLimits: resolveEffectivePlanLimits(t.plan, t.planLimits, t.businessType || 'GENERAL_STORE'),
            taxRate: t.settings?.taxRate ?? 0,
            subscriptionExpiresAt: t.subscriptionExpiresAt,
            trialEndsAt: t.subscriptionExpiresAt,
          }
        : null;
    }
  }

  const rawRole = (user.role || '').toUpperCase();
  const rawEmail = (user.email || '').toLowerCase().trim();
  const MASTER_EMAIL = (process.env.ADMIN_EMAIL || 'web.naveedkhan@gmail.com').toLowerCase().trim();

  // EXCLUSIVE Super Admin Lock:
  // ONLY web.naveedkhan@gmail.com (or process.env.ADMIN_EMAIL) with role SUPER_ADMIN and NO tenantId can EVER be SUPER_ADMIN!
  // Store merchant accounts (RESTAURANT_CAFE, PHARMACY, etc.) are strictly non-admin (STORE_OWNER / CASHIER)
  const isMasterSuperAdmin =
    isMasterSuperAdminEmail(rawEmail) &&
    rawRole === 'SUPER_ADMIN' &&
    !user.tenantId &&
    user.businessType !== 'RESTAURANT_CAFE' &&
    user.businessType !== 'PHARMACY' &&
    user.businessType !== 'WHOLESALE';

  const normalizedRole = isMasterSuperAdmin
    ? 'SUPER_ADMIN'
    : (rawRole === 'CASHIER' ? 'CASHIER' : 'STORE_OWNER');

  const isProd = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  };

  if (typeof res.cookie === 'function') {
    try {
      res.cookie('token', token, cookieOptions);
    } catch (_) {}
  }

  const effectiveBusinessType =
    demoBusinessTypeOverride
      ? demoBusinessTypeOverride
      : normalizeBusinessType(tenantData?.businessType || user.businessType || 'GENERAL_STORE');

  const effectivePlanLimits = resolveEffectivePlanLimits(
    tenantData?.plan || (normalizedRole === 'SUPER_ADMIN' ? 'premium' : 'trial'),
    tenantData?.planLimits,
    effectiveBusinessType
  );

  const moduleCtx = resolveTenantModuleContext({
    ...(tenantData || {}),
    businessType: effectiveBusinessType,
    planLimits: effectivePlanLimits,
    status: tenantData?.status || 'trial',
    plan: tenantData?.plan || 'trial',
  });

  if (tenantData) {
    tenantData.businessType = moduleCtx.activeBusinessType;
    tenantData.enabledModules = moduleCtx.enabledModules;
    tenantData.enabledFeatures = moduleCtx.enabledFeatures;
    tenantData.moduleLabel = moduleCtx.moduleLabel;
  }

  return res.status(statusCode).json({
    success: true,
    token,
    user: {
      id: user._id,
      _id: user._id,
      name: user.name,
      email: user.email,
      role: normalizedRole,
      tenantId: user.tenantId || null,
      tenantName,
      storeName: tenantName,
      tenantPlan: tenantData?.plan || 'trial',
      plan: tenantData?.plan || 'trial',
      trialEndsAt: tenantData?.subscriptionExpiresAt || null,
      subscriptionExpiresAt: tenantData?.subscriptionExpiresAt || null,
      businessType: moduleCtx.activeBusinessType,
      enabledModules: moduleCtx.enabledModules,
      enabledFeatures: moduleCtx.enabledFeatures,
      moduleLabel: moduleCtx.moduleLabel,
      planLimits: effectivePlanLimits,
      status: user.status || (user.isActive ? 'active' : 'inactive'),
      phone: user.phone || '',
    },
    tenant: tenantData,
    ...extra,
  });
};

const normalizePhoneDigits = (raw) => {
  if (!raw) return '';
  let digits = raw.toString().replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = '92' + digits.substring(1);
  } else if (digits.length === 10 && digits.startsWith('3')) {
    digits = '92' + digits;
  } else if (digits.startsWith('0092')) {
    digits = digits.substring(2);
  }
  return digits;
};

const login = async (req, res, next) => {
  try {
    const rawIdentifier = (
      req.body.email ||
      req.body.phone ||
      req.body.identifier ||
      req.body.username ||
      ''
    ).trim();
    const { password } = req.body;

    if (!rawIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email/phone and password',
      });
    }

    const platformSettings = await loadPlatformSettings();
    const allowDemoAccounts = platformSettings.allowDemoAccounts !== false;

    const cleanIdentifier = rawIdentifier.toLowerCase();
    const digitsOnly = rawIdentifier.replace(/\D/g, '');
    const normalizedInputPhone = normalizePhoneDigits(rawIdentifier);

    // Common username aliases (strictly Super Admin + Supermart & Cash & Carry)
    const usernameAliases = {
      admin: 'admin@naveedpos.com',
      store: 'admin@naveedpos.com',
      supermarket: 'admin@naveedpos.com',
      supermart: 'admin@naveedpos.com',
      kiryana: 'admin@naveedpos.com',
      'store@naveedpos.com': 'admin@naveedpos.com',
      superadmin: 'web.naveedkhan@gmail.com',
      naveed: 'web.naveedkhan@gmail.com',
      'web.naveedkhan': 'web.naveedkhan@gmail.com',
      'naveed@naveedpos.com': 'web.naveedkhan@gmail.com',
      tahir: 'admin@naveedpos.com',
      trial: 'trial@naveedpos.com',
      'trial@naveedpos.com': 'trial@naveedpos.com',
      usman: 'usman@bismillahmart.pk',
    };
    const resolvedEmail = usernameAliases[cleanIdentifier] || cleanIdentifier;

    let user;
    if (isMemoryMode()) {
      user = memoryStore.users.find((u) => {
        const uEmail = (u.email || '').toLowerCase().trim();
        if (uEmail === cleanIdentifier || uEmail === resolvedEmail) return true;

        if (u.phone) {
          const uDigits = u.phone.replace(/\D/g, '');
          if (u.phone.trim() === rawIdentifier) return true;
          if (u.phone.replace(/[\s-]/g, '') === rawIdentifier.replace(/[\s-]/g, '')) return true;
          if (digitsOnly && digitsOnly.length >= 7 && uDigits) {
            if (uDigits === digitsOnly || uDigits.endsWith(digitsOnly) || digitsOnly.endsWith(uDigits)) {
              return true;
            }
          }
          if (normalizedInputPhone && normalizePhoneDigits(u.phone) === normalizedInputPhone) return true;
        }
        return false;
      });
    } else {
      const orClauses = [
        { email: cleanIdentifier },
        { email: resolvedEmail },
      ];

      // Safe exact email case-insensitive match
      orClauses.push({
        email: new RegExp(`^${cleanIdentifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });

      // Direct phone string matches
      if (rawIdentifier) {
        orClauses.push({ phone: rawIdentifier });
        orClauses.push({ phone: rawIdentifier.replace(/\s+/g, '') });
        orClauses.push({ phone: rawIdentifier.replace(/[\s-]+/g, '') });
      }

      // Normalized Pakistani phone number patterns
      if (digitsOnly && digitsOnly.length >= 7) {
        orClauses.push({ phone: digitsOnly });
        if (digitsOnly.startsWith('0') && digitsOnly.length === 11) {
          orClauses.push({ phone: `${digitsOnly.slice(0, 4)}-${digitsOnly.slice(4)}` });
          orClauses.push({ phone: `+92${digitsOnly.slice(1)}` });
          orClauses.push({ phone: `92${digitsOnly.slice(1)}` });
          orClauses.push({ phone: `+92 ${digitsOnly.slice(1, 4)} ${digitsOnly.slice(4)}` });
        } else if (digitsOnly.startsWith('92') && digitsOnly.length === 12) {
          const local = `0${digitsOnly.slice(2)}`;
          orClauses.push({ phone: local });
          orClauses.push({ phone: `${local.slice(0, 4)}-${local.slice(4)}` });
          orClauses.push({ phone: `+${digitsOnly}` });
        } else if (digitsOnly.startsWith('3') && digitsOnly.length === 10) {
          orClauses.push({ phone: `0${digitsOnly}` });
          orClauses.push({ phone: `0${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3)}` });
          orClauses.push({ phone: `+92${digitsOnly}` });
          orClauses.push({ phone: `92${digitsOnly}` });
        }
      }

      user = await User.findOne({ $or: orClauses }).select('+password');
    }

    // Ensure Super Admin master account (web.naveedkhan@gmail.com / web.naveedkha@gmail.com) always resolves cleanly
    const isSuperAdminTarget =
      cleanIdentifier === 'web.naveedkhan@gmail.com' ||
      cleanIdentifier === 'web.naveedkha@gmail.com' ||
      cleanIdentifier === 'superadmin' ||
      cleanIdentifier === 'naveed' ||
      cleanIdentifier === 'web.naveedkhan' ||
      cleanIdentifier === 'web.naveedkha' ||
      cleanIdentifier === (process.env.ADMIN_EMAIL || 'web.naveedkhan@gmail.com').toLowerCase().trim();

    if (!user && isSuperAdminTarget) {
      if (isMemoryMode()) {
        user = memoryStore.users.find(
          (u) => u.role === 'SUPER_ADMIN' || isMasterSuperAdminEmail(u.email)
        );
      } else {
        user = await User.findOne({
          $or: [
            { email: 'web.naveedkhan@gmail.com' },
            { email: 'web.naveedkha@gmail.com' },
            { role: 'SUPER_ADMIN' },
          ],
        }).select('+password');

        if (!user) {
          const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
          user = await User.create({
            name: 'Naveed Khan (Platform Master)',
            email: 'web.naveedkhan@gmail.com',
            password: adminPass,
            role: 'SUPER_ADMIN',
            tenantId: null,
            status: 'active',
            isActive: true,
            phone: '+92 300 0000000',
          });
        }
      }
    }

    // Auto-resolve demo Supermart & Cash & Carry store accounts
    const DEMO_STORE_TEMPLATES = [
      {
        businessType: 'GENERAL_STORE',
        email: 'admin@naveedpos.com',
        aliases: ['admin@naveedpos.com', 'store@naveedpos.com', 'admin', 'store', 'tahir', 'supermarket', 'supermart', 'kiryana'],
        name: 'Tahir Mahmood (Store Owner)',
        tenantName: 'Al-Madina Supermart & Cash & Carry (Lahore)',
        slug: 'al-madina-lahore',
        city: 'Lahore',
        phone: '+92 300 1234567',
        address: 'Shop #14, Main Commercial Boulevard, Lahore',
        receiptFooter: 'Thank You For Shopping at Al-Madina! Returns accepted within 7 days.',
        plan: 'supermart_pro',
      },
      {
        businessType: 'GENERAL_STORE',
        email: 'trial@naveedpos.com',
        aliases: ['trial@naveedpos.com', 'trial'],
        name: 'Hamza Qureshi (Trial Store Owner)',
        tenantName: 'Madina Bazaar Supermart (Trial)',
        slug: 'madina-bazaar-isb',
        city: 'Islamabad',
        phone: '+92 333 4567890',
        address: 'G-11 Markaz, Islamabad',
        receiptFooter: 'Thank you for testing NaveedPOS during our 14-day trial period!',
        plan: 'trial',
      },
    ];

    const matchedDemoTemplate = allowDemoAccounts
      ? DEMO_STORE_TEMPLATES.find(
          (tpl) => tpl.aliases.includes(cleanIdentifier) || tpl.aliases.includes(resolvedEmail)
        )
      : null;

    if (!user && matchedDemoTemplate) {
      if (isMemoryMode()) {
        user = memoryStore.users.find(
          (u) =>
            (u.email || '').toLowerCase() === matchedDemoTemplate.email ||
            u.businessType === matchedDemoTemplate.businessType
        );
      } else {
        user = await User.findOne({
          $or: matchedDemoTemplate.aliases
            .filter((a) => a.includes('@'))
            .map((emailAlias) => ({ email: emailAlias })),
        }).select('+password');

        if (!user) {
          let demoTenant = await Tenant.findOne({
            $or: [
              { slug: matchedDemoTemplate.slug },
              { ownerEmail: matchedDemoTemplate.email },
              { businessType: matchedDemoTemplate.businessType },
            ],
          });

          const demoCtx = resolveTenantModuleContext({
            businessType: matchedDemoTemplate.businessType,
            status: matchedDemoTemplate.plan === 'trial' ? 'trial' : 'active',
            plan: matchedDemoTemplate.plan,
          });

          if (!demoTenant) {
            demoTenant = await Tenant.create({
              name: matchedDemoTemplate.tenantName,
              slug: matchedDemoTemplate.slug,
              ownerName: matchedDemoTemplate.name,
              ownerEmail: matchedDemoTemplate.email,
              phone: matchedDemoTemplate.phone,
              city: matchedDemoTemplate.city,
              businessType: matchedDemoTemplate.businessType,
              enabledModules: demoCtx.enabledModules,
              enabledFeatures: demoCtx.enabledFeatures,
              status: matchedDemoTemplate.plan === 'trial' ? 'trial' : 'active',
              isApproved: true,
              accessAllowed: true,
              plan: matchedDemoTemplate.plan,
              subscriptionExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
              settings: {
                currency: 'PKR',
                currencySymbol: 'Rs.',
                taxRate: 0,
                receiptHeader: matchedDemoTemplate.tenantName,
                address: matchedDemoTemplate.address,
                receiptFooter: matchedDemoTemplate.receiptFooter,
                phone: matchedDemoTemplate.phone,
              },
            });
          }

          user = await User.create({
            name: matchedDemoTemplate.name,
            email: matchedDemoTemplate.email,
            password: 'admin123',
            role: 'STORE_OWNER',
            tenantId: demoTenant._id,
            businessType: matchedDemoTemplate.businessType,
            status: 'active',
            isActive: true,
            isApproved: true,
            accessAllowed: true,
            phone: matchedDemoTemplate.phone,
          });

          // Seed starter retail inventory for the newly provisioned demo tenant
          try {
            const Product = require('../models/Product');
            const existingProdCount = await Product.countDocuments({ tenantId: demoTenant._id });
            if (existingProdCount === 0) {
              const starterProducts = getDummyProducts(demoTenant._id, matchedDemoTemplate.businessType).map((p) => {
                const { _id, ...rest } = p;
                return rest;
              });
              if (starterProducts.length > 0) {
                await Product.insertMany(starterProducts);
              }
            }
          } catch (seedErr) {
            console.warn('Demo product seeding warning (ignored):', seedErr.message);
          }
        }
      }
    }

    // Ensure dedicated demo store accounts never drift back to GENERAL_STORE in MongoDB
    if (user && matchedDemoTemplate && matchedDemoTemplate.email !== 'admin@naveedpos.com' && !isMemoryMode()) {
      try {
        if (user.businessType !== matchedDemoTemplate.businessType) {
          user.businessType = matchedDemoTemplate.businessType;
          await User.updateOne({ _id: user._id }, { $set: { businessType: matchedDemoTemplate.businessType } });
        }
        if (user.tenantId) {
          const linkedTenant = await Tenant.findById(user.tenantId);
          if (linkedTenant && linkedTenant.businessType !== matchedDemoTemplate.businessType) {
            linkedTenant.businessType = matchedDemoTemplate.businessType;
            await Tenant.updateOne(
              { _id: linkedTenant._id },
              {
                $set: {
                  businessType: matchedDemoTemplate.businessType,
                  enabledModules: [matchedDemoTemplate.businessType],
                },
              }
            );
          }
        }
      } catch (repairErr) {
        console.warn('Demo vertical repair warning (ignored):', repairErr.message);
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
      });
    }

    if (user.status === 'inactive' || user.isActive === false) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
      });
    }

    let isMatch = false;
    if (typeof user.matchPassword === 'function') {
      isMatch = await user.matchPassword(password);
      if (!isMatch && typeof password === 'string' && password.trim() !== password) {
        isMatch = await user.matchPassword(password.trim());
      }
    } else if (user.password) {
      isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch && typeof password === 'string' && password.trim() !== password) {
        isMatch = await bcrypt.compare(password.trim(), user.password);
      }
    }

    if (!isMatch && allowDemoAccounts && matchedDemoTemplate && password.trim() === 'admin123') {
      const demoEmailSet = new Set(DEMO_STORE_TEMPLATES.map((t) => t.email));
      if (demoEmailSet.has((user.email || '').toLowerCase().trim())) {
        isMatch = true;
      }
    }

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    // Load Tenant for Store Users (Owners, Admins, Cashiers) before authorizing session
    let tenant = null;
    if (user.tenantId) {
      if (isMemoryMode()) {
        tenant = memoryStore.tenants.find((t) => String(t._id) === String(user.tenantId));
      } else {
        tenant = await Tenant.findById(user.tenantId);
      }
    }

    // Enforce strict Approved / Allowlist & Tenant status access control
    // Master Super Admin (web.naveedkhan@gmail.com) is always permitted with valid credentials.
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

    // -------------------------------------------------------------
    // Super Admin Authentication & Mandatory 2-Step Email OTP
    // -------------------------------------------------------------
    const isSuperAdminAccount = Boolean(authDecision.isMaster);

    if (isSuperAdminAccount) {
      const { code } = await otpStore.createAsync(user.email, {
        userId: user._id || user.id,
        userRole: 'SUPER_ADMIN',
        purpose: 'SUPERADMIN_OTP',
      });

      const emailResult = await sendOtpEmail({
        to: user.email,
        otp: code,
        userName: user.name || 'Naveed Khan',
      });

      if (emailResult && emailResult.success === false) {
        return res.status(500).json({
          success: false,
          code: 'EMAIL_DELIVERY_FAILED',
          message:
            emailResult.message ||
            'Failed to send verification code email. Verify EMAIL_USER and EMAIL_PASS configuration.',
        });
      }

      const otpToken = jwt.sign(
        { id: String(user._id || user.id), email: user.email, purpose: 'SUPERADMIN_OTP' },
        process.env.JWT_SECRET || 'naveedpos_super_secret_jwt_key_2026_production',
        { expiresIn: '10m' }
      );

      const responsePayload = {
        success: true,
        requireOtp: true,
        email: user.email,
        otpToken,
        message: `A 6-digit verification code has been sent to ${user.email}.`,
      };
      if (process.env.NODE_ENV !== 'production') {
        responsePayload.devOtp = code;
      }

      return res.status(200).json(responsePayload);
    }

    await sendTokenResponse(user, 200, res, {}, req);
  } catch (error) {
    next(error);
  }
};

// @desc    Identify store by email or slug for dynamic branding
// @route   POST /api/auth/identify-store
// @access  Public
const identifyStore = async (req, res, next) => {
  try {
    const { identifier } = req.body;
    if (!identifier || typeof identifier !== 'string') {
      return res.status(200).json({ success: true, identified: false });
    }

    const clean = identifier.trim().toLowerCase();
    let tenant = null;

    if (isMemoryMode()) {
      // Find user by email
      const user = memoryStore.users.find((u) => u.email.toLowerCase() === clean);
      if (user && user.tenantId) {
        tenant = memoryStore.tenants.find((t) => t._id === user.tenantId);
      }
      // Or find directly by tenant slug or ownerEmail
      if (!tenant) {
        tenant = memoryStore.tenants.find(
          (t) => t.slug === clean || t.ownerEmail?.toLowerCase() === clean
        );
      }
    } else {
      const user = await User.findOne({ email: clean });
      if (user && user.tenantId) {
        tenant = await Tenant.findById(user.tenantId);
      }
      if (!tenant) {
        tenant = await Tenant.findOne({
          $or: [{ slug: clean }, { ownerEmail: clean }],
        });
      }
    }

    if (tenant) {
      return res.status(200).json({
        success: true,
        identified: true,
        storeName: tenant.name,
        slug: tenant.slug,
        status: tenant.status,
        plan: tenant.plan,
        isSubscribed: tenant.status === 'active' || tenant.status === 'trial',
      });
    }

    return res.status(200).json({
      success: true,
      identified: false,
    });
  } catch (error) {
    next(error);
  }
};

const register = async (req, res, next) => {
  try {
    const { name, email, password, role = 'CASHIER', phone, tenantId } = req.body;
    const cleanEmail = String(email || '').toLowerCase().trim();
    if (!name || !cleanEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password.',
      });
    }

    const platformSettings = await loadPlatformSettings();
    if (platformSettings.allowPublicSignup === false) {
      return res.status(403).json({
        success: false,
        code: 'SIGNUP_DISABLED',
        message: 'Public registration is currently disabled. Contact Super Admin for an account.',
      });
    }

    const allowedEmails = parseAllowlistEntries(platformSettings.allowedLoginEmails);
    const allowedDomains = parseAllowlistEntries(platformSettings.allowedLoginDomains);
    const emailDomain = cleanEmail.includes('@') ? cleanEmail.split('@')[1] : '';
    const isAllowlisted =
      isMasterSuperAdminEmail(cleanEmail) ||
      allowedEmails.includes(cleanEmail) ||
      Boolean(emailDomain && allowedDomains.includes(emailDomain));

    if (platformSettings.enforceEmailAllowlist && !isAllowlisted) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
      });
    }

    // Never allow self-escalation to SUPER_ADMIN via public registration
    const requestedRole = String(role || 'CASHIER').toUpperCase();
    const safeRole = ['CASHIER', 'MANAGER', 'STORE_OWNER'].includes(requestedRole) ? requestedRole : 'CASHIER';
    const requiresApproval = Boolean(platformSettings.restrictLoginToApproved && !isAllowlisted);
    const userStatus = requiresApproval ? 'pending' : 'active';
    const approvedFlag = !requiresApproval;

    if (isMemoryMode()) {
      const exists = memoryStore.users.find((u) => (u.email || '').toLowerCase().trim() === cleanEmail);
      if (exists) {
        return res.status(400).json({
          success: false,
          message: 'A user with this email address already exists',
        });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = {
        _id: `usr_${Date.now()}`,
        name: String(name).trim(),
        email: cleanEmail,
        password: hashedPassword,
        tenantId: tenantId || null,
        role: safeRole,
        phone: phone || '',
        status: userStatus,
        isActive: approvedFlag,
        isApproved: approvedFlag,
        accessAllowed: approvedFlag,
        matchPassword: async function (p) {
          return bcrypt.compare(p, this.password);
        },
      };
      memoryStore.users.push(newUser);
      if (requiresApproval) {
        return res.status(201).json({
          success: true,
          pendingApproval: true,
          message: 'Account created and awaiting Super Admin approval before sign-in.',
        });
      }
      return sendTokenResponse(newUser, 201, res, {}, req);
    }

    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email address already exists',
      });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      password,
      tenantId: tenantId || null,
      role: safeRole,
      phone: phone || '',
      status: userStatus,
      isActive: approvedFlag,
      isApproved: approvedFlag,
      accessAllowed: approvedFlag,
    });

    if (requiresApproval) {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: 'Account created and awaiting Super Admin approval before sign-in.',
      });
    }

    if (typeof global.invalidateSuperAdminCache === 'function') {
      global.invalidateSuperAdminCache();
    }

    await sendTokenResponse(user, 201, res, {}, req);
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    let tenantName = 'Super Admin Control';
    let tenantStatus = 'active';
    let tenantPlan = req.user.role === 'SUPER_ADMIN' ? 'premium' : 'trial';
    let businessType = 'GENERAL_STORE';
    let planLimits = getPlanLimits(tenantPlan);
    let subscriptionExpiresAt = null;

    if (req.user.tenantId) {
      if (isMemoryMode()) {
        const t = memoryStore.tenants.find((item) => item._id === req.user.tenantId);
        if (t) {
          tenantName = t.name;
          tenantStatus = t.status;
          tenantPlan = t.plan || 'trial';
          businessType = t.businessType || 'GENERAL_STORE';
          planLimits = resolveEffectivePlanLimits(t.plan, t.planLimits, t.businessType || 'GENERAL_STORE');
          subscriptionExpiresAt = t.subscriptionExpiresAt;
        }
      } else {
        const t = await Tenant.findById(req.user.tenantId);
        if (t) {
          tenantName = t.name;
          tenantStatus = t.status;
          tenantPlan = t.plan || 'trial';
          businessType = t.businessType || 'GENERAL_STORE';
          planLimits = resolveEffectivePlanLimits(t.plan, t.planLimits, t.businessType || 'GENERAL_STORE');
          subscriptionExpiresAt = t.subscriptionExpiresAt;
        }
      }
    }

    const rawRole = (req.user.role || '').toUpperCase();
    const rawEmail = (req.user.email || '').toLowerCase().trim();

    const demoHeaderOrJwtType =
      DEMO_OVERRIDE_EMAILS.has(rawEmail)
        ? (req.demoBusinessType || req.headers?.['x-business-type'])
        : null;
    if (demoHeaderOrJwtType) {
      businessType = normalizeBusinessType(demoHeaderOrJwtType, businessType);
    }
    const isMasterSuperAdmin =
      isMasterSuperAdminEmail(rawEmail) &&
      rawRole === 'SUPER_ADMIN' &&
      !req.user.tenantId &&
      businessType !== 'RESTAURANT_CAFE' &&
      businessType !== 'PHARMACY' &&
      businessType !== 'WHOLESALE';

    const normalizedRole = isMasterSuperAdmin
      ? 'SUPER_ADMIN'
      : (rawRole === 'CASHIER' ? 'CASHIER' : 'STORE_OWNER');

    const daysRemaining = subscriptionExpiresAt
      ? Math.max(0, Math.ceil((new Date(subscriptionExpiresAt) - new Date()) / (1000 * 60 * 60 * 24)))
      : null;

    let storedEnabledModules;
    let storedEnabledFeatures;
    if (req.user.tenantId) {
      if (isMemoryMode()) {
        const memTenant = memoryStore.tenants.find((item) => item._id === req.user.tenantId);
        storedEnabledModules = memTenant?.enabledModules;
        storedEnabledFeatures = memTenant?.enabledFeatures;
      } else {
        const dbTenant = await Tenant.findById(req.user.tenantId).select('enabledModules enabledFeatures');
        storedEnabledModules = dbTenant?.enabledModules;
        storedEnabledFeatures = dbTenant?.enabledFeatures;
      }
    }

    const moduleCtx = resolveTenantModuleContext({
      businessType,
      planLimits,
      status: tenantStatus,
      plan: tenantPlan,
      enabledModules: storedEnabledModules,
      enabledFeatures: storedEnabledFeatures,
    });

    res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: normalizedRole,
        tenantId: req.user.tenantId || null,
        tenantName,
        storeName: tenantName,
        tenantStatus,
        tenantPlan,
        businessType: moduleCtx.activeBusinessType,
        enabledModules: moduleCtx.enabledModules,
        enabledFeatures: moduleCtx.enabledFeatures,
        moduleLabel: moduleCtx.moduleLabel,
        planLimits,
        subscriptionExpiresAt,
        daysRemaining,
        status: req.user.status,
        phone: req.user.phone,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Public self-service sign up for new store with instant 14-day trial
// @route   POST /api/auth/register-trial
// @access  Public
const registerStoreAndTrial = async (req, res, next) => {
  try {
    const shopName = req.body.shopName || req.body.storeName;
    const { ownerName, email, phone, city = 'Islamabad', password, businessType = 'GENERAL_STORE' } = req.body;

    if (!shopName || !ownerName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide shop name, owner name, email, and password.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPhone = (phone || '').trim();
    const cleanShopName = shopName.trim();

    const platformSettings = await loadPlatformSettings();
    if (platformSettings.allowPublicSignup === false) {
      return res.status(403).json({
        success: false,
        code: 'SIGNUP_DISABLED',
        message: 'Public store registration is currently disabled by Super Admin. Contact Super Admin for onboarding.',
      });
    }

    const allowedEmails = parseAllowlistEntries(platformSettings.allowedLoginEmails);
    const allowedDomains = parseAllowlistEntries(platformSettings.allowedLoginDomains);
    const emailDomain = cleanEmail.includes('@') ? cleanEmail.split('@')[1] : '';
    const isAllowlisted =
      isMasterSuperAdminEmail(cleanEmail) ||
      allowedEmails.includes(cleanEmail) ||
      Boolean(emailDomain && allowedDomains.includes(emailDomain));

    if (platformSettings.enforceEmailAllowlist && !isAllowlisted) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'This email/domain is not authorized for sign-in. Contact Super Admin for access.',
      });
    }

    const requiresApproval = Boolean(platformSettings.restrictLoginToApproved && !isAllowlisted);
    const initialTenantStatus = requiresApproval ? 'pending' : 'trial';
    const initialUserStatus = requiresApproval ? 'pending' : 'active';
    const initialApprovedFlag = !requiresApproval;
    const normalizedBusinessType = ['FOOTWEAR', 'GARMENTS', 'GENERAL_STORE', 'PERFUME', 'COSMETICS', 'RESTAURANT_CAFE', 'PHARMACY', 'WHOLESALE'].includes(businessType)
      ? businessType
      : ['RESTAURANT', 'CAFE', 'FOOD'].includes(businessType)
      ? 'RESTAURANT_CAFE'
      : ['PHARMACY', 'MEDICAL', 'MEDICINE', 'CHEMIST'].includes(businessType)
      ? 'PHARMACY'
      : ['WHOLESALE', 'DISTRIBUTION', 'FMCG', 'BULK', 'B2B'].includes(businessType)
      ? 'WHOLESALE'
      : 'GENERAL_STORE';

    const slugBase = cleanShopName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${slugBase || 'store'}-${Date.now().toString().slice(-4)}`;

    const trialExpiry = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14-day trial window

    if (isMemoryMode()) {
      const emailExists = memoryStore.users.some((u) => u.email === cleanEmail);
      if (emailExists) {
        return res.status(400).json({
          success: false,
          message: 'An account with this email address already exists. Please log in.',
        });
      }

      const tenantId = `tenant_${Date.now()}`;
      const newTenant = {
        _id: tenantId,
        name: cleanShopName,
        slug,
        ownerName: ownerName.trim(),
        ownerEmail: cleanEmail,
        phone: cleanPhone,
        city: city.trim(),
        status: initialTenantStatus,
        isApproved: initialApprovedFlag,
        accessAllowed: initialApprovedFlag,
        plan: 'trial',
        businessType: normalizedBusinessType,
        enabledModules: [normalizedBusinessType],
        enabledFeatures: resolveTenantModuleContext({
          businessType: normalizedBusinessType,
          status: initialTenantStatus,
          plan: 'trial',
        }).enabledFeatures,
        subscriptionExpiresAt: trialExpiry,
        maxUsers: 5,
        maxProducts: 1000,
        settings: {
          currency: 'PKR',
          currencySymbol: 'Rs.',
          taxRate: 0,
          receiptHeader: cleanShopName,
          receiptFooter: 'Thank you for shopping with us!',
          address: `${city.trim()}, Pakistan`,
          phone: cleanPhone,
        },
        createdAt: new Date(),
      };
      memoryStore.tenants.unshift(newTenant);

      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = {
        _id: `usr_${Date.now()}`,
        name: ownerName.trim(),
        email: cleanEmail,
        password: hashedPassword,
        tenantId,
        role: 'STORE_OWNER',
        phone: cleanPhone,
        status: initialUserStatus,
        isActive: initialApprovedFlag,
        isApproved: initialApprovedFlag,
        accessAllowed: initialApprovedFlag,
        createdAt: new Date(),
        matchPassword: async function (p) {
          return bcrypt.compare(p, this.password);
        },
      };
      memoryStore.users.push(newUser);

      // Pre-seed starter retail products for this tenant tailored to businessType
      const starterProducts = getDummyProducts(tenantId, normalizedBusinessType);
      starterProducts.forEach((p) => {
        memoryStore.products.push(p);
      });

      if (requiresApproval) {
        return res.status(201).json({
          success: true,
          pendingApproval: true,
          message: 'Your store registration has been submitted and is awaiting Super Admin approval before sign-in.',
          tenant: {
            _id: newTenant._id,
            name: newTenant.name,
            status: newTenant.status,
            businessType: newTenant.businessType,
            isApproved: newTenant.isApproved,
          },
        });
      }

      return sendTokenResponse(newUser, 201, res, { tenant: newTenant }, req);
    }

    // MONGODB PATH
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists. Please log in.',
      });
    }

    const tenant = await Tenant.create({
      name: cleanShopName,
      slug,
      ownerName: ownerName.trim(),
      ownerEmail: cleanEmail,
      phone: cleanPhone,
      city: city.trim(),
      status: initialTenantStatus,
      isApproved: initialApprovedFlag,
      accessAllowed: initialApprovedFlag,
      plan: 'trial',
      businessType: normalizedBusinessType,
      enabledModules: [normalizedBusinessType],
      enabledFeatures: resolveTenantModuleContext({
        businessType: normalizedBusinessType,
        status: initialTenantStatus,
        plan: 'trial',
      }).enabledFeatures,
      subscriptionExpiresAt: trialExpiry,
      settings: {
        currency: 'PKR',
        currencySymbol: 'Rs.',
        taxRate: 0,
        receiptHeader: cleanShopName,
        receiptFooter: 'Thank you for shopping with us!',
        address: `${city.trim()}, Pakistan`,
        phone: cleanPhone,
      },
    });

    const user = await User.create({
      name: ownerName.trim(),
      email: cleanEmail,
      password,
      tenantId: tenant._id,
      role: 'STORE_OWNER',
      phone: cleanPhone,
      status: initialUserStatus,
      isActive: initialApprovedFlag,
      isApproved: initialApprovedFlag,
      accessAllowed: initialApprovedFlag,
    });

    // Seed starter retail products safely tailored to businessType
    try {
      const Product = require('../models/Product');
      const starterProducts = getDummyProducts(tenant._id, normalizedBusinessType).map((p) => {
        const { _id, ...rest } = p;
        return rest;
      });
      await Product.insertMany(starterProducts);
    } catch (seedErr) {
      console.warn('Initial product seeding warning (ignored):', seedErr.message);
    }

    if (requiresApproval) {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: 'Your store registration has been submitted and is awaiting Super Admin approval before sign-in.',
        tenant: {
          _id: tenant._id,
          name: tenant.name,
          status: tenant.status,
          businessType: tenant.businessType,
          isApproved: tenant.isApproved,
        },
      });
    }

    await sendTokenResponse(user, 201, res, { tenant }, req);
  } catch (error) {
    next(error);
  }
};

// @desc    Super Admin impersonates a retail store for technical support
// @route   POST /api/auth/impersonate/:tenantId
// @access  Private (Super Admin Only)
const impersonateTenant = async (req, res, next) => {
  try {
    const { tenantId } = req.params;

    if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, message: 'Only Super Admin can impersonate store accounts.' });
    }

    let tenant;
    let storeAdminUser;

    if (isMemoryMode()) {
      tenant = memoryStore.tenants.find((t) => t._id === tenantId);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found.' });
      }
      storeAdminUser = memoryStore.users.find(
        (u) => u.tenantId === tenantId && (u.role === 'STORE_OWNER' || u.role === 'STORE_ADMIN' || u.role === 'ADMIN')
      );
      if (!storeAdminUser) {
        storeAdminUser = {
          _id: `usr_impersonated_${Date.now()}`,
          name: `${tenant.name} Owner (Impersonated)`,
          email: tenant.ownerEmail,
          tenantId: tenant._id,
          role: 'STORE_OWNER',
          status: 'active',
          isActive: true,
        };
      }
    } else {
      tenant = await Tenant.findById(tenantId);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found.' });
      }
      storeAdminUser = await User.findOne({ tenantId, role: { $in: ['STORE_OWNER', 'STORE_ADMIN', 'ADMIN'] } });
      if (!storeAdminUser) {
        storeAdminUser = await User.findOne({ tenantId });
      }
      if (!storeAdminUser && tenant.ownerEmail) {
        storeAdminUser = await User.findOne({ email: String(tenant.ownerEmail).toLowerCase().trim() });
      }
      if (!storeAdminUser) {
        const fallbackEmail = (
          tenant.ownerEmail || `${tenant.slug || tenant._id}@store.naveedpos.com`
        ).toLowerCase().trim();
        storeAdminUser = await User.create({
          name: tenant.ownerName || `${tenant.name} Owner`,
          email: fallbackEmail,
          password: `${Math.random().toString(36).slice(-10)}Aa1!`,
          role: 'STORE_OWNER',
          tenantId: tenant._id,
          businessType: 'GENERAL_STORE',
          status: 'active',
          isActive: true,
          isApproved: true,
          accessAllowed: true,
        });
      }
    }

    const resolvedLimits = resolveEffectivePlanLimits(
      tenant.plan,
      tenant.planLimits,
      'GENERAL_STORE'
    );
    const token = generateToken(storeAdminUser);

    res.status(200).json({
      success: true,
      message: `Impersonating ${tenant.name}`,
      token,
      user: {
        id: storeAdminUser._id,
        _id: storeAdminUser._id,
        name: storeAdminUser.name,
        email: storeAdminUser.email,
        role: storeAdminUser.role,
        tenantId: tenant._id,
        tenantName: tenant.name,
        storeName: tenant.name,
        tenantPlan: tenant.plan || 'trial',
        tenantStatus: tenant.status || 'active',
        businessType: 'SUPERMARKET',
        planLimits: resolvedLimits,
        subscriptionExpiresAt: tenant.subscriptionExpiresAt,
        isImpersonated: true,
        impersonatedBy: req.user.name,
      },
      tenant: {
        _id: tenant._id,
        name: tenant.name,
        slug: tenant.slug,
        plan: tenant.plan || 'trial',
        status: tenant.status || 'active',
        businessType: 'SUPERMARKET',
        planLimits: resolvedLimits,
        subscriptionExpiresAt: tenant.subscriptionExpiresAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Switch or update active business module (FOOTWEAR, GARMENTS, GENERAL_STORE, PERFUME)
// @route   PUT /api/auth/business-type
// @access  Private (Store Owner)
const updateBusinessType = async (req, res, next) => {
  try {
    const { businessType } = req.body;
    const allowed = ['FOOTWEAR', 'GARMENTS', 'GENERAL_STORE', 'PERFUME', 'COSMETICS', 'RESTAURANT_CAFE', 'PHARMACY', 'WHOLESALE'];
    if (!allowed.includes(businessType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid business module. Must be FOOTWEAR, GARMENTS, GENERAL_STORE, PERFUME, COSMETICS, RESTAURANT_CAFE, PHARMACY, or WHOLESALE.',
      });
    }

    const tenantId = req.user.tenantId;
    if (!tenantId) {
      return res.status(400).json({ success: false, message: 'No tenant found for this user.' });
    }

    if (isMemoryMode()) {
      const t = memoryStore.tenants.find((item) => item._id === tenantId);
      if (t) {
        t.businessType = businessType;
      }
    } else {
      await Tenant.findByIdAndUpdate(tenantId, { businessType });
    }

    res.status(200).json({
      success: true,
      businessType,
      message: `Store successfully switched to ${businessType} module.`,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update / Change current authenticated user's password
// @route   PUT /api/auth/update-password
// @access  Private
const updatePassword = async (req, res, next) => {
  try {
    const { newPassword, password } = req.body;
    const targetPassword = (newPassword || password || '').trim();

    if (!targetPassword || targetPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters in length.',
      });
    }

    const userId = req.user._id || req.user.id;
    const isMemory = global.useMemoryStore || !mongoose.connection?.readyState;

    if (isMemory) {
      const user = (memoryStore.users || []).find(
        (u) => (u._id && u._id.toString() === userId.toString()) || (u.id && u.id.toString() === userId.toString())
      );
      if (!user) {
        return res.status(404).json({ success: false, message: 'User account not found' });
      }

      const hashedPassword = await bcrypt.hash(targetPassword, 10);
      user.password = hashedPassword;
      user.matchPassword = async function (entered) {
        return bcrypt.compare(entered, this.password);
      };

      return res.status(200).json({
        success: true,
        message: 'Password updated successfully.',
        user: {
          id: user._id || user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }

    const user = await User.findById(userId).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found' });
    }

    user.password = targetPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (typeof next === 'function') {
      next(error);
    } else {
      res.status(500).json({ success: false, message: error.message });
    }
  }
};

// @desc    Verify 6-digit OTP for Super Admin login
// @route   POST /api/auth/verify-otp
// @access  Public
const verifyOtp = async (req, res, next) => {
  try {
    const { email, otp, otpToken } = req.body;
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and 6-digit verification code.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    if (otpToken) {
      try {
        const decodedOtp = jwt.verify(
          otpToken,
          process.env.JWT_SECRET || 'naveedpos_super_secret_jwt_key_2026_production'
        );
        if (
          decodedOtp.purpose !== 'SUPERADMIN_OTP' ||
          String(decodedOtp.email || '').toLowerCase().trim() !== cleanEmail
        ) {
          return res.status(401).json({
            success: false,
            code: 'INVALID_OTP_SESSION',
            message: 'OTP session mismatch. Please sign in again.',
          });
        }
      } catch (tokenErr) {
        return res.status(401).json({
          success: false,
          code: 'EXPIRED',
          message:
            tokenErr.name === 'TokenExpiredError'
              ? 'Verification session expired. Please request a new code or sign in again.'
              : 'Invalid verification session. Please sign in again.',
        });
      }
    }

    // Verify hashed OTP code from MongoDB (or in-memory store fallback)
    const verification = await otpStore.verifyAsync(cleanEmail, cleanOtp, 'SUPERADMIN_OTP');
    if (!verification.valid) {
      return res.status(400).json({
        success: false,
        code: verification.error,
        message: verification.message,
      });
    }

    // Lookup Super Admin account
    let user;
    if (isMemoryMode()) {
      user = memoryStore.users.find(
        (u) =>
          u.email &&
          (u.email.toLowerCase() === cleanEmail ||
            (u.role === 'SUPER_ADMIN' && isMasterSuperAdminEmail(cleanEmail)))
      );
      if (!user) {
        user = memoryStore.users.find((u) => u.role === 'SUPER_ADMIN');
      }
    } else {
      user = await User.findOne({
        $or: [
          { email: cleanEmail },
          { role: 'SUPER_ADMIN' },
        ],
      });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Super Admin master account not found.',
      });
    }

    // Verify role is SUPER_ADMIN and email is authorized Master Admin
    const userRole = (user.role || '').toUpperCase();
    const userEmail = String(user.email || '').toLowerCase().trim();
    if (userRole !== 'SUPER_ADMIN' || !isMasterSuperAdminEmail(userEmail) || user.tenantId) {
      return res.status(403).json({
        success: false,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'Forbidden: Account does not have Super Admin platform permissions.',
      });
    }
    if (user.status === 'inactive' || user.status === 'suspended' || user.isActive === false) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_DEACTIVATED',
        message: 'Master account is deactivated.',
      });
    }

    await sendTokenResponse(user, 200, res, {
      message: 'Super Admin master authentication & OTP verified successfully.',
    }, req);
  } catch (error) {
    if (typeof next === 'function') {
      next(error);
    } else {
      res.status(500).json({ success: false, message: error.message });
    }
  }
};

// @desc    Resend 6-digit OTP for Super Admin login
// @route   POST /api/auth/resend-otp
// @access  Public
const resendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide the account email address.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();

    // Only allow for Super Admin accounts
    if (!isMasterSuperAdminEmail(cleanEmail)) {
      return res.status(403).json({
        success: false,
        message: 'OTP resend is restricted to platform master administrator accounts.',
      });
    }

    const cooldown = await otpStore.checkResendCooldownAsync(cleanEmail, 'SUPERADMIN_OTP');
    if (!cooldown.allowed) {
      return res.status(429).json({
        success: false,
        code: 'RESEND_COOLDOWN',
        retryAfterSeconds: cooldown.retryAfterSeconds,
        message: `Please wait ${cooldown.retryAfterSeconds} seconds before requesting a new verification code.`,
      });
    }

    const { code } = await otpStore.createAsync(cleanEmail, {
      userRole: 'SUPER_ADMIN',
      purpose: 'SUPERADMIN_OTP',
    });
    const emailResult = await sendOtpEmail({
      to: cleanEmail,
      otp: code,
      userName: 'Naveed Khan',
    });

    if (emailResult && emailResult.success === false) {
      return res.status(500).json({
        success: false,
        code: 'EMAIL_DELIVERY_FAILED',
        message:
          emailResult.message ||
          'Failed to resend verification email. Verify EMAIL_USER and EMAIL_PASS configuration.',
      });
    }

    const freshOtpToken = jwt.sign(
      { email: cleanEmail, purpose: 'SUPERADMIN_OTP' },
      process.env.JWT_SECRET || 'naveedpos_super_secret_jwt_key_2026_production',
      { expiresIn: '10m' }
    );

    const payload = {
      success: true,
      message: `A fresh 6-digit verification code has been sent to ${cleanEmail}.`,
      otpToken: freshOtpToken,
    };
    if (process.env.NODE_ENV !== 'production') {
      payload.devOtp = code;
    }

    return res.status(200).json(payload);
  } catch (error) {
    if (typeof next === 'function') {
      next(error);
    } else {
      res.status(500).json({ success: false, message: error.message });
    }
  }
};

const logout = async (req, res) => {
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
  res.status(200).json({
    success: true,
    message: 'User successfully logged out',
  });
};

module.exports = {
  login,
  verifyOtp,
  resendOtp,
  register,
  registerStoreAndTrial,
  impersonateTenant,
  identifyStore,
  getMe,
  updateBusinessType,
  updatePassword,
  logout,
};
