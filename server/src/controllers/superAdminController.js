const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const CustomerKhata = require('../models/CustomerKhata');
const SubscriptionPayment = require('../models/SubscriptionPayment');
const Broadcast = require('../models/Broadcast');
const AuditLog = require('../models/AuditLog');
const Expense = require('../models/Expense');
const Purchase = require('../models/Purchase');
const CashDrawerReconciliation = require('../models/CashDrawerReconciliation');
const PlatformSetting = require('../models/PlatformSetting');
const memoryStore = require('../config/memoryStore');
const { SUBSCRIPTION_PLANS, getPlanLimits, resolveEffectivePlanLimits } = require('../config/plans');
const {
  normalizePlatformSettings,
  loadPlatformSettings,
  parseAllowlistEntries,
} = require('../utils/platformSettingsHelper');

const isMemoryMode = () => Boolean(global.useMemoryStore || !mongoose.connection || mongoose.connection.readyState !== 1);

// Ultra-fast short-TTL response cache (20s) invalidated automatically on every tenant/payment/plan write
const SA_CACHE_TTL_MS = 20000;
const getSaCacheStore = () => {
  if (!global.__naveedposSuperAdminCache) {
    global.__naveedposSuperAdminCache = {
      metrics: new Map(),
      tenants: new Map(),
    };
  }
  return global.__naveedposSuperAdminCache;
};
const invalidateSuperAdminCache = () => {
  const store = getSaCacheStore();
  store.metrics.clear();
  store.tenants.clear();
};
global.invalidateSuperAdminCache = invalidateSuperAdminCache;

const DEFAULT_SUPERMART_FEATURES = {
  looseKgBilling: true,
  batchExpiryAlerts: true,
  urduThermalReceipts: true,
  barcodeStickerPrinting: true,
  smartKhata: true,
};

const normalizeSupermartFeatures = (raw = {}, limits = {}) => ({
  looseKgBilling:
    raw?.looseKgBilling !== undefined
      ? Boolean(raw.looseKgBilling)
      : limits?.allowFractionalUnits !== false,
  batchExpiryAlerts:
    raw?.batchExpiryAlerts !== undefined ? Boolean(raw.batchExpiryAlerts) : true,
  urduThermalReceipts:
    raw?.urduThermalReceipts !== undefined ? Boolean(raw.urduThermalReceipts) : true,
  barcodeStickerPrinting:
    raw?.barcodeStickerPrinting !== undefined
      ? Boolean(raw.barcodeStickerPrinting)
      : limits?.allowBarcodeGen !== false,
  smartKhata:
    raw?.smartKhata !== undefined ? Boolean(raw.smartKhata) : true,
});

const DEFAULT_STARTER_CATALOG = [
  {
    id: 'cat_oil_5l',
    title: 'Dalda Cooking Oil 5 Liter Tin',
    barcode: '8961001001015',
    category: 'Grocery & Staples',
    unit: 'Piece',
    costPrice: 2380,
    sellingPrice: 2620,
    stockQuantity: 45,
    expiryDays: 240,
  },
  {
    id: 'cat_tapal_900g',
    title: 'Tapal Danedar Tea 900g Pouch',
    barcode: '8961002002028',
    category: 'Grocery & Staples',
    unit: 'Pack',
    costPrice: 1320,
    sellingPrice: 1490,
    stockQuantity: 60,
    expiryDays: 365,
  },
  {
    id: 'cat_sugar_kg',
    title: 'White Refined Sugar (Loose Scale)',
    barcode: '8961003003018',
    category: 'Grocery & Staples',
    unit: 'Kg',
    costPrice: 138,
    sellingPrice: 155,
    stockQuantity: 250,
    expiryDays: 365,
  },
  {
    id: 'cat_rice_5kg',
    title: 'Guard Super Basmati Rice 5 Kg Bag',
    barcode: '8961004004015',
    category: 'Grocery & Staples',
    unit: 'Pack',
    costPrice: 1620,
    sellingPrice: 1850,
    stockQuantity: 40,
    expiryDays: 300,
  },
  {
    id: 'cat_shan_masala',
    title: 'Shan Bombay Biryani Masala 50g',
    barcode: '8961005005012',
    category: 'Spices & Condiments',
    unit: 'Pack',
    costPrice: 110,
    sellingPrice: 130,
    stockQuantity: 120,
    expiryDays: 320,
  },
  {
    id: 'cat_milk_1l',
    title: 'Olpers Full Cream Milk 1 Liter Pack',
    barcode: '8961006006019',
    category: 'Dairy & Bakery',
    unit: 'Liter',
    costPrice: 270,
    sellingPrice: 295,
    stockQuantity: 96,
    expiryDays: 90,
  },
  {
    id: 'cat_surf_1kg',
    title: 'Surf Excel Washing Powder 1 Kg',
    barcode: '8961007007016',
    category: 'Household & Detergents',
    unit: 'Pack',
    costPrice: 540,
    sellingPrice: 620,
    stockQuantity: 55,
    expiryDays: 365,
  },
  {
    id: 'cat_pepsi_15l',
    title: 'Pepsi Cola 1.5 Liter Bottle',
    barcode: '8961008008013',
    category: 'Beverages & Juices',
    unit: 'Piece',
    costPrice: 175,
    sellingPrice: 200,
    stockQuantity: 144,
    expiryDays: 180,
  },
  {
    id: 'cat_bread_lg',
    title: 'Dawn Milky Bread Large',
    barcode: '8961009009010',
    category: 'Dairy & Bakery',
    unit: 'Piece',
    costPrice: 185,
    sellingPrice: 215,
    stockQuantity: 28,
    expiryDays: 5,
  },
  {
    id: 'cat_lux_3pk',
    title: 'Lux Soft Glow Soap 3-Pack Bundle',
    barcode: '8961010010016',
    category: 'Household & Detergents',
    unit: 'Pack',
    costPrice: 345,
    sellingPrice: 390,
    stockQuantity: 72,
    expiryDays: 365,
  },
];

const sanitizeStarterItem = (raw = {}, idx = 0) => ({
  id: String(raw.id || raw._id || `cat_${Date.now()}_${idx}`),
  title: String(raw.title || raw.name || 'Supermart Item').trim(),
  barcode: String(raw.barcode || raw.sku || `89610${String(100000 + idx)}`).trim(),
  category: String(raw.category || 'Grocery & Staples').trim(),
  unit: String(raw.unit || 'Piece').trim(),
  costPrice: Math.max(0, Number(raw.costPrice || 0)),
  sellingPrice: Math.max(0, Number(raw.sellingPrice || raw.price || 0)),
  stockQuantity: Math.max(0, Number(raw.stockQuantity || 25)),
  expiryDays: Math.max(0, Number(raw.expiryDays || 180)),
});

const getStarterCatalogList = async () => {
  if (isMemoryMode()) {
    if (!Array.isArray(memoryStore.starterCatalog)) {
      memoryStore.starterCatalog = DEFAULT_STARTER_CATALOG.map((item, i) => sanitizeStarterItem(item, i));
    }
    return memoryStore.starterCatalog;
  }
  const doc = await PlatformSetting.findOne({ key: 'default' }).select('starterCatalog').lean();
  if (doc && Array.isArray(doc.starterCatalog)) {
    return doc.starterCatalog.map((item, i) => sanitizeStarterItem(item, i));
  }
  const seeded = DEFAULT_STARTER_CATALOG.map((item, i) => sanitizeStarterItem(item, i));
  await PlatformSetting.findOneAndUpdate(
    { key: 'default' },
    { $set: { starterCatalog: seeded } },
    { upsert: true }
  );
  return seeded;
};

const saveStarterCatalogList = async (items = []) => {
  const sanitized = items.map((item, i) => sanitizeStarterItem(item, i));
  if (isMemoryMode()) {
    memoryStore.starterCatalog = sanitized;
    return sanitized;
  }
  await PlatformSetting.findOneAndUpdate(
    { key: 'default' },
    { $set: { starterCatalog: sanitized } },
    { new: true, upsert: true }
  );
  return sanitized;
};

// Utility: Normalize phone number for 1-click WhatsApp wa.me link
const formatWhatsAppUrl = (phone) => {
  if (!phone) return null;
  let digits = phone.toString().replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = '92' + digits.substring(1);
  } else if (digits.length === 10 && digits.startsWith('3')) {
    digits = '92' + digits;
  } else if (digits.startsWith('0092')) {
    digits = digits.substring(2);
  }
  return digits ? `https://wa.me/${digits}` : null;
};

// =========================================================================
// AUDIT LOG HELPER (Immutable Master Audit Trail)
// =========================================================================
const recordAuditLog = async ({
  actorId,
  actorName = 'Naveed Khan (Platform Master)',
  actorEmail = 'web.naveedkhan@gmail.com',
  action,
  targetTenantId = null,
  targetTenantName = '',
  details = {},
  ipAddress = '',
  userAgent = '',
}) => {
  try {
    if (isMemoryMode()) {
      if (!memoryStore.auditLogs) memoryStore.auditLogs = [];
      const entry = {
        _id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        actorId: actorId ? String(actorId) : 'usr_super_1',
        actorName,
        actorEmail,
        action,
        targetTenantId: targetTenantId ? String(targetTenantId) : null,
        targetTenantName,
        details,
        ipAddress,
        userAgent,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      memoryStore.auditLogs.unshift(entry);
      if (memoryStore.auditLogs.length > 500) {
        memoryStore.auditLogs = memoryStore.auditLogs.slice(0, 500);
      }
      return entry;
    }

    const log = await AuditLog.create({
      actorId,
      actorName,
      actorEmail,
      action,
      targetTenantId,
      targetTenantName,
      details,
      ipAddress,
      userAgent,
    });
    return log;
  } catch (err) {
    console.error('Failed to record Super Admin audit log:', err.message);
  }
};

// Helper for date formatting in Pakistan timezone
const formatActivityTime = (date) => {
  const d = new Date(date);
  const now = new Date();

  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  const timeStr = d.toLocaleTimeString('en-PK', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  if (isToday) return `Today · ${timeStr}`;
  if (isYesterday) return `Yesterday · ${timeStr}`;
  return `${d.toLocaleDateString('en-PK', { month: 'short', day: 'numeric' })} · ${timeStr}`;
};

const getLiveSupermartPlanRates = () => {
  try {
    const { MODULE_PLANS } = require('../config/plans');
    const list = Array.isArray(MODULE_PLANS?.GENERAL_STORE) ? MODULE_PLANS.GENERAL_STORE : [];
    const std = list.find((p) => String(p.id || '').includes('pro') || String(p.id || '').includes('standard'));
    const ent = list.find((p) => String(p.id || '').includes('enterprise') || String(p.id || '').includes('mega'));
    return {
      standard: Number(std?.monthlyPrice ?? std?.price ?? 3200) || 3200,
      enterprise: Number(ent?.monthlyPrice ?? ent?.price ?? 5800) || 5800,
    };
  } catch {
    return { standard: 3200, enterprise: 5800 };
  }
};

const getBusinessTypeMeta = () => ({
  label: 'SUPERMART & CASH & CARRY',
  icon: '🛒',
  badgeBg: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20',
});

const getSuperAdminDateRange = (normalizedPeriod) => {
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);
  let periodLabel = 'This Month';
  let dateRangeFormatted = '';

  if (normalizedPeriod === 'today' || normalizedPeriod === 'daily') {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    periodLabel = 'Today';
    dateRangeFormatted = start.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
  } else if (normalizedPeriod === 'weekly' || normalizedPeriod === 'week' || normalizedPeriod === 'this_week') {
    const dayOfWeek = now.getDay();
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
    start.setDate(now.getDate() + diffToMonday);
    start.setHours(0, 0, 0, 0);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    periodLabel = 'This Week';
    dateRangeFormatted = `${start.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  } else if (normalizedPeriod === 'yearly' || normalizedPeriod === 'year' || normalizedPeriod === 'this_year') {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    periodLabel = 'This Year';
    dateRangeFormatted = String(now.getFullYear());
  } else {
    // monthly default
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    periodLabel = 'This Month';
    dateRangeFormatted = start.toLocaleDateString('en-PK', { month: 'long', year: 'numeric' });
  }

  return { start, end, periodLabel, dateRangeFormatted };
};

const buildStructuredRecentActivities = ({ tenants = [], payments = [], auditLogs = [], start, end }) => {
  const tenantMap = {};
  tenants.forEach((t) => {
    tenantMap[t._id] = t;
    if (t.id) tenantMap[t.id] = t;
  });

  const rawEvents = [];

  // 1. Process Audit Logs
  (auditLogs || []).forEach((log) => {
    const logDate = new Date(log.createdAt || log.timestamp || Date.now());
    if (logDate < start || logDate > end) return;

    const t = (log.targetTenantId && tenantMap[log.targetTenantId]) || {};
    const bType = log.details?.businessType || t.businessType || 'GENERAL_STORE';
    const meta = getBusinessTypeMeta(bType);
    const storeName = log.targetTenantName || t.name || t.storeName || 'SaaS Merchant Store';

    let eventType = 'Store Created';
    let planName = log.details?.planName || log.details?.plan || t.plan || 'Standard Plan';
    let amount = Number(log.details?.amount || 0);
    let status = log.details?.status || 'Approved';

    const act = (log.action || '').toUpperCase();
    if (act.includes('STORE_ACTIVATED') || act.includes('TENANT_CREATED')) {
      if ((planName || '').toLowerCase().includes('trial') || (log.details?.plan || '').toLowerCase() === 'trial') {
        eventType = 'New Trial';
        status = 'Trial';
        amount = 0;
      } else {
        eventType = 'Store Created';
        status = 'Approved';
        if (!amount) amount = 3500;
      }
    } else if (act.includes('PAYMENT_APPROVED')) {
      eventType = 'Payment Approved';
      status = 'Approved';
      if (!amount) amount = Number(log.details?.amount || 5500);
    } else if (act.includes('PLAN_LIMITS_UPDATED') || act.includes('PLAN_OVERRIDE') || act.includes('UPGRADE')) {
      eventType = 'Plan Upgraded';
      status = 'Approved';
      if (!amount) amount = 4500;
    } else if (act.includes('EXTEND')) {
      eventType = 'Subscription Extended';
      status = 'Approved';
      if (!amount) amount = 3000;
    } else {
      eventType = 'Store Action';
      status = 'Approved';
    }

    const eventId = log._id ? String(log._id) : `act_${logDate.getTime()}_${Math.random().toString(36).substr(2, 4)}`;
    rawEvents.push({
      _id: eventId,
      id: eventId,
      timestamp: logDate.toISOString(),
      date: logDate,
      formattedTime: formatActivityTime(logDate),
      storeId: log.targetTenantId || t._id,
      storeName,
      tenantName: storeName,
      businessType: bType,
      businessTypeLabel: meta.label,
      businessTypeBadge: meta.badgeBg,
      businessTypeBadgeBg: meta.badgeBg,
      businessTypeIcon: meta.icon,
      eventType,
      eventLabel: eventType,
      planName,
      plan: planName,
      amount,
      amountFormatted: amount > 0 ? `Rs. ${amount.toLocaleString('en-PK')}` : 'Trial (Rs. 0)',
      amountDisplay: amount > 0 ? `Rs. ${amount.toLocaleString('en-PK')}` : 'Trial (Rs. 0)',
      status,
      statusLabel: status,
      statusBadge:
        status === 'Approved'
          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
          : status === 'Trial'
          ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
          : 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      actorName: log.actorName || 'Naveed Khan (Platform Master)',
      notes: log.details?.tid ? `TID: ${log.details.tid}` : (log.details?.reason || ''),
    });
  });

  // 2. Process Subscription Payments
  (payments || []).forEach((p) => {
    const pDate = new Date(p.reviewedAt || p.createdAt || Date.now());
    if (pDate < start || pDate > end) return;

    const t = (p.tenantId && tenantMap[p.tenantId]) || {};
    const bType = t.businessType || 'GENERAL_STORE';
    const meta = getBusinessTypeMeta(bType);
    const storeName = p.storeName || p.tenantName || t.name || 'Merchant Store';

    const isApproved = (p.status || '').toLowerCase() === 'approved';
    const eventType = isApproved ? 'Payment Approved' : 'Payment Submitted';
    const status = isApproved ? 'Approved' : 'Pending';
    const amount = Number(p.amount || 0);
    const planName = p.planTier ? `${p.planTier.toUpperCase()} License` : 'Standard License';
    const payEventId = p._id ? `pay_${p._id}` : `act_${pDate.getTime()}_${Math.random().toString(36).substr(2, 4)}`;

    rawEvents.push({
      _id: payEventId,
      id: payEventId,
      timestamp: pDate.toISOString(),
      date: pDate,
      formattedTime: formatActivityTime(pDate),
      storeId: p.tenantId,
      storeName,
      tenantName: storeName,
      businessType: bType,
      businessTypeLabel: meta.label,
      businessTypeBadge: meta.badgeBg,
      businessTypeBadgeBg: meta.badgeBg,
      businessTypeIcon: meta.icon,
      eventType,
      eventLabel: eventType,
      planName,
      plan: planName,
      amount,
      amountFormatted: amount > 0 ? `Rs. ${amount.toLocaleString('en-PK')}` : 'Trial (Rs. 0)',
      amountDisplay: amount > 0 ? `Rs. ${amount.toLocaleString('en-PK')}` : 'Trial (Rs. 0)',
      status,
      statusLabel: status,
      statusBadge:
        status === 'Approved'
          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
          : status === 'Trial'
          ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
          : 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      actorName: p.reviewedByName || 'Store Merchant',
      notes: p.transactionId ? `TID: ${p.transactionId}` : `${p.paymentMethod || 'IBFT'} Verification`,
    });
  });

  // Deduplicate by storeName + eventType + date key
  const seen = new Set();
  const uniqueEvents = [];
  rawEvents.forEach((ev) => {
    const dayKey = ev.date.toISOString().slice(0, 10);
    const key = `${ev.storeName}_${ev.eventType}_${dayKey}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueEvents.push(ev);
    }
  });

  uniqueEvents.sort((a, b) => new Date(b.date) - new Date(a.date));
  return uniqueEvents;
};

