import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  CheckCircle2,
  Sparkles,
  Zap,
  ShieldCheck,
  Save,
  Check,
  Layers,
  ArrowRight,
  Loader2,
  Plus,
  Sliders,
  ToggleLeft,
  ToggleRight,
  X,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { superAdminService } from '../../services/api';

/**
 * Safe number formatting helper that never throws TypeError: Cannot read properties of undefined (reading 'toLocaleString')
 */
export const formatNumber = (val) => {
  if (val === null || val === undefined || val === '') return '0';
  const num = Number(val);
  return isNaN(num) ? '0' : num.toLocaleString();
};

/**
 * Safe limit formatter (handling null, -1, >= 99999 as "Unlimited")
 */
export const formatLimitDisplay = (val, unit = '') => {
  if (
    val === null ||
    val === undefined ||
    val === '' ||
    val === -1 ||
    Number(val) >= 99999 ||
    String(val).toLowerCase() === 'unlimited'
  ) {
    return 'Unlimited';
  }
  const num = Number(val);
  if (isNaN(num)) return 'Unlimited';
  return `${num.toLocaleString()}${unit ? ` ${unit}` : ''}`;
};

/**
 * Normalizes plan objects from backend, localStorage, or seed data so missing
 * or differently-named properties (price, yearlyPrice, limits, etc.) are safely guaranteed.
 */
export const normalizePlan = (rawPlan = {}) => {
  if (!rawPlan || typeof rawPlan !== 'object') {
    return {
      id: `custom_${Math.random().toString(36).substring(2, 7)}`,
      name: 'Custom Tier',
      urdu: '',
      badge: 'Tier',
      monthlyPrice: 0,
      annualPrice: 0,
      yearlyPrice: 0,
      price: 0,
      maxProducts: 500,
      dailyBills: 200,
      maxUsers: 2,
      maxBranches: 1,
      activeSubscribers: 0,
      isActive: true,
      limits: { maxProducts: 500, dailyBills: 200, maxUsers: 2, maxBranches: 1 },
      features: [],
      description: 'Specialized business POS subscription tier.',
      color: 'from-indigo-500/20 to-purple-500/20 border-indigo-500/40 text-indigo-400',
      buttonColor: 'bg-indigo-600 hover:bg-indigo-500 text-white',
    };
  }

  const limits = rawPlan.limits && typeof rawPlan.limits === 'object' ? rawPlan.limits : {};

  // Resolve prices safely
  const rawMonthly = rawPlan.monthlyPrice ?? rawPlan.price ?? rawPlan.cost;
  const monthlyPrice = Number(rawMonthly ?? 0);

  const rawAnnual = rawPlan.annualPrice ?? rawPlan.yearlyPrice;
  const annualPrice = rawAnnual !== undefined && rawAnnual !== null
    ? Number(rawAnnual)
    : (monthlyPrice > 0 ? monthlyPrice * 10 : 0);
  const yearlyPrice = annualPrice;

  // Resolve limits safely (handling null, -1, or missing)
  const resolveLimit = (val, fallback = 0) => {
    if (val === null || val === undefined || val === '') return fallback;
    if (val === -1 || String(val).toLowerCase() === 'unlimited') return 99999;
    const num = Number(val);
    return isNaN(num) ? fallback : num;
  };

  const maxProducts = resolveLimit(rawPlan.maxProducts ?? limits.maxProducts, 500);
  const dailyBills = resolveLimit(rawPlan.dailyBills ?? limits.dailyBills ?? limits.dailyInvoices, 200);
  const maxUsers = resolveLimit(rawPlan.maxUsers ?? limits.maxUsers, 2);
  const maxBranches = resolveLimit(rawPlan.maxBranches ?? limits.maxBranches, 1);
  const activeSubscribers = Number(rawPlan.activeSubscribers ?? rawPlan.subscribersCount ?? 0) || 0;
  const isActive = rawPlan.isActive !== false;

  return {
    ...rawPlan,
    id: rawPlan.id || `plan_${Math.random().toString(36).substring(2, 9)}`,
    name: rawPlan.name || 'Subscription Plan',
    urdu: rawPlan.urdu || '',
    badge: rawPlan.badge || 'Tier',
    monthlyPrice: isNaN(monthlyPrice) ? 0 : Math.max(0, monthlyPrice),
    annualPrice: isNaN(annualPrice) ? 0 : Math.max(0, annualPrice),
    yearlyPrice: isNaN(yearlyPrice) ? 0 : Math.max(0, yearlyPrice),
    price: isNaN(monthlyPrice) ? 0 : Math.max(0, monthlyPrice),
    maxProducts,
    dailyBills,
    maxUsers,
    maxBranches,
    activeSubscribers,
    isActive,
    limits: {
      ...limits,
      maxProducts,
      dailyBills,
      maxUsers,
      maxBranches,
    },
    description: rawPlan.description || rawPlan.tagline || 'Specialized business POS subscription tier.',
    features: Array.isArray(rawPlan.features) ? rawPlan.features : [],
    color: rawPlan.color || 'from-indigo-500/20 to-purple-500/20 border-indigo-500/40 text-indigo-400',
    buttonColor: rawPlan.buttonColor || 'bg-indigo-600 hover:bg-indigo-500 text-white',
  };
};

