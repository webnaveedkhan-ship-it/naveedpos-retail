// Subscription Plans Configuration & Limits for NaveedPOS Supermart & Cash & Carry SaaS
const SUBSCRIPTION_PLANS = {
  trial: {
    id: 'trial',
    name: '14-Day Free Trial',
    tagline: 'Unlocks ALL Standard Plan & Premium Plan features free for 14 days',
    price: 0,
    interval: '14 days',
    limits: {
      maxProducts: 999999,
      maxKhataCustomers: 999999,
      allowWhatsApp: true,
      allowBarcodeGen: true,
      allowFractionalUnits: true,
      allowDrawerReconciliation: true,
      allowBackupExport: true,
      allowCsvExport: true,
      allowSupplierGrn: true,
      allowMultiCounter: true,
    },
    features: [
      'Full 14-Day Access to ALL Standard & Premium Features',
      'Unlimited FMCG Products, Barcodes & Aisles',
      'Unlimited Customer Khata & Wasooli Accounts',
      'WhatsApp Digital Receipts & Direct Wa.me Link',
      'Printable Barcode Sticker Generator & Loose KG/Gram Scales',
      'Multi-Lane Cash & Carry Terminals & Staff RBAC',
      'Supplier Ledger, Goods Received Notes (GRN) & Cloud JSON Backup',
    ],
  },
  basic: {
    id: 'basic',
    name: 'Standard Plan',
    tagline: 'Ideal for neighborhood supermarts and busy grocery counters',
    price: 3200,
    interval: 'month',
    limits: {
      maxProducts: 3500,
      maxKhataCustomers: 10000,
      allowWhatsApp: true,
      allowBarcodeGen: true,
      allowFractionalUnits: true,
      allowDrawerReconciliation: true,
      allowBackupExport: false,
      allowCsvExport: true,
      allowSupplierGrn: false,
      allowMultiCounter: false,
    },
    features: [
      'Max 3,500 Supermart Products & Barcodes',
      'Up to 10,000 Customer Khata Accounts',
      'WhatsApp Digital Receipts & Khata Reminders',
      'Printable Barcode Sticker Generator',
      'Loose Weight Scales (KG/Grams) & Carton Unboxing',
      'Day-End Cash Drawer (Sham ka Hisaab) + CSV Export',
    ],
  },
  standard: {
    id: 'standard',
    name: 'Standard Plan',
    tagline: 'Paid Plan 1 — Complete Supermart POS, WhatsApp Receipts, Barcode Scanner & Smart Khata',
    price: 3200,
    interval: 'month',
    popular: true,
    limits: {
      maxProducts: 3500,
      maxKhataCustomers: 10000,
      allowWhatsApp: true,
      allowBarcodeGen: true,
      allowFractionalUnits: true,
      allowDrawerReconciliation: true,
      allowBackupExport: false,
      allowCsvExport: true,
      allowSupplierGrn: false,
      allowMultiCounter: false,
    },
    features: [
      'Max 3,500 Supermart Products & Barcodes',
      'Up to 10,000 Customer Khata Accounts',
      'WhatsApp Digital Receipts & Direct Customer Link',
      'Printable Barcode Sticker Generator',
      'Loose Weight Scales (KG/Grams) & Carton Unboxing',
      '30-Day Near-Expiry Watchdog & Day-End Cash Drawer',
      'Daily Store Expenses & CSV Report Export',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Premium Plan',
    tagline: 'Paid Plan 2 — Unlimited Cash & Carry hypermarkets, Multi-Counter, GRN & Cloud Backup',
    price: 5800,
    interval: 'month',
    limits: {
      maxProducts: 999999,
      maxKhataCustomers: 999999,
      allowWhatsApp: true,
      allowBarcodeGen: true,
      allowFractionalUnits: true,
      allowDrawerReconciliation: true,
      allowBackupExport: true,
      allowCsvExport: true,
      allowSupplierGrn: true,
      allowMultiCounter: true,
    },
    features: [
      'Unlimited Products, Barcodes & Aisles',
      'Unlimited Customer Khata Accounts',
      'All Standard Plan Features Included (incl. WhatsApp Receipts)',
      'Multi-Lane High-Speed Cashier Counters & Staff RBAC',
      'Full Supplier Ledger & Goods Received Notes (GRN)',
      'One-Click Full Shop Cloud JSON Backup & Data Export',
      'Priority 24/7 Phone & WhatsApp Support',
    ],
  },
};

// Single-Module Subscription Plans for NaveedPOS: Supermart & Cash & Carry
const MODULE_PLANS = {
  GENERAL_STORE: [
    {
      id: 'supermart_pro',
      name: 'Standard Plan',
      urdu: 'اسٹینڈرڈ پلان',
      tagline: 'Supermart POS, WhatsApp Digital Receipts, Barcode Scanner, Loose KG Scales & Smart Khata',
      monthlyPrice: 3200,
      yearlyPrice: 32000,
      badge: 'Standard Plan · Rs. 3,200',
      popular: true,
      limits: {
        maxProducts: 3500,
        maxKhataCustomers: 10000,
        allowWhatsApp: true,
        allowBarcodeGen: true,
        allowFractionalUnits: true,
        allowDrawerReconciliation: true,
        allowBackupExport: false,
        allowCsvExport: true,
        allowSupplierGrn: false,
        allowMultiCounter: false,
      },
      features: [
        { text: 'Up to 3,500 Products & 10,000 Khata Accounts', included: true },
        { text: 'Sub-Second Inventory Barcode Scanner & Checkout', included: true },
        { text: 'Expiry Date Watchdog (<30 Days Alert for Dairy/Bakery)', included: true },
        { text: 'Loose Weight Scales (KG/Grams) & Carton Unboxing', included: true },
        { text: 'WhatsApp Digital Receipts & Direct Customer Link', included: true },
        { text: 'Printable Product Barcode Stickers (Thermal & A4)', included: true },
        { text: 'Day-End Cash Drawer (شام کا حساب) & Expense Manager', included: true },
      ],
    },
    {
      id: 'supermart_enterprise',
      name: 'Premium Plan',
      urdu: 'پریمیم پلان',
      tagline: 'Unlimited Cash & Carry hypermarkets with Multi-Counter, Supplier GRN & Cloud JSON Backup',
      monthlyPrice: 5800,
      yearlyPrice: 58000,
      badge: 'Premium Plan · Rs. 5,800',
      limits: {
        maxProducts: 999999,
        maxKhataCustomers: 999999,
        allowWhatsApp: true,
        allowBarcodeGen: true,
        allowFractionalUnits: true,
        allowDrawerReconciliation: true,
        allowBackupExport: true,
        allowCsvExport: true,
        allowSupplierGrn: true,
        allowMultiCounter: true,
      },
      features: [
        { text: 'Unlimited FMCG Products, Barcodes & Khata Accounts', included: true },
        { text: 'All Standard Plan Features + WhatsApp Digital Receipts', included: true },
        { text: 'Multi-Lane High-Speed Barcode Cashier Terminals', included: true },
        { text: 'Advanced Expiry Management with Supplier Return Logs', included: true },
        { text: 'Pallet / Wholesale Tiered Price Multipliers', included: true },
        { text: 'Full Supplier Ledger & Goods Received Notes (GRN)', included: true },
        { text: 'Full Shop Cloud JSON Backup & VIP 24/7 Support', included: true },
      ],
    },
  ],
};

const getPlanLimits = (planId, businessType = 'GENERAL_STORE') => {
  const normalized = (planId || 'trial').toLowerCase();
  if (normalized === 'monthly') return SUBSCRIPTION_PLANS.standard.limits;
  if (normalized === 'yearly') return SUBSCRIPTION_PLANS.premium.limits;
  if (SUBSCRIPTION_PLANS[normalized]) return SUBSCRIPTION_PLANS[normalized].limits;

  // Search module plans
  let bType = (businessType || 'GENERAL_STORE').toUpperCase();
  if (bType === 'SUPERMARKET' || bType === 'KIRYANA') bType = 'GENERAL_STORE';
  const resolvedPlanId = normalized === 'supermart_starter' ? 'supermart_pro' : planId;
  const list = MODULE_PLANS[bType] || MODULE_PLANS.GENERAL_STORE;
  let match = list.find((p) => p.id === resolvedPlanId);

  if (!match) {
    for (const group of Object.values(MODULE_PLANS)) {
      match = group.find((p) => p.id === planId);
      if (match) break;
    }
  }

  if (match) return match.limits;

  return SUBSCRIPTION_PLANS.trial.limits;
};

const getModulePlans = (businessType = 'GENERAL_STORE') => {
  let bType = (businessType || 'GENERAL_STORE').toUpperCase();
  if (bType === 'SUPERMARKET' || bType === 'KIRYANA') bType = 'GENERAL_STORE';
  return MODULE_PLANS[bType] || MODULE_PLANS.GENERAL_STORE;
};

const resolveEffectivePlanLimits = (planId, existingLimits = null, businessType = 'GENERAL_STORE') => {
  const canonical = getPlanLimits(planId, businessType);
  const normalizedPlan = String(planId || 'trial').toLowerCase();

  if (!existingLimits || typeof existingLimits !== 'object') {
    return { ...canonical };
  }

  // Strictly enforce each plan tier's feature flags (Trial = all features; Standard = Standard-only; Premium = all features)
  // while preserving legitimate numeric overrides from Super Admin (ignoring stale legacy 1500/50 trial defaults).
  const isLegacyStaleQuota =
    normalizedPlan === 'trial' ||
    ((existingLimits.maxProducts === 1500 || existingLimits.maxProducts === 300) &&
      (existingLimits.maxKhataCustomers === 50 || existingLimits.maxKhataCustomers === 10000));

  return {
    ...canonical,
    maxProducts:
      !isLegacyStaleQuota && typeof existingLimits.maxProducts === 'number' && existingLimits.maxProducts > 0
        ? existingLimits.maxProducts
        : canonical.maxProducts,
    maxKhataCustomers:
      !isLegacyStaleQuota && typeof existingLimits.maxKhataCustomers === 'number' && existingLimits.maxKhataCustomers > 0
        ? existingLimits.maxKhataCustomers
        : canonical.maxKhataCustomers,
  };
};

module.exports = {
  SUBSCRIPTION_PLANS,
  MODULE_PLANS,
  getPlanLimits,
  resolveEffectivePlanLimits,
  getModulePlans,
};