const buildSuperAdminTimelineChart = (normalizedPeriod, start, end, mrr, orders = [], payments = [], tenants = []) => {
  const activeStores = tenants.filter((t) => t.status === 'active' && t.plan !== 'trial').length;
  const totalGmv = orders.reduce((s, o) => s + Number(o.grandTotal || o.total || 0), 0);
  const safeMrr = Math.max(0, Number(mrr || 0));

  if (normalizedPeriod === 'today' || normalizedPeriod === 'daily') {
    const slots = [
      { label: '9 AM', factor: 0.12 },
      { label: '12 PM', factor: 0.22 },
      { label: '3 PM', factor: 0.26 },
      { label: '6 PM', factor: 0.22 },
      { label: '9 PM', factor: 0.14 },
      { label: '11 PM', factor: 0.04 },
    ];
    const todayBaseRev = Math.round(safeMrr / 30);

    return slots.map((s) => ({
      timeLabel: s.label,
      label: s.label,
      mrr: Math.round(todayBaseRev * s.factor),
      revenue: Math.round(todayBaseRev * s.factor),
      gmv: Math.round(totalGmv * s.factor),
      stores: activeStores,
    }));
  } else if (normalizedPeriod === 'weekly' || normalizedPeriod === 'week' || normalizedPeriod === 'this_week') {
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const factors = [0.12, 0.14, 0.16, 0.15, 0.18, 0.15, 0.10];
    const weekBaseRev = Math.round((safeMrr * 7) / 30);

    return dayNames.map((d, i) => ({
      timeLabel: d,
      label: d,
      mrr: Math.round(weekBaseRev * factors[i]),
      revenue: Math.round(weekBaseRev * factors[i]),
      gmv: Math.round(totalGmv * factors[i]),
      stores: activeStores,
    }));
  } else if (normalizedPeriod === 'yearly' || normalizedPeriod === 'year' || normalizedPeriod === 'this_year') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const factors = [0.05, 0.06, 0.07, 0.08, 0.08, 0.09, 0.09, 0.10, 0.10, 0.12, 0.14, 0.02];
    const arr = safeMrr * 12;

    return months.map((m, i) => ({
      timeLabel: m,
      label: m,
      mrr: Math.round(arr * factors[i]),
      revenue: Math.round(arr * factors[i]),
      gmv: Math.round(totalGmv * factors[i]),
      stores: activeStores,
    }));
  } else {
    const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
    const factors = [0.22, 0.25, 0.27, 0.26];

    return weeks.map((w, i) => ({
      timeLabel: w,
      label: w,
      mrr: Math.round(safeMrr * factors[i]),
      revenue: Math.round(safeMrr * factors[i]),
      gmv: Math.round(totalGmv * factors[i]),
      stores: activeStores,
    }));
  }
};

// =========================================================================
// MODULE A: GLOBAL SAAS METRICS & FINANCIAL HEALTH
// =========================================================================
const getGlobalMetrics = async (req, res, next) => {
  try {
    const now = new Date();
    const { period = 'monthly', timeframe, force } = req.query || {};
    const normalizedPeriod = (timeframe || period || 'monthly').toLowerCase();
    const { start, end, periodLabel, dateRangeFormatted } = getSuperAdminDateRange(normalizedPeriod);

    const cacheStore = getSaCacheStore();
    if (!isMemoryMode() && force !== '1' && force !== 'true') {
      const cached = cacheStore.metrics.get(normalizedPeriod);
      if (cached && Date.now() - cached.ts < SA_CACHE_TTL_MS) {
        return res.status(200).json(cached.payload);
      }
    }

    if (isMemoryMode()) {
      const tenants = memoryStore.tenants || [];
      const orders = memoryStore.orders || [];
      const payments = memoryStore.subscriptionPayments || [];
      const auditLogs = memoryStore.auditLogs || [];

      // Store Counts Breakdown: Mutually Exclusive (Paid + Trial + Expired === Total)
      const totalStores = tenants.length;
      const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      let activePaidStores = 0;
      let trialStores = 0;
      let expiredStores = 0;
      let suspendedStores = 0;
      let expiringSoonStores = 0;
      let mrr = 0;
      let basicSubscribers = 0;
      let standardSubscribers = 0;
      let premiumSubscribers = 0;

      const liveRates = getLiveSupermartPlanRates();
      tenants.forEach((t) => {
        const expDate = t.subscriptionExpiresAt ? new Date(t.subscriptionExpiresAt) : null;
        const isExp =
          t.status === 'expired' ||
          t.status === 'suspended' ||
          (expDate && expDate < now);

        if (isExp) {
          expiredStores++;
          if (t.status === 'suspended') suspendedStores++;
        } else {
          if (expDate && expDate >= now && expDate <= inSevenDays) {
            expiringSoonStores++;
          }
          const planStr = String(t.plan || '').toLowerCase();
          const isTr =
            t.status === 'trial' ||
            planStr === 'trial' ||
            planStr === 'free' ||
            planStr.includes('trial');

          if (isTr) {
            trialStores++;
          } else {
            activePaidStores++;

            if (
              planStr === 'basic' ||
              planStr.includes('starter') ||
              planStr.includes('bazaar') ||
              planStr.includes('single')
            ) {
              basicSubscribers++;
              mrr += liveRates.standard;
            } else if (
              planStr === 'premium' ||
              planStr === 'yearly' ||
              planStr.includes('enterprise') ||
              planStr.includes('chain') ||
              planStr.includes('mega')
            ) {
              premiumSubscribers++;
              mrr += liveRates.enterprise;
            } else {
              standardSubscribers++;
              mrr += liveRates.standard;
            }
          }
        }
      });

      // Platform Transaction Volume (GMV)
      const gmv = orders.reduce((sum, o) => sum + Number(o.grandTotal || o.total || 0), 0);
      const totalBillsIssued = orders.length;

      // Pending Payment Approvals Badge Counter
      const pendingPaymentsCount = payments.filter((p) => String(p.status || '').toLowerCase() === 'pending').length;

      // Filter period-scoped orders, payments, and activities
      const periodOrders = orders.filter((o) => {
        const d = new Date(o.createdAt);
        return d >= start && d <= end;
      });
      const periodPayments = payments.filter((p) => {
        const d = new Date(p.reviewedAt || p.createdAt);
        return d >= start && d <= end;
      });
      const periodApprovedPayments = periodPayments.filter((p) => p.status === 'approved');
      const approvedRevenue = periodApprovedPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

      // Dynamic Timeframe Metrics (derived cleanly from live MRR & approved receipts)
      let periodRevenue = 0;
      let periodGrowth = `${activePaidStores} Paid · ${trialStores} Trials`;
      const periodGmv = periodOrders.reduce((sum, o) => sum + Number(o.grandTotal || o.total || 0), 0);
      const periodBills = periodOrders.length;

      if (normalizedPeriod === 'today' || normalizedPeriod === 'daily') {
        periodRevenue = approvedRevenue > 0 ? approvedRevenue : Math.round(mrr / 30);
        periodGrowth = `${activePaidStores} Paid Stores`;
      } else if (normalizedPeriod === 'weekly' || normalizedPeriod === 'week' || normalizedPeriod === 'this_week') {
        periodRevenue = Math.max(Math.round((mrr * 7) / 30), approvedRevenue);
        periodGrowth = `${trialStores} 14-Day Trials`;
      } else if (normalizedPeriod === 'yearly' || normalizedPeriod === 'year' || normalizedPeriod === 'this_year') {
        periodRevenue = Math.max(mrr * 12, approvedRevenue);
        periodGrowth = `${totalStores} Total Marts`;
      } else {
        periodRevenue = Math.max(mrr, approvedRevenue);
        periodGrowth = `${activePaidStores} Active Paid`;
      }

      const timelineChart = buildSuperAdminTimelineChart(normalizedPeriod, start, end, mrr, orders, payments, tenants);
      const recentActivities = buildStructuredRecentActivities({ tenants, payments, auditLogs, start, end });

      return res.status(200).json({
        success: true,
        metrics: {
          mrr,
          mrrFormatted: `Rs. ${mrr.toLocaleString('en-PK')}`,
          totalStoresCount: totalStores,
          totalTenants: totalStores,
          totalStores: totalStores,
          stores: {
            total: totalStores,
            activePaid: activePaidStores,
            trial: trialStores,
            expired: expiredStores,
            suspended: suspendedStores,
            expiringSoon: expiringSoonStores,
          },
          expiringSoonCount: expiringSoonStores,
          gmv: Math.round(gmv * 100) / 100,
          gmvFormatted: `Rs. ${Math.round(gmv).toLocaleString('en-PK')}`,
          totalBillsIssued,
          pendingPaymentsCount,
          subscribersBreakdown: {
            basic: basicSubscribers,
            standard: standardSubscribers,
            premium: premiumSubscribers,
          },
          // Timeframe Filter Aggregates & Diagram
          timeframe: {
            period: normalizedPeriod,
            periodLabel,
            dateRangeFormatted,
            periodRevenue,
            periodRevenueFormatted: `Rs. ${Math.round(periodRevenue).toLocaleString('en-PK')}`,
            growthPercent: periodGrowth,
            periodGmv: Math.round(periodGmv * 100) / 100,
            periodGmvFormatted: `Rs. ${Math.round(periodGmv).toLocaleString('en-PK')}`,
            periodBillsIssued: periodBills,
            newStoresCount: recentActivities.filter((a) => a.eventType === 'Store Created' || a.eventType === 'New Trial').length,
            chartData: timelineChart,
          },
          recentActivities,
        },
      });
    }

    // MongoDB Production Aggregation
    const [
      ordersAgg,
      pendingPaymentsCount,
      tenantsList,
      auditLogsList,
      paymentsList,
    ] = await Promise.all([
      Order.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: null,
            totalGMV: { $sum: '$grandTotal' },
            totalOrders: { $sum: 1 },
          },
        },
      ]),
      SubscriptionPayment.countDocuments({ status: { $in: ['pending', 'PENDING', 'Pending'] } }),
      Tenant.find().select('name storeName businessType plan status subscriptionExpiresAt createdAt').lean(),
      AuditLog.find({ createdAt: { $gte: start, $lte: end } }).sort({ createdAt: -1 }).limit(50).lean(),
      SubscriptionPayment.find({ createdAt: { $gte: start, $lte: end } })
        .select('-receiptImageUrl -receiptUrl')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const totalStores = tenantsList.length;
    const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    let activePaidStores = 0;
    let trialStores = 0;
    let expiredStores = 0;
    let suspendedStores = 0;
    let expiringSoonStores = 0;
    let mrr = 0;
    let basicSubscribers = 0;
    let standardSubscribers = 0;
    let premiumSubscribers = 0;

    const liveRates = getLiveSupermartPlanRates();
    tenantsList.forEach((t) => {
      const expDate = t.subscriptionExpiresAt ? new Date(t.subscriptionExpiresAt) : null;
      const isExp =
        t.status === 'expired' ||
        t.status === 'suspended' ||
        (expDate && expDate < now);

      if (isExp) {
        expiredStores++;
        if (t.status === 'suspended') suspendedStores++;
      } else {
        if (expDate && expDate >= now && expDate <= inSevenDays) {
          expiringSoonStores++;
        }
        const planStr = String(t.plan || '').toLowerCase();
        const isTr =
          t.status === 'trial' ||
          planStr === 'trial' ||
          planStr === 'free' ||
          planStr.includes('trial');

        if (isTr) {
          trialStores++;
        } else {
          // Commercial plan active
          activePaidStores++;

          if (
            planStr === 'basic' ||
            planStr.includes('starter') ||
            planStr.includes('bazaar') ||
            planStr.includes('single')
          ) {
            basicSubscribers++;
            mrr += liveRates.standard;
          } else if (
            planStr === 'premium' ||
            planStr === 'yearly' ||
            planStr.includes('enterprise') ||
            planStr.includes('chain') ||
            planStr.includes('mega')
          ) {
            premiumSubscribers++;
            mrr += liveRates.enterprise;
          } else {
            standardSubscribers++;
            mrr += liveRates.standard;
          }
        }
      }
    });

    const approvedMongoRev = (paymentsList || [])
      .filter((p) => String(p.status || '').toLowerCase() === 'approved')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const recentActivities = buildStructuredRecentActivities({
      tenants: tenantsList,
      payments: paymentsList,
      auditLogs: auditLogsList,
      start,
      end,
    });
    const timelineChart = buildSuperAdminTimelineChart(normalizedPeriod, start, end, mrr, [], paymentsList, tenantsList);

    let periodRevenue = Math.max(mrr, approvedMongoRev);
    let periodGrowth = `${activePaidStores} Active Paid`;
    if (normalizedPeriod === 'today' || normalizedPeriod === 'daily') {
      periodRevenue = approvedMongoRev > 0 ? approvedMongoRev : Math.round(mrr / 30);
      periodGrowth = `${activePaidStores} Paid Stores`;
    } else if (normalizedPeriod === 'weekly' || normalizedPeriod === 'week' || normalizedPeriod === 'this_week') {
      periodRevenue = Math.max(Math.round((mrr * 7) / 30), approvedMongoRev);
      periodGrowth = `${trialStores} 14-Day Trials`;
    } else if (normalizedPeriod === 'yearly' || normalizedPeriod === 'year' || normalizedPeriod === 'this_year') {
      periodRevenue = Math.max(mrr * 12, approvedMongoRev);
      periodGrowth = `${totalStores} Total Marts`;
    }

    const gmv = ordersAgg && ordersAgg[0] && ordersAgg[0].totalGMV ? Number(ordersAgg[0].totalGMV) : 0;
    const totalBillsIssued = ordersAgg && ordersAgg[0] && ordersAgg[0].totalOrders ? Number(ordersAgg[0].totalOrders) : 0;

    const metricsPayload = {
      success: true,
      metrics: {
        mrr,
        mrrFormatted: `Rs. ${mrr.toLocaleString('en-PK')}`,
        totalStoresCount: totalStores,
        totalTenants: totalStores,
        totalStores: totalStores,
        stores: {
          total: totalStores,
          activePaid: activePaidStores,
          trial: trialStores,
          expired: expiredStores,
          suspended: suspendedStores,
          expiringSoon: expiringSoonStores,
        },
        expiringSoonCount: expiringSoonStores,
        gmv: Math.round(gmv * 100) / 100,
        gmvFormatted: `Rs. ${Math.round(gmv).toLocaleString('en-PK')}`,
        totalBillsIssued,
        pendingPaymentsCount,
        subscribersBreakdown: {
          basic: basicSubscribers,
          standard: standardSubscribers,
          premium: premiumSubscribers,
        },
        timeframe: {
          period: normalizedPeriod,
          periodLabel,
          dateRangeFormatted,
          periodRevenue,
          periodRevenueFormatted: `Rs. ${Math.round(periodRevenue).toLocaleString('en-PK')}`,
          growthPercent: periodGrowth,
          periodGmv: Math.round(gmv * 100) / 100,
          periodGmvFormatted: `Rs. ${Math.round(gmv).toLocaleString('en-PK')}`,
          periodBillsIssued: totalBillsIssued,
          newStoresCount: recentActivities.filter((a) => a.eventType === 'Store Created' || a.eventType === 'New Trial').length,
          chartData: timelineChart,
        },
        recentActivities,
      },
    };
    cacheStore.metrics.set(normalizedPeriod, { ts: Date.now(), payload: metricsPayload });
    res.status(200).json(metricsPayload);
  } catch (error) {
    next(error);
  }
};

