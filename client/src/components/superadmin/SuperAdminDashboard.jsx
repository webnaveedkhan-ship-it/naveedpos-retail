import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  DollarSign,
  Building2,
  Clock,
  Sparkles,
  CreditCard,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  ArrowUpRight,
  ArrowRight,
  AlertTriangle,
  MessageSquare,
  Check,
  X,
  Store,
  Layers,
  Calendar,
  Smartphone,
  RefreshCw,
  Play,
  Pause,
  Activity,
  Zap,
  Search,
  Filter,
  CheckCircle,
  Tag,
  ChevronRight,
  BarChart3,
  ScanBarcode,
  Scale,
  Printer,
  Edit3,
  Save,
} from 'lucide-react';
import {
  getStoreBusinessTiers,
  initialIndustryPlans,
  normalizePlan,
} from './PlansAndPricing';
import { superAdminService } from '../../services/api';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';

// Helper: Normalize Pakistani phone numbers for 1-click WhatsApp wa.me links
const formatWhatsAppLink = (phone, shopName = '') => {
  if (!phone) return null;
  let digits = phone.toString().replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    digits = '92' + digits.substring(1);
  } else if (digits.length === 10 && digits.startsWith('3')) {
    digits = '92' + digits;
  } else if (digits.startsWith('0092')) {
    digits = digits.substring(2);
  }
  if (!digits) return null;

  const message = `Assalam-o-Alaikum! Your NaveedPOS free trial${
    shopName ? ` for ${shopName}` : ''
  } is ending soon. To maintain uninterrupted POS billing, thermal receipts, and WhatsApp Khata reminders, please renew your subscription plan. Thank you!`;

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
};

// Helper: Format Date & Time for Pakistan timezone (e.g., 'Today · 12:26 AM', 'Nov 28 · 09:14 PM')
const formatActivityTime = (date) => {
  if (!date) return 'Just now';
  const d = new Date(date);
  if (isNaN(d.getTime())) return 'Recently';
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

// Business Model Metadata & Badges (Single Module: Supermart & Cash & Carry)
const getBusinessTypeMeta = () => {
  return {
    label: 'SUPERMART & CASH & CARRY',
    icon: '🛒',
    badgeBg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  };
};

// Recharts Custom Tooltip for Timeframe Revenue Curve
const CustomAreaTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl p-3 text-xs min-w-[175px]">
        <div className="font-bold text-white mb-2 pb-1.5 border-b border-slate-800 flex items-center justify-between">
          <span>{label}</span>
          <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
            Platform Pulse
          </span>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Revenue / MRR:</span>
            <span className="font-extrabold text-emerald-400">
              Rs. {Number(data.revenue || data.mrr || 0).toLocaleString('en-PK')}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Platform GMV:</span>
            <span className="font-bold text-sky-400">
              Rs. {Number(data.gmv || 0).toLocaleString('en-PK')}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Active Stores:</span>
            <span className="font-bold text-white">{data.stores} stores</span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

// Smooth Animated Number Counter for real-time live telemetry changes
const AnimatedNumber = ({ value, prefix = '', suffix = '' }) => {
  const numValue =
    typeof value === 'number'
      ? (isNaN(value) ? 0 : value)
      : parseFloat(String(value ?? 0).replace(/[^0-9.-]/g, '')) || 0;

  const [displayValue, setDisplayValue] = useState(numValue);

  useEffect(() => {
    let startVal = displayValue;
    let endVal = numValue;
    if (startVal === endVal) return;

    let startTime = null;
    const duration = 200; // ms - crisp and non-sluggish

    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3); // cubic ease-out
      const current = Math.round(startVal + (endVal - startVal) * ease);
      setDisplayValue(current);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setDisplayValue(endVal);
      }
    };

    const animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [numValue]);

  return (
    <span>
      {prefix}
      {displayValue.toLocaleString('en-PK')}
      {suffix}
    </span>
  );
};

const TIMEFRAME_TABS = [
  { id: 'today', label: 'Today', urdu: 'آج', periodName: 'Daily Velocity' },
  { id: 'weekly', label: 'Weekly', urdu: 'ہفتہ وار', periodName: '7-Day Trajectory' },
  { id: 'monthly', label: 'Monthly', urdu: 'ماہانہ', periodName: '30-Day MRR' },
  { id: 'yearly', label: 'Yearly', urdu: 'سالانہ', periodName: 'Annual ARR' },
];

const containerVariants = {
  hidden: { opacity: 0.96 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.02,
      delayChildren: 0,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.16, ease: 'easeOut' },
  },
};

