/**
 * Canonical Multi-Vertical Business Module Registry for NaveedPOS.
 * Single source of truth for vertical normalization, module categories,
 * feature flags, and backward-compatible tenant feature gating.
 */

const BUSINESS_MODULES = {
  SUPERMARKET: {
    id: 'SUPERMARKET',
    aliases: ['SUPERMARKET', 'GENERAL_STORE', 'KIRANA', 'MART', 'SUPERMART'],
    label: 'Supermarket / Kiryana Mart',
    urduLabel: 'سپر مارٹ / کریانہ',
    categories: [
      'Aata, Rice & Grains',
      'Cooking Oil & Ghee',
      'Dairy & Eggs',
      'Beverages & Tea',
      'Spices & Masala',
      'Snacks & Biscuits',
      'Pulses & Lentils',
      'Personal & Home Care',
      'Frozen & Bakery',
      'Other Grocery',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: true,
      expiryTracking: true,
      batchTracking: false,
      variantMatrix: false,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: false,
      bulkCartonMath: true,
      attarVolumeUnits: false,
      fractionalDispensing: false,
    },
  },
  GENERAL_STORE: {
    id: 'GENERAL_STORE',
    aliases: ['GENERAL_STORE', 'SUPERMARKET', 'KIRANA', 'MART'],
    label: 'General Store / Kiryana',
    urduLabel: 'جنرل سٹور / کریانہ',
    categories: [
      'Aata, Rice & Grains',
      'Cooking Oil & Ghee',
      'Dairy & Eggs',
      'Beverages & Tea',
      'Spices & Masala',
      'Snacks & Biscuits',
      'Pulses & Lentils',
      'Personal & Home Care',
      'Other Grocery',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: true,
      expiryTracking: true,
      batchTracking: false,
      variantMatrix: false,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: false,
      bulkCartonMath: true,
      attarVolumeUnits: false,
      fractionalDispensing: false,
    },
  },
  FOOTWEAR: {
    id: 'FOOTWEAR',
    aliases: ['FOOTWEAR', 'SHOES'],
    label: 'Footwear & Shoes',
    urduLabel: 'جوتوں کا کاروبار',
    categories: [
      'Men Shoes',
      'Women Shoes',
      'Kids Shoes',
      'Peshawari Chappal',
      'Khussa & Traditional',
      'Sandals & Slippers',
      'Sneakers & Sports',
      'School Shoes',
      'Bags & Accessories',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: false,
      expiryTracking: false,
      batchTracking: false,
      variantMatrix: true,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: false,
      bulkCartonMath: false,
      attarVolumeUnits: false,
      fractionalDispensing: false,
    },
  },
  GARMENTS: {
    id: 'GARMENTS',
    aliases: ['GARMENTS', 'CLOTHING', 'APPAREL', 'FASHION'],
    label: 'Garments & Boutique',
    urduLabel: 'کپڑے اور بوتیک',
    categories: [
      'Unstitched Suits (3-Pc / 2-Pc)',
      'Ready-to-Wear / Pret',
      'Shalwar Kameez / Kurta',
      'Menswear & Waistcoats',
      'Kidswear',
      'Bridal & Formal',
      'Dupatta & Shawls',
      'Bottoms & Trousers',
      'Winter Collection',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: false,
      expiryTracking: false,
      batchTracking: false,
      variantMatrix: true,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: false,
      bulkCartonMath: false,
      attarVolumeUnits: false,
      fractionalDispensing: false,
    },
  },
  PERFUME: {
    id: 'PERFUME',
    aliases: ['PERFUME', 'PERFUMERY', 'ATTAR', 'FRAGRANCE'],
    label: 'Perfumes & Attar',
    urduLabel: 'عطر اور پرفیوم',
    categories: [
      'Concentrated Attar Oil',
      'Arabic Oud & Bakhoor',
      'EDP / Designer Perfumes',
      'Inspired Impressions',
      'Body Sprays & Deodorants',
      'Gift Sets & Hampers',
      'Car & Room Fragrances',
      'Empty Bottles & Atomizers',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: true,
      expiryTracking: false,
      batchTracking: true,
      variantMatrix: true,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: false,
      bulkCartonMath: false,
      attarVolumeUnits: true,
      fractionalDispensing: false,
    },
  },
  COSMETICS: {
    id: 'COSMETICS',
    aliases: ['COSMETICS', 'BEAUTY', 'SALON', 'SKINCARE'],
    label: 'Cosmetics & Beauty',
    urduLabel: 'کاسمیٹکس اور بیوٹی',
    categories: [
      'Foundation & Base',
      'Lipstick & Lip Care',
      'Eyes & Lashes',
      'Skincare & Serums',
      'Hair Care & Styling',
      'Nail Care',
      'Bridal & Mehndi',
      'Makeup Tools & Brushes',
      'Fragrance & Mist',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: false,
      expiryTracking: true,
      batchTracking: true,
      variantMatrix: true,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: false,
      bulkCartonMath: false,
      attarVolumeUnits: false,
      fractionalDispensing: false,
    },
  },
  RESTAURANT_CAFE: {
    id: 'RESTAURANT_CAFE',
    aliases: ['RESTAURANT_CAFE', 'RESTAURANT', 'CAFE', 'BAKERY', 'FOOD', 'HOTEL'],
    label: 'Restaurant, Cafe & Fast Food',
    urduLabel: 'ریسٹورنٹ اور کیفے',
    categories: [
      'Karahi & Handi',
      'BBQ & Tikka',
      'Biryani & Pulao',
      'Burgers & Sandwiches',
      'Pizza & Pasta',
      'Chai, Coffee & Shakes',
      'Naan, Roti & Sides',
      'Desserts & Sweets',
      'Deals & Combos',
    ],
    defaultFeatures: {
      barcodeScanning: false,
      looseWeightUnits: false,
      expiryTracking: false,
      batchTracking: false,
      variantMatrix: false,
      kitchenOrderTicket: true,
      tableManagement: true,
      wholesaleTierPricing: false,
      bulkCartonMath: false,
      attarVolumeUnits: false,
      fractionalDispensing: false,
    },
  },
  PHARMACY: {
    id: 'PHARMACY',
    aliases: ['PHARMACY', 'MEDICAL', 'MEDICAL_STORE', 'CHEMIST'],
    label: 'Pharmacy & Medical Store',
    urduLabel: 'فارمیسی / میڈیکل سٹور',
    categories: [
      'Tablets & Capsules',
      'Syrups & Suspensions',
      'Injections & Drips',
      'Drops & Inhalers',
      'Creams & Ointments',
      'Antibiotics & Rx',
      'Surgical & First Aid',
      'Baby Care & Milk',
      'Vitamins & Supplements',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: false,
      expiryTracking: true,
      batchTracking: true,
      variantMatrix: false,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: false,
      bulkCartonMath: true,
      attarVolumeUnits: false,
      fractionalDispensing: true,
    },
  },
  WHOLESALE: {
    id: 'WHOLESALE',
    aliases: ['WHOLESALE', 'DISTRIBUTION', 'TRADER', 'DEALER', 'GODOWN'],
    label: 'Wholesale & Distribution',
    urduLabel: 'ہول سیل اور ڈسٹری بیوشن',
    categories: [
      'Beverages & Juices (Cartons)',
      'Cooking Oil & Ghee (Tins/Cartons)',
      'Snacks, Confectionery & Biscuits',
      'Rice, Sugar & Flour (Bags)',
      'Detergents & Soaps (Cases)',
      'Spices & Pulses (Sacks)',
      'Disposable & Packaging',
      'General Wholesale Lots',
    ],
    defaultFeatures: {
      barcodeScanning: true,
      looseWeightUnits: false,
      expiryTracking: true,
      batchTracking: true,
      variantMatrix: false,
      kitchenOrderTicket: false,
      tableManagement: false,
      wholesaleTierPricing: true,
      bulkCartonMath: true,
      attarVolumeUnits: false,
      fractionalDispensing: false,
    },
  },
};