// @desc    Get Structured Recent Tenant Activity & Onboarding Feed
// @route   GET /api/super-admin/activity
// @access  Private (Super Admin Only)
const getRecentActivities = async (req, res, next) => {
  try {
    const { period = 'monthly', timeframe, limit = 50 } = req.query;
    const normalizedPeriod = (timeframe || period || 'monthly').toLowerCase();
    const { start, end } = getSuperAdminDateRange(normalizedPeriod);

    if (isMemoryMode()) {
      const tenants = memoryStore.tenants || [];
      const payments = memoryStore.subscriptionPayments || [];
      const auditLogs = memoryStore.auditLogs || [];
      const activities = buildStructuredRecentActivities({ tenants, payments, auditLogs, start, end });

      return res.status(200).json({
        success: true,
        period: normalizedPeriod,
        count: activities.length,
        activities: activities.slice(0, Number(limit) || 50),
      });
    }

    const [tenantsList, auditLogsList, paymentsList] = await Promise.all([
      Tenant.find().select('name storeName businessType plan status subscriptionExpiresAt createdAt'),
      AuditLog.find({ createdAt: { $gte: start, $lte: end } }).sort({ createdAt: -1 }).limit(100),
      SubscriptionPayment.find({ createdAt: { $gte: start, $lte: end } }).sort({ createdAt: -1 }).limit(50),
    ]);

    const activities = buildStructuredRecentActivities({
      tenants: tenantsList,
      payments: paymentsList,
      auditLogs: auditLogsList,
      start,
      end,
    });

    res.status(200).json({
      success: true,
      period: normalizedPeriod,
      count: activities.length,
      activities: activities.slice(0, Number(limit) || 50),
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// MODULE B: TENANT MANAGEMENT DIRECTORY & ACTIONS
// =========================================================================
const getTenantsDirectory = async (req, res, next) => {
  try {
    const { search = '', status = 'all', plan = 'all', force } = req.query;
    const now = new Date();
    const tenantsCacheKey = `${search}|${status}|${plan}`;
    const cacheStore = getSaCacheStore();
    if (!isMemoryMode() && force !== '1' && force !== 'true') {
      const cached = cacheStore.tenants.get(tenantsCacheKey);
      if (cached && Date.now() - cached.ts < SA_CACHE_TTL_MS) {
        return res.status(200).json(cached.payload);
      }
    }

    if (isMemoryMode()) {
      let list = [...(memoryStore.tenants || [])];
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

      // Filter search
      if (search && search.trim() !== '') {
        const q = search.trim().toLowerCase();
        list = list.filter(
          (t) =>
            (t.name && t.name.toLowerCase().includes(q)) ||
            (t.slug && t.slug.toLowerCase().includes(q)) ||
            (t.ownerName && t.ownerName.toLowerCase().includes(q)) ||
            (t.ownerEmail && t.ownerEmail.toLowerCase().includes(q)) ||
            (t.phone && t.phone.includes(q)) ||
            (t.city && t.city.toLowerCase().includes(q))
        );
      }

      // Filter status
      if (status && status !== 'all') {
        if (status === 'expired') {
          list = list.filter(
            (t) =>
              t.status === 'expired' ||
              (t.subscriptionExpiresAt && new Date(t.subscriptionExpiresAt) < now)
          );
        } else {
          list = list.filter((t) => t.status === status);
        }
      }

      // Filter plan
      if (plan && plan !== 'all') {
        const pLower = plan.toLowerCase();
        list = list.filter((t) => {
          const tPlan = (t.plan || 'trial').toLowerCase();
          if (pLower === 'trial') return tPlan === 'trial' || t.status === 'trial';
          if (pLower === 'basic' || pLower === 'starter') return tPlan.includes('starter') || tPlan === 'basic';
          if (pLower === 'standard' || pLower === 'pro') return tPlan.includes('pro') || tPlan === 'standard' || tPlan === 'monthly';
          if (pLower === 'premium' || pLower === 'enterprise') return tPlan.includes('enterprise') || tPlan === 'premium' || tPlan === 'yearly';
          return tPlan === pLower;
        });
      }

      // Calculate usage metrics per store
      const tenantsWithUsage = list.map((t) => {
        const productsCount = (memoryStore.products || []).filter(
          (p) => p.tenantId === t._id && p.status === 'active'
        ).length;
        const khatasCount = (memoryStore.khatas || []).filter((k) => k.tenantId === t._id).length;
        const orders = (memoryStore.orders || []).filter((o) => o.tenantId === t._id);
        const ordersCount = orders.length;
        const totalSales = orders.reduce((sum, o) => sum + Number(o.grandTotal || o.total || 0), 0);

        // Expiry calculations
        const expiry = t.subscriptionExpiresAt ? new Date(t.subscriptionExpiresAt) : null;
        const msRemaining = expiry ? expiry.getTime() - now.getTime() : 0;
        const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

        let expiryStatus = 'Active';
        let expiryCountdownText = '';
        if (!expiry) {
          expiryCountdownText = 'No Expiry';
        } else if (daysRemaining > 0) {
          expiryCountdownText = `${daysRemaining} days left`;
        } else if (daysRemaining === 0) {
          expiryCountdownText = 'Expires Today';
          expiryStatus = 'Expired';
        } else {
          expiryCountdownText = `Expired ${Math.abs(daysRemaining)} days ago`;
          expiryStatus = 'Expired';
        }

        const limits = resolveEffectivePlanLimits(t.plan, t.planLimits, 'GENERAL_STORE');
        const maxProd = limits.maxProducts >= 99999 ? 'Unlimited' : limits.maxProducts;
        const maxKhata = limits.maxKhataCustomers >= 99999 ? 'Unlimited' : limits.maxKhataCustomers;

        const storeOwner = (memoryStore.users || []).find(
          (u) => u.tenantId === t._id && (u.role === 'STORE_OWNER' || u.role === 'STORE_ADMIN')
        );
        const ownerName = t.ownerName || (storeOwner ? storeOwner.name : 'Store Admin');

        return {
          _id: t._id,
          name: t.name,
          storeName: t.name,
          slug: t.slug,
          ownerName,
          ownerEmail: t.ownerEmail,
          email: t.ownerEmail,
          phone: t.phone || '',
          businessType: t.businessType || (storeOwner ? storeOwner.businessType : null) || 'GENERAL_STORE',
          whatsappUrl: formatWhatsAppUrl(t.phone),
          city: t.city || 'Islamabad',
          status: t.status,
          isApproved: t.isApproved !== false,
          accessAllowed: t.accessAllowed !== false,
          plan: t.plan || 'trial',
          tierId: t.tierId || t.plan || 'trial',
          counters: Number(t.counters || t.maxCounters || t.maxUsers || 2),
          enabledFeatures: normalizeSupermartFeatures(t.enabledFeatures, limits),
          planLimits: limits,
          subscriptionExpiresAt: t.subscriptionExpiresAt,
          trialEndsAt: t.subscriptionExpiresAt,
          daysRemaining,
          expiryCountdownText,
          expiryStatus,
          isExpired: daysRemaining < 0,
          usage: {
            products: productsCount,
            maxProducts: maxProd,
            productsUsageText: `${productsCount} / ${maxProd} products`,
            productsPercentage:
              typeof maxProd === 'number'
                ? Math.min(100, Math.round((productsCount / maxProd) * 100))
                : 0,
            khatas: khatasCount,
            maxKhatas: maxKhata,
            khatasUsageText: `${khatasCount} / ${maxKhata} khata accounts`,
            khatasPercentage:
              typeof maxKhata === 'number'
                ? Math.min(100, Math.round((khatasCount / maxKhata) * 100))
                : 0,
            ordersCount,
            totalSales: Math.round(totalSales * 100) / 100,
          },
          createdAt: t.createdAt || now,
        };
      });

      return res.status(200).json({
        success: true,
        count: tenantsWithUsage.length,
        total: tenantsWithUsage.length,
        tenants: tenantsWithUsage,
      });
    }

    // MongoDB Pipeline: combine all filters via $and so $or clauses never overwrite each other
    const andConditions = [];
    if (search && search.trim() !== '') {
      const q = search.trim();
      andConditions.push({
        $or: [
          { name: new RegExp(q, 'i') },
          { slug: new RegExp(q, 'i') },
          { ownerName: new RegExp(q, 'i') },
          { ownerEmail: new RegExp(q, 'i') },
          { phone: new RegExp(q, 'i') },
          { city: new RegExp(q, 'i') },
        ],
      });
    }
    if (status && status !== 'all') {
      if (status === 'expired') {
        andConditions.push({
          $or: [{ status: 'expired' }, { subscriptionExpiresAt: { $lt: now } }],
        });
      } else {
        andConditions.push({ status });
      }
    }
    if (plan && plan !== 'all') {
      const pLower = plan.toLowerCase();
      if (pLower === 'trial') {
        andConditions.push({ $or: [{ plan: 'trial' }, { status: 'trial' }] });
      } else if (pLower === 'basic' || pLower === 'starter') {
        andConditions.push({ plan: { $in: ['basic', /starter/i] } });
      } else if (pLower === 'standard' || pLower === 'pro') {
        andConditions.push({ plan: { $in: ['standard', 'monthly', /pro/i] } });
      } else if (pLower === 'premium' || pLower === 'enterprise') {
        andConditions.push({ plan: { $in: ['premium', 'yearly', /enterprise/i] } });
      } else {
        andConditions.push({ plan });
      }
    }
    const query = andConditions.length > 0 ? { $and: andConditions } : {};

    const tenants = await Tenant.find(query).sort({ createdAt: -1 }).lean();
    if (tenants.some((t) => t.businessType && !['GENERAL_STORE', 'SUPERMARKET'].includes(String(t.businessType).toUpperCase()))) {
      Tenant.updateMany(
        { businessType: { $nin: ['GENERAL_STORE', 'SUPERMARKET'] } },
        { $set: { businessType: 'GENERAL_STORE' } }
      ).catch(() => {});
      User.updateMany(
        { businessType: { $exists: true, $nin: ['GENERAL_STORE', 'SUPERMARKET', null, ''] } },
        { $set: { businessType: 'GENERAL_STORE' } }
      ).catch(() => {});
    }
    const tenantIds = tenants.map((t) => t._id);

    // Single-pass bulk aggregations instead of N+1 queries per store
    const [productsAgg, khatasAgg, ordersAgg, ownersList] =
      tenantIds.length > 0
        ? await Promise.all([
            Product.aggregate([
              { $match: { tenantId: { $in: tenantIds }, status: 'active' } },
              { $group: { _id: '$tenantId', count: { $sum: 1 } } },
            ]),
            CustomerKhata.aggregate([
              { $match: { tenantId: { $in: tenantIds } } },
              { $group: { _id: '$tenantId', count: { $sum: 1 } } },
            ]),
            Order.aggregate([
              { $match: { tenantId: { $in: tenantIds }, status: 'completed' } },
              {
                $group: {
                  _id: '$tenantId',
                  totalOrders: { $sum: 1 },
                  totalSales: { $sum: '$grandTotal' },
                },
              },
            ]),
            User.find({
              tenantId: { $in: tenantIds },
              role: { $in: ['STORE_OWNER', 'STORE_ADMIN'] },
            })
              .select('tenantId name businessType')
              .lean(),
          ])
        : [[], [], [], []];

    const productsByTenant = new Map(productsAgg.map((r) => [String(r._id), r.count]));
    const khatasByTenant = new Map(khatasAgg.map((r) => [String(r._id), r.count]));
    const ordersByTenant = new Map(ordersAgg.map((r) => [String(r._id), r]));
    const ownerByTenant = new Map(ownersList.map((u) => [String(u.tenantId), u]));

    const tenantsWithUsage = tenants.map((t) => {
      const tid = String(t._id);
      const productsCount = productsByTenant.get(tid) || 0;
      const khatasCount = khatasByTenant.get(tid) || 0;
      const ordStats = ordersByTenant.get(tid);
      const ordersCount = ordStats?.totalOrders || 0;
      const totalSales = ordStats?.totalSales || 0;

      const expiry = t.subscriptionExpiresAt ? new Date(t.subscriptionExpiresAt) : null;
      const msRemaining = expiry ? expiry.getTime() - now.getTime() : 0;
      const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

      let expiryCountdownText = '';
      let expiryStatus = 'Active';
      if (!expiry) {
        expiryCountdownText = 'No Expiry';
      } else if (daysRemaining > 0) {
        expiryCountdownText = `${daysRemaining} days left`;
      } else if (daysRemaining === 0) {
        expiryCountdownText = 'Expires Today';
        expiryStatus = 'Expired';
      } else {
        expiryCountdownText = `Expired ${Math.abs(daysRemaining)} days ago`;
        expiryStatus = 'Expired';
      }

      const limits = resolveEffectivePlanLimits(t.plan, t.planLimits, 'GENERAL_STORE');
      const maxProd = limits.maxProducts >= 99999 ? 'Unlimited' : limits.maxProducts;
      const maxKhata = limits.maxKhataCustomers >= 99999 ? 'Unlimited' : limits.maxKhataCustomers;

      const ownerDoc = ownerByTenant.get(tid);
      const ownerName = t.ownerName || ownerDoc?.name || 'Store Admin';

      return {
        _id: t._id,
        name: t.name,
        storeName: t.name,
        slug: t.slug,
        ownerName,
        ownerEmail: t.ownerEmail,
        email: t.ownerEmail,
        phone: t.phone || '',
        businessType: 'GENERAL_STORE',
        whatsappUrl: formatWhatsAppUrl(t.phone),
        city: t.city || 'Islamabad',
        status: t.status,
        isApproved: t.isApproved !== false,
        accessAllowed: t.accessAllowed !== false,
        plan: t.plan || 'trial',
        tierId: t.tierId || t.plan || 'trial',
        counters: Number(t.counters || t.maxCounters || t.maxUsers || 2),
        enabledFeatures: normalizeSupermartFeatures(t.enabledFeatures, limits),
        planLimits: limits,
        subscriptionExpiresAt: t.subscriptionExpiresAt,
        trialEndsAt: t.subscriptionExpiresAt,
        daysRemaining,
        expiryCountdownText,
        expiryStatus,
        isExpired: daysRemaining < 0,
        usage: {
          products: productsCount,
          maxProducts: maxProd,
          productsUsageText: `${productsCount} / ${maxProd} products`,
          productsPercentage:
            typeof maxProd === 'number'
              ? Math.min(100, Math.round((productsCount / maxProd) * 100))
              : 0,
          khatas: khatasCount,
          maxKhatas: maxKhata,
          khatasUsageText: `${khatasCount} / ${maxKhata} khata accounts`,
          khatasPercentage:
            typeof maxKhata === 'number'
              ? Math.min(100, Math.round((khatasCount / maxKhata) * 100))
              : 0,
          ordersCount,
          totalSales: Math.round(totalSales * 100) / 100,
        },
        createdAt: t.createdAt,
      };
    });

    const tenantsPayload = {
      success: true,
      count: tenantsWithUsage.length,
      tenants: tenantsWithUsage,
    };
    cacheStore.tenants.set(tenantsCacheKey, { ts: Date.now(), payload: tenantsPayload });
    res.status(200).json(tenantsPayload);
  } catch (error) {
    next(error);
  }
};

// Create New Tenant Manually (Master Super Admin)
const createTenant = async (req, res, next) => {
  try {
    const storeName = (req.body.name || req.body.storeName || req.body.shopName || '').trim();
    const {
      slug,
      phone,
      city = 'Islamabad',
      address = '',
      subscriptionMonths = 12,
      plan = 'standard',
      businessType = 'GENERAL_STORE',
    } = req.body;

    const rawEmail = req.body.ownerEmail || req.body.email || '';
    const ownerPassword = req.body.ownerPassword || req.body.password || '';
    const cleanEmail = rawEmail.toLowerCase().trim();
    const cleanPhone = (phone || req.body.mobile || req.body.phoneNumber || '').trim();
    const ownerName = (req.body.ownerName || req.body.name || storeName || 'Store Owner').trim();

    if (!storeName || !cleanEmail || !ownerPassword) {
      return res.status(400).json({
        success: false,
        message: 'Store name, owner email, and password are required',
      });
    }

    const generatedSlug = (slug || storeName)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `store-${Date.now()}`;

    const months = Number(subscriptionMonths) || 12;
    const normalizedPlan = (plan || 'standard').toLowerCase();
    const isTrialPlan = normalizedPlan === 'trial';
    const tenantStatus = isTrialPlan ? 'trial' : 'active';

    const expiresAt = new Date();
    if (isTrialPlan) {
      expiresAt.setDate(expiresAt.getDate() + 14); // 14-day free trial
    } else {
      expiresAt.setMonth(expiresAt.getMonth() + months);
    }

    let normalizedBusinessType = (businessType || 'GENERAL_STORE').toUpperCase().trim();
    if (['KIRYANA', 'GROCERY'].includes(normalizedBusinessType)) {
      normalizedBusinessType = 'GENERAL_STORE';
    } else if (['RESTAURANT', 'CAFE', 'FOOD', 'FAST_FOOD', 'DINER'].includes(normalizedBusinessType)) {
      normalizedBusinessType = 'RESTAURANT_CAFE';
    }
    const limits = getPlanLimits(normalizedPlan);

    const hashedPassword = await bcrypt.hash(ownerPassword, 10);

    if (isMemoryMode()) {
      if (!memoryStore.tenants) memoryStore.tenants = [];
      if (!memoryStore.users) memoryStore.users = [];

      let tenant = memoryStore.tenants.find(
        (t) => t.slug === generatedSlug || (t.ownerEmail && t.ownerEmail.toLowerCase() === cleanEmail)
      );

      let tenantId;
      if (tenant) {
        tenantId = tenant._id;
        tenant.name = storeName;
        tenant.ownerName = ownerName;
        tenant.phone = cleanPhone;
        tenant.city = city;
        tenant.status = tenantStatus;
        tenant.plan = normalizedPlan;
        tenant.businessType = normalizedBusinessType;
        tenant.planLimits = limits;
        tenant.subscriptionExpiresAt = expiresAt;
      } else {
        tenantId = `tenant_${Date.now()}`;
        tenant = {
          _id: tenantId,
          name: storeName,
          slug: generatedSlug,
          ownerEmail: cleanEmail,
          ownerName: ownerName,
          phone: cleanPhone,
          city,
          status: tenantStatus,
          isApproved: true,
          accessAllowed: true,
          plan: normalizedPlan,
          businessType: normalizedBusinessType,
          planLimits: limits,
          subscriptionExpiresAt: expiresAt,
          maxUsers: 5,
          maxProducts: limits.maxProducts,
          settings: {
            currency: 'PKR',
            currencySymbol: 'Rs.',
            taxRate: 0,
            receiptHeader: storeName,
            address,
            receiptFooter: 'Thank you for your business!',
            phone: cleanPhone,
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        memoryStore.tenants.unshift(tenant);
      }

      let user = memoryStore.users.find(
        (u) => (u.email || '').toLowerCase() === cleanEmail
      );

      if (user) {
        user.name = ownerName || storeName;
        user.email = cleanEmail;
        user.password = hashedPassword;
        user.role = 'STORE_OWNER';
        user.tenantId = tenantId;
        user.businessType = normalizedBusinessType;
        user.status = 'active';
        user.isActive = true;
        user.isApproved = true;
        user.accessAllowed = true;
        user.phone = cleanPhone;
        user.matchPassword = async function (p) {
          return bcrypt.compare(p, this.password);
        };
      } else {
        user = {
          _id: `usr_${Date.now()}`,
          name: ownerName || storeName,
          email: cleanEmail,
          password: hashedPassword,
          role: 'STORE_OWNER',
          tenantId,
          businessType: normalizedBusinessType,
          status: 'active',
          isActive: true,
          isApproved: true,
          accessAllowed: true,
          phone: cleanPhone,
          createdAt: new Date(),
          matchPassword: async function (p) {
            return bcrypt.compare(p, this.password);
          },
        };
        memoryStore.users.push(user);
      }

      // Pre-seed starter dummy retail products tailored to the business model
      try {
        const { getDummyProducts } = require('../config/dummyProducts');
        const starterProducts = getDummyProducts(tenantId, normalizedBusinessType);
        if (!memoryStore.products) memoryStore.products = [];
        starterProducts.forEach((p) => {
          memoryStore.products.push(p);
        });
      } catch (seedErr) {
        console.warn('Initial dummy products seed in memoryStore warning:', seedErr.message);
      }

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'STORE_ACTIVATED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: { plan: normalizedPlan, months, ownerEmail: cleanEmail },
        ipAddress: req.ip,
      });

      return res.status(201).json({
        success: true,
        message: `Store "${tenant.name}" created successfully with ${months}-month ${normalizedPlan.toUpperCase()} license.`,
        tenant,
        user: {
          id: user._id,
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          tenantId: user.tenantId,
          businessType: user.businessType,
          isActive: user.isActive,
          status: user.status,
        },
        credentials: {
          storeName: tenant.name,
          ownerName: user.name,
          email: user.email,
          phone: user.phone,
          password: ownerPassword,
          role: user.role,
          businessType: normalizedBusinessType,
          plan: normalizedPlan,
        },
      });
    }

    // MONGODB PATH
    let tenant = await Tenant.findOne({
      $or: [{ slug: generatedSlug }, { ownerEmail: cleanEmail }],
    });

    if (tenant) {
      tenant.name = storeName;
      tenant.ownerName = ownerName;
      tenant.phone = cleanPhone;
      tenant.city = city;
      tenant.status = tenantStatus;
      tenant.isApproved = true;
      tenant.accessAllowed = true;
      tenant.plan = normalizedPlan;
      tenant.businessType = normalizedBusinessType;
      tenant.planLimits = limits;
      tenant.subscriptionExpiresAt = expiresAt;
      await tenant.save();
    } else {
      tenant = await Tenant.create({
        name: storeName,
        slug: generatedSlug,
        ownerEmail: cleanEmail,
        ownerName: ownerName,
        phone: cleanPhone,
        city,
        status: tenantStatus,
        isApproved: true,
        accessAllowed: true,
        plan: normalizedPlan,
        businessType: normalizedBusinessType,
        planLimits: limits,
        subscriptionExpiresAt: expiresAt,
        maxUsers: 5,
        maxProducts: limits.maxProducts,
        settings: {
          currency: 'PKR',
          currencySymbol: 'Rs.',
          taxRate: 0,
          receiptHeader: storeName,
          address,
          receiptFooter: 'Thank you for your business!',
          phone: cleanPhone,
        },
      });
    }

    // Ensure matching User account in MongoDB is created or updated cleanly
    let user = await User.findOne({ email: cleanEmail }).select('+password');
    if (user) {
      user.name = ownerName || storeName;
      user.email = cleanEmail;
      user.phone = cleanPhone;
      user.password = ownerPassword; // Plain text: User pre('save') hook will hash it cleanly with bcryptjs without double-hashing
      user.role = 'STORE_OWNER';
      user.tenantId = tenant._id;
      user.businessType = normalizedBusinessType;
      user.status = 'active';
      user.isActive = true;
      user.isApproved = true;
      user.accessAllowed = true;
      await user.save();
    } else {
      user = await User.create({
        name: ownerName || storeName,
        email: cleanEmail,
        password: ownerPassword, // Plain text: User pre('save') hook will hash it cleanly with bcryptjs
        role: 'STORE_OWNER',
        tenantId: tenant._id,
        businessType: normalizedBusinessType,
        status: 'active',
        isActive: true,
        isApproved: true,
        accessAllowed: true,
        phone: cleanPhone,
      });
    }

    // Pre-seed starter dummy retail products tailored to the business model
    try {
      const { getDummyProducts } = require('../config/dummyProducts');
      const starterProducts = getDummyProducts(tenant._id, normalizedBusinessType).map((p) => {
        const { _id, ...rest } = p;
        return rest;
      });
      if (starterProducts && starterProducts.length > 0) {
        await Product.insertMany(starterProducts);
      }
    } catch (seedErr) {
      console.warn('Initial dummy products seed in MongoDB warning:', seedErr.message);
    }

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'STORE_ACTIVATED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: { plan: normalizedPlan, months, ownerEmail: cleanEmail },
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: `Store "${tenant.name}" created successfully with ${months}-month ${normalizedPlan.toUpperCase()} license.`,
      tenant,
      user: {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        tenantId: user.tenantId,
        businessType: user.businessType,
        isActive: user.isActive,
        status: user.status,
      },
      credentials: {
        storeName: tenant.name,
        ownerName: user.name,
        email: user.email,
        phone: user.phone,
        password: ownerPassword,
        role: user.role,
        businessType: normalizedBusinessType,
        plan: normalizedPlan,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Override Plan / Tier & Custom Resource Limits
const updateTenantPlanAndLimits = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { plan, tierId, expiryDate, customLimits, extendDays = 30 } = req.body;

    if (!plan) {
      return res.status(400).json({ success: false, message: 'Subscription plan is required' });
    }

    const normalizedPlan = plan.toLowerCase();

    if (isMemoryMode()) {
      const tenant = memoryStore.tenants.find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }

      const standardLimits = getPlanLimits(normalizedPlan, tenant.businessType);
      const mergedLimits = {
        ...standardLimits,
        ...(customLimits || {}),
      };

      const prevPlan = tenant.plan;
      tenant.plan = normalizedPlan;
      tenant.tierId = tierId || normalizedPlan;
      tenant.planLimits = mergedLimits;
      tenant.status = normalizedPlan === 'trial' ? 'trial' : 'active';

      if (expiryDate) {
        tenant.subscriptionExpiresAt = new Date(expiryDate);
      } else if (normalizedPlan === 'trial') {
        tenant.subscriptionExpiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      } else if (extendDays && Number(extendDays) > 0) {
        const current = tenant.subscriptionExpiresAt
          ? new Date(tenant.subscriptionExpiresAt)
          : new Date();
        const baseDate = current > new Date() ? current : new Date();
        baseDate.setDate(baseDate.getDate() + Number(extendDays));
        tenant.subscriptionExpiresAt = baseDate;
      }

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'PLAN_OVERRIDE',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: {
          previousPlan: prevPlan,
          newPlan: normalizedPlan,
          tierId: tenant.tierId,
          limits: mergedLimits,
          extendDays,
          newExpiry: tenant.subscriptionExpiresAt,
        },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({
        success: true,
        message: `Plan updated to ${normalizedPlan.toUpperCase()}. Resource limits successfully synchronized.`,
        tenant,
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store tenant not found' });
    }

    const standardLimits = getPlanLimits(normalizedPlan, tenant.businessType);
    const mergedLimits = {
      ...standardLimits,
      ...(customLimits || {}),
    };

    const prevPlan = tenant.plan;
    tenant.plan = normalizedPlan;
    tenant.tierId = tierId || normalizedPlan;
    tenant.planLimits = mergedLimits;
    tenant.status = normalizedPlan === 'trial' ? 'trial' : 'active';

    if (expiryDate) {
      tenant.subscriptionExpiresAt = new Date(expiryDate);
    } else if (normalizedPlan === 'trial') {
      tenant.subscriptionExpiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    } else if (extendDays && Number(extendDays) > 0) {
      const current = tenant.subscriptionExpiresAt
        ? new Date(tenant.subscriptionExpiresAt)
        : new Date();
      const baseDate = current > new Date() ? current : new Date();
      baseDate.setDate(baseDate.getDate() + Number(extendDays));
      tenant.subscriptionExpiresAt = baseDate;
    }

    await tenant.save();

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'PLAN_OVERRIDE',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: {
        previousPlan: prevPlan,
        newPlan: normalizedPlan,
        tierId: tenant.tierId,
        limits: mergedLimits,
        extendDays,
        newExpiry: tenant.subscriptionExpiresAt,
      },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: `Plan updated to ${normalizedPlan.toUpperCase()}. Resource limits successfully synchronized.`,
      tenant,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Super Admin re-assigns or updates a store's business model
// @route   PUT /api/super-admin/tenants/:id/business-type
// @access  Private (SUPER_ADMIN)
const updateTenantBusinessType = async (req, res, next) => {
  try {
    const { id } = req.params;
    let { businessType } = req.body;

    if (!businessType) {
      return res.status(400).json({ success: false, message: 'Business model is required' });
    }

    let normalized = String(businessType).toUpperCase().trim();
    if (['KIRYANA', 'GROCERY'].includes(normalized)) {
      normalized = 'GENERAL_STORE';
    } else if (['RESTAURANT', 'CAFE', 'FOOD', 'FAST_FOOD', 'DINER'].includes(normalized)) {
      normalized = 'RESTAURANT_CAFE';
    }

    const allowed = ['GENERAL_STORE', 'SUPERMARKET', 'FOOTWEAR', 'GARMENTS', 'PERFUME', 'COSMETICS', 'RESTAURANT_CAFE', 'PHARMACY', 'WHOLESALE'];
    if (!allowed.includes(normalized)) {
      return res.status(400).json({
        success: false,
        message: `Invalid business model '${businessType}'. Must be one of: FOOTWEAR, GARMENTS, GENERAL_STORE, PERFUME, COSMETICS, RESTAURANT_CAFE`,
      });
    }

    if (isMemoryMode()) {
      const tenant = memoryStore.tenants.find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }

      tenant.businessType = normalized;

      (memoryStore.users || []).forEach((u) => {
        if (u.tenantId === id) {
          u.businessType = normalized;
        }
      });

      return res.status(200).json({
        success: true,
        message: `Business model successfully updated to ${normalized}`,
        tenant,
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store tenant not found' });
    }

    tenant.businessType = normalized;
    await tenant.save();

    await User.updateMany({ tenantId: id }, { $set: { businessType: normalized } });

    res.status(200).json({
      success: true,
      message: `Business model successfully updated to ${normalized}`,
      tenant,
    });
  } catch (error) {
    next(error);
  }
};

// Quick Extend Subscription (+7, +14, +30, +365 days)
const quickExtendSubscription = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { days = 30 } = req.body;

    const daysToAdd = Number(days);
    if (isNaN(daysToAdd) || daysToAdd <= 0) {
      return res.status(400).json({ success: false, message: 'Valid extension days required' });
    }

    if (isMemoryMode()) {
      const tenant = memoryStore.tenants.find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }

      const current = tenant.subscriptionExpiresAt
        ? new Date(tenant.subscriptionExpiresAt)
        : new Date();
      const baseDate = current > new Date() ? current : new Date();
      baseDate.setDate(baseDate.getDate() + daysToAdd);

      tenant.subscriptionExpiresAt = baseDate;
      if (tenant.status === 'expired') {
        tenant.status = 'active';
      }

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'SUBSCRIPTION_EXTENDED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: {
          daysAdded: daysToAdd,
          newExpiry: baseDate,
        },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({
        success: true,
        message: `Store license extended by +${daysToAdd} days. New expiry: ${baseDate.toLocaleDateString('en-PK')}`,
        subscriptionExpiresAt: baseDate,
        tenant,
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store tenant not found' });
    }

    const current = tenant.subscriptionExpiresAt
      ? new Date(tenant.subscriptionExpiresAt)
      : new Date();
    const baseDate = current > new Date() ? current : new Date();
    baseDate.setDate(baseDate.getDate() + daysToAdd);

    tenant.subscriptionExpiresAt = baseDate;
    if (tenant.status === 'expired') {
      tenant.status = 'active';
    }

    await tenant.save();

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'SUBSCRIPTION_EXTENDED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: {
        daysAdded: daysToAdd,
        newExpiry: baseDate,
      },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: `Store license extended by +${daysToAdd} days. New expiry: ${baseDate.toLocaleDateString('en-PK')}`,
      subscriptionExpiresAt: baseDate,
      tenant,
    });
  } catch (error) {
    next(error);
  }
};

// Toggle Suspension (Lock store out of POS billing)
const toggleStoreSuspension = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'active' or 'suspended'

    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'active' or 'suspended'",
      });
    }

    if (isMemoryMode()) {
      const tenant = memoryStore.tenants.find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }
      tenant.status = status;

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: status === 'suspended' ? 'STORE_SUSPENDED' : 'STORE_ACTIVATED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: { status },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({
        success: true,
        message:
          status === 'suspended'
            ? `Store "${tenant.name}" has been locked and suspended from POS billing.`
            : `Store "${tenant.name}" has been unlocked and restored to Active status.`,
        tenant,
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store tenant not found' });
    }

    tenant.status = status;
    await tenant.save();

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: status === 'suspended' ? 'STORE_SUSPENDED' : 'STORE_ACTIVATED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: { status },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message:
        status === 'suspended'
          ? `Store "${tenant.name}" has been locked and suspended from POS billing.`
          : `Store "${tenant.name}" has been unlocked and restored to Active status.`,
      tenant,
    });
  } catch (error) {
    next(error);
  }
};