export const initialIndustryPlans = {
  GENERAL_STORE: [
    {
      id: 'supermart_pro',
      name: 'Standard Plan',
      urdu: 'اسٹینڈرڈ پلان',
      badge: 'Standard Plan · Popular',
      monthlyPrice: 3200,
      annualPrice: 32000,
      maxProducts: 3500,
      dailyBills: 1000,
      maxUsers: 6,
      description: 'Standard Plan — Inventory Barcode Scanner, 30-day Expiry Watchdog, Loose KG/Grams, WhatsApp Digital Receipts & 80mm Urdu Khata.',
      color: 'from-emerald-500/20 to-cyan-500/20 border-emerald-500/60 text-emerald-300 ring-1 ring-emerald-500/30',
      buttonColor: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black',
    },
    {
      id: 'supermart_enterprise',
      name: 'Premium Plan',
      urdu: 'پریمیم پلان',
      badge: 'Premium Plan · Full VIP',
      monthlyPrice: 5800,
      annualPrice: 58000,
      maxProducts: 99999,
      dailyBills: 99999,
      maxUsers: 999,
      description: 'Premium Plan — All Standard features + Unlimited SKUs, Multi-Lane Cash & Carry terminals, Supplier GRN & Cloud JSON Backup.',
      color: 'from-emerald-600/20 to-blue-500/20 border-emerald-600/40 text-emerald-400',
      buttonColor: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    },
  ],
};

export const industryMetadata = [
  {
    id: 'GENERAL_STORE',
    label: 'Supermart & Cash & Carry',
    urdu: 'سپر مارکیٹ اور کیش اینڈ کیری',
    icon: '🛒',
  },
];

export const normalizeIndustryKey = () => {
  return 'GENERAL_STORE';
};

export const getStoreBusinessTiers = (businessType, configuredPlans = null) => {
  const normKey = normalizeIndustryKey(businessType);
  if (configuredPlans && Array.isArray(configuredPlans[normKey]) && configuredPlans[normKey].length > 0) {
    return sanitizeSupermartPlans(configuredPlans[normKey]);
  }
  try {
    const saved = localStorage.getItem('naveedpos_plans_pricing');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed[normKey]) && parsed[normKey].length > 0) {
        return sanitizeSupermartPlans(parsed[normKey]);
      }
    }
  } catch {}
  return sanitizeSupermartPlans(initialIndustryPlans[normKey] || initialIndustryPlans.GENERAL_STORE || []);
};