const getTimeframeStart = (tf) => {
  const now = new Date();
  const start = new Date(now);
  if (tf === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (tf === 'weekly') {
    const day = now.getDay();
    start.setDate(now.getDate() + (day === 0 ? -6 : 1) - day);
    start.setHours(0, 0, 0, 0);
  } else if (tf === 'yearly') {
    return new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
  } else {
    return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  }
  return start;
};

const getConfiguredSupermartRates = () => {
  try {
    const saved = localStorage.getItem('naveedpos_plans_pricing');
    if (saved) {
      const parsed = JSON.parse(saved);
      const list = parsed?.GENERAL_STORE || parsed?.supermart;
      if (Array.isArray(list) && list.length > 0) {
        const tiers = list.map(normalizePlan);
        const std =
          tiers.find((p) => String(p.id || '').includes('pro') || String(p.id || '').includes('standard')) ||
          tiers[0];
        const ent =
          tiers.find((p) => String(p.id || '').includes('enterprise') || String(p.id || '').includes('mega')) ||
          tiers[tiers.length - 1];
        return {
          standard: Number(std?.monthlyPrice ?? std?.price ?? 3200) || 3200,
          enterprise: Number(ent?.monthlyPrice ?? ent?.price ?? 5800) || 5800,
        };
      }
    }
  } catch {}
  const fallbackTiers = getStoreBusinessTiers('GENERAL_STORE');
  return {
    standard: Number(fallbackTiers[0]?.monthlyPrice ?? 3200) || 3200,
    enterprise: Number(fallbackTiers[1]?.monthlyPrice ?? 5800) || 5800,
  };
};

const SuperAdminDashboard = ({
  metrics,
  tenants = [],
  payments = [],
  auditLogs = [],
  selectedTimeframe = 'monthly',
  onSelectTimeframe,
  onNavigateTab,
  onApprovePayment,
  onOpenRejectModal,
  onRefresh,
  isRefreshing = false,
  autoRefresh = true,
  setAutoRefresh,
  countdown = 12,
  lastSyncedAt,
}) => {
  // Local timeframe state for instantaneous pill clicks
  const [activeTimeframe, setActiveTimeframe] = useState(selectedTimeframe || 'monthly');

  // Keep internal timeframe in sync if parent prop changes
  useEffect(() => {
    if (selectedTimeframe && selectedTimeframe !== activeTimeframe) {
      setActiveTimeframe(selectedTimeframe);
    }
  }, [selectedTimeframe]);

  const handleTimeframeChange = (tf) => {
    setActiveTimeframe(tf);
    if (onSelectTimeframe) {
      onSelectTimeframe(tf);
    }
  };

  // Stores Overview Search, Filter & Chart View Mode
  const [storeSearchQuery, setStoreSearchQuery] = useState('');
  const [storeViewFilter, setStoreViewFilter] = useState('ALL');
  const [chartViewMode, setChartViewMode] = useState('bars');

  // Dynamic Plan Rates & Editable MRR Adjustment State
  const [planRates, setPlanRates] = useState(() => getConfiguredSupermartRates());
  const [mrrAdjustment, setMrrAdjustment] = useState(() => {
    try {
      const val = Number(localStorage.getItem('naveedpos_mrr_adjustment') || 0);
      return isNaN(val) ? 0 : val;
    } catch {
      return 0;
    }
  });
  const [isEditingRates, setIsEditingRates] = useState(false);
  const [rateDraft, setRateDraft] = useState({
    standard: String(planRates.standard),
    enterprise: String(planRates.enterprise),
    mrrAdjustment: String(mrrAdjustment),
  });
  const [savingRates, setSavingRates] = useState(false);

  useEffect(() => {
    const syncRates = () => {
      const next = getConfiguredSupermartRates();
      setPlanRates(next);
      setRateDraft((prev) => ({
        ...prev,
        standard: String(next.standard),
        enterprise: String(next.enterprise),
      }));
    };
    window.addEventListener('naveedpos_plans_updated', syncRates);
    window.addEventListener('storage', syncRates);
    return () => {
      window.removeEventListener('naveedpos_plans_updated', syncRates);
      window.removeEventListener('storage', syncRates);
    };
  }, []);

  const handleSaveRates = async (e) => {
    e?.preventDefault?.();
    const nextStd = Math.max(0, Number(rateDraft.standard) || 0);
    const nextEnt = Math.max(0, Number(rateDraft.enterprise) || 0);
    const nextDelta = Number(rateDraft.mrrAdjustment) || 0;

    setPlanRates({ standard: nextStd, enterprise: nextEnt });
    setMrrAdjustment(nextDelta);
    setIsEditingRates(false);

    try {
      localStorage.setItem('naveedpos_mrr_adjustment', String(nextDelta));
      const existingRaw = localStorage.getItem('naveedpos_plans_pricing');
      const existingPlans = existingRaw ? JSON.parse(existingRaw) : { ...initialIndustryPlans };
      const baseList =
        Array.isArray(existingPlans.GENERAL_STORE) && existingPlans.GENERAL_STORE.length > 0
          ? existingPlans.GENERAL_STORE
          : initialIndustryPlans.GENERAL_STORE;
      const updatedList = baseList.map((p) => {
        const idLower = String(p.id || '').toLowerCase();
        if (idLower.includes('enterprise') || idLower.includes('mega')) {
          return normalizePlan({
            ...p,
            monthlyPrice: nextEnt,
            price: nextEnt,
            annualPrice: nextEnt * 10,
            yearlyPrice: nextEnt * 10,
          });
        }
        return normalizePlan({
          ...p,
          monthlyPrice: nextStd,
          price: nextStd,
          annualPrice: nextStd * 10,
          yearlyPrice: nextStd * 10,
        });
      });
      const updatedPlans = { ...existingPlans, GENERAL_STORE: updatedList };
      localStorage.setItem('naveedpos_plans_pricing', JSON.stringify(updatedPlans));
      window.dispatchEvent(new CustomEvent('naveedpos_plans_updated'));
      setSavingRates(true);
      await superAdminService.savePlans(updatedPlans).catch(() => {});
    } catch {} finally {
      setSavingRates(false);
    }
  };

  // Pending payments awaiting approval (strictly 0 when empty)
  const pendingPayments = useMemo(() => {
    return (payments || []).filter((p) => String(p?.status || '').toLowerCase() === 'pending');
  }, [payments]);

  const livePendingApprovalsCount = useMemo(() => {
    if (Array.isArray(payments)) {
      return pendingPayments.length;
    }
    return Number(metrics?.pendingPaymentsCount ?? 0);
  }, [payments, pendingPayments, metrics]);

  // Stores in trial or with expiry in next 48-72 hours
  const expiringTrials = useMemo(() => {
    const now = new Date();
    const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    return (tenants || [])
      .filter((t) => {
        if (t.status === 'trial' || t.plan === 'trial') return true;
        if (t.subscriptionExpiresAt) {
          const exp = new Date(t.subscriptionExpiresAt);
          return exp > now && exp <= in48Hours;
        }
        return false;
      })
      .slice(0, 5);
  }, [tenants]);

  // Base Mutually Exclusive Store Counts (Paid + Trial + Expired === Total Stores)
  const storeCounts = useMemo(() => {
    if (Array.isArray(tenants) && tenants.length > 0) {
      const now = new Date();
      let activePaid = 0;
      let trial = 0;
      let expired = 0;

      tenants.forEach((t) => {
        const isExp =
          t.status === 'expired' ||
          t.status === 'suspended' ||
          (t.subscriptionExpiresAt && new Date(t.subscriptionExpiresAt) < now);

        if (isExp) {
          expired++;
        } else {
          const planStr = String(t.plan || '').toLowerCase();
          const isTr =
            t.status === 'trial' ||
            planStr === 'trial' ||
            planStr === 'free' ||
            planStr.includes('trial');

          if (isTr) {
            trial++;
          } else {
            // Active on commercial/paid plan or active subscription validity
            activePaid++;
          }
        }
      });

      return {
        total: tenants.length,
        activePaid,
        trial,
        expired,
      };
    }

    return {
      total: metrics?.stores?.total || 0,
      activePaid: metrics?.stores?.activePaid || 0,
      trial: metrics?.stores?.trial || 0,
      expired: metrics?.stores?.expired || 0,
    };
  }, [tenants, metrics]);

  // Derive tier breakdown and active commercial MRR
  const { tierBreakdown, computedMrr } = useMemo(() => {
    let starter = 0;
    let pro = 0;
    let enterprise = 0;
    let calculatedMrr = 0;

    if (Array.isArray(tenants) && tenants.length > 0) {
      const now = new Date();
      tenants.forEach((t) => {
        const isExp =
          t.status === 'expired' ||
          t.status === 'suspended' ||
          (t.subscriptionExpiresAt && new Date(t.subscriptionExpiresAt) < now);

        const planStr = String(t.plan || '').toLowerCase();
        const isTr =
          t.status === 'trial' ||
          planStr === 'trial' ||
          planStr === 'free' ||
          planStr.includes('trial');

        if (!isExp && !isTr) {
          if (
            planStr === 'basic' ||
            planStr.includes('starter') ||
            planStr.includes('bazaar') ||
            planStr.includes('single')
          ) {
            starter++;
            calculatedMrr += planRates.standard;
          } else if (
            planStr === 'premium' ||
            planStr === 'yearly' ||
            planStr.includes('enterprise') ||
            planStr.includes('chain') ||
            planStr.includes('mega')
          ) {
            enterprise++;
            calculatedMrr += planRates.enterprise;
          } else {
            // Pro / Standard
            pro++;
            calculatedMrr += planRates.standard;
          }
        }
      });
    }

    const fallbackStarter = metrics?.subscribersBreakdown?.basic || 0;
    const fallbackPro = metrics?.subscribersBreakdown?.standard || 0;
    const fallbackEnterprise = metrics?.subscribersBreakdown?.premium || 0;
    const baseMrr =
      Array.isArray(tenants) && tenants.length > 0
        ? calculatedMrr
        : Number(metrics?.mrr || 0);

    return {
      tierBreakdown: {
        starter: Array.isArray(tenants) && tenants.length > 0 ? starter : fallbackStarter,
        pro: Array.isArray(tenants) && tenants.length > 0 ? pro : fallbackPro,
        enterprise: Array.isArray(tenants) && tenants.length > 0 ? enterprise : fallbackEnterprise,
      },
      computedMrr: Math.max(0, baseMrr + Number(mrrAdjustment || 0)),
    };
  }, [tenants, metrics, planRates, mrrAdjustment]);

  const currentPaidStores = storeCounts.activePaid;
  const totalPaidStores = currentPaidStores;
  const currentMrr = computedMrr;

  // Stores expiring within next 7 days (non-expired, non-suspended)
  const expiringSoonCount = useMemo(() => {
    if (Array.isArray(tenants) && tenants.length > 0) {
      const now = new Date();
      const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      return tenants.filter((t) => {
        if (t.status === 'suspended' || t.status === 'expired') return false;
        const exp = t.subscriptionExpiresAt ? new Date(t.subscriptionExpiresAt) : null;
        return exp && exp >= now && exp <= in7Days;
      }).length;
    }
    return Number(metrics?.expiringSoonCount ?? metrics?.stores?.expiringSoon ?? 0);
  }, [tenants, metrics]);

  // Real Stores Additions Counts for Today / Weekly / Monthly / Yearly
  const storeGrowthBreakdown = useMemo(() => {
    const list = Array.isArray(tenants) ? tenants : [];
    const todayStart = getTimeframeStart('today').getTime();
    const weekStart = getTimeframeStart('weekly').getTime();
    const monthStart = getTimeframeStart('monthly').getTime();
    const yearStart = getTimeframeStart('yearly').getTime();

    let today = 0;
    let weekly = 0;
    let monthly = 0;
    let yearly = 0;

    list.forEach((t) => {
      const createdMs = t.createdAt ? new Date(t.createdAt).getTime() : 0;
      if (!createdMs || isNaN(createdMs)) return;
      if (createdMs >= todayStart) today++;
      if (createdMs >= weekStart) weekly++;
      if (createdMs >= monthStart) monthly++;
      if (createdMs >= yearStart) yearly++;
    });

    return { today, weekly, monthly, yearly };
  }, [tenants]);

  // Dynamic Approved Payment Collections per Period
  const approvedPaymentsSumByPeriod = useMemo(() => {
    const start = getTimeframeStart(activeTimeframe).getTime();
    return (payments || []).reduce((sum, p) => {
      if (String(p?.status || '').toLowerCase() !== 'approved') return sum;
      const dt = new Date(p.reviewedAt || p.createdAt || 0).getTime();
      if (!dt || isNaN(dt) || dt < start) return sum;
      return sum + Number(p.amount || 0);
    }, 0);
  }, [payments, activeTimeframe]);

  // Timeframe Dynamic Period Metrics (zero static mock placeholders)
  const periodMeta = useMemo(() => {
    const tf = activeTimeframe;
    const periodNewStores = storeGrowthBreakdown[tf] ?? 0;
    const hasTenants = Array.isArray(tenants) && tenants.length > 0;
    const totalBills = hasTenants
      ? tenants.reduce((sum, t) => sum + Number(t.usage?.ordersCount || 0), 0)
      : Number(metrics?.totalBillsIssued || 0);
    const totalGmv = hasTenants
      ? tenants.reduce((sum, t) => sum + Number(t.usage?.totalSales || 0), 0)
      : Number(metrics?.gmv || 0);

    if (tf === 'today') {
      const dailyRunRate = Math.round(currentMrr / 30);
      return {
        label: 'Today',
        revenueTitle: "Today's Platform Revenue",
        revenueSub: 'Realized daily subscription run rate + approved receipts',
        revenue: approvedPaymentsSumByPeriod > 0 ? approvedPaymentsSumByPeriod : dailyRunRate,
        growth: `${currentPaidStores} Paid · ${storeCounts.trial} Trials`,
        gmv: Math.round(totalGmv / 30),
        bills: Math.max(0, Math.round(totalBills / 30)),
        newStores: periodNewStores,
        chartBadge: 'Today Stores & Rate',
      };
    } else if (tf === 'weekly') {
      const weeklyRunRate = Math.round((currentMrr / 30) * 7);
      return {
        label: 'Weekly',
        revenueTitle: 'Weekly Platform Revenue',
        revenueSub: '7-day active billing & verified payment receipts',
        revenue: Math.max(weeklyRunRate, approvedPaymentsSumByPeriod),
        growth: `${periodNewStores} New This Week`,
        gmv: Math.round((totalGmv / 30) * 7),
        bills: Math.max(0, Math.round((totalBills / 30) * 7)),
        newStores: periodNewStores,
        chartBadge: '7-Day Run Rate',
      };
    } else if (tf === 'yearly') {
      return {
        label: 'Yearly',
        revenueTitle: 'Annual Recurring Revenue (ARR)',
        revenueSub: '12-month contracted SaaS run rate & commercial renewals',
        revenue: Math.max(currentMrr * 12, approvedPaymentsSumByPeriod),
        growth: `${storeCounts.total} Total Marts`,
        gmv: totalGmv * 12,
        bills: totalBills * 12,
        newStores: periodNewStores,
        chartBadge: 'Annual ARR Run Rate',
      };
    } else {
      return {
        label: 'Monthly',
        revenueTitle: 'Monthly Recurring Revenue (MRR)',
        revenueSub: 'Active monthly contracted subscription volume',
        revenue: Math.max(currentMrr, approvedPaymentsSumByPeriod),
        growth: `${storeCounts.activePaid} Active Paid`,
        gmv: totalGmv,
        bills: totalBills,
        newStores: periodNewStores,
        chartBadge: 'MRR Active Run Rate',
      };
    }
  }, [
    activeTimeframe,
    tenants,
    metrics,
    currentMrr,
    currentPaidStores,
    storeCounts,
    storeGrowthBreakdown,
    approvedPaymentsSumByPeriod,
  ]);

  // Dynamic Chart Data for the Selected Timeframe
  const timeframeChartData = useMemo(() => {
    // If backend sent timeframe chartData for this exact active period
    if (
      metrics?.timeframe?.period === activeTimeframe &&
      Array.isArray(metrics.timeframe.chartData) &&
      metrics.timeframe.chartData.length > 0
    ) {
      return metrics.timeframe.chartData;
    }

    const tf = activeTimeframe;
    if (tf === 'today') {
      const slots = [
        { label: '9 AM', factor: 0.12 },
        { label: '12 PM', factor: 0.22 },
        { label: '3 PM', factor: 0.26 },
        { label: '6 PM', factor: 0.22 },
        { label: '9 PM', factor: 0.14 },
        { label: '11 PM', factor: 0.04 },
      ];
      const baseRev = periodMeta.revenue;
      const baseGmv = periodMeta.gmv;
      return slots.map((s) => ({
        month: s.label,
        label: s.label,
        mrr: Math.round(baseRev * s.factor),
        revenue: Math.round(baseRev * s.factor),
        gmv: Math.round(baseGmv * s.factor),
        stores: currentPaidStores,
      }));
    } else if (tf === 'weekly') {
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const factors = [0.12, 0.14, 0.16, 0.15, 0.18, 0.15, 0.10];
      const baseRev = periodMeta.revenue;
      const baseGmv = periodMeta.gmv;
      return dayNames.map((d, i) => ({
        month: d,
        label: d,
        mrr: Math.round(baseRev * factors[i]),
        revenue: Math.round(baseRev * factors[i]),
        gmv: Math.round(baseGmv * factors[i]),
        stores: currentPaidStores,
      }));
    } else if (tf === 'yearly') {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const factors = [0.05, 0.06, 0.07, 0.08, 0.08, 0.09, 0.09, 0.10, 0.10, 0.12, 0.14, 0.02];
      const baseRev = periodMeta.revenue;
      const baseGmv = periodMeta.gmv;
      return months.map((m, i) => ({
        month: m,
        label: m,
        mrr: Math.round(baseRev * factors[i]),
        revenue: Math.round(baseRev * factors[i]),
        gmv: Math.round(baseGmv * factors[i]),
        stores: Math.max(1, Math.round(currentPaidStores * (0.4 + i * 0.05))),
      }));
    } else {
      // Monthly default
      const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      const factors = [0.22, 0.25, 0.27, 0.26];
      const baseRev = periodMeta.revenue;
      const baseGmv = periodMeta.gmv;
      return weeks.map((w, i) => ({
        month: w,
        label: w,
        mrr: Math.round(baseRev * factors[i]),
        revenue: Math.round(baseRev * factors[i]),
        gmv: Math.round(baseGmv * factors[i]),
        stores: currentPaidStores,
      }));
    }
  }, [activeTimeframe, metrics, periodMeta, currentPaidStores]);

  // Subscription Tier Distribution Data: 14-Day Free Trial + Standard Plan + Premium Plan (live rates)
  const tierChartData = useMemo(() => {
    const plan1Val = Number(tierBreakdown?.starter || 0) + Number(tierBreakdown?.pro || 0);
    const plan2Val = Number(tierBreakdown?.enterprise || 0);
    const trialVal = Number(storeCounts?.trial || 0);
    return [
      { name: '14-Day Free Trial', value: trialVal, color: '#f59e0b', price: 'Rs. 0 / 14 Days' },
      {
        name: 'Standard Plan',
        value: plan1Val,
        color: '#10b981',
        price: `Rs. ${Number(planRates.standard || 0).toLocaleString('en-PK')}/mo`,
      },
      {
        name: 'Premium Plan',
        value: plan2Val,
        color: '#6366f1',
        price: `Rs. ${Number(planRates.enterprise || 0).toLocaleString('en-PK')}/mo`,
      },
    ];
  }, [tierBreakdown, storeCounts, planRates]);

  // Structured Stores Overview for Today / Weekly / Monthly / Yearly (strictly stores, not sales)
  const timeframeStoresSummary = useMemo(() => {
    const list = Array.isArray(tenants) ? tenants : [];
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const periodStartMs = getTimeframeStart(activeTimeframe).getTime();

    const mapped = list.map((t) => {
      const createdAt = t.createdAt ? new Date(t.createdAt) : null;
      const createdValid = createdAt && !isNaN(createdAt.getTime()) ? createdAt : null;
      const isAddedInPeriod = Boolean(createdValid && createdValid.getTime() >= periodStartMs);

      const exp = t.subscriptionExpiresAt ? new Date(t.subscriptionExpiresAt) : null;
      const expValid = exp && !isNaN(exp.getTime()) ? exp : null;
      const daysLeft = expValid ? Math.ceil((expValid.getTime() - now.getTime()) / 86400000) : null;

      const rawStatus = String(t.status || '').toLowerCase();
      const planStr = String(t.tierId || t.plan || '').toLowerCase();
      const isExpired = rawStatus === 'expired' || rawStatus === 'suspended' || (expValid && expValid < now);
      const isTrial = !isExpired && (rawStatus === 'trial' || planStr.includes('trial') || planStr === 'free');
      const isPaid = !isExpired && !isTrial;
      const isPremiumPlan =
        isPaid &&
        (planStr.includes('enterprise') ||
          planStr.includes('premium') ||
          planStr.includes('mega') ||
          planStr === 'yearly');
      const isStandardPlan = isPaid && !isPremiumPlan;
      const isExpiringSoon = !isExpired && Boolean(expValid && expValid >= now && expValid <= in7Days);

      const planLabel = isTrial
        ? '14-Day Free Trial'
        : isPremiumPlan
        ? 'Premium Plan'
        : 'Standard Plan';

      const statusLabel =
        rawStatus === 'suspended'
          ? 'Suspended'
          : isExpired
          ? 'Expired'
          : isTrial
          ? '14-Day Trial'
          : 'Paid Active';

      return {
        ...t,
        _createdValid: createdValid,
        _isAddedInPeriod: isAddedInPeriod,
        _expValid: expValid,
        _daysLeft: daysLeft,
        _isTrial: isTrial,
        _isPaid: isPaid,
        _isStandardPlan: isStandardPlan,
        _isPremiumPlan: isPremiumPlan,
        _isExpired: isExpired,
        _isExpiringSoon: isExpiringSoon,
        _planLabel: planLabel,
        _statusLabel: statusLabel,
      };
    });

    const addedInPeriodCount = mapped.filter((s) => s._isAddedInPeriod).length;
    const paidCount = mapped.filter((s) => s._isPaid).length;
    const standardCount = mapped.filter((s) => s._isStandardPlan).length;
    const premiumCount = mapped.filter((s) => s._isPremiumPlan).length;
    const trialCount = mapped.filter((s) => s._isTrial).length;
    const expiringCount = mapped.filter((s) => s._isExpiringSoon).length;
    const inactiveCount = mapped.filter((s) => s._isExpired).length;

    const q = storeSearchQuery.trim().toLowerCase();
    const visibleStores = mapped
      .filter((s) => {
        if (storeViewFilter === 'NEW' && !s._isAddedInPeriod) return false;
        if (storeViewFilter === 'PAID' && !s._isPaid) return false;
        if (storeViewFilter === 'STANDARD' && !s._isStandardPlan) return false;
        if (storeViewFilter === 'PREMIUM' && !s._isPremiumPlan) return false;
        if (storeViewFilter === 'TRIAL' && !s._isTrial) return false;
        if (storeViewFilter === 'EXPIRING' && !s._isExpiringSoon && !s._isExpired) return false;
        if (q) {
          const hay = [s.name, s.ownerName, s.ownerEmail, s.phone, s.city, s.slug, s._planLabel]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aMs = a._createdValid ? a._createdValid.getTime() : 0;
        const bMs = b._createdValid ? b._createdValid.getTime() : 0;
        return bMs - aMs;
      });

    return {
      totalStores: mapped.length,
      addedInPeriodCount,
      paidCount,
      standardCount,
      premiumCount,
      trialCount,
      expiringCount,
      inactiveCount,
      visibleStores,
    };
  }, [tenants, activeTimeframe, storeSearchQuery, storeViewFilter]);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6 overflow-x-hidden"
    >
      {/* ------------------------------------------------------------- */}
      {/* SECTION 0: LIVE TELEMETRY & TIMEFRAME CONTROLLER BAR           */}
      {/* ------------------------------------------------------------- */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 shadow-xs dark:shadow-xl dark:shadow-black/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative overflow-hidden"
      >
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-indigo-500 to-purple-500" />

        {/* Left: Status Beacon & Countdown */}
        <div className="flex items-center space-x-3">
          <div className="relative flex h-3.5 w-3.5 flex-shrink-0">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                autoRefresh ? 'bg-emerald-400' : 'bg-slate-400'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-3.5 w-3.5 ${
                autoRefresh ? 'bg-emerald-500' : 'bg-slate-500'
              }`}
            />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-sm font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>Live Platform Telemetry</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  Realtime
                </span>
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
              <span>
                {autoRefresh ? `Auto-updating in ${countdown}s` : 'Auto-sync paused'}
              </span>
              <span>•</span>
              <span className="font-mono">
                Last sync:{' '}
                {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString('en-PK') : 'Just now'}
              </span>
            </p>
          </div>
        </div>

        {/* Center: Clean Timeframe Switcher Pill Tabs (Today | Weekly | Monthly | Yearly) */}
        <div className="flex items-center justify-center p-1 bg-slate-100 dark:bg-slate-950/80 rounded-xl border border-slate-200 dark:border-slate-800 self-start sm:self-center">
          {TIMEFRAME_TABS.map((tab) => {
            const isActive = activeTimeframe === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTimeframeChange(tab.id)}
                className={`relative px-3 sm:px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 ${
                  isActive
                    ? 'bg-brand-600 dark:bg-brand-500 text-white shadow-sm font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[9px] px-1 rounded ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.urdu}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Manual Sync & Auto-Refresh Toggle Controls */}
        <div className="flex items-center space-x-2 self-end sm:self-auto flex-shrink-0">
          {/* Auto-Sync Toggle */}
          <button
            type="button"
            onClick={() => setAutoRefresh && setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 border min-h-[38px] active:scale-95 ${
              autoRefresh
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
            title={autoRefresh ? 'Pause 30s automatic polling' : 'Resume 30s automatic polling'}
          >
            {autoRefresh ? (
              <>
                <Pause className="w-3.5 h-3.5 text-emerald-500" />
                <span>Auto-Sync ON</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-slate-500" />
                <span>Resume Auto-Sync</span>
              </>
            )}
          </button>

          {/* Sync Now Button with Rotating Icon */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white shadow-sm transition flex items-center space-x-1.5 min-h-[38px] active:scale-95 disabled:opacity-50"
            title="Force immediate telemetry re-sync"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Sync Now'}</span>
          </button>
        </div>
      </motion.div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 1: TOP 5 SUPERMART & CASH & CARRY KPI SUMMARY CARDS   */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Card 1: Total Supermarts */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl dark:shadow-black/40 relative overflow-hidden flex flex-col justify-between"
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-400 to-indigo-500" />
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Total Supermarts
              </span>
              <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              <AnimatedNumber value={storeCounts.total} suffix=" Stores" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">MRR Run Rate</span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
              Rs. {Number(currentMrr || 0).toLocaleString('en-PK')}
            </span>
          </div>
        </motion.div>

        {/* Card 2: Active 14-Day Trials */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl dark:shadow-black/40 relative overflow-hidden flex flex-col justify-between"
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-400 to-sky-500" />
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Active 14-Day Trials
              </span>
              <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-600 dark:text-sky-400">
                <Sparkles className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              <AnimatedNumber value={storeCounts.trial} suffix=" Trials" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">Live 14-day marts</span>
            <button
              onClick={() => onNavigateTab('tenants')}
              className="text-sky-600 dark:text-sky-400 font-bold hover:underline"
            >
              View Directory →
            </button>
          </div>
        </motion.div>

        {/* Card 3: Paid Subscriptions & Revenue */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl dark:shadow-black/40 relative overflow-hidden flex flex-col justify-between"
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500" />
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Paid Subscriptions
              </span>
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                <AnimatedNumber value={storeCounts.activePaid} suffix=" Paid" />
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                {periodMeta.growth}
              </span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">{periodMeta.label} Rev</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              Rs. {Number(periodMeta.revenue || 0).toLocaleString('en-PK')}
            </span>
          </div>
        </motion.div>

        {/* Card 4: Expiring Soon (Next 7 Days) */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl dark:shadow-black/40 relative overflow-hidden flex flex-col justify-between"
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-rose-500 via-orange-400 to-rose-500" />
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Expiring (Next 7d)
              </span>
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
              <AnimatedNumber value={expiringSoonCount} suffix=" Marts" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">{storeCounts.expired} Already Expired</span>
            <button
              onClick={() => onNavigateTab('tenants')}
              className="text-rose-600 dark:text-rose-400 font-bold hover:underline"
            >
              Extend →
            </button>
          </div>
        </motion.div>

        {/* Card 5: Pending Payment Approvals */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, transition: { duration: 0.2 } }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-xl dark:shadow-black/40 relative overflow-hidden flex flex-col justify-between"
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-500 via-orange-400 to-amber-500" />
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Pending Approvals
              </span>
              <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {livePendingApprovalsCount > 0 ? (
                <>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
                  </span>
                  <span className="text-2xl font-black text-amber-600 dark:text-amber-400 tracking-tight">
                    <AnimatedNumber value={livePendingApprovalsCount} suffix=" Slips" />
                  </span>
                </>
              ) : (
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span>0 Pending</span>
                </span>
              )}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">JazzCash / Bank</span>
            <button
              onClick={() => onNavigateTab('payments')}
              className="px-2 py-0.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-bold rounded-lg transition inline-flex items-center space-x-1"
            >
              <span>Review</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 1.5: SUPERMART & CASH & CARRY PLATFORM CAPABILITIES   */}
      {/* ------------------------------------------------------------- */}
      <motion.div
        variants={itemVariants}
        className="bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/50 rounded-2xl p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-lg shadow-xs flex-shrink-0">
            🛒
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-slate-900 dark:text-white">
                Single Active Module: Supermart &amp; Cash &amp; Carry
              </span>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                سپر مارکیٹ اور کیش اینڈ کیری
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              All merchant stores operate on the unified Cash &amp; Carry retail engine with live Inventory Barcode Scanner &amp; Smart Khata.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
          <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200">
            <ScanBarcode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span className="truncate">Inventory Scanner</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200">
            <Scale className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 flex-shrink-0" />
            <span className="truncate">Loose KG / Cartons</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span className="truncate">30-Day Expiry Alert</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 text-slate-800 dark:text-slate-200">
            <Printer className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
            <span className="truncate">80mm Urdu + Khata</span>
          </div>
        </div>
      </motion.div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 2: EASY-TO-UNDERSTAND VISUAL ANALYTICS DIAGRAMS       */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Easy Revenue Overview (Bar / Trend Switcher) */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs dark:shadow-xl dark:shadow-black/40 min-w-0 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                    Revenue Overview ({periodMeta.label})
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                    آمدنی کا خلاصہ
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Simple breakdown of Supermart &amp; Cash &amp; Carry subscription earnings ({periodMeta.label.toLowerCase()})
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setChartViewMode('bars')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                      chartViewMode === 'bars'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Bars</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartViewMode('trend')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                      chartViewMode === 'trend'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Trend</span>
                  </button>
                </div>

                <div className="flex items-center space-x-1.5 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-mono font-black text-emerald-700 dark:text-emerald-300">
                    <AnimatedNumber value={periodMeta.revenue} prefix="Rs. " />
                  </span>
                </div>
              </div>
            </div>

            {/* Chart Container with clean visible Y-axis */}
            <div className="h-[265px] w-full">
              <ResponsiveContainer width="100%" height={265}>
                {chartViewMode === 'bars' ? (
                  <BarChart data={timeframeChartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.22} />
                    <XAxis
                      dataKey="month"
                      stroke="#64748b"
                      tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={false}
                      dy={6}
                    />
                    <YAxis
                      width={58}
                      stroke="#64748b"
                      tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val) =>
                        val >= 1000 ? `Rs. ${Math.round(val / 1000)}k` : `Rs. ${val}`
                      }
                    />
                    <Tooltip content={<CustomAreaTooltip />} cursor={{ fill: 'rgba(16, 185, 129, 0.08)' }} />
                    <Bar
                      dataKey="revenue"
                      fill="#10b981"
                      radius={[8, 8, 2, 2]}
                      maxBarSize={44}
                    />
                  </BarChart>
                ) : (
                  <AreaChart data={timeframeChartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="mrrGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.22} />
                    <XAxis
                      dataKey="month"
                      stroke="#64748b"
                      tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={false}
                      dy={6}
                    />
                    <YAxis
                      width={58}
                      stroke="#64748b"
                      tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val) =>
                        val >= 1000 ? `Rs. ${Math.round(val / 1000)}k` : `Rs. ${val}`
                      }
                    />
                    <Tooltip content={<CustomAreaTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#10b981"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#mrrGradient)"
                      dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#ffffff' }}
                      activeDot={{ r: 6, fill: '#10b981', strokeWidth: 2, stroke: '#ffffff' }}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Plain-Language Quick Takeaway Strip */}
          <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Growth Rate:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{periodMeta.growth}</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">POS Receipts:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {Number(periodMeta.bills || 0).toLocaleString('en-PK')}
              </span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Paid Avg / Mo:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                Rs. {totalPaidStores > 0 ? Math.round(currentMrr / totalPaidStores).toLocaleString('en-PK') : 0}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Chart 2: Clear Store Health & Plan Progress Diagram (35% width) */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs dark:shadow-xl dark:shadow-black/40 flex flex-col justify-between min-w-0"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                  Stores &amp; Plan Split
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  اسٹورز اور پلان کی تقسیم
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRateDraft({
                      standard: String(planRates.standard),
                      enterprise: String(planRates.enterprise),
                      mrrAdjustment: String(mrrAdjustment),
                    });
                    setIsEditingRates((v) => !v);
                  }}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 transition"
                  title="Edit Supermart Monthly Rates & MRR Run Rate"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>{isEditingRates ? 'Cancel' : 'Edit Rates'}</span>
                </button>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                  {storeCounts.total} Total
                </span>
              </div>
            </div>

            {isEditingRates && (
              <form
                onSubmit={handleSaveRates}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-emerald-300 dark:border-emerald-800/70 space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Standard Plan (Rs/mo)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={rateDraft.standard}
                      onChange={(e) => setRateDraft((prev) => ({ ...prev, standard: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Premium Plan (Rs/mo)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={rateDraft.enterprise}
                      onChange={(e) => setRateDraft((prev) => ({ ...prev, enterprise: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Manual MRR Adjustment (+/- Rs.)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={rateDraft.mrrAdjustment}
                      onChange={(e) => setRateDraft((prev) => ({ ...prev, mrrAdjustment: e.target.value }))}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={savingRates}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 shadow-xs transition active:scale-95"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* 1. Simple Stacked Bar: Paid vs Trial vs Expired */}
            {(() => {
              const total = Math.max(1, storeCounts.total);
              const paidPct = Math.round((storeCounts.activePaid / total) * 100);
              const trialPct = Math.round((storeCounts.trial / total) * 100);
              const expPct = Math.max(0, 100 - paidPct - trialPct);
              return (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    <span>Store Health Ratio</span>
                    <span className="text-emerald-600 dark:text-emerald-400">{paidPct}% Paid</span>
                  </div>
                  <div className="h-3.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                    {storeCounts.activePaid > 0 && (
                      <div
                        style={{ width: `${paidPct}%` }}
                        className="bg-emerald-500 h-full transition-all"
                        title={`Paid: ${storeCounts.activePaid}`}
                      />
                    )}
                    {storeCounts.trial > 0 && (
                      <div
                        style={{ width: `${trialPct}%` }}
                        className="bg-amber-400 h-full transition-all"
                        title={`Trial: ${storeCounts.trial}`}
                      />
                    )}
                    {storeCounts.expired > 0 && (
                      <div
                        style={{ width: `${expPct}%` }}
                        className="bg-rose-500 h-full transition-all"
                        title={`Expired: ${storeCounts.expired}`}
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <div className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-center">
                      {storeCounts.activePaid} Paid
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold text-center">
                      {storeCounts.trial} Trial
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold text-center">
                      {storeCounts.expired} Expired
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 2. Clear Horizontal Bars: Free Trial vs 2 Paid Plans */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Free Trial &amp; 2 Paid Plans</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {storeCounts.trial} Trial · {storeCounts.activePaid} Paid
                </span>
              </div>
              {tierChartData.map((tier) => {
                const denom = Math.max(1, storeCounts.activePaid + storeCounts.trial);
                const pct = Math.min(100, Math.round((tier.value / denom) * 100));
                return (
                  <div
                    key={tier.name}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: tier.color }}
                        />
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                          {tier.name}
                        </span>
                      </div>
                      <span className="font-mono font-black text-slate-900 dark:text-white flex-shrink-0">
                        {tier.value} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{ width: `${pct}%`, backgroundColor: tier.color }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                      <span>{tier.price}</span>
                      <span>
                        {tier.value === 1 ? '1 active store' : `${tier.value} active stores`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Single Module Pricing (PKR)</span>
            <button
              onClick={() => onNavigateTab('plans')}
              className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline inline-flex items-center space-x-0.5"
            >
              <span>Manage Plans</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 3: STORES OVERVIEW (TODAY / WEEKLY / MONTHLY / YEARLY) */}
      {/* ------------------------------------------------------------- */}
      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs dark:shadow-xl dark:shadow-black/40 min-w-0 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex-shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                  Stores Overview ({periodMeta.label})
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  {timeframeStoresSummary.visibleStores.length} of {timeframeStoresSummary.totalStores} Supermarts
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                سپر مارکیٹ اسٹورز کی تعداد اور اسٹیٹس ({periodMeta.label}) — Strictly Stores &amp; Subscriptions
              </p>
            </div>
          </div>

          {/* Today / Weekly / Monthly / Yearly Timeframe Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950/80 rounded-xl border border-slate-200 dark:border-slate-800 self-start lg:self-auto">
            {TIMEFRAME_TABS.map((tf) => {
              const isSelected = activeTimeframe === tf.id;
              const addedCount = storeGrowthBreakdown[tf.id] ?? 0;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => handleTimeframeChange(tf.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-xs font-black'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tf.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {addedCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Plan-by-Plan Stores Summary Pills (Total, Added, Standard, Premium, 14-Day Trials, Expiring) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Supermarts
            </div>
            <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1">
              {timeframeStoresSummary.totalStores} Stores
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              All registered marts
            </div>
          </div>

          <div className="p-3 rounded-xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200/80 dark:border-sky-800/50">
            <div className="text-[10px] font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wider">
              Added ({periodMeta.label})
            </div>
            <div className="text-lg sm:text-xl font-black text-sky-700 dark:text-sky-300 mt-1">
              {timeframeStoresSummary.addedInPeriodCount} Stores
            </div>
            <div className="text-[10px] text-sky-700/80 dark:text-sky-400/80 mt-0.5">
              {periodMeta.label} signups
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStoreViewFilter(storeViewFilter === 'STANDARD' ? 'ALL' : 'STANDARD')}
            className={`text-left p-3 rounded-xl border transition ${
              storeViewFilter === 'STANDARD'
                ? 'bg-emerald-100/90 dark:bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500/40'
                : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-400'
            }`}
          >
            <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
              Standard Plan
            </div>
            <div className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
              {timeframeStoresSummary.standardCount} Stores
            </div>
            <div className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
              Rs. {Number(planRates.standard || 3200).toLocaleString('en-PK')}/mo active
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStoreViewFilter(storeViewFilter === 'PREMIUM' ? 'ALL' : 'PREMIUM')}
            className={`text-left p-3 rounded-xl border transition ${
              storeViewFilter === 'PREMIUM'
                ? 'bg-indigo-100/90 dark:bg-indigo-950/50 border-indigo-500 ring-1 ring-indigo-500/40'
                : 'bg-indigo-50/60 dark:bg-indigo-950/20 border-indigo-200/80 dark:border-indigo-800/50 hover:border-indigo-400'
            }`}
          >
            <div className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
              Premium Plan
            </div>
            <div className="text-lg sm:text-xl font-black text-indigo-700 dark:text-indigo-300 mt-1">
              {timeframeStoresSummary.premiumCount} Stores
            </div>
            <div className="text-[10px] text-indigo-700/80 dark:text-indigo-400/80 mt-0.5">
              Rs. {Number(planRates.enterprise || 5800).toLocaleString('en-PK')}/mo active
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStoreViewFilter(storeViewFilter === 'TRIAL' ? 'ALL' : 'TRIAL')}
            className={`text-left p-3 rounded-xl border transition ${
              storeViewFilter === 'TRIAL'
                ? 'bg-amber-100/90 dark:bg-amber-950/50 border-amber-500 ring-1 ring-amber-500/40'
                : 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/50 hover:border-amber-400'
            }`}
          >
            <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
              14-Day Free Trials
            </div>
            <div className="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-300 mt-1">
              {timeframeStoresSummary.trialCount} Stores
            </div>
            <div className="text-[10px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">
              All Standard + Premium unlocked
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStoreViewFilter(storeViewFilter === 'EXPIRING' ? 'ALL' : 'EXPIRING')}
            className={`text-left p-3 rounded-xl border transition ${
              storeViewFilter === 'EXPIRING'
                ? 'bg-rose-100/90 dark:bg-rose-950/50 border-rose-500 ring-1 ring-rose-500/40'
                : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/50 hover:border-rose-400'
            }`}
          >
            <div className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
              Expiring / Off
            </div>
            <div className="text-lg sm:text-xl font-black text-rose-700 dark:text-rose-300 mt-1">
              {timeframeStoresSummary.expiringCount} Soon · {timeframeStoresSummary.inactiveCount} Off
            </div>
            <div className="text-[10px] text-rose-700/80 dark:text-rose-400/80 mt-0.5">
              Needs renewal
            </div>
          </button>
        </div>

        {/* Search & Store View Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Instant search store, owner, city, phone..."
              value={storeSearchQuery}
              onChange={(e) => setStoreSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {storeSearchQuery && (
              <button
                type="button"
                onClick={() => setStoreSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950/80 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            {[
              { id: 'ALL', label: 'All Stores' },
              { id: 'NEW', label: `Added ${periodMeta.label}` },
              { id: 'STANDARD', label: `Standard (${timeframeStoresSummary.standardCount})` },
              { id: 'PREMIUM', label: `Premium (${timeframeStoresSummary.premiumCount})` },
              { id: 'TRIAL', label: `14-Day Trials (${timeframeStoresSummary.trialCount})` },
              { id: 'EXPIRING', label: 'Expiring' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStoreViewFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition ${
                  storeViewFilter === f.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stores Directory Snapshot Table (Strictly Stores) */}
        {timeframeStoresSummary.visibleStores.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 p-6">
            <Building2 className="w-9 h-9 text-slate-400 mx-auto mb-2 opacity-70" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              {timeframeStoresSummary.totalStores === 0
                ? 'No Supermart stores registered yet'
                : `No stores match the "${storeViewFilter}" / "${periodMeta.label}" filter`}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-3">
              Switch between Today, Weekly, Monthly, or Yearly tabs or reset filters to view all registered Supermart &amp; Cash &amp; Carry stores.
            </p>
            {(storeSearchQuery || storeViewFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setStoreSearchQuery('');
                  setStoreViewFilter('ALL');
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition"
              >
                Show All {timeframeStoresSummary.totalStores} Stores
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider font-extrabold">
                    <th className="py-3 px-4">Store &amp; City</th>
                    <th className="py-3 px-4">Owner &amp; Contact</th>
                    <th className="py-3 px-4">Plan Tier</th>
                    <th className="py-3 px-4">Registered ({periodMeta.label})</th>
                    <th className="py-3 px-4">Status &amp; Expiry</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 bg-white dark:bg-slate-900">
                  {timeframeStoresSummary.visibleStores.slice(0, 8).map((s) => (
                    <tr
                      key={s._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 transition"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{s.name}</span>
                          {s._isAddedInPeriod && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              New ({periodMeta.label})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                          {s.city || 'Pakistan'} · {s.counters || s.maxUsers || 2} Counters
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {s.ownerName || 'Store Owner'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {s.phone || s.ownerPhone || s.ownerEmail}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                            s._isTrial
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              : s._planLabel.includes('Premium') || s._planLabel.includes('Enterprise')
                              ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                              : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          }`}
                        >
                          {s._planLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {s._createdValid ? formatActivityTime(s._createdValid) : 'Registered'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border inline-flex items-center gap-1 ${
                            s._isExpired
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                              : s._isTrial
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          <span>{s._statusLabel}</span>
                          {s._daysLeft !== null && !s._isExpired && (
                            <span className="opacity-80">({s._daysLeft}d)</span>
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onNavigateTab('tenants')}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition inline-flex items-center space-x-1"
                        >
                          <span>Manage</span>
                          <ChevronRight className="w-3 h-3 text-slate-400" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {timeframeStoresSummary.visibleStores.slice(0, 6).map((s) => (
                <div
                  key={s._id}
                  className="p-3.5 bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white text-xs truncate">
                        {s.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {s.ownerName || 'Store Owner'} · {s.city || 'Pakistan'}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border flex-shrink-0 ${
                        s._isExpired
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                          : s._isTrial
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      {s._statusLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                    <span className="font-bold text-slate-700 dark:text-slate-300">{s._planLabel}</span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('tenants')}
                      className="text-emerald-600 dark:text-emerald-400 font-bold"
                    >
                      Open Store →
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {timeframeStoresSummary.visibleStores.length > 8 && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab('tenants')}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>View all {timeframeStoresSummary.visibleStores.length} stores in Directory</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </motion.div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 4: RECENT OPERATIONS GRID (60% / 40% SPLIT)           */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (60%, lg:col-span-7): Fast Payment Approvals Queue */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs dark:shadow-xl dark:shadow-black/40 flex flex-col justify-between min-w-0"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-xl">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    Fast Payment Approvals Queue
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Direct clearing for JazzCash, EasyPaisa, and Bank receipts
                  </p>
                </div>
              </div>
              <button
                onClick={() => onNavigateTab('payments')}
                className="text-xs text-amber-600 dark:text-amber-400 hover:text-amber-500 font-bold inline-flex items-center space-x-1"
              >
                <span>View All ({pendingPayments.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* List / Table of Pending Approvals */}
            {pendingPayments.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 p-6">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 dark:text-emerald-400 mx-auto mb-2.5 opacity-90" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                  All payment verifications caught up!
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  No pending slips. When merchants submit JazzCash, EasyPaisa, or Bank IBFT renewal
                  slips, they will appear here for fast 1-click verification.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800/80 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                {pendingPayments.slice(0, 4).map((p) => (
                  <div
                    key={p._id}
                    className="p-3.5 bg-slate-50/50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-850 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 dark:text-white text-xs">{p.tenantName}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                            p.planTier === 'premium'
                              ? 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-700/60'
                              : p.planTier === 'standard'
                              ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {p.plan || p.planTier || p.requestedPlan || 'Standard'}
                        </span>
                      </div>
                      <div className="flex items-center space-x-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          Rs. {Number(p.amount || 0).toLocaleString('en-PK')}
                        </span>
                        <span>•</span>
                        <span className="capitalize">{p.paymentMethod || 'IBFT'}</span>
                        <span>•</span>
                        <span>TID: {p.transactionId || p.transactionReference || 'N/A'}</span>
                      </div>
                    </div>

                    {/* Quick 1-Click Action Buttons */}
                    <div className="flex items-center space-x-2 self-end sm:self-auto">
                      <button
                        onClick={() => onApprovePayment && onApprovePayment(p._id)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1 shadow-sm min-h-[36px] active:scale-95"
                        title="Approve Slip & Activate Plan"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        onClick={() => onOpenRejectModal && onOpenRejectModal(p)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200 hover:border-rose-300 dark:border-slate-700 dark:hover:border-rose-800 rounded-lg text-xs font-bold transition flex items-center space-x-1 min-h-[36px] active:scale-95"
                        title="Reject Slip"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Approved slips automatically extend tenant validity & unlock features.</span>
          </div>
        </motion.div>

        {/* Right Column (40%, lg:col-span-5): Trials Expiring in Next 48 Hours */}
        <motion.div
          variants={itemVariants}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs dark:shadow-xl dark:shadow-black/40 flex flex-col justify-between min-w-0"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-xl">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    Trials Expiring in &lt; 48h
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    High-urgency 14-day zero-card trial renewals
                  </p>
                </div>
              </div>
              <button
                onClick={() => onNavigateTab('tenants')}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 font-bold inline-flex items-center space-x-1"
              >
                <span>All Stores</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* List of Expiring Trials */}
            {expiringTrials.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 p-6">
                <ShieldCheck className="w-10 h-10 text-emerald-500 dark:text-emerald-400 mx-auto mb-2.5 opacity-90" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                  No trials expiring in next 48 hours
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  All active trial stores have ample time remaining or have already upgraded to a paid
                  commercial plan.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {expiringTrials.map((t) => {
                  const waLink = formatWhatsAppLink(t.ownerPhone, t.name);
                  return (
                    <div
                      key={t._id}
                      className="p-3.5 bg-slate-50/50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 rounded-xl flex items-center justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-900 dark:text-white text-xs">{t.name}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                            &lt; 48h Left
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          <span>{t.ownerName || 'Merchant'}</span>
                          <span>•</span>
                          <span className="font-mono">{t.ownerPhone || 'No Phone'}</span>
                        </div>
                      </div>

                      {/* 1-Click WhatsApp Button */}
                      {waLink ? (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-sm flex-shrink-0 min-h-[36px]"
                          title="Send Courtesy WhatsApp Renewal Reminder"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      ) : (
                        <button
                          onClick={() => onNavigateTab('tenants')}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold transition min-h-[36px]"
                        >
                          Details
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Direct WhatsApp link opens pre-filled Urdu/English renewal message.</span>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default SuperAdminDashboard;