// Toggle Tenant Sign-In Approval / Access Control
const toggleTenantAccessApproval = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isApproved, accessAllowed, status, addToAllowlist } = req.body || {};
    const approved =
      isApproved !== undefined
        ? Boolean(isApproved)
        : accessAllowed !== undefined
        ? Boolean(accessAllowed)
        : true;

    const addOwnerEmailToAllowlist = async (ownerEmail) => {
      if (!addToAllowlist || !ownerEmail) return;
      const cleanOwnerEmail = String(ownerEmail).toLowerCase().trim();
      if (!cleanOwnerEmail) return;
      const currentSettings = await loadPlatformSettings();
      const existing = parseAllowlistEntries(currentSettings.allowedLoginEmails);
      if (!existing.includes(cleanOwnerEmail)) {
        const merged = [...existing, cleanOwnerEmail].join(', ');
        if (isMemoryMode()) {
          memoryStore.platformSettings = {
            ...currentSettings,
            allowedLoginEmails: merged,
            updatedAt: new Date().toISOString(),
          };
        } else {
          await PlatformSetting.findOneAndUpdate(
            { key: 'default' },
            { $set: { allowedLoginEmails: merged, key: 'default' } },
            { new: true, upsert: true }
          );
        }
      }
    };

    if (isMemoryMode()) {
      const tenant = memoryStore.tenants.find((t) => String(t._id) === String(id));
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }
      tenant.isApproved = approved;
      tenant.accessAllowed = approved;
      if (status && ['trial', 'active', 'pending', 'suspended', 'expired'].includes(status)) {
        tenant.status = status;
      } else if (approved && tenant.status === 'pending') {
        tenant.status = 'trial';
      }

      (memoryStore.users || []).forEach((u) => {
        if (String(u.tenantId) === String(tenant._id)) {
          u.isApproved = approved;
          u.accessAllowed = approved;
          if (approved) {
            u.isActive = true;
            if (u.status === 'pending' || u.status === 'suspended') {
              u.status = 'active';
            }
          }
        }
      });

      if (approved) {
        await addOwnerEmailToAllowlist(tenant.ownerEmail);
      }

      await recordAuditLog({
        actorId: req.user?._id || req.user?.id || 'usr_super_1',
        actorName: req.user?.name || 'Naveed (Super Admin)',
        actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
        action: approved ? 'STORE_ACCESS_APPROVED' : 'STORE_ACCESS_REVOKED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: { isApproved: approved, accessAllowed: approved, status: tenant.status },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({
        success: true,
        message: approved
          ? `Sign-in access approved for "${tenant.name}".`
          : `Sign-in access revoked for "${tenant.name}".`,
        tenant,
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store tenant not found' });
    }

    tenant.isApproved = approved;
    tenant.accessAllowed = approved;
    if (status && ['trial', 'active', 'pending', 'suspended', 'expired'].includes(status)) {
      tenant.status = status;
    } else if (approved && tenant.status === 'pending') {
      tenant.status = 'trial';
    }
    await tenant.save();

    const userUpdates = {
      isApproved: approved,
      accessAllowed: approved,
    };
    if (approved) {
      userUpdates.isActive = true;
      await User.updateMany(
        { tenantId: tenant._id, status: { $in: ['pending', 'suspended'] } },
        { $set: { ...userUpdates, status: 'active' } }
      );
      await User.updateMany(
        { tenantId: tenant._id, status: { $nin: ['pending', 'suspended'] } },
        { $set: userUpdates }
      );
      await addOwnerEmailToAllowlist(tenant.ownerEmail);
    } else {
      await User.updateMany({ tenantId: tenant._id }, { $set: userUpdates });
    }

    await recordAuditLog({
      actorId: req.user?._id || req.user?.id || 'usr_super_1',
      actorName: req.user?.name || 'Naveed (Super Admin)',
      actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
      action: approved ? 'STORE_ACCESS_APPROVED' : 'STORE_ACCESS_REVOKED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: { isApproved: approved, accessAllowed: approved, status: tenant.status },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: approved
        ? `Sign-in access approved for "${tenant.name}".`
        : `Sign-in access revoked for "${tenant.name}".`,
      tenant,
    });
  } catch (error) {
    next(error);
  }
};

