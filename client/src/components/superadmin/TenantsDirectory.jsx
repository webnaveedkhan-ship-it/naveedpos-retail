import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Building2,
  MessageSquare,
  Clock,
  Lock,
  Unlock,
  Check,
  UserCheck,
  Calendar,
  Layers,
  RotateCcw,
  Trash2,
  Plus,
  ExternalLink,
  Store,
  User,
  Sparkles,
  Zap,
  X,
} from 'lucide-react';
import { superAdminService } from '../../services/api';
import {
  initialIndustryPlans,
  normalizeIndustryKey,
  getStoreBusinessTiers,
  formatNumber,
  normalizePlan,
} from './PlansAndPricing';

const getBusinessTypeBadge = () => {
  return {
    icon: '🛒',
    label: 'Supermart & Cash & Carry',
    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  };
};

const getTrialDaysRemaining = (tenant) => {
  const isTrial = tenant.status === 'trial' || tenant.plan === 'trial';
  if (!isTrial) return null;
  if (tenant.subscriptionExpiresAt) {
    const diff = new Date(tenant.subscriptionExpiresAt).getTime() - Date.now();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? `${days}d trial left` : 'Trial Expired';
  }
  return '14d trial left';
};

const TenantsDirectory = ({
  tenants = [],
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  planFilter,
  setPlanFilter,
  onToggleStatus,
  onToggleApproval,
  onQuickExtend,
  onActivateAnnual,
  onQuickPlanChange,
  onUpdateBusinessType,
  onOpenPlanModal,
  onImpersonate,
  onOpenPurgeModal,
  onDeleteTenant,
  onOpenAddModal,
}) => {
  const [activeDropdownTenant, setActiveDropdownTenant] = useState(null);
  const [plansByModule, setPlansByModule] = useState(() => {
    try {
      const saved = localStorage.getItem('naveedpos_plans_pricing');
      if (saved) {
        return { ...initialIndustryPlans, ...JSON.parse(saved) };
      }
    } catch {}
    return initialIndustryPlans;
  });
  const [localBusinessTypes, setLocalBusinessTypes] = useState({});
  const [localPlans, setLocalPlans] = useState({});
  const [localSearch, setLocalSearch] = useState(searchTerm || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchTerm || '');

  useEffect(() => {
    setLocalSearch(searchTerm || '');
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(localSearch);
      if (setSearchTerm && localSearch !== searchTerm) {
        setSearchTerm(localSearch);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [localSearch]);

  // Instant client-side search & filter over all synced stores (never stalls or drops results)
  const filteredTenants = useMemo(() => {
    const list = Array.isArray(tenants) ? tenants : [];
    const q = (localSearch || debouncedSearch || '').trim().toLowerCase();
    const stTarget = String(statusFilter || 'all').toLowerCase();
    const plTarget = String(planFilter || 'all').toLowerCase();
    const now = Date.now();

    return list.filter((t) => {
      if (!t) return false;
      if (q) {
        const haystack = [
          t.name,
          t.slug,
          t.ownerName,
          t.ownerEmail,
          t.phone,
          t.ownerPhone,
          t.city,
          t.plan,
          t.tierId,
          t.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      const rawStatus = String(t.status || '').toLowerCase();
      const expMs = t.subscriptionExpiresAt ? new Date(t.subscriptionExpiresAt).getTime() : null;
      const isDateExpired = Boolean(expMs && !isNaN(expMs) && expMs < now);
      const effectiveStatus =
        rawStatus === 'suspended'
          ? 'suspended'
          : rawStatus === 'expired' || isDateExpired
          ? 'expired'
          : rawStatus || 'active';

      if (stTarget !== 'all') {
        if (stTarget === 'expired') {
          if (effectiveStatus !== 'expired') return false;
        } else if (rawStatus !== stTarget) {
          return false;
        }
      }

      if (plTarget !== 'all') {
        const pLower = String(t.tierId || t.plan || '').toLowerCase();
        const isTrialStore = rawStatus === 'trial' || pLower.includes('trial') || pLower === 'free';
        if (plTarget === 'trial') {
          if (!isTrialStore) return false;
        } else if (plTarget === 'standard') {
          if (
            isTrialStore ||
            !(
              pLower.includes('standard') ||
              pLower.includes('pro') ||
              pLower.includes('basic') ||
              pLower.includes('starter')
            )
          ) {
            return false;
          }
        } else if (plTarget === 'enterprise') {
          if (
            isTrialStore ||
            !(
              pLower.includes('enterprise') ||
              pLower.includes('premium') ||
              pLower.includes('mega') ||
              pLower.includes('yearly')
            )
          ) {
            return false;
          }
        }
      }

      return true;
    });
  }, [tenants, localSearch, debouncedSearch, statusFilter, planFilter]);

  const handleResetFilters = () => {
    setLocalSearch('');
    setDebouncedSearch('');
    setSearchTerm?.('');
    setStatusFilter?.('all');
    setPlanFilter?.('all');
  };

  useEffect(() => {
    let isMounted = true;
    const fetchBackendPlans = async () => {
      try {
        const res = await superAdminService.getPlans();
        if (res?.data?.success && res.data.plans && isMounted) {
          const normalized = {};
          Object.keys(res.data.plans).forEach((k) => {
            if (Array.isArray(res.data.plans[k])) {
              normalized[k] = res.data.plans[k].map(normalizePlan);
            }
          });
          setPlansByModule((prev) => ({
            ...prev,
            ...normalized,
          }));
          localStorage.setItem('naveedpos_plans_pricing', JSON.stringify(normalized));
        }
      } catch (err) {
        // Fallback to initialIndustryPlans
      }
    };
    fetchBackendPlans();

    const handlePlansUpdated = () => {
      try {
        const saved = localStorage.getItem('naveedpos_plans_pricing');
        if (saved && isMounted) {
          const parsed = JSON.parse(saved);
          const normalized = {};
          Object.keys(parsed).forEach((k) => {
            if (Array.isArray(parsed[k])) {
              normalized[k] = parsed[k].map(normalizePlan);
            }
          });
          setPlansByModule((prev) => ({ ...prev, ...normalized }));
        }
      } catch {}
    };

    window.addEventListener('storage', handlePlansUpdated);
    window.addEventListener('naveedpos_plans_updated', handlePlansUpdated);
    return () => {
      isMounted = false;
      window.removeEventListener('storage', handlePlansUpdated);
      window.removeEventListener('naveedpos_plans_updated', handlePlansUpdated);
    };
  }, []);

  const handleBusinessTypeChange = (tenantId, newType) => {
    setLocalBusinessTypes((prev) => ({ ...prev, [tenantId]: newType }));
    if (onUpdateBusinessType) {
      onUpdateBusinessType(tenantId, newType);
    }
  };

  const getEffectiveBusinessType = (tenant) => {
    return localBusinessTypes[tenant._id] || tenant.businessType || 'GENERAL_STORE';
  };

  const getStorePlansForTenant = (tenant) => {
    const bType = getEffectiveBusinessType(tenant);
    return getStoreBusinessTiers(bType, plansByModule);
  };

  const getResolvedPlanValue = (tenant, storePlans) => {
    if (localPlans[tenant._id]) {
      return localPlans[tenant._id];
    }
    if (tenant.status === 'trial' || tenant.plan === 'trial') {
      return 'trial';
    }
    if (tenant.tierId && storePlans.some((p) => p.id === tenant.tierId)) {
      return tenant.tierId;
    }
    if (tenant.plan && storePlans.some((p) => p.id === tenant.plan)) {
      return tenant.plan;
    }
    const planLower = String(tenant.plan || '').toLowerCase();
    if (planLower.includes('premium') || planLower.includes('enterprise') || planLower === 'yearly') {
      return storePlans[1]?.id || 'supermart_enterprise';
    }
    if (
      planLower.includes('standard') ||
      planLower.includes('pro') ||
      planLower.includes('basic') ||
      planLower.includes('starter') ||
      planLower === 'monthly'
    ) {
      return storePlans[0]?.id || 'supermart_pro';
    }
    return storePlans[0]?.id || 'trial';
  };

  const handlePlanChangeSelect = (tenant, selectedValue, storePlans) => {
    setLocalPlans((prev) => ({ ...prev, [tenant._id]: selectedValue }));
    if (selectedValue === 'trial') {
      if (onQuickPlanChange) {
        onQuickPlanChange(tenant._id, {
          plan: 'trial',
          tierId: 'trial',
          status: 'trial',
          extendDays: 14,
        });
      }
      return;
    }

    const tierIndex = storePlans.findIndex((p) => p.id === selectedValue);
    const isPremium = tierIndex >= 1 || String(selectedValue).toLowerCase().includes('enterprise') || String(selectedValue).toLowerCase().includes('premium');
    const selectedTier = storePlans[tierIndex] || storePlans[0];

    if (onQuickPlanChange) {
      onQuickPlanChange(tenant._id, {
        plan: isPremium ? 'supermart_enterprise' : 'supermart_pro',
        tierId: selectedTier.id,
        status: 'active',
        extendDays: 30,
        customLimits: {
          maxProducts: selectedTier.maxProducts >= 99999 ? 999999 : selectedTier.maxProducts,
          dailyBills: selectedTier.dailyBills >= 99999 ? 999999 : selectedTier.dailyBills,
          maxUsers: selectedTier.maxUsers >= 999 ? 999 : selectedTier.maxUsers,
        },
      });
    }
  };

  const getPlanBadge = (tenant, storePlans) => {
    const selected = getResolvedPlanValue(tenant, storePlans);
    if (selected === 'trial') {
      return {
        text: '14-DAY FREE TRIAL',
        color: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700',
      };
    }

    const tierIndex = storePlans.findIndex((p) => p.id === selected);
    const low = String(selected).toLowerCase();
    const isPremium = tierIndex >= 1 || low.includes('enterprise') || low.includes('premium') || low.includes('yearly');

    if (!isPremium) {
      return {
        text: 'STANDARD PLAN',
        color: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800',
      };
    }

    return {
      text: 'PREMIUM PLAN',
      color: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-800',
    };
  };

  return (
    <div className="space-y-6">
      {/* Top Controls: Search, Filters & Action */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm dark:shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full md:w-96 flex-shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by store name, owner, phone, slug..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-full pl-10 pr-24 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  setSearchTerm?.('');
                }}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 font-mono">
              {filteredTenants.length}/{tenants.length}
            </span>
          </div>
        </div>

        {/* Status & Plan Filters */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700/60">
            {['all', 'active', 'trial', 'pending', 'expired', 'suspended'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg capitalize transition ${
                  statusFilter === st
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Plan Pills */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700/60">
            {[
              { id: 'all', label: 'All' },
              { id: 'trial', label: '14-Day Trial' },
              { id: 'standard', label: 'Standard Plan' },
              { id: 'enterprise', label: 'Premium Plan' },
            ].map((pl) => (
              <button
                key={pl.id}
                onClick={() => setPlanFilter(pl.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                  planFilter === pl.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {pl.label}
              </button>
            ))}
          </div>

          <button
            onClick={onOpenAddModal}
            className="flex items-center space-x-1.5 px-4 py-2 bg-gradient-to-r from-brand-600 to-emerald-600 hover:from-brand-500 hover:to-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-brand-600/30 transition min-h-[40px] active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Store</span>
          </button>
        </div>
      </div>

      {/* Tenants View: Responsive Cards (< xl) + Compact Zero-Overflow Desktop Table (xl+) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm dark:shadow-md overflow-hidden">
        {/* Mobile / Tablet / Small-Laptop Card Grid (< 1280px) */}
        <div className="xl:hidden p-3 sm:p-4">
          {filteredTenants.length === 0 ? (
            <div className="py-12 text-center text-slate-500 p-4 space-y-2.5">
              <Building2 className="w-8 h-8 mx-auto mb-1 opacity-40 text-slate-400" />
              <p className="font-semibold text-sm">
                {tenants.length === 0
                  ? 'No registered Supermart stores yet'
                  : 'No registered stores matching your filters'}
              </p>
              {tenants.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition"
                >
                  Reset Filters ({tenants.length} Total)
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredTenants.map((t) => (
                <div
                  key={t._id}
                  className="p-3.5 sm:p-4 space-y-3 rounded-2xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 flex flex-col justify-between min-w-0"
                >
                  <div className="space-y-3 min-w-0">
                    {/* Header: Shop Name & Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-black text-slate-900 dark:text-white text-sm truncate">{t.name}</h4>
                        <div className="text-xs text-slate-700 dark:text-slate-300 font-semibold mt-0.5 truncate">
                          👤 {t.ownerName || 'Store Admin'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex flex-wrap items-center gap-x-1">
                          <span className="truncate">{t.slug}</span>
                          <span>•</span>
                          <span>{t.city || 'Pakistan'}</span>
                          <span>•</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            {t.counters || t.maxUsers || 2} Counters
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <button
                          onClick={() => onToggleStatus(t._id, t.status)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition inline-flex items-center space-x-1 shadow-xs ${
                            t.status === 'active'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : t.status === 'trial'
                              ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                              : t.status === 'pending'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                              : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          {t.status === 'suspended' ? <Lock className="w-3 h-3" /> : t.status === 'pending' ? <Clock className="w-3 h-3" /> : <Check className="w-3 h-3" />}
                          <span>{t.status}</span>
                        </button>
                        {onToggleApproval && (
                          <button
                            type="button"
                            onClick={() => onToggleApproval(t._id, t.isApproved !== false && t.accessAllowed !== false)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border transition inline-flex items-center space-x-1 ${
                              t.isApproved !== false && t.accessAllowed !== false
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300'
                                : 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 hover:text-emerald-800 dark:hover:text-emerald-300'
                            }`}
                            title={
                              t.isApproved !== false && t.accessAllowed !== false
                                ? 'Approved for Sign-In. Click to Revoke.'
                                : 'Sign-In Blocked / Pending. Click to Approve.'
                            }
                          >
                            {t.isApproved !== false && t.accessAllowed !== false ? (
                              <>
                                <Unlock className="w-2.5 h-2.5" />
                                <span>Approved</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-2.5 h-2.5" />
                                <span>Approve</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Business Model Badge */}
                    {(() => {
                      const effectiveType = getEffectiveBusinessType(t);
                      const bBadge = getBusinessTypeBadge(effectiveType);
                      return (
                        <div className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-slate-900/70 p-2 rounded-xl border border-slate-200 dark:border-slate-800">
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border inline-flex items-center space-x-1 ${bBadge.color}`}>
                            <span>{bBadge.icon}</span>
                            <span>{bBadge.label}</span>
                          </span>
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            {t.usage?.productsUsageText || `${t.usage?.products || 0} products`}
                          </span>
                        </div>
                      );
                    })()}

                    {/* Owner & WhatsApp */}
                    <div className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-slate-900/80 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="truncate min-w-0">
                        <div className="text-slate-800 dark:text-slate-300 font-medium truncate">{t.ownerEmail}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">{t.phone || 'No phone'}</div>
                      </div>
                      {t.whatsappUrl && (
                        <a
                          href={t.whatsappUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1 shadow-sm flex-shrink-0"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </a>
                      )}
                    </div>

                    {/* Plan Tier & Expiry */}
                    {(() => {
                      const effectiveType = getEffectiveBusinessType(t);
                      const storePlans = getStorePlansForTenant(t);
                      const planValue = getResolvedPlanValue(t, storePlans);
                      const badge = getPlanBadge(t, storePlans, effectiveType);
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 bg-white dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 min-w-0">
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase">
                                Plan
                              </span>
                              <span className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider truncate ${badge.color}`}>
                                {badge.text}
                              </span>
                            </div>
                            <select
                              value={planValue}
                              onChange={(e) => handlePlanChangeSelect(t, e.target.value, storePlans)}
                              className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-white focus:ring-1 focus:ring-brand-500 cursor-pointer"
                              title="Select Subscription Plan or 14-Day Free Trial"
                            >
                              <option value="trial">
                                ✨ 14-Day Free Trial {getTrialDaysRemaining(t) ? `(${getTrialDaysRemaining(t)})` : ''}
                              </option>
                              {storePlans.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} (Rs. {formatNumber(p.monthlyPrice)}/mo)
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="p-2.5 bg-white dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800">
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold uppercase mb-1">
                              Validity Status
                            </span>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              {t.subscriptionExpiresAt
                                ? new Date(t.subscriptionExpiresAt).toLocaleDateString('en-PK', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : 'No Expiry'}
                            </div>
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold flex items-center space-x-1 mt-0.5">
                              <Clock className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{t.expiryCountdownText}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Quick Extend (+7d / +14d / +30d / 1-Yr) & Actions Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                    <div className="inline-flex rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold">
                      <button
                        onClick={() => onQuickExtend(t._id, 7)}
                        className="px-2 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        title="Extend +7 Days"
                      >
                        +7d
                      </button>
                      <span className="w-px bg-slate-300 dark:bg-slate-700" />
                      <button
                        onClick={() => onQuickExtend(t._id, 14)}
                        className="px-2 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        title="Extend +14 Days"
                      >
                        +14d
                      </button>
                      <span className="w-px bg-slate-300 dark:bg-slate-700" />
                      <button
                        onClick={() => onQuickExtend(t._id, 30)}
                        className="px-2 py-1.5 text-indigo-600 dark:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-700 font-extrabold"
                        title="Extend +30 Days"
                      >
                        +30d
                      </button>
                      <span className="w-px bg-slate-300 dark:bg-slate-700" />
                      <button
                        onClick={() =>
                          onActivateAnnual ? onActivateAnnual(t) : onQuickExtend(t._id, 365)
                        }
                        className="px-2 py-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-700 font-black"
                        title="Activate 1-Year Paid Supermart Plan"
                      >
                        1-Yr Plan
                      </button>
                    </div>

                    <div className="flex items-center space-x-1.5">
                      <button
                        onClick={() => onImpersonate(t)}
                        className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1 shadow-xs"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Open POS</span>
                      </button>

                      <button
                        onClick={() => onOpenPurgeModal(t)}
                        className="p-1.5 bg-amber-50 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-slate-700 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-slate-700 rounded-lg"
                        title="Hard Reset Store Test Data"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => onDeleteTenant(t)}
                        className="p-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 rounded-lg"
                        title="Delete Store"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Desktop View: Compact Responsive Data Table (visible xl+ >= 1280px, zero horizontal clipping) */}
        <div className="hidden xl:block overflow-x-auto">
          <table className="w-full text-left border-collapse table-auto">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850/80 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-3">Store &amp; Owner</th>
                <th className="py-3 px-3">Plan &amp; Expiry</th>
                <th className="py-3 px-3">Product Usage</th>
                <th className="py-3 px-3 text-center">Status Toggle</th>
                <th className="py-3 px-3 text-right">Quick Extend (+7d / +14d / +30d / 1-Yr) &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-xs">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-500">
                    <Building2 className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                    <p className="font-semibold text-sm mb-2">
                      {tenants.length === 0
                        ? 'No registered Supermart stores yet'
                        : 'No registered stores matching your filters'}
                    </p>
                    {tenants.length > 0 && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition"
                      >
                        Reset Filters ({tenants.length} Total Stores)
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredTenants.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition align-middle">
                    {/* Shop Name, Owner & Active Supermart Module */}
                    <td className="py-3 px-3 max-w-[235px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white text-sm truncate">
                          {t.name}
                        </span>
                        {(() => {
                          const effectiveType = getEffectiveBusinessType(t);
                          const bBadge = getBusinessTypeBadge(effectiveType);
                          return (
                            <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold border ${bBadge.color}`}>
                              <span>{bBadge.icon}</span>
                              <span>Supermart</span>
                            </span>
                          );
                        })()}
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 font-semibold mt-0.5 truncate">
                        👤 {t.ownerName || 'Store Admin'} · {t.city || 'Pakistan'} ({t.counters || t.maxUsers || 2} Counters)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center gap-1 flex-wrap">
                        <span className="truncate max-w-[165px]">{t.ownerEmail}</span>
                        {t.phone && <span>• {t.phone}</span>}
                        {t.whatsappUrl && (
                          <a
                            href={t.whatsappUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center space-x-0.5 px-1.5 py-0.2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded text-[9px] font-bold border border-emerald-300/60 dark:border-emerald-800/60"
                            title="Direct WhatsApp"
                          >
                            <MessageSquare className="w-2.5 h-2.5" />
                            <span>WA</span>
                          </a>
                        )}
                      </div>
                    </td>

                    {/* Current Plan Tier, Trial & Expiry Combined */}
                    <td className="py-3 px-3 min-w-[205px] max-w-[240px]">
                      {(() => {
                        const effectiveType = getEffectiveBusinessType(t);
                        const storePlans = getStorePlansForTenant(t);
                        const planValue = getResolvedPlanValue(t, storePlans);
                        const badge = getPlanBadge(t, storePlans, effectiveType);
                        return (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${badge.color}`}>
                                {badge.text}
                              </span>
                              <span
                                className={`text-[10px] font-bold inline-flex items-center gap-0.5 ${
                                  t.isExpired
                                    ? 'text-red-500 dark:text-red-400'
                                    : t.daysRemaining <= 5
                                    ? 'text-amber-500 dark:text-amber-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                <Clock className="w-2.5 h-2.5 flex-shrink-0" />
                                <span>{t.expiryCountdownText}</span>
                              </span>
                            </div>
                            <select
                              value={planValue}
                              onChange={(e) => handlePlanChangeSelect(t, e.target.value, storePlans)}
                              className="w-full text-[11px] font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-slate-200 focus:ring-1 focus:ring-brand-500 cursor-pointer"
                              title="Switch Plan Tier (Standard, Premium, or 14-Day Trial)"
                            >
                              <option value="trial">
                                ✨ 14-Day Free Trial {getTrialDaysRemaining(t) ? `(${getTrialDaysRemaining(t)})` : ''}
                              </option>
                              {storePlans.map((plan) => (
                                <option key={plan.id} value={plan.id}>
                                  {plan.name} (Rs. {formatNumber(plan.monthlyPrice)}/mo)
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-slate-500 dark:text-slate-400">
                                Exp:{' '}
                                {t.subscriptionExpiresAt
                                  ? new Date(t.subscriptionExpiresAt).toLocaleDateString('en-PK', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                    })
                                  : 'No Expiry'}
                              </span>
                              <button
                                onClick={() => onOpenPlanModal(t)}
                                className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 font-bold underline underline-offset-2"
                              >
                                Limits &rarr;
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </td>

                    {/* Product Usage Count */}
                    <td className="py-3 px-3 min-w-[105px]">
                      <div className="text-slate-800 dark:text-slate-200 font-bold text-[11px] whitespace-nowrap">
                        {t.usage?.productsUsageText || `${t.usage?.products || 0} products`}
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1.5">
                        <div
                          className={`h-full rounded-full transition-all ${
                            t.usage?.productsPercentage >= 95
                              ? 'bg-red-500'
                              : t.usage?.productsPercentage >= 80
                              ? 'bg-amber-500'
                              : 'bg-brand-500'
                          }`}
                          style={{ width: `${t.usage?.productsPercentage || 0}%` }}
                        />
                      </div>
                    </td>

                    {/* Instant Status Toggle & Sign-In Approval */}
                    <td className="py-3 px-2.5 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <button
                          onClick={() => onToggleStatus(t._id, t.status)}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase transition inline-flex items-center space-x-1 shadow-xs ${
                            t.status === 'active'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-red-100 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-300 hover:border-red-300 dark:hover:border-red-800'
                              : t.status === 'trial'
                              ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                              : t.status === 'pending'
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                              : 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-300 dark:border-red-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 hover:text-emerald-800 dark:hover:text-emerald-300 hover:border-emerald-300 dark:hover:border-emerald-800'
                          }`}
                          title={
                            t.status === 'suspended'
                              ? 'Store locked. Click to Unlock.'
                              : 'Click to Suspend Store (Instant HTTP 403 Lock)'
                          }
                        >
                          {t.status === 'suspended' ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>Suspended</span>
                            </>
                          ) : t.status === 'pending' ? (
                            <>
                              <Clock className="w-3 h-3" />
                              <span>Pending</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3 h-3" />
                              <span>{t.status}</span>
                            </>
                          )}
                        </button>

                        {onToggleApproval && (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleApproval(
                                t._id,
                                t.isApproved !== false && t.accessAllowed !== false
                              )
                            }
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border transition inline-flex items-center space-x-1 ${
                              t.isApproved !== false && t.accessAllowed !== false
                                ? 'bg-slate-100 dark:bg-slate-800/80 text-emerald-700 dark:text-emerald-300 border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300'
                                : 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 hover:text-emerald-800 dark:hover:text-emerald-300'
                            }`}
                            title={
                              t.isApproved !== false && t.accessAllowed !== false
                                ? 'Authorized to Sign In. Click to Revoke Sign-In Access.'
                                : 'Sign-In Blocked / Pending. Click to Approve Sign-In Access.'
                            }
                          >
                            {t.isApproved !== false && t.accessAllowed !== false ? (
                              <>
                                <Unlock className="w-2.5 h-2.5" />
                                <span>Approved</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-2.5 h-2.5" />
                                <span>Approve</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Quick Extensions (+7d, +14d, +30d, 1-Yr) & Impersonate — Right of Status Toggle */}
                    <td className="py-3 px-3 text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        {/* Segmented 7d / 14d / 30d / 1-Yr Extension Bar */}
                        <div className="inline-flex rounded-lg shadow-xs overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                          <button
                            onClick={() => onQuickExtend(t._id, 7)}
                            className="px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition whitespace-nowrap"
                            title="Extend Subscription (+7 Days)"
                          >
                            +7d
                          </button>
                          <span className="w-px bg-slate-300 dark:bg-slate-700" />
                          <button
                            onClick={() => onQuickExtend(t._id, 14)}
                            className="px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition whitespace-nowrap"
                            title="Extend Trial (+14 Days)"
                          >
                            +14d
                          </button>
                          <span className="w-px bg-slate-300 dark:bg-slate-700" />
                          <button
                            onClick={() => onQuickExtend(t._id, 30)}
                            className="px-2 py-1 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition whitespace-nowrap"
                            title="Extend Subscription (+30 Days)"
                          >
                            +30d
                          </button>
                          <span className="w-px bg-slate-300 dark:bg-slate-700" />
                          <button
                            onClick={() =>
                              onActivateAnnual ? onActivateAnnual(t) : onQuickExtend(t._id, 365)
                            }
                            className="px-2 py-1 text-[10px] font-black text-emerald-700 dark:text-emerald-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition whitespace-nowrap"
                            title="Activate 1-Year Paid Supermart Plan"
                          >
                            1-Yr Plan
                          </button>
                        </div>

                        {/* Open Store POS, Reset, Delete */}
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => onImpersonate(t)}
                            className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-[11px] font-bold transition flex items-center space-x-1 whitespace-nowrap"
                            title="Open Store POS (Impersonate)"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Open Store POS</span>
                          </button>

                          <button
                            onClick={() => onOpenPurgeModal(t)}
                            className="p-1.5 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-lg transition"
                            title="Hard Reset Store Test Data"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onDeleteTenant(t)}
                            className="p-1.5 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-500 dark:text-red-400 rounded-lg transition"
                            title="Delete Store Permanently"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TenantsDirectory;