const sanitizeSupermartPlans = (rawList = []) => {
  const defaults = initialIndustryPlans.GENERAL_STORE.map(normalizePlan);
  const incoming = Array.isArray(rawList) ? rawList : [];
  const filtered = incoming.filter((p) => {
    if (!p || !p.id) return false;
    const idLow = String(p.id).toLowerCase();
    const nameLow = String(p.name || '').toLowerCase();
    return idLow !== 'supermart_starter' && !nameLow.includes('kiryana') && !nameLow.includes('neighborhood');
  });

  const merged = defaults.map((def) => {
    const match = filtered.find((p) => p.id === def.id);
    if (!match) return def;
    const matchNameLow = String(match.name || '').toLowerCase();
    const useCanonicalCopy =
      !match.name ||
      matchNameLow.includes('kiryana') ||
      matchNameLow === 'supermarket standard' ||
      matchNameLow === 'supermart & cash & carry standard' ||
      matchNameLow === 'cash & carry enterprise' ||
      matchNameLow === 'mega mart / cash & carry';
    return normalizePlan({
      ...def,
      ...match,
      name: useCanonicalCopy ? def.name : match.name,
      urdu: useCanonicalCopy ? def.urdu : match.urdu || def.urdu,
      badge: useCanonicalCopy ? def.badge : match.badge || def.badge,
      description: useCanonicalCopy ? def.description : match.description || def.description,
    });
  });

  const customExtras = filtered
    .filter((p) => !defaults.some((def) => def.id === p.id))
    .map(normalizePlan);

  return [...merged, ...customExtras];
};