const ALIAS_LOOKUP = Object.values(BUSINESS_MODULES).reduce((acc, mod) => {
  acc[mod.id] = mod.id;
  for (const alias of mod.aliases || []) {
    if (!acc[alias]) acc[alias] = mod.id;
  }
  return acc;
}, {});

const VALID_BUSINESS_TYPES = Object.keys(BUSINESS_MODULES);

const INDUSTRY_CATEGORIES = VALID_BUSINESS_TYPES.reduce((acc, key) => {
  acc[key] = BUSINESS_MODULES[key].categories;
  return acc;
}, {});

const normalizeBusinessType = () => {
  // Single active SaaS vertical: all stores run exclusively on Supermart & Cash & Carry
  return 'SUPERMARKET';
};

const getModuleDefinition = (businessType) => {
  const normalized = normalizeBusinessType(businessType, 'SUPERMARKET');
  return BUSINESS_MODULES[normalized] || BUSINESS_MODULES.SUPERMARKET;
};

const getModuleCategories = (businessType) => {
  return [...getModuleDefinition(businessType).categories];
};

/**
 * Computes backward-compatible active module features & enabled modules for any tenant.
 * Legacy tenants and trial stores missing `enabledFeatures` or `enabledModules`
 * safely receive full default features for their active businessType.
 */