// Impersonate Store ("Login as Shop")
const impersonateStore = async (req, res, next) => {
  try {
    const { id } = req.params;

    let tenant;
    let storeAdminUser;

    if (isMemoryMode()) {
      tenant = memoryStore.tenants.find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }

      storeAdminUser = memoryStore.users.find(
        (u) => u.tenantId === id && (u.role === 'STORE_OWNER' || u.role === 'STORE_ADMIN' || u.role === 'ADMIN')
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
      tenant = await Tenant.findById(id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }

      storeAdminUser = await User.findOne({ tenantId: id, role: { $in: ['STORE_OWNER', 'STORE_ADMIN', 'ADMIN'] } });
      if (!storeAdminUser) {
        storeAdminUser = await User.findOne({ tenantId: id });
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

      // Normalize any legacy multi-vertical businessType on MongoDB tenant/user to Supermart
      if (tenant.businessType && !['GENERAL_STORE', 'SUPERMARKET'].includes(String(tenant.businessType).toUpperCase())) {
        tenant.businessType = 'GENERAL_STORE';
        await Tenant.updateOne({ _id: tenant._id }, { $set: { businessType: 'GENERAL_STORE' } }).catch(() => {});
        await User.updateMany({ tenantId: tenant._id }, { $set: { businessType: 'GENERAL_STORE' } }).catch(() => {});
      }
    }

    // Generate scoped JWT token
    const token = jwt.sign(
      {
        id: storeAdminUser._id,
        tenantId: tenant._id,
        role: storeAdminUser.role,
        isImpersonated: true,
        impersonatedBy: (req.user?._id || req.user?.id || 'usr_super_1'),
      },
      process.env.JWT_SECRET || 'naveedpos_super_secret_jwt_key_2026_production',
      { expiresIn: '4h' }
    );

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'IMPERSONATION_STARTED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: { targetUser: storeAdminUser.email, role: storeAdminUser.role },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    const resolvedLimits = resolveEffectivePlanLimits(
      tenant.plan,
      tenant.planLimits,
      tenant.businessType || 'GENERAL_STORE'
    );

    res.status(200).json({
      success: true,
      message: `Impersonation session established for "${tenant.name}".`,
      token,
      user: {
        _id: storeAdminUser._id,
        name: storeAdminUser.name,
        email: storeAdminUser.email,
        role: storeAdminUser.role,
        tenantId: tenant._id,
        storeName: tenant.name,
        businessType: 'GENERAL_STORE',
        tenantPlan: tenant.plan,
        tenantStatus: tenant.status,
        subscriptionExpiresAt: tenant.subscriptionExpiresAt,
        planLimits: resolvedLimits,
        enabledFeatures: tenant.enabledFeatures || undefined,
        isImpersonated: true,
      },
      tenant: {
        _id: tenant._id,
        name: tenant.name,
        slug: tenant.slug,
        plan: tenant.plan,
        status: tenant.status,
        businessType: 'GENERAL_STORE',
        subscriptionExpiresAt: tenant.subscriptionExpiresAt,
        planLimits: resolvedLimits,
        enabledFeatures: tenant.enabledFeatures || undefined,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Hard Reset / Data Purge (Wipes transactional data while preserving owner credentials and tenant structure)
const purgeTenantData = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { confirmation, purgeProducts = false } = req.body;

    if (!confirmation) {
      return res.status(400).json({
        success: false,
        message: 'Confirmation is required to purge store transactional data.',
      });
    }

    if (isMemoryMode()) {
      const tenant = (memoryStore.tenants || []).find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }

      const confStr = String(confirmation).trim().toLowerCase();
      if (
        confStr !== 'purge' &&
        confStr !== tenant.name.toLowerCase() &&
        confStr !== tenant.slug.toLowerCase()
      ) {
        return res.status(400).json({
          success: false,
          message: `Confirmation text must match "PURGE" or "${tenant.name}".`,
        });
      }

      const ordersCount = (memoryStore.orders || []).filter((o) => o.tenantId === id).length;
      const expensesCount = (memoryStore.expenses || []).filter((e) => e.tenantId === id).length;
      const purchasesCount = (memoryStore.purchases || []).filter((p) => p.tenantId === id).length;
      const khatasCount = (memoryStore.khatas || []).filter((k) => k.tenantId === id).length;
      const cashCount = (memoryStore.cashReconciliations || []).filter((c) => c.tenantId === id).length;

      // Wipe transactional data
      memoryStore.orders = (memoryStore.orders || []).filter((o) => o.tenantId !== id);
      memoryStore.expenses = (memoryStore.expenses || []).filter((e) => e.tenantId !== id);
      memoryStore.purchases = (memoryStore.purchases || []).filter((p) => p.tenantId !== id);
      memoryStore.khatas = (memoryStore.khatas || []).filter((k) => k.tenantId !== id);
      memoryStore.cashReconciliations = (memoryStore.cashReconciliations || []).filter(
        (c) => c.tenantId !== id
      );

      let productsPurged = 0;
      if (purgeProducts) {
        productsPurged = (memoryStore.products || []).filter((p) => p.tenantId === id).length;
        memoryStore.products = (memoryStore.products || []).filter((p) => p.tenantId !== id);
      }

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'DATA_PURGED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: {
          ordersPurged: ordersCount,
          expensesPurged: expensesCount,
          purchasesPurged: purchasesCount,
          khatasPurged: khatasCount,
          cashReconciliationsPurged: cashCount,
          productsPurged,
          ownerPreserved: tenant.ownerEmail,
        },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({
        success: true,
        message: `Transactional data for "${tenant.name}" has been wiped clean. Store owner account and credentials preserved.`,
        purgedSummary: {
          ordersPurged: ordersCount,
          expensesPurged: expensesCount,
          purchasesPurged: purchasesCount,
          khatasPurged: khatasCount,
          cashReconciliationsPurged: cashCount,
          productsPurged,
        },
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store tenant not found' });
    }

    const confStr = String(confirmation).trim().toLowerCase();
    if (
      confStr !== 'purge' &&
      confStr !== tenant.name.toLowerCase() &&
      confStr !== tenant.slug.toLowerCase()
    ) {
      return res.status(400).json({
        success: false,
        message: `Confirmation text must match "PURGE" or "${tenant.name}".`,
      });
    }

    const [ordersRes, expensesRes, purchasesRes, khatasRes, cashRes] = await Promise.all([
      Order.deleteMany({ tenantId: id }),
      Expense.deleteMany({ tenantId: id }),
      Purchase.deleteMany({ tenantId: id }),
      CustomerKhata.deleteMany({ tenantId: id }),
      CashDrawerReconciliation.deleteMany({ tenantId: id }),
    ]);

    let productsPurged = 0;
    if (purgeProducts) {
      const prodRes = await Product.deleteMany({ tenantId: id });
      productsPurged = prodRes.deletedCount;
    }

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'DATA_PURGED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: {
        ordersPurged: ordersRes.deletedCount,
        expensesPurged: expensesRes.deletedCount,
        purchasesPurged: purchasesRes.deletedCount,
        khatasPurged: khatasRes.deletedCount,
        cashReconciliationsPurged: cashRes.deletedCount,
        productsPurged,
        ownerPreserved: tenant.ownerEmail,
      },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: `Transactional data for "${tenant.name}" has been wiped clean. Store owner account and credentials preserved.`,
      purgedSummary: {
        ordersPurged: ordersRes.deletedCount,
        expensesPurged: expensesRes.deletedCount,
        purchasesPurged: purchasesRes.deletedCount,
        khatasPurged: khatasRes.deletedCount,
        cashReconciliationsPurged: cashRes.deletedCount,
        productsPurged,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Permanent Tenant Delete
const deleteTenant = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (isMemoryMode()) {
      const tenant = (memoryStore.tenants || []).find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store tenant not found' });
      }

      memoryStore.tenants = memoryStore.tenants.filter((t) => t._id !== id);
      memoryStore.users = (memoryStore.users || []).filter((u) => u.tenantId !== id);
      memoryStore.products = (memoryStore.products || []).filter((p) => p.tenantId !== id);
      memoryStore.orders = (memoryStore.orders || []).filter((o) => o.tenantId !== id);
      memoryStore.khatas = (memoryStore.khatas || []).filter((k) => k.tenantId !== id);
      memoryStore.expenses = (memoryStore.expenses || []).filter((e) => e.tenantId !== id);
      memoryStore.purchases = (memoryStore.purchases || []).filter((p) => p.tenantId !== id);
      memoryStore.cashReconciliations = (memoryStore.cashReconciliations || []).filter(
        (c) => c.tenantId !== id
      );

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'DATA_PURGED',
        targetTenantId: id,
        targetTenantName: tenant.name,
        details: { action: 'FULL_STORE_DELETION', deletedAt: new Date() },
        ipAddress: req.ip,
      });

      return res.status(200).json({
        success: true,
        message: `Store "${tenant.name}" and all associated data permanently removed.`,
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store tenant not found' });
    }

    await Promise.all([
      Tenant.findByIdAndDelete(id),
      User.deleteMany({ tenantId: id }),
      Product.deleteMany({ tenantId: id }),
      Order.deleteMany({ tenantId: id }),
      CustomerKhata.deleteMany({ tenantId: id }),
      Expense.deleteMany({ tenantId: id }),
      Purchase.deleteMany({ tenantId: id }),
      CashDrawerReconciliation.deleteMany({ tenantId: id }),
    ]);

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'DATA_PURGED',
      targetTenantId: id,
      targetTenantName: tenant.name,
      details: { action: 'FULL_STORE_DELETION', deletedAt: new Date() },
      ipAddress: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Store "${tenant.name}" and all associated data permanently removed.`,
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// MODULE C: SUBSCRIPTION PAYMENT APPROVAL QUEUE
// =========================================================================
const getPaymentQueue = async (req, res, next) => {
  try {
    const { status = 'all', period = 'all', timeframe, lite } = req.query || {};
    const isLite = lite === '1' || lite === 'true';
    const normalizedPeriod = String(timeframe || period || 'all').toLowerCase();
    const useDateFilter =
      normalizedPeriod !== 'all' &&
      ['today', 'daily', 'weekly', 'week', 'this_week', 'monthly', 'month', 'yearly', 'year', 'this_year'].includes(
        normalizedPeriod
      );
    const { start, end } = useDateFilter ? getSuperAdminDateRange(normalizedPeriod) : { start: null, end: null };

    if (isMemoryMode()) {
      let payments = [...(memoryStore.subscriptionPayments || [])];
      if (status && status !== 'all') {
        payments = payments.filter((p) => String(p.status).toLowerCase() === String(status).toLowerCase());
      }
      if (useDateFilter && start && end) {
        payments = payments.filter((p) => {
          const d = new Date(p.createdAt || p.reviewedAt || 0);
          return !isNaN(d.getTime()) && d >= start && d <= end;
        });
      }
      payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      // Attach tenant details if missing
      const enriched = payments.map((p) => {
        const t = (memoryStore.tenants || []).find((ten) => ten._id === p.tenantId);
        return {
          ...p,
          tenantName: p.storeName || t?.name || 'Retail Store',
          tenantPhone: t?.phone || '',
          whatsappUrl: formatWhatsAppUrl(t?.phone),
          receiptImageUrl: p.receiptImageUrl || p.receiptUrl || '',
          receiptUrl: p.receiptUrl || p.receiptImageUrl || '',
          transactionReference: p.transactionId || p.transactionReference || p.tid || '',
        };
      });

      return res.status(200).json({
        success: true,
        count: enriched.length,
        payments: enriched,
      });
    }

    const query = {};
    if (status && status !== 'all') {
      query.status = { $regex: new RegExp(`^${status}$`, 'i') };
    }
    if (useDateFilter && start && end) {
      query.createdAt = { $gte: start, $lte: end };
    }

    const paymentsQuery = SubscriptionPayment.find(query)
      .populate('tenantId', 'name slug phone ownerEmail plan subscriptionExpiresAt')
      .populate('submittedBy', 'name email')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);

    const payments = await paymentsQuery.lean();

    const enriched = payments.map((pObj) => {
      const receiptImg = pObj.receiptImageUrl || pObj.receiptUrl || pObj.receiptImage || pObj.proofUrl || '';
      const receiptLink = pObj.receiptUrl || pObj.receiptImageUrl || pObj.receiptImage || pObj.proofUrl || '';
      return {
        ...pObj,
        tenantName: pObj.storeName || pObj.tenantId?.name || pObj.tenantId?.storeName || 'Retail Store',
        tenantPhone: pObj.tenantId?.phone || '',
        whatsappUrl: formatWhatsAppUrl(pObj.tenantId?.phone),
        receiptImageUrl: receiptImg,
        receiptUrl: receiptLink,
        hasReceipt: isLite ? true : Boolean(receiptImg || receiptLink),
        transactionReference: pObj.transactionId || pObj.transactionReference || pObj.tid || '',
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      payments: enriched,
    });
  } catch (error) {
    next(error);
  }
};

const approvePayment = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (isMemoryMode()) {
      const payment = (memoryStore.subscriptionPayments || []).find((p) => p._id === id);
      if (!payment) {
        return res.status(404).json({ success: false, message: 'Payment record not found' });
      }

      if (payment.status === 'approved') {
        return res.status(400).json({ success: false, message: 'Payment has already been approved' });
      }

      const tenant = memoryStore.tenants.find((t) => t._id === payment.tenantId);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Associated store tenant not found' });
      }

      // 1. Shift subscription forward by 30 days (or 365 days if annual)
      const extensionDays = payment.billingCycle === 'yearly' ? 365 : 30;
      const currentExpiry = tenant.subscriptionExpiresAt
        ? new Date(tenant.subscriptionExpiresAt)
        : new Date();
      const baseDate = currentExpiry > new Date() ? currentExpiry : new Date();
      baseDate.setDate(baseDate.getDate() + extensionDays);

      tenant.subscriptionExpiresAt = baseDate;
      tenant.status = 'active';
      tenant.isApproved = true;
      tenant.accessAllowed = true;

      // 2. Apply target plan limits
      const targetPlan = (payment.targetPlan || payment.planId || payment.plan || tenant.plan || 'standard').toLowerCase();
      tenant.plan = targetPlan;
      tenant.planLimits = getPlanLimits(targetPlan, tenant.businessType);

      (memoryStore.users || []).forEach((u) => {
        if (String(u.tenantId) === String(tenant._id)) {
          u.isApproved = true;
          u.accessAllowed = true;
          u.isActive = true;
          if (u.status === 'pending') u.status = 'active';
        }
      });

      // 3. Mark payment as approved
      payment.status = 'approved';
      payment.reviewedBy = (req.user?._id || req.user?.id || 'usr_super_1');
      payment.reviewedByName = (req.user?.name || 'Naveed (Super Admin)') || 'Naveed';
      payment.reviewedAt = new Date();

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'PAYMENT_APPROVED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: {
          paymentId: payment._id,
          amount: payment.amount,
          plan: targetPlan,
          extensionDays,
          method: payment.paymentMethod,
          tid: payment.transactionId || payment.referenceNumber,
        },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({
        success: true,
        message: `Payment of Rs. ${payment.amount?.toLocaleString('en-PK')} verified & approved. Store subscription extended by +${extensionDays} days.`,
        payment,
        tenant,
      });
    }

    let payment = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      payment = await SubscriptionPayment.findById(id);
    }
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    if (payment.status === 'approved') {
      return res.status(400).json({ success: false, message: 'Payment has already been approved' });
    }

    const tenant = await Tenant.findById(payment.tenantId);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Associated store tenant not found' });
    }

    const extensionDays = payment.billingCycle === 'yearly' ? 365 : 30;
    const currentExpiry = tenant.subscriptionExpiresAt
      ? new Date(tenant.subscriptionExpiresAt)
      : new Date();
    const baseDate = currentExpiry > new Date() ? currentExpiry : new Date();
    baseDate.setDate(baseDate.getDate() + extensionDays);

    tenant.subscriptionExpiresAt = baseDate;
    tenant.status = 'active';
    tenant.isApproved = true;
    tenant.accessAllowed = true;

    const targetPlan = (payment.targetPlan || payment.planId || payment.plan || tenant.plan || 'standard').toLowerCase();
    tenant.plan = targetPlan;
    tenant.planLimits = getPlanLimits(targetPlan, tenant.businessType);

    const reviewerId = req.user?._id || req.user?.id;
    payment.status = 'approved';
    payment.reviewedBy = mongoose.Types.ObjectId.isValid(reviewerId) ? reviewerId : null;
    payment.reviewedByName = (req.user?.name || 'Naveed (Super Admin)') || 'Naveed';
    payment.reviewedAt = new Date();

    await Promise.all([
      tenant.save(),
      payment.save(),
      User.updateMany(
        { tenantId: tenant._id },
        { $set: { isApproved: true, accessAllowed: true, isActive: true, status: 'active' } }
      ),
    ]);

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'PAYMENT_APPROVED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: {
        paymentId: payment._id,
        amount: payment.amount,
        plan: targetPlan,
        extensionDays,
        method: payment.paymentMethod,
        tid: payment.transactionId || payment.referenceNumber,
      },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: `Payment of Rs. ${payment.amount?.toLocaleString('en-PK')} verified & approved. Store subscription extended by +${extensionDays} days.`,
      payment,
      tenant,
    });
  } catch (error) {
    next(error);
  }
};

const rejectPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason = 'Transaction reference / ID not found in bank statement.' } = req.body;

    if (isMemoryMode()) {
      const payment = (memoryStore.subscriptionPayments || []).find((p) => p._id === id);
      if (!payment) {
        return res.status(404).json({ success: false, message: 'Payment record not found' });
      }

      payment.status = 'rejected';
      payment.rejectionReason = reason;
      payment.reviewedBy = (req.user?._id || req.user?.id || 'usr_super_1');
      payment.reviewedByName = (req.user?.name || 'Naveed (Super Admin)') || 'Naveed';
      payment.reviewedAt = new Date();

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'PAYMENT_REJECTED',
        targetTenantId: payment.tenantId,
        targetTenantName: payment.storeName || '',
        details: {
          paymentId: payment._id,
          amount: payment.amount,
          reason,
          method: payment.paymentMethod,
          tid: payment.transactionId || payment.referenceNumber,
        },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({
        success: true,
        message: 'Payment verification proof rejected. Note recorded for store billing.',
        payment,
      });
    }

    let payment = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      payment = await SubscriptionPayment.findById(id);
    }
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    const reviewerId = req.user?._id || req.user?.id;
    payment.status = 'rejected';
    payment.rejectionReason = reason;
    payment.reviewedBy = mongoose.Types.ObjectId.isValid(reviewerId) ? reviewerId : null;
    payment.reviewedByName = (req.user?.name || 'Naveed (Super Admin)') || 'Naveed';
    payment.reviewedAt = new Date();

    await payment.save();

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'PAYMENT_REJECTED',
      targetTenantId: payment.tenantId,
      targetTenantName: payment.storeName || '',
      details: {
        paymentId: payment._id,
        amount: payment.amount,
        reason,
        method: payment.paymentMethod,
        tid: payment.transactionId || payment.referenceNumber,
      },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: 'Payment verification proof rejected. Note recorded for store billing.',
      payment,
    });
  } catch (error) {
    next(error);
  }
};

const reviewPayment = async (req, res, next) => {
  const { action } = req.body;
  if (action === 'approve') {
    return approvePayment(req, res, next);
  } else if (action === 'reject') {
    return rejectPayment(req, res, next);
  } else {
    return res.status(400).json({ success: false, message: 'Action must be "approve" or "reject"' });
  }
};

// =========================================================================
// MODULE D: GLOBAL SYSTEM BROADCAST NOTIFICATIONS
// =========================================================================
const getBroadcasts = async (req, res, next) => {
  try {
    if (isMemoryMode()) {
      const list = memoryStore.broadcasts || [];
      return res.status(200).json({ success: true, count: list.length, broadcasts: list });
    }

    const broadcasts = await Broadcast.find().sort({ createdAt: -1 }).limit(50).lean();
    res.status(200).json({ success: true, count: broadcasts.length, broadcasts });
  } catch (error) {
    next(error);
  }
};

const createOrUpdateBroadcast = async (req, res, next) => {
  try {
    const {
      title,
      message,
      type = 'info',
      targetAudience = 'ALL',
      isActive = true,
      expiresAt,
    } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Broadcast title and message announcement are required',
      });
    }

    if (isMemoryMode()) {
      if (isActive) {
        (memoryStore.broadcasts || []).forEach((b) => (b.isActive = false));
      }

      const newBcast = {
        _id: `bcast_${Date.now()}`,
        title: title.trim(),
        message: message.trim(),
        type,
        targetAudience,
        isActive: Boolean(isActive),
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        createdBy: (req.user?._id || req.user?.id || 'usr_super_1'),
        createdByName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      if (!memoryStore.broadcasts) memoryStore.broadcasts = [];
      memoryStore.broadcasts.unshift(newBcast);

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'BROADCAST_PUBLISHED',
        details: {
          title,
          type,
          targetAudience,
          isActive,
        },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(201).json({
        success: true,
        message: 'Global system announcement broadcasted successfully.',
        broadcast: newBcast,
      });
    }

    if (isActive) {
      await Broadcast.updateMany({ isActive: true }, { isActive: false });
    }

    const broadcast = await Broadcast.create({
      title: title.trim(),
      message: message.trim(),
      type,
      targetAudience,
      isActive: Boolean(isActive),
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      createdBy: (req.user?._id || req.user?.id || 'usr_super_1'),
      createdByName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
    });

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'BROADCAST_PUBLISHED',
      details: {
        title,
        type,
        targetAudience,
        isActive,
      },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(201).json({
      success: true,
      message: 'Global system announcement broadcasted successfully.',
      broadcast,
    });
  } catch (error) {
    next(error);
  }
};

const deleteBroadcast = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (isMemoryMode()) {
      const idx = (memoryStore.broadcasts || []).findIndex((b) => b._id === id);
      if (idx !== -1) {
        memoryStore.broadcasts.splice(idx, 1);
      }

      await recordAuditLog({
        actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
        actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
        actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
        action: 'BROADCAST_DELETED',
        details: { broadcastId: id },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });

      return res.status(200).json({ success: true, message: 'Broadcast deleted successfully.' });
    }

    await Broadcast.findByIdAndDelete(id);

    await recordAuditLog({
      actorId: (req.user?._id || req.user?.id || 'usr_super_1'),
      actorName: (req.user?.name || 'Naveed (Super Admin)') || 'Naveed (Super Admin)',
      actorEmail: (req.user?.email || 'web.naveedkhan@gmail.com') || 'web.naveedkhan@gmail.com',
      action: 'BROADCAST_DELETED',
      details: { broadcastId: id },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({ success: true, message: 'Broadcast deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// Public/Merchant route to fetch active broadcast with targetAudience filtering
const getActiveBroadcast = async (req, res, next) => {
  try {
    const now = new Date();
    const audienceFilter = (req.query.audience || req.query.status || 'ALL').toUpperCase();

    if (isMemoryMode()) {
      const activeList = (memoryStore.broadcasts || []).filter(
        (b) => b.isActive && (!b.expiresAt || new Date(b.expiresAt) > now)
      );

      let active = null;
      if (audienceFilter === 'TRIAL' || audienceFilter === 'TRIAL_ONLY') {
        active =
          activeList.find((b) => b.targetAudience === 'TRIAL_ONLY') ||
          activeList.find((b) => b.targetAudience === 'ALL' || !b.targetAudience);
      } else if (audienceFilter === 'EXPIRED' || audienceFilter === 'EXPIRED_ONLY') {
        active =
          activeList.find((b) => b.targetAudience === 'EXPIRED_ONLY') ||
          activeList.find((b) => b.targetAudience === 'ALL' || !b.targetAudience);
      } else {
        active = activeList.find((b) => b.targetAudience === 'ALL' || !b.targetAudience);
      }

      return res.status(200).json({ success: true, broadcast: active || null });
    }

    const audienceCondition = [
      { targetAudience: 'ALL' },
      { targetAudience: null },
      { targetAudience: { $exists: false } },
    ];
    if (audienceFilter === 'TRIAL' || audienceFilter === 'TRIAL_ONLY') {
      audienceCondition.push({ targetAudience: 'TRIAL_ONLY' });
    } else if (audienceFilter === 'EXPIRED' || audienceFilter === 'EXPIRED_ONLY') {
      audienceCondition.push({ targetAudience: 'EXPIRED_ONLY' });
    }

    const active = await Broadcast.findOne({
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      $and: [{ $or: audienceCondition }],
    }).sort({ createdAt: -1 });

    res.status(200).json({ success: true, broadcast: active || null });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// MODULE E: PLATFORM SECURITY & MASTER AUDIT LOGS
// =========================================================================
const getAuditLogs = async (req, res, next) => {
  try {
    const { action = 'all', search = '', limit = 50, page = 1 } = req.query;
    const numLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const numPage = Math.max(1, Number(page) || 1);

    if (isMemoryMode()) {
      let list = [...(memoryStore.auditLogs || [])];
      if (action && action !== 'all') {
        list = list.filter((l) => l.action === action);
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(
          (l) =>
            (l.actorName && l.actorName.toLowerCase().includes(q)) ||
            (l.actorEmail && l.actorEmail.toLowerCase().includes(q)) ||
            (l.targetTenantName && l.targetTenantName.toLowerCase().includes(q)) ||
            (l.action && l.action.toLowerCase().includes(q)) ||
            (l.details && JSON.stringify(l.details).toLowerCase().includes(q))
        );
      }
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const total = list.length;
      const paginated = list.slice((numPage - 1) * numLimit, numPage * numLimit);

      return res.status(200).json({
        success: true,
        count: paginated.length,
        total,
        page: numPage,
        pages: Math.ceil(total / numLimit) || 1,
        auditLogs: paginated,
      });
    }

    const query = {};
    if (action && action !== 'all') {
      query.action = action;
    }
    if (search && search.trim()) {
      const q = search.trim();
      query.$or = [
        { actorName: new RegExp(q, 'i') },
        { actorEmail: new RegExp(q, 'i') },
        { targetTenantName: new RegExp(q, 'i') },
        { action: new RegExp(q, 'i') },
      ];
    }

    const [total, auditLogs] = await Promise.all([
      AuditLog.countDocuments(query),
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip((numPage - 1) * numLimit)
        .limit(numLimit)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      count: auditLogs.length,
      total,
      page: numPage,
      pages: Math.ceil(total / numLimit) || 1,
      auditLogs,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all module plans and pricing configuration
// @route   GET /api/super-admin/plans
// @access  Private (SUPER_ADMIN)
const getPlansConfiguration = async (req, res, next) => {
  try {
    const { MODULE_PLANS } = require('../config/plans');
    res.status(200).json({
      success: true,
      plans: MODULE_PLANS,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update module plans and pricing configuration
// @route   PUT /api/super-admin/plans
// @access  Private (SUPER_ADMIN)
const updatePlansConfiguration = async (req, res, next) => {
  try {
    const { module: targetModule, plans: updatedPlans, allPlans } = req.body;
    const plansConfig = require('../config/plans');

    if (targetModule && Array.isArray(updatedPlans)) {
      const bType = targetModule.toUpperCase();
      plansConfig.MODULE_PLANS[bType] = updatedPlans;
    } else if (allPlans && typeof allPlans === 'object') {
      Object.keys(allPlans).forEach((key) => {
        plansConfig.MODULE_PLANS[key] = allPlans[key];
      });
    }

    await recordAuditLog({
      req,
      action: 'PLANS_PRICING_UPDATE',
      targetResource: 'SUBSCRIPTION_PLANS',
      details: { module: targetModule, updatedPlansCount: updatedPlans?.length },
    });

    res.status(200).json({
      success: true,
      message: `Subscription plans and pricing for ${targetModule || 'all industries'} updated successfully.`,
      plans: plansConfig.MODULE_PLANS,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get global SaaS platform settings & receiving payment accounts
// @route   GET /api/super-admin/settings
// @access  Private (SUPER_ADMIN)
const getPlatformSettings = async (req, res, next) => {
  try {
    const settings = await loadPlatformSettings();
    res.status(200).json({
      success: true,
      settings,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update global SaaS platform settings & receiving payment accounts
// @route   PUT /api/super-admin/settings
// @access  Private (SUPER_ADMIN)
const updatePlatformSettings = async (req, res, next) => {
  try {
    const payload = normalizePlatformSettings(req.body || {});
    let savedSettings = payload;

    if (isMemoryMode()) {
      memoryStore.platformSettings = {
        ...payload,
        updatedAt: new Date().toISOString(),
      };
      savedSettings = memoryStore.platformSettings;
    } else {
      const updaterId = req.user?._id || req.user?.id;
      const updated = await PlatformSetting.findOneAndUpdate(
        { key: 'default' },
        {
          $set: {
            ...payload,
            key: 'default',
            updatedBy: mongoose.Types.ObjectId.isValid(updaterId) ? updaterId : null,
          },
        },
        { new: true, upsert: true }
      );
      savedSettings = normalizePlatformSettings(updated);
    }

    await recordAuditLog({
      actorId: req.user?._id || req.user?.id || 'usr_super_1',
      actorName: req.user?.name || 'Naveed Khan (Platform Master)',
      actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
      action: 'PLATFORM_SETTINGS_UPDATED',
      targetTenantName: 'Global Platform Settings',
      details: {
        bankName: savedSettings.bankName,
        jazzCashNumber: savedSettings.jazzCashNumber,
        easyPaisaNumber: savedSettings.easyPaisaNumber,
        additionalAccountsCount: (savedSettings.additionalAccounts || []).length,
        restrictLoginToApproved: savedSettings.restrictLoginToApproved,
        enforceEmailAllowlist: savedSettings.enforceEmailAllowlist,
        allowPublicSignup: savedSettings.allowPublicSignup,
        allowDemoAccounts: savedSettings.allowDemoAccounts,
      },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: 'Platform configuration & official payment accounts saved successfully.',
      settings: savedSettings,
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// MODULE H: SUPERMART FEATURE FLAGS & STARTER PRODUCT CATALOG
// =========================================================================
const updateTenantFeatures = async (req, res, next) => {
  try {
    const { id } = req.params;
    const incoming = req.body?.enabledFeatures || req.body || {};

    if (isMemoryMode()) {
      const tenant = (memoryStore.tenants || []).find((t) => t._id === id);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Supermart store not found' });
      }
      const nextFeatures = normalizeSupermartFeatures(
        { ...(tenant.enabledFeatures || {}), ...incoming },
        tenant.planLimits || {}
      );
      tenant.enabledFeatures = nextFeatures;
      tenant.planLimits = {
        ...(tenant.planLimits || getPlanLimits(tenant.plan)),
        allowFractionalUnits: nextFeatures.looseKgBilling,
        allowBarcodeGen: nextFeatures.barcodeStickerPrinting,
        allowWhatsApp: nextFeatures.smartKhata,
      };
      await recordAuditLog({
        actorId: req.user?._id || req.user?.id || 'usr_super_1',
        actorName: req.user?.name || 'Naveed (Super Admin)',
        actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
        action: 'SUPERMART_FEATURES_UPDATED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: nextFeatures,
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });
      return res.status(200).json({
        success: true,
        message: 'Supermart feature flags updated successfully.',
        enabledFeatures: nextFeatures,
        tenant,
      });
    }

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Supermart store not found' });
    }
    const nextFeatures = normalizeSupermartFeatures(
      { ...(tenant.enabledFeatures || {}), ...incoming },
      tenant.planLimits || {}
    );
    tenant.enabledFeatures = nextFeatures;
    tenant.planLimits = {
      ...(tenant.planLimits ? tenant.planLimits.toObject?.() || tenant.planLimits : getPlanLimits(tenant.plan)),
      allowFractionalUnits: nextFeatures.looseKgBilling,
      allowBarcodeGen: nextFeatures.barcodeStickerPrinting,
      allowWhatsApp: nextFeatures.smartKhata,
    };
    tenant.markModified('enabledFeatures');
    await tenant.save();

    await recordAuditLog({
      actorId: req.user?._id || req.user?.id || 'usr_super_1',
      actorName: req.user?.name || 'Naveed (Super Admin)',
      actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
      action: 'SUPERMART_FEATURES_UPDATED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: nextFeatures,
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: 'Supermart feature flags updated successfully.',
      enabledFeatures: nextFeatures,
      tenant,
    });
  } catch (error) {
    next(error);
  }
};

const getStarterCatalog = async (req, res, next) => {
  try {
    const items = await getStarterCatalogList();
    res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (error) {
    next(error);
  }
};

const addStarterCatalogItem = async (req, res, next) => {
  try {
    const existing = await getStarterCatalogList();
    const newItem = sanitizeStarterItem(req.body || {}, existing.length);
    if (!newItem.title) {
      return res.status(400).json({ success: false, message: 'Product title is required.' });
    }
    const updated = await saveStarterCatalogList([newItem, ...existing]);
    await recordAuditLog({
      actorId: req.user?._id || req.user?.id || 'usr_super_1',
      actorName: req.user?.name || 'Naveed (Super Admin)',
      actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
      action: 'STARTER_CATALOG_ADDED',
      targetTenantName: 'Supermart Starter Catalog',
      details: { title: newItem.title, barcode: newItem.barcode },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });
    res.status(201).json({
      success: true,
      message: 'Starter Supermart catalog item added.',
      item: newItem,
      items: updated,
    });
  } catch (error) {
    next(error);
  }
};

const updateStarterCatalogItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await getStarterCatalogList();
    const idx = existing.findIndex((i) => i.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Starter catalog item not found.' });
    }
    const updatedItem = sanitizeStarterItem({ ...existing[idx], ...(req.body || {}), id }, idx);
    existing[idx] = updatedItem;
    const updated = await saveStarterCatalogList(existing);
    res.status(200).json({
      success: true,
      message: 'Starter Supermart catalog item updated.',
      item: updatedItem,
      items: updated,
    });
  } catch (error) {
    next(error);
  }
};

const deleteStarterCatalogItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await getStarterCatalogList();
    const filtered = existing.filter((i) => i.id !== id);
    const updated = await saveStarterCatalogList(filtered);
    await recordAuditLog({
      actorId: req.user?._id || req.user?.id || 'usr_super_1',
      actorName: req.user?.name || 'Naveed (Super Admin)',
      actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
      action: 'STARTER_CATALOG_REMOVED',
      targetTenantName: 'Supermart Starter Catalog',
      details: { removedId: id },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });
    res.status(200).json({
      success: true,
      message: 'Starter catalog item deleted.',
      items: updated,
    });
  } catch (error) {
    next(error);
  }
};

const applyStarterCatalogToTenant = async (req, res, next) => {
  try {
    const { tenantId } = req.params;
    const items = await getStarterCatalogList();
    let inserted = 0;

    if (isMemoryMode()) {
      const tenant = (memoryStore.tenants || []).find((t) => t._id === tenantId);
      if (!tenant) {
        return res.status(404).json({ success: false, message: 'Store not found.' });
      }
      const existingBarcodes = new Set(
        (memoryStore.products || [])
          .filter((p) => p.tenantId === tenantId)
          .map((p) => String(p.sku || p.barcode || '').toLowerCase())
      );
      items.forEach((item, i) => {
        if (!existingBarcodes.has(item.barcode.toLowerCase())) {
          const expDate = new Date();
          expDate.setDate(expDate.getDate() + (item.expiryDays || 180));
          memoryStore.products.push({
            _id: `prod_tpl_${tenantId}_${Date.now()}_${i}`,
            tenantId,
            title: item.title,
            sku: item.barcode,
            barcode: item.barcode,
            category: item.category,
            unit: item.unit,
            costPrice: item.costPrice,
            sellingPrice: item.sellingPrice,
            stockQuantity: item.stockQuantity,
            expiryDate: expDate.toISOString(),
            status: 'active',
            createdAt: new Date(),
          });
          inserted++;
        }
      });
      await recordAuditLog({
        actorId: req.user?._id || req.user?.id || 'usr_super_1',
        actorName: req.user?.name || 'Naveed (Super Admin)',
        actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
        action: 'STARTER_CATALOG_DEPLOYED',
        targetTenantId: tenant._id,
        targetTenantName: tenant.name,
        details: { inserted },
        ipAddress: req.ip,
        userAgent: req.headers?.['user-agent'] || '',
      });
      return res.status(200).json({
        success: true,
        message: `Loaded ${inserted} starter Supermart items into ${tenant.name}.`,
        inserted,
      });
    }

    const tenant = await Tenant.findById(tenantId);
    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Store not found.' });
    }
    const existingProds = await Product.find({ tenantId }).select('sku barcode').lean();
    const existingSet = new Set(
      existingProds.map((p) => String(p.sku || p.barcode || '').toLowerCase())
    );
    const toCreate = [];
    items.forEach((item) => {
      if (!existingSet.has(item.barcode.toLowerCase())) {
        const expDate = new Date();
        expDate.setDate(expDate.getDate() + (item.expiryDays || 180));
        toCreate.push({
          tenantId,
          title: item.title,
          sku: item.barcode,
          barcode: item.barcode,
          category: item.category,
          unit: item.unit,
          costPrice: item.costPrice,
          sellingPrice: item.sellingPrice,
          stockQuantity: item.stockQuantity,
          expiryDate: expDate,
          status: 'active',
        });
      }
    });
    if (toCreate.length > 0) {
      await Product.insertMany(toCreate);
      inserted = toCreate.length;
    }
    await recordAuditLog({
      actorId: req.user?._id || req.user?.id || 'usr_super_1',
      actorName: req.user?.name || 'Naveed (Super Admin)',
      actorEmail: req.user?.email || 'web.naveedkhan@gmail.com',
      action: 'STARTER_CATALOG_DEPLOYED',
      targetTenantId: tenant._id,
      targetTenantName: tenant.name,
      details: { inserted },
      ipAddress: req.ip,
      userAgent: req.headers?.['user-agent'] || '',
    });

    res.status(200).json({
      success: true,
      message: `Loaded ${inserted} starter Supermart items into ${tenant.name}.`,
      inserted,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  recordAuditLog,
  getGlobalMetrics,
  getRecentActivities,
  getTenantsDirectory,
  createTenant,
  deleteTenant,
  updateTenantPlanAndLimits,
  updateTenantBusinessType,
  quickExtendSubscription,
  toggleStoreSuspension,
  toggleTenantAccessApproval,
  impersonateStore,
  purgeTenantData,
  getPaymentQueue,
  approvePayment,
  rejectPayment,
  reviewPayment,
  getBroadcasts,
  createOrUpdateBroadcast,
  deleteBroadcast,
  getActiveBroadcast,
  getAuditLogs,
  getPlansConfiguration,
  updatePlansConfiguration,
  getPlatformSettings,
  updatePlatformSettings,
  updateTenantFeatures,
  getStarterCatalog,
  addStarterCatalogItem,
  updateStarterCatalogItem,
  deleteStarterCatalogItem,
  applyStarterCatalogToTenant,
};
