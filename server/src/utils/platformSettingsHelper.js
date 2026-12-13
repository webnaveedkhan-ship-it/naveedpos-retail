const mongoose = require('mongoose');
const PlatformSetting = require('../models/PlatformSetting');
const memoryStore = require('../config/memoryStore');

const isMemoryMode = () =>
  Boolean(global.useMemoryStore || !mongoose.connection || mongoose.connection.readyState !== 1);

const DEFAULT_PLATFORM_SETTINGS = {
  jazzCashName: 'JazzCash Wallet',
  jazzCashNumber: '0300-1234567',
  jazzCashTitle: 'Naveed Khan',
  jazzCashIban: '',
  easyPaisaName: 'EasyPaisa Wallet',
  easyPaisaNumber: '0345-7654321',
  easyPaisaTitle: 'Naveed Khan',
  easyPaisaIban: '',
  bankName: 'Meezan Bank Limited',
  bankAccountTitle: 'Naveed Khan',
  bankAccountNumber: '02010108976543',
  bankIban: 'PK64MEZN0002010108976543',
  additionalAccounts: [],
  defaultTrialDays: '14',
  supportPhone: '+92 300 0000000',
  supportEmail: 'support@naveedpos.com',
  allowPublicSignup: true,
  restrictLoginToApproved: false,
  enforceEmailAllowlist: false,
  allowedLoginEmails: '',
  allowedLoginDomains: '',
  allowDemoAccounts: true,
};

const BOOLEAN_SETTING_KEYS = new Set([
  'allowPublicSignup',
  'restrictLoginToApproved',
  'enforceEmailAllowlist',
  'allowDemoAccounts',
]);

/**
 * Normalizes platform settings without overriding saved values (including empty strings)
 * with hardcoded defaults.
 */
const normalizePlatformSettings = (raw = {}) => {
  const source = raw && typeof raw.toObject === 'function' ? raw.toObject() : raw || {};
  const result = {};

  Object.keys(DEFAULT_PLATFORM_SETTINGS).forEach((key) => {
    if (key === 'additionalAccounts') {
      result.additionalAccounts = Array.isArray(source.additionalAccounts)
        ? source.additionalAccounts.map((acc, idx) => ({
            id: String(acc?.id || `acc_${idx + 1}`),
            label: String(acc?.label ?? ''),
            channelType: String(acc?.channelType || 'OTHER'),
            title: String(acc?.title ?? ''),
            accountNumber: String(acc?.accountNumber ?? ''),
            iban: String(acc?.iban ?? ''),
            note: String(acc?.note ?? ''),
          }))
        : [];
    } else if (BOOLEAN_SETTING_KEYS.has(key)) {
      result[key] =
        source[key] !== undefined ? Boolean(source[key]) : DEFAULT_PLATFORM_SETTINGS[key];
    } else {
      result[key] =
        source[key] !== undefined && source[key] !== null
          ? String(source[key])
          : DEFAULT_PLATFORM_SETTINGS[key];
    }
  });

  if (source.updatedAt) result.updatedAt = source.updatedAt;
  return result;
};

const getMasterSuperAdminEmails = () => {
  const envEmail = (process.env.ADMIN_EMAIL || 'web.naveedkhan@gmail.com').toLowerCase().trim();
  return new Set(
    [
      'web.naveedkhan@gmail.com',
      'web.naveedkha@gmail.com',
      envEmail,
      'naveed@naveedpos.com',
    ].filter(Boolean)
  );
};

const isMasterSuperAdminEmail = (email) => {
  const clean = String(email || '').toLowerCase().trim();
  return Boolean(clean && getMasterSuperAdminEmails().has(clean));
};

const parseAllowlistEntries = (rawStr = '') => {
  return Array.from(
    new Set(
      String(rawStr || '')
        .split(/[\s,;]+/)
        .map((item) => item.trim().toLowerCase().replace(/^@+/, ''))
        .filter(Boolean)
    )
  );
};

const DEMO_ACCOUNT_EMAILS = new Set([
  'admin@naveedpos.com',
  'store@naveedpos.com',
  'khan@naveedpos.com',
  'metro@naveedpos.com',
  'trial@naveedpos.com',
  'cafe@naveedpos.com',
  'pharmacy@naveedpos.com',
  'cosmetics@naveedpos.com',
  'wholesale@naveedpos.com',
  'cashier@naveedpos.com',
]);

/**
 * Evaluates whether an existing user & optional tenant is authorized to sign in
 * under active Platform Settings and Super Admin approval controls.
 */