const resolveTenantModuleContext = (tenantOrPlain = {}) => {
  const activeBusinessType = normalizeBusinessType(tenantOrPlain.businessType, 'SUPERMARKET');
  const modDef = getModuleDefinition(activeBusinessType);
  const planLimits = tenantOrPlain.planLimits || {};

  const storedFeatures =
    tenantOrPlain.enabledFeatures && typeof tenantOrPlain.enabledFeatures === 'object'
      ? tenantOrPlain.enabledFeatures
      : {};

  // Backward-compatible feature resolution:
  // explicit stored boolean wins; otherwise use module defaults (with planLimits respect where applicable)
  const resolvedFeatures = {
    ...modDef.defaultFeatures,
    barcodeScanning:
      storedFeatures.barcodeScanning !== undefined
        ? Boolean(storedFeatures.barcodeScanning)
        : planLimits.allowBarcodeGen !== false && Boolean(modDef.defaultFeatures.barcodeScanning),
    looseWeightUnits:
      storedFeatures.looseWeightUnits !== undefined
        ? Boolean(storedFeatures.looseWeightUnits)
        : planLimits.allowFractionalUnits !== false && Boolean(modDef.defaultFeatures.looseWeightUnits),
    whatsappReceipts:
      storedFeatures.whatsappReceipts !== undefined
        ? Boolean(storedFeatures.whatsappReceipts)
        : planLimits.allowWhatsApp !== false,
    ...storedFeatures,
  };

  const storedModules = Array.isArray(tenantOrPlain.enabledModules)
    ? tenantOrPlain.enabledModules.map((m) => normalizeBusinessType(m, activeBusinessType)).filter(Boolean)
    : [];

  const enabledModules = Array.from(new Set([activeBusinessType, ...storedModules]));

  return {
    activeBusinessType,
    moduleLabel: modDef.label,
    urduLabel: modDef.urduLabel,
    categories: modDef.categories,
    enabledModules,
    enabledFeatures: resolvedFeatures,
    isTrial: tenantOrPlain.status === 'trial' || tenantOrPlain.plan === 'trial',
  };
};

/**
 * Express middleware factory to guard future module-specific routes cleanly.
 * Never blocks trial or legacy tenants unless an explicit override disables the feature.
 */
const requireModuleFeature = (featureKey) => (req, res, next) => {
  const tenant = req.tenant || req.user?.tenant || req.user || {};
  if (req.user?.role === 'SUPER_ADMIN' || req.user?.role === 'superadmin') return next();
  const ctx = resolveTenantModuleContext(tenant);
  if (featureKey && ctx.enabledFeatures[featureKey] === false) {
    return res.status(403).json({
      success: false,
      message: `Feature '${featureKey}' is not enabled for your ${ctx.moduleLabel} plan.`,
    });
  }
  req.moduleContext = ctx;
  return next();
};

module.exports = {
  BUSINESS_MODULES,
  VALID_BUSINESS_TYPES,
  INDUSTRY_CATEGORIES,
  normalizeBusinessType,
  getModuleDefinition,
  getModuleCategories,
  resolveTenantModuleContext,
  requireModuleFeature,
};