const PlansAndPricing = ({ tenants: propTenants = [] }) => {
  const [activeModule] = useState('GENERAL_STORE');
  const [tenantsList, setTenantsList] = useState(Array.isArray(propTenants) ? propTenants : []);
  const [plansByModule, setPlansByModule] = useState(() => {
    try {
      const saved = localStorage.getItem('naveedpos_plans_pricing');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...initialIndustryPlans,
          GENERAL_STORE: sanitizeSupermartPlans(parsed.GENERAL_STORE),
        };
      }
    } catch {}
    const init = {};
    Object.keys(initialIndustryPlans).forEach((k) => {
      init[k] = initialIndustryPlans[k].map(normalizePlan);
    });
    return init;
  });
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedQuotaPlanId, setExpandedQuotaPlanId] = useState(null);
  const [trialActive, setTrialActive] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newPlan, setNewPlan] = useState({
    name: '',
    urdu: '',
    badge: 'Paid Plan',
    monthlyPrice: 3500,
    annualPrice: 35000,
    maxProducts: 2000,
    dailyBills: 500,
    maxUsers: 4,
    description: '',
  });

  useEffect(() => {
    if (Array.isArray(propTenants) && propTenants.length > 0) {
      setTenantsList(propTenants);
    }
  }, [propTenants]);

  useEffect(() => {
    if (Array.isArray(propTenants) && propTenants.length > 0) return;
    let mounted = true;
    superAdminService
      .getTenants({ status: 'all', plan: 'all' })
      .then((res) => {
        if (mounted && res?.data?.success && Array.isArray(res.data.tenants)) {
          setTenantsList(res.data.tenants);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [propTenants]);

  useEffect(() => {
    const loadBackendPlans = async () => {
      try {
        const res = await superAdminService.getPlans();
        if (res?.data?.plans) {
          const backendModulePlans = res.data.plans;
          setPlansByModule((prev) => ({
            ...prev,
            GENERAL_STORE: sanitizeSupermartPlans(
              backendModulePlans.GENERAL_STORE || prev.GENERAL_STORE
            ),
          }));
        }
      } catch {
        // Fallback to local state
      }
    };
    loadBackendPlans();
  }, []);

  const currentPlans = sanitizeSupermartPlans(
    plansByModule[activeModule] ||
    initialIndustryPlans[activeModule] ||
    plansByModule.GENERAL_STORE ||
    initialIndustryPlans.GENERAL_STORE ||
    []
  );

  // Live subscription breakdown across Free Trials vs 2 Paid Plans
  const subscriptionStats = React.useMemo(() => {
    const list = Array.isArray(tenantsList) ? tenantsList : [];
    const now = new Date();
    let trialStores = 0;
    let paidPlan1Stores = 0;
    let paidPlan2Stores = 0;
    let expiredStores = 0;

    list.forEach((t) => {
      const isExp =
        t.status === 'expired' ||
        t.status === 'suspended' ||
        (t.subscriptionExpiresAt && new Date(t.subscriptionExpiresAt) < now);
      if (isExp) {
        expiredStores++;
        return;
      }

      const planStr = String(t.plan || '').toLowerCase();
      const isTr =
        t.status === 'trial' ||
        planStr === 'trial' ||
        planStr === 'free' ||
        planStr.includes('trial');

      if (isTr) {
        trialStores++;
      } else if (
        planStr === 'supermart_enterprise' ||
        planStr === 'premium' ||
        planStr === 'yearly' ||
        planStr.includes('enterprise') ||
        planStr.includes('chain') ||
        planStr.includes('mega')
      ) {
        paidPlan2Stores++;
      } else {
        paidPlan1Stores++;
      }
    });

    return {
      totalStores: list.length,
      trialStores,
      paidPlan1Stores,
      paidPlan2Stores,
      totalPaidStores: paidPlan1Stores + paidPlan2Stores,
      expiredStores,
    };
  }, [tenantsList]);

  const handlePlanFieldChange = (id, field, value) => {
    setPlansByModule((prev) => {
      const activeList = (prev[activeModule] || initialIndustryPlans[activeModule] || []).map(normalizePlan);
      return {
        ...prev,
        [activeModule]: activeList.map((plan) => {
          if (plan.id !== id) return plan;
          const numVal = value === '' ? 0 : Number(value);
          const safeVal = isNaN(numVal) ? 0 : Math.max(0, numVal);
          const updated = {
            ...plan,
            [field]: safeVal,
          };
          if (field === 'monthlyPrice') updated.price = safeVal;
          if (field === 'annualPrice') updated.yearlyPrice = safeVal;
          if (['maxProducts', 'maxUsers', 'dailyBills', 'maxBranches'].includes(field)) {
            updated.limits = {
              ...(updated.limits || {}),
              [field]: safeVal,
            };
          }
          return normalizePlan(updated);
        }),
      };
    });
  };

  const handleTogglePlan = (id) => {
    setPlansByModule((prev) => {
      const activeList = (prev[activeModule] || initialIndustryPlans[activeModule] || []).map(normalizePlan);
      return {
        ...prev,
        [activeModule]: activeList.map((plan) =>
          plan.id === id ? { ...plan, isActive: plan.isActive === false } : plan
        ),
      };
    });
  };

  const handleAddCustomPlan = (e) => {
    e.preventDefault();
    if (!newPlan.name.trim()) return;
    const tierId = `${activeModule.toLowerCase()}_${Date.now().toString(36)}`;
    const created = normalizePlan({
      ...newPlan,
      id: tierId,
      monthlyPrice: Number(newPlan.monthlyPrice) || 0,
      annualPrice: Number(newPlan.annualPrice) || 0,
      maxProducts: Number(newPlan.maxProducts) || 500,
      dailyBills: Number(newPlan.dailyBills) || 200,
      maxUsers: Number(newPlan.maxUsers) || 2,
    });
    setPlansByModule((prev) => {
      const activeList = (prev[activeModule] || initialIndustryPlans[activeModule] || []).map(normalizePlan);
      return {
        ...prev,
        [activeModule]: [...activeList, created],
      };
    });
    setIsAddModalOpen(false);
    setNewPlan({
      name: '',
      urdu: '',
      badge: 'Custom Tier',
      monthlyPrice: 2500,
      annualPrice: 25000,
      maxProducts: 2000,
      dailyBills: 500,
      maxUsers: 4,
      description: '',
    });
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      localStorage.setItem('naveedpos_plans_pricing', JSON.stringify(plansByModule));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('naveedpos_plans_updated'));
      }
      await superAdminService.updatePlans({
        module: activeModule,
        plans: plansByModule[activeModule] || [],
        allPlans: plansByModule,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch {
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 overflow-x-hidden">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center space-x-2">
            <CreditCard className="w-5 h-5 text-indigo-500 dark:text-indigo-400 flex-shrink-0" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              SaaS Subscription Plans &amp; Pricing
            </h2>
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 dark:border-indigo-500/40 rounded-full">
              PKR Currency
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Configure monthly and annual subscription rates, barcode SKU quotas, and limits tailored exclusively for Pakistani Supermart &amp; Cash &amp; Carry stores.
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-bold text-xs rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs active:scale-[0.97] transition min-h-[44px]"
            title="Add Custom Tier for Supermart & Cash & Carry"
          >
            <Plus className="w-4 h-4 text-indigo-500" />
            <span>Add Plan Tier</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center space-x-2 px-4 py-2.5 bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-md active:scale-[0.97] transition min-h-[44px] disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Saving to Database...</span>
              </>
            ) : savedSuccess ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                <span>Settings Saved!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Plan Changes</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Single Active Business Module Banner: Supermart & Cash & Carry */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-xl shadow-sm flex-shrink-0">
            🛒
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-slate-900 dark:text-white">
                Supermart &amp; Cash &amp; Carry
              </span>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full border border-emerald-300/60 dark:border-emerald-700/60">
                سپر مارکیٹ اور کیش اینڈ کیری
              </span>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                Active SaaS Module
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              All subscription tiers below unlock Supermart POS, Inventory Barcode Scanner, Loose KG weights &amp; Khata workflows.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
            📷 Inventory Scanner
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
            ⚖️ Loose KG / Cartons
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
            ⏳ 30-Day Expiry Alert
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
            🧾 80mm Urdu Khata
          </span>
        </div>
      </div>

      {/* Live Free Trial vs 2 Paid Plans Subscription Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              1 Free Trial Plan (14 Days)
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {subscriptionStats.trialStores} Free Trials
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              Rs. 0 · Evaluation Stores
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              {currentPlans.length} Paid Plans Active
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {subscriptionStats.totalPaidStores} Paid Stores
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              Combined Commercial Licenses
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Paid Plan 1 · Standard
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {subscriptionStats.paidPlan1Stores} Stores
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Standard Plan (Rs. 3,200/mo)
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-xs">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Paid Plan 2 · Premium
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {subscriptionStats.paidPlan2Stores} Stores
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Premium Plan ({subscriptionStats.expiredStores} Expired)
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Plan Cards Grid: 14-Day Free Trial + 2 Paid Plans */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Card 1: 14-Day Free Trial */}
        <div
          className={`bg-white dark:bg-slate-900 border-2 border-amber-400/60 dark:border-amber-500/40 rounded-2xl p-5 flex flex-col justify-between transition relative overflow-hidden shadow-sm ${
            !trialActive ? 'opacity-70 grayscale-[20%]' : ''
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  Free Trial Plan
                </span>
                {!trialActive && (
                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                    Paused
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setTrialActive((prev) => !prev)}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1 transition"
                  title={trialActive ? 'Pause new 14-day free trials' : 'Enable 14-day free trials'}
                >
                  {trialActive ? (
                    <ToggleRight className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <ToggleLeft className="w-5 h-5 text-slate-400" />
                  )}
                </button>
                <span className="text-[10px] font-mono font-bold text-slate-400">
                  ID: trial
                </span>
              </div>
            </div>

            <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
              14-Day Free Trial
            </h3>
            <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mb-2 font-sans" dir="rtl">
              14 دن کا مفت ٹرائل — اسٹینڈرڈ اور پریمیم کے تمام فیچرز شامل ہیں
            </p>

            <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
              <span>{subscriptionStats.trialStores} Stores Active on Free Trial</span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
              Full-access 14-day evaluation: unlocks ALL Standard Plan &amp; Premium Plan features (WhatsApp Receipts, Scanner, Multi-Counter, GRN &amp; Backups).
            </p>

            <div className="space-y-2 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 rounded-xl border border-amber-200/80 dark:border-amber-800/60 mb-4">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Trial Cost</span>
                <span className="text-lg font-black text-amber-700 dark:text-amber-300">Rs. 0</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                <span>Evaluation Window</span>
                <span className="font-bold text-slate-900 dark:text-white">14 Days · All Features</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                <span>Upgrade Path</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">Standard Plan or Premium Plan</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1 border-b border-slate-100 dark:border-slate-800">
                <span>Max Products &amp; Khata</span>
                <span className="font-bold text-slate-900 dark:text-white">Unlimited (All Features)</span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1 border-b border-slate-100 dark:border-slate-800">
                <span>WhatsApp Digital Receipts</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1 border-b border-slate-100 dark:border-slate-800">
                <span>Multi-Counter &amp; GRN + Backup</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1">
                <span>80mm Urdu + Smart Khata</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTrialActive((prev) => !prev)}
            className="w-full mt-5 py-2.5 rounded-xl font-bold text-xs transition active:scale-[0.98] min-h-[44px] flex items-center justify-center space-x-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black"
          >
            <span>{trialActive ? '14-Day Free Trial Active' : 'Enable 14-Day Free Trial'}</span>
            <Sparkles className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Paid Plans (2 Core Plans + Any Custom Paid Plans) */}
        {(currentPlans || []).map((plan, idx) => {
          const isInactive = plan.isActive === false;
          const isExpandedQuota = expandedQuotaPlanId === plan.id;
          const subscriberCount =
            plan.id === 'supermart_pro' || idx === 0
              ? subscriptionStats.paidPlan1Stores
              : plan.id === 'supermart_enterprise' || idx === 1
                ? subscriptionStats.paidPlan2Stores
                : Number(plan.activeSubscribers || 0);

          return (
            <div
              key={plan.id}
              className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between transition relative overflow-hidden shadow-sm ${
                isInactive ? 'opacity-70 grayscale-[20%]' : ''
              } ${plan.color || ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white">
                      {plan.badge || `Paid Plan ${idx + 1}`}
                    </span>
                    {isInactive && (
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                        Inactive
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => handleTogglePlan(plan.id)}
                      className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1 transition"
                      title={isInactive ? 'Activate this tier' : 'Deactivate this tier'}
                    >
                      {isInactive ? (
                        <ToggleLeft className="w-5 h-5 text-slate-400" />
                      ) : (
                        <ToggleRight className="w-5 h-5 text-emerald-500" />
                      )}
                    </button>
                    <span className="text-[10px] font-mono font-bold text-slate-400">
                      ID: {plan.id}
                    </span>
                  </div>
                </div>

                <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {plan.name}
                </h3>
                {plan.urdu && (
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-2 font-sans" dir="rtl">
                    {plan.urdu}
                  </p>
                )}
                <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  <span>{subscriberCount} Stores on this Paid Plan</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mb-4 leading-relaxed">
                  {plan.description}
                </p>

                {/* Price Inputs */}
                <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800/80 mb-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Monthly Fee (PKR)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-slate-500">
                        Rs.
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={plan.monthlyPrice === 0 ? '' : plan.monthlyPrice}
                        placeholder="0"
                        onChange={(e) => handlePlanFieldChange(plan.id, 'monthlyPrice', e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Annual Fee (PKR - 2 Months Free)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-slate-500">
                        Rs.
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={plan.annualPrice === 0 ? '' : plan.annualPrice}
                        placeholder="0"
                        onChange={(e) => handlePlanFieldChange(plan.id, 'annualPrice', e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-base sm:text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                      />
                    </div>
                  </div>
                </div>

                {/* Plan Limits & Quota Displays */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Max Products</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatLimitDisplay(plan.maxProducts, 'SKUs')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Daily Billing Receipts</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatLimitDisplay(plan.dailyBills, 'Bills / Day')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Cashier Staff Logins</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatLimitDisplay(plan.maxUsers, 'Users')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Industry Specialized Module</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Full Access
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 py-1">
                    <span>WhatsApp Digital Receipts</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Included
                    </span>
                  </div>
                </div>

                {/* Optional Quota Editor Accordion */}
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setExpandedQuotaPlanId(isExpandedQuota ? null : plan.id)}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <Sliders className="w-3 h-3" />
                    <span>{isExpandedQuota ? 'Hide Quota Settings' : 'Customize Plan Quotas'}</span>
                  </button>

                  {isExpandedQuota && (
                    <div className="mt-2.5 p-3 bg-slate-100/80 dark:bg-slate-950/80 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 animate-fadeIn">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                          Max Products Quota (99999 = Unlimited)
                        </label>
                        <input
                          type="number"
                          value={plan.maxProducts === 0 ? '' : plan.maxProducts}
                          placeholder="e.g. 1000 or 99999"
                          onChange={(e) => handlePlanFieldChange(plan.id, 'maxProducts', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                          Daily Billing Receipts (99999 = Unlimited)
                        </label>
                        <input
                          type="number"
                          value={plan.dailyBills === 0 ? '' : plan.dailyBills}
                          placeholder="e.g. 200 or 99999"
                          onChange={(e) => handlePlanFieldChange(plan.id, 'dailyBills', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                          Cashier Staff Accounts (999 = Unlimited)
                        </label>
                        <input
                          type="number"
                          value={plan.maxUsers === 0 ? '' : plan.maxUsers}
                          placeholder="e.g. 5 or 999"
                          onChange={(e) => handlePlanFieldChange(plan.id, 'maxUsers', e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSave}
                className={`w-full mt-5 py-2.5 rounded-xl font-bold text-xs transition active:scale-[0.98] min-h-[44px] flex items-center justify-center space-x-1.5 ${
                  plan.buttonColor || 'bg-indigo-600 hover:bg-indigo-500 text-white'
                }`}
              >
                <span>Update {plan.name}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Add Custom Tier Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl p-6 relative">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Add New Plan Tier ({activeModule})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomPlan} className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Plan Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newPlan.name}
                    onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                    placeholder="e.g. Mart Ultra Wholesale"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Urdu Name (Optional)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={newPlan.urdu}
                    onChange={(e) => setNewPlan({ ...newPlan, urdu: e.target.value })}
                    placeholder="e.g. سپر ہول سیل پیکج"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tier Badge
                  </label>
                  <input
                    type="text"
                    value={newPlan.badge}
                    onChange={(e) => setNewPlan({ ...newPlan, badge: e.target.value })}
                    placeholder="e.g. B2B Special"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Monthly Fee (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newPlan.monthlyPrice}
                    onChange={(e) => setNewPlan({ ...newPlan, monthlyPrice: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Annual Fee (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newPlan.annualPrice}
                    onChange={(e) => setNewPlan({ ...newPlan, annualPrice: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Max Products (SKUs)
                  </label>
                  <input
                    type="number"
                    value={newPlan.maxProducts}
                    onChange={(e) => setNewPlan({ ...newPlan, maxProducts: e.target.value })}
                    placeholder="99999 = Unlimited"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Daily Bills Quota
                  </label>
                  <input
                    type="number"
                    value={newPlan.dailyBills}
                    onChange={(e) => setNewPlan({ ...newPlan, dailyBills: e.target.value })}
                    placeholder="99999 = Unlimited"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Staff Accounts
                  </label>
                  <input
                    type="number"
                    value={newPlan.maxUsers}
                    onChange={(e) => setNewPlan({ ...newPlan, maxUsers: e.target.value })}
                    placeholder="999 = Unlimited"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows="2"
                  value={newPlan.description}
                  onChange={(e) => setNewPlan({ ...newPlan, description: e.target.value })}
                  placeholder="Tailored for Pakistani Supermart & Cash & Carry retail operations..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold min-h-[40px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold min-h-[40px] shadow-sm"
                >
                  Create Plan Tier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlansAndPricing;