const evaluateLoginAuthorization = ({ user, tenant = null, settings = null }) => {
  const normalized = normalizePlatformSettings(settings || DEFAULT_PLATFORM_SETTINGS);
  if (!user) {
    return {
      allowed: false,
      statusCode: 401,
      code: 'UNAUTHORIZED_ACCESS',
      message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
    };
  }

  const userEmail = String(user.email || '').toLowerCase().trim();
  const userRole = String(user.role || '').toUpperCase().trim();
  const isMaster = isMasterSuperAdminEmail(userEmail) && userRole === 'SUPER_ADMIN' && !user.tenantId;

  if (isMaster) {
    if (user.isActive === false || user.status === 'inactive' || user.status === 'suspended') {
      return {
        allowed: false,
        statusCode: 403,
        code: 'ACCOUNT_DEACTIVATED',
        message: 'Master account is deactivated.',
      };
    }
    return { allowed: true, isMaster: true };
  }

  if (
    user.isActive === false ||
    user.status === 'inactive' ||
    user.status === 'suspended' ||
    user.status === 'pending' ||
    user.isApproved === false ||
    user.accessAllowed === false
  ) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'UNAUTHORIZED_ACCESS',
      message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
    };
  }

  if (normalized.allowDemoAccounts === false && DEMO_ACCOUNT_EMAILS.has(userEmail)) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'DEMO_DISABLED',
      message: 'Demo accounts are disabled by Super Admin. Please sign in with an approved store email.',
    };
  }

  if (tenant) {
    if (tenant.status === 'suspended') {
      return {
        allowed: false,
        statusCode: 403,
        code: 'SUBSCRIPTION_LOCKED',
        message: 'Access Suspended: This retail store has been suspended by the platform administrator (Naveed).',
      };
    }
    if (tenant.status === 'pending' || tenant.isApproved === false || tenant.accessAllowed === false) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
      };
    }
    if (
      tenant.status === 'expired' ||
      (tenant.subscriptionExpiresAt &&
        new Date(tenant.subscriptionExpiresAt) < new Date() &&
        tenant.status !== 'trial')
    ) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'SUBSCRIPTION_LOCKED',
        message: 'Your subscription or trial has expired. Contact NaveedPOS to reactivate.',
      };
    }
  }

  const allowedEmails = parseAllowlistEntries(normalized.allowedLoginEmails);
  const allowedDomains = parseAllowlistEntries(normalized.allowedLoginDomains);
  const emailDomain = userEmail.includes('@') ? userEmail.split('@')[1] : '';
  const matchesEmail = allowedEmails.includes(userEmail);
  const matchesDomain = Boolean(emailDomain && allowedDomains.includes(emailDomain));

  if (normalized.enforceEmailAllowlist) {
    if (!matchesEmail && !matchesDomain) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
      };
    }
  }

  if (normalized.restrictLoginToApproved) {
    const explicitlyApproved =
      user.isApproved === true &&
      user.accessAllowed === true &&
      (!tenant || (tenant.isApproved === true && tenant.accessAllowed === true));
    if (!explicitlyApproved && !matchesEmail && !matchesDomain) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'UNAUTHORIZED_ACCESS',
        message: 'This email/account is not authorized for sign-in. Contact Super Admin for access.',
      };
    }
  }

  return { allowed: true, isMaster: false };
};

/**
 * Extracts only the official payment account fields needed by store billing pages.
 */
const extractPaymentAccounts = (settings = {}) => {
  const normalized = normalizePlatformSettings(settings);
  return {
    jazzCashName: normalized.jazzCashName,
    jazzCashNumber: normalized.jazzCashNumber,
    jazzCashTitle: normalized.jazzCashTitle,
    jazzCashIban: normalized.jazzCashIban,
    easyPaisaName: normalized.easyPaisaName,
    easyPaisaNumber: normalized.easyPaisaNumber,
    easyPaisaTitle: normalized.easyPaisaTitle,
    easyPaisaIban: normalized.easyPaisaIban,
    bankName: normalized.bankName,
    bankAccountTitle: normalized.bankAccountTitle,
    bankAccountNumber: normalized.bankAccountNumber,
    bankIban: normalized.bankIban,
    additionalAccounts: normalized.additionalAccounts,
    supportPhone: normalized.supportPhone,
    supportEmail: normalized.supportEmail,
  };
};

const loadPlatformSettings = async () => {
  if (isMemoryMode()) {
    return normalizePlatformSettings(memoryStore.platformSettings || DEFAULT_PLATFORM_SETTINGS);
  }
  const doc = await PlatformSetting.findOne({ key: 'default' });
  if (!doc) {
    return normalizePlatformSettings(DEFAULT_PLATFORM_SETTINGS);
  }
  return normalizePlatformSettings(doc);
};

module.exports = {
  DEFAULT_PLATFORM_SETTINGS,
  DEMO_ACCOUNT_EMAILS,
  normalizePlatformSettings,
  extractPaymentAccounts,
  loadPlatformSettings,
  isMasterSuperAdminEmail,
  parseAllowlistEntries,
  evaluateLoginAuthorization,
};
