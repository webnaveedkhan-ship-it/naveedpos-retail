import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { tenantService, backupService } from '../services/api';
import { formatCurrency } from '../utils/currency';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Smartphone,
  Send,
  Calendar,
  ShieldCheck,
  Zap,
  ArrowRight,
  FileText,
  BadgeAlert,
  Sparkles,
  Download,
  Lock,
  Layers,
  Users,
  Barcode,
  MessageSquare,
  Database,
  Scale,
  Upload,
  Image as ImageIcon,
  X,
  Eye,
  Link as LinkIcon,
  Check,
  Copy,
  Wallet,
} from 'lucide-react';
import {
  PLATFORM_SETTINGS_EVENT,
  PLATFORM_SETTINGS_STORAGE_KEY,
  buildOfficialPaymentAccountCards,
  copyToClipboard,
  normalizePlatformSettings,
  readCachedPlatformSettings,
} from '../utils/paymentAccounts';

const MODULE_PLANS_DATA = {
  GENERAL_STORE: {
    id: 'GENERAL_STORE',
    title: 'Supermart & Cash & Carry Plans',
    urdu: 'سپر مارکیٹ اور کیش اینڈ کیری کے لیے پیکجز',
    icon: '🛒',
    plans: [
      {
        id: 'supermart_pro',
        name: 'Standard Plan',
        urdu: 'اسٹینڈرڈ پلان',
        tagline: 'Supermart POS, WhatsApp Digital Receipts, Barcode Scanner, Loose KG Scales & Smart Khata',
        monthlyPrice: 3200,
        yearlyPrice: 32000,
        badge: 'Standard Plan · Popular',
        popular: true,
        borderClass: 'border-emerald-500 shadow-lg shadow-emerald-500/10 ring-2 ring-emerald-500/20',
        headerBg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        features: [
          { text: 'Up to 3,500 Products & 10,000 Khata Accounts', included: true },
          { text: 'Sub-Second Inventory Barcode Scanner & Checkout', included: true },
          { text: 'Expiry Date Watchdog (<30 Days Alert for Dairy/Bakery)', included: true },
          { text: 'Loose Weight Scales (KG/Grams) + Carton Unboxing', included: true },
          { text: 'WhatsApp Digital Receipts & Direct Wa.me Customer Link', included: true },
          { text: 'Printable Product Barcode Stickers (Thermal & A4)', included: true },
          { text: 'Day-End Cash Drawer (شام کا حساب) & Store Expenses', included: true },
          { text: 'Full Shop Cloud JSON Backup & Supplier GRN', included: false },
          { text: 'Multi-Lane Cash & Carry Terminals & Staff RBAC', included: false },
        ],
      },
      {
        id: 'supermart_enterprise',
        name: 'Premium Plan',
        urdu: 'پریمیم پلان',
        tagline: 'Unlimited Cash & Carry hypermarkets with Multi-Counter, Supplier GRN & Cloud JSON Backup',
        monthlyPrice: 5800,
        yearlyPrice: 58000,
        badge: 'Premium Plan · VIP',
        borderClass: 'border-emerald-600 shadow-xl shadow-emerald-500/20',
        headerBg: 'bg-emerald-600/10 text-emerald-600 dark:text-emerald-400',
        features: [
          { text: 'Unlimited FMCG Products, Barcodes & Khata Accounts', included: true },
          { text: 'All Standard Plan Features + WhatsApp Digital Receipts', included: true },
          { text: 'Multi-Lane High-Speed Barcode Cashier Terminals & RBAC', included: true },
          { text: 'Advanced Expiry Management with Supplier Return Logs', included: true },
          { text: 'Pallet / Wholesale Tiered Price Multipliers', included: true },
          { text: 'Full Supplier Ledger & Goods Received Notes (GRN)', included: true },
          { text: 'Full Shop Cloud JSON Backup & Data Export', included: true },
          { text: 'VIP Dedicated 24/7 Super Admin Support Hotline', included: true },
        ],
      },
    ],
  },
};

const normalizeBusinessType = () => {
  return 'GENERAL_STORE';
};

const getAllPlansList = () => {
  const seen = new Set();
  const list = [];
  Object.values(MODULE_PLANS_DATA).forEach((m) => {
    (m.plans || []).forEach((p) => {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        list.push(p);
      }
    });
  });
  return list;
};

const getInitialPlanId = (industryKey) => {
  const normKey = normalizeBusinessType(industryKey);
  const plans = MODULE_PLANS_DATA[normKey]?.plans || MODULE_PLANS_DATA.GENERAL_STORE?.plans || [];
  return plans.find((p) => p.popular)?.id || plans[0]?.id || 'supermart_pro';
};

const getPlanPrice = (planId, cycle = 'monthly', industryKey = 'GENERAL_STORE') => {
  const all = getAllPlansList();
  const normKey = normalizeBusinessType(industryKey);
  const indPlans = MODULE_PLANS_DATA[normKey]?.plans || MODULE_PLANS_DATA.GENERAL_STORE?.plans || [];
  const resolvedId = planId === 'supermart_starter' ? 'supermart_pro' : planId;
  const planObj = all.find((p) => p.id === resolvedId) || indPlans.find((p) => p.popular) || indPlans[0];
  if (!planObj) return cycle === 'yearly' ? 32000 : 3200;
  return cycle === 'yearly' ? (planObj.yearlyPrice ?? planObj.annualPrice) : planObj.monthlyPrice;
};

const CopyableAccountField = ({ label, value, mono = false, fieldKey, copiedKey, onCopy }) => {
  const isCopied = copiedKey === fieldKey;
  return (
    <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/60 dark:border-slate-700/50 last:border-b-0 min-w-0">
      <div className="min-w-0 flex-1">
        <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1.5">{label}:</span>
        <span
          className={`text-xs text-slate-900 dark:text-white break-all ${
            mono ? 'font-mono font-bold' : 'font-bold'
          }`}
        >
          {value}
        </span>
      </div>
      <button
        type="button"
        onClick={() => onCopy(value, fieldKey)}
        aria-label={`Copy ${label} (${value})`}
        title={`Copy ${label}`}
        className={`flex-shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition active:scale-95 ${
          isCopied
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {isCopied ? (
          <>
            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="w-3 h-3" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
};

const BillingPage = () => {
  const { user, businessType: authBusinessType } = useAuth();
  const [billingData, setBillingData] = useState(null);
  const [paymentAccountsConfig, setPaymentAccountsConfig] = useState(() =>
    normalizePlatformSettings(readCachedPlatformSettings())
  );
  const [copiedFieldKey, setCopiedFieldKey] = useState('');
  const copyTimeoutRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isExportingBackup, setIsExportingBackup] = useState(false);

  const storeBusinessType = (
    billingData?.businessType ||
    authBusinessType ||
    user?.businessType ||
    localStorage.getItem('naveedpos_business_type') ||
    'GENERAL_STORE'
  ).toUpperCase().trim();

  const normalizedBusinessType = ['SUPERMARKET', 'KIRYANA'].includes(storeBusinessType)
    ? 'GENERAL_STORE'
    : storeBusinessType;

  // Active Industry Vertical Selector for Specialized Plans
  const [activeIndustryTab, setActiveIndustryTab] = useState(() => {
    return normalizedBusinessType;
  });

  // Selected Plan for License Renewal
  const [selectedPlanId, setSelectedPlanId] = useState(() => {
    return getInitialPlanId(normalizedBusinessType);
  });
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'yearly'

  // Payment Form State - dynamically initialised to the plan's exact price
  const [method, setMethod] = useState('JAZZCASH');
  const [amount, setAmount] = useState(() => {
    const initPlan = getInitialPlanId(normalizedBusinessType);
    return String(getPlanPrice(initPlan, 'monthly', normalizedBusinessType));
  });
  const [transactionId, setTransactionId] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [pasteNotice, setPasteNotice] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('all');
  const fileInputRef = useRef(null);

  // File and clipboard paste processing
  const processImageFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    setReceiptFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setReceiptPreview(e.target.result);
    };
    reader.readAsDataURL(file);
    setErrorMsg('');
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const clearReceipt = () => {
    setReceiptFile(null);
    setReceiptPreview('');
    setReceiptUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Window-level Ctrl+V paste listener
  useEffect(() => {
    const handleWindowPaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            processImageFile(file);
            setPasteNotice(true);
            setTimeout(() => setPasteNotice(false), 3000);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [processImageFile]);

  const handleCopyAccountField = useCallback(async (value, fieldKey) => {
    const ok = await copyToClipboard(value);
    if (!ok) return;
    setCopiedFieldKey(fieldKey);
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = setTimeout(() => {
      setCopiedFieldKey('');
    }, 2000);
  }, []);

  useEffect(() => {
    const handleSettingsSync = (e) => {
      if (e?.detail) {
        setPaymentAccountsConfig(normalizePlatformSettings(e.detail));
      }
    };
    const handleStorageSync = (e) => {
      if (e.key === PLATFORM_SETTINGS_STORAGE_KEY && e.newValue) {
        try {
          setPaymentAccountsConfig(normalizePlatformSettings(JSON.parse(e.newValue)));
        } catch {}
      }
    };
    window.addEventListener(PLATFORM_SETTINGS_EVENT, handleSettingsSync);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener(PLATFORM_SETTINGS_EVENT, handleSettingsSync);
      window.removeEventListener('storage', handleStorageSync);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const fetchBilling = useCallback(async () => {
    try {
      setLoading(true);
      const res = await tenantService.getMyBilling();
      if (res.data?.success) {
        const b = res.data.billing || {};
        setBillingData(b);
        if (b.paymentAccounts) {
          setPaymentAccountsConfig(normalizePlatformSettings(b.paymentAccounts));
        } else {
          tenantService
            .getPaymentAccounts()
            .then((accRes) => {
              if (accRes.data?.success && accRes.data?.paymentAccounts) {
                setPaymentAccountsConfig(normalizePlatformSettings(accRes.data.paymentAccounts));
              }
            })
            .catch(() => {});
        }
        const cleanBType = normalizeBusinessType(b.businessType);
        setActiveIndustryTab(cleanBType);
        if (!b.plan || b.plan === 'trial') {
          const initPlan = getInitialPlanId(cleanBType);
          setSelectedPlanId(initPlan);
          setAmount(String(getPlanPrice(initPlan, 'monthly', cleanBType)));
        } else {
          setSelectedPlanId(b.plan);
          setAmount(String(getPlanPrice(b.plan, 'monthly', cleanBType)));
        }
      }
    } catch (err) {
      console.warn('Failed to load store billing info, using resilient store context:', err);
      const activeBusinessType = localStorage.getItem('naveedpos_business_type') || 'GENERAL_STORE';
      const cleanBType = normalizeBusinessType(activeBusinessType);
      setActiveIndustryTab(cleanBType);
      const initPlan = getInitialPlanId(cleanBType);
      setSelectedPlanId(initPlan);
      setAmount(String(getPlanPrice(initPlan, 'monthly', cleanBType)));
      setBillingData({
        storeName: localStorage.getItem('naveedpos_tenant_name') || 'Retail Store',
        status: 'active',
        plan: 'supermart_pro',
        businessType: cleanBType,
        daysRemaining: 180,
        isExpired: false,
        payments: [],
        planLimits: {
          maxProducts: 3500,
          maxKhataCustomers: 10000,
          allowBarcodeGen: true,
          allowWhatsApp: true,
          allowDrawerReconciliation: true,
          allowFractionalUnits: true,
          allowBackupExport: false,
        },
        usage: {
          productsCount: 0,
          khataCustomersCount: 0,
        },
      });
      setErrorMsg('');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBilling();
  }, [fetchBilling]);

  // Synchronize plan selection and amount
  const handlePlanChange = (newPlanId, customIndustry = null) => {
    const indKey = customIndustry || activeIndustryTab;
    setSelectedPlanId(newPlanId);
    setAmount(String(getPlanPrice(newPlanId, billingCycle, indKey)));
  };

  const handleCycleChange = (newCycle) => {
    setBillingCycle(newCycle);
    setAmount(String(getPlanPrice(selectedPlanId, newCycle, activeIndustryTab)));
  };

  const handleDownloadBackup = async () => {
    try {
      setIsExportingBackup(true);
      setErrorMsg('');
      const res = await backupService.downloadBackup();
      const blob = new Blob([JSON.stringify(res.data, null, 2)], {
        type: 'application/json',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `naveedpos-${billingData?.slug || 'store'}-backup-${new Date().toISOString().slice(0, 10)}.json`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setSuccessMsg('Store database backup downloaded successfully.');
    } catch (err) {
      console.error('Backup download failed:', err);
      setErrorMsg(
        err.response?.data?.message ||
          'Backup download failed. Full store backup is available on Premium Supermart plan.'
      );
    } finally {
      setIsExportingBackup(false);
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!transactionId.trim()) {
      setErrorMsg('Please enter your Transaction Reference ID (TID).');
      return;
    }

    if (!amount || Number(amount) <= 0) {
      setErrorMsg('Please enter a valid payment amount.');
      return;
    }

    setIsSubmitting(true);

    try {
      const allPlans = getAllPlansList();
      const planObj = allPlans.find((p) => p.id === selectedPlanId);
      const planName = planObj ? planObj.name : selectedPlanId;

      let payload;
      if (receiptFile) {
        const formData = new FormData();
        formData.append('amount', Number(amount));
        formData.append('billingCycle', billingCycle);
        formData.append('paymentMethod', method);
        formData.append('transactionId', transactionId.trim());
        formData.append('targetPlan', selectedPlanId);
        formData.append('planName', planName);
        formData.append('file', receiptFile);
        payload = formData;
      } else {
        payload = {
          amount: Number(amount),
          billingCycle,
          paymentMethod: method,
          transactionId: transactionId.trim(),
          targetPlan: selectedPlanId,
          planName,
          ...(receiptPreview && receiptPreview.startsWith('data:image')
            ? { receiptUrl: receiptPreview, receiptImage: receiptPreview }
            : receiptUrl.trim()
              ? { receiptUrl: receiptUrl.trim() }
              : {}),
        };
      }

      const res = await tenantService.submitPayment(payload);

      setSuccessMsg(
        res.data?.message ||
          'Payment proof submitted! Super Admin (Naveed) will verify and update your store limits.'
      );
      setTransactionId('');
      clearReceipt();
      fetchBilling();
    } catch (err) {
      console.error('Payment submission failed:', err);
      setErrorMsg(
        err.response?.data?.message ||
          err.message ||
          'Failed to submit payment verification.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const {
    storeName = localStorage.getItem('naveedpos_tenant_name') || 'Supermart & Cash & Carry',
    status = 'active',
    plan = 'supermart_pro',
    planLimits = { maxProducts: 3500, maxKhataCustomers: 10000 },
    usage = { productsCount: 0, khataCustomersCount: 0 },
    subscriptionExpiresAt,
    daysRemaining = 30,
    isExpired = false,
    payments = [],
  } = billingData || {};

  const expiryDate = subscriptionExpiresAt ? new Date(subscriptionExpiresAt) : null;
  const currentProducts = usage.productsCount || 0;
  const maxProducts = planLimits.maxProducts || 300;
  const isProductsUnlimited = maxProducts >= 999999;
  const productsPct = isProductsUnlimited
    ? 15
    : Math.min(100, Math.round((currentProducts / maxProducts) * 100));

  const currentKhata = usage.khataCustomersCount || 0;
  const maxKhata = planLimits.maxKhataCustomers || 50;
  const isKhataUnlimited = maxKhata >= 999999;
  const khataPct = isKhataUnlimited
    ? 20
    : Math.min(100, Math.round((currentKhata / maxKhata) * 100));

  const canDownloadBackup = planLimits.allowBackupExport ?? false;
  const officialAccounts = buildOfficialPaymentAccountCards(paymentAccountsConfig);

  return (
    <div className="flex-1 p-4 sm:p-6 overflow-y-auto overflow-x-hidden min-w-0 bg-slate-50 dark:bg-slate-950 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              SaaS Billing & Subscriptions
            </span>
            <span className="text-xs text-slate-400">Store: {storeName}</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1 flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-emerald-600" />
            <span>Store Subscription & Plan Limits</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage your NaveedPOS commercial retail license, track catalog quotas, and renew via Pakistani payment rails.
          </p>
        </div>

        {/* Full Store Backup Action */}
        <div>
          {canDownloadBackup ? (
            <button
              onClick={handleDownloadBackup}
              disabled={isExportingBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold rounded-xl shadow-xs transition"
              title="Download entire catalog, orders, khata ledgers, and expenses as JSON snapshot"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>{isExportingBackup ? 'Preparing Backup...' : 'Download Full Shop Backup'}</span>
            </button>
          ) : (
            <div
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 rounded-xl text-xs font-medium cursor-not-allowed border border-slate-200 dark:border-slate-700"
              title="Full JSON backup download is unlocked on the Premium Supermart plan"
            >
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Shop Backup (Premium Plan)</span>
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-2xl flex items-center text-xs text-red-700 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 mr-2 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 rounded-2xl flex items-center text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 mr-2 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Active License Status Banner */}
      <div
        className={`p-6 rounded-3xl border shadow-xs transition ${
          isExpired
            ? 'bg-red-500/10 border-red-500/30'
            : status === 'trial'
            ? 'bg-gradient-to-r from-emerald-500/10 via-amber-500/10 to-indigo-500/10 border-emerald-500/30'
            : 'bg-emerald-500/10 border-emerald-500/30'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                  isExpired
                    ? 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200'
                    : status === 'trial'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                }`}
              >
                {isExpired
                  ? 'License Expired'
                  : status === 'trial'
                  ? '14-Day Free Trial (All Features Unlocked)'
                  : plan === 'supermart_pro' || plan === 'standard'
                  ? 'Standard Plan Active'
                  : plan === 'supermart_enterprise' || plan === 'premium'
                  ? 'Premium Plan Active'
                  : `${plan.toUpperCase()} Plan Active`}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                Status: <strong className="uppercase">{status}</strong>
              </span>
            </div>

            <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-2">
              {isExpired
                ? 'Your NaveedPOS Subscription Has Expired'
                : status === 'trial'
                ? `You Have ${daysRemaining} Days Remaining in Your Free Trial`
                : `${daysRemaining} Days of Licensed Access Remaining`}
            </h2>

            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Valid until:{' '}
                <strong>
                  {expiryDate
                    ? expiryDate.toLocaleDateString('en-PK', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : 'Lifetime'}
                </strong>
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-center px-4 py-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 block">
                {daysRemaining}
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Days Left
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Plan Usage & Quotas Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Products Quota */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600">
                <Layers className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">Product Catalog Quota</h3>
                <p className="text-[11px] text-slate-400">Total products added to store inventory</p>
              </div>
            </div>
            <span className="text-xs font-black text-slate-900 dark:text-white">
              {currentProducts} / {isProductsUnlimited ? 'Unlimited' : maxProducts}
            </span>
          </div>

          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                productsPct > 90 ? 'bg-rose-500' : productsPct > 70 ? 'bg-amber-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${productsPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{isProductsUnlimited ? 'Unlimited SKU Capacity' : `${maxProducts - currentProducts} slots available`}</span>
            <span>{isProductsUnlimited ? 'Premium' : `${productsPct}% used`}</span>
          </div>
        </div>

        {/* Khata Customers Quota */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
                <Users className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">Customer Khata Ledger Quota</h3>
                <p className="text-[11px] text-slate-400">Customer accounts with credit ledgers</p>
              </div>
            </div>
            <span className="text-xs font-black text-slate-900 dark:text-white">
              {currentKhata} / {isKhataUnlimited ? 'Unlimited' : maxKhata}
            </span>
          </div>

          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                khataPct > 90 ? 'bg-rose-500' : khataPct > 70 ? 'bg-amber-500' : 'bg-emerald-600'
              }`}
              style={{ width: `${khataPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{isKhataUnlimited ? 'Unlimited Customer Ledgers' : `${maxKhata - currentKhata} customer slots left`}</span>
            <span>{isKhataUnlimited ? 'Standard/Premium' : `${khataPct}% used`}</span>
          </div>
        </div>
      </div>

      {/* Single Active Business Module: Supermart & Cash & Carry Plans (2 Paid Plans matching Home Page) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-3.5 sm:p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg">🛒</span>
              <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
                <span>Supermart &amp; Cash &amp; Carry Plans</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                Standard &amp; Premium Plans · 14-Day Trial Unlocks Both
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 font-sans" dir="rtl">
              سپر مارکیٹ اور کیش اینڈ کیری کے لیے پیکجز
            </p>
          </div>

          {/* Monthly / Yearly Toggle */}
          <div className="inline-flex p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex-shrink-0 self-start sm:self-auto">
            <button
              onClick={() => handleCycleChange('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                billingCycle === 'monthly'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => handleCycleChange('yearly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                billingCycle === 'yearly'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <span>Yearly</span>
              <span className="px-1.5 py-0.2 bg-amber-500 text-[9px] text-slate-950 font-black rounded-full">
                2 Mo Free
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 max-w-5xl mx-auto">
          {(MODULE_PLANS_DATA[activeIndustryTab]?.plans || MODULE_PLANS_DATA.GENERAL_STORE?.plans || []).map((p) => {
            const isSelected = selectedPlanId === p.id;
            const price = billingCycle === 'yearly' ? (p.yearlyPrice ?? p.annualPrice ?? 0) : (p.monthlyPrice ?? 0);

            return (
              <div
                key={p.id}
                onClick={() => handlePlanChange(p.id)}
                className={`p-6 rounded-3xl border-2 bg-white dark:bg-slate-900 cursor-pointer transition-all relative flex flex-col justify-between ${
                  p.borderClass || 'border-slate-300 dark:border-slate-700'
                } ${isSelected ? 'ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-950' : 'hover:border-slate-300 dark:hover:border-slate-700'}`}
              >
                {p.badge && (
                  <div className="absolute -top-3 right-6">
                    <span className="px-3 py-1 bg-gradient-to-r from-indigo-600 to-emerald-600 text-white text-[10px] font-black uppercase tracking-wider rounded-full shadow-md">
                      {p.badge}
                    </span>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                      {p.name}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-600 text-white rounded-full text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> Selected
                      </span>
                    )}
                  </div>
                  {p.urdu && (
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mb-2 font-sans" dir="rtl">
                      {p.urdu}
                    </p>
                  )}

                  <div className="flex items-baseline gap-1 my-2">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">
                      {formatCurrency(price)}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      /{billingCycle === 'yearly' ? 'year' : 'month'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-5">{p.tagline}</p>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800 py-3 space-y-2 mb-4">
                    {(p.features || []).map((f, i) => (
                      <div key={i} className="flex items-start gap-2.5 pt-2 text-xs">
                        {f.included ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 flex items-center justify-center flex-shrink-0 mt-0.5 text-[9px] text-slate-400">
                            ✕
                          </div>
                        )}
                        <span
                          className={
                            f.included
                              ? 'text-slate-700 dark:text-slate-200 font-medium'
                              : 'text-slate-400 dark:text-slate-600 line-through'
                          }
                        >
                          {f.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span>{isSelected ? 'Selected for Payment' : 'Choose This Plan'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Official Pakistani Payment Accounts */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs overflow-x-hidden min-w-0">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
          <span>Official Payment Accounts (Transfer / JazzCash / EasyPaisa)</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Copy any account title, number, or IBAN below to transfer your subscription fee, then enter your Transaction ID (TID) to submit proof:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {officialAccounts.map((acc) => {
            const isBank = acc.kind === 'bank' || acc.channelType === 'BANK_TRANSFER';
            const isJazz = acc.kind === 'jazzcash' || acc.channelType === 'JAZZCASH';
            const isEasy = acc.kind === 'easypaisa' || acc.channelType === 'EASYPAISA';
            const IconComp = isBank ? Building2 : isJazz || isEasy ? Smartphone : Wallet;
            const iconColor = isBank
              ? 'text-indigo-600 dark:text-indigo-400'
              : isJazz
              ? 'text-red-600 dark:text-red-400'
              : isEasy
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-amber-600 dark:text-amber-400';

            return (
              <div
                key={acc.id}
                className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl space-y-1.5 min-w-0 flex flex-col justify-between"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900 dark:text-white pb-1">
                    <IconComp className={`w-4 h-4 flex-shrink-0 ${iconColor}`} />
                    <span className="truncate">{acc.name}</span>
                  </div>

                  {acc.title && (
                    <CopyableAccountField
                      label="Title"
                      value={acc.title}
                      fieldKey={`${acc.id}_title`}
                      copiedKey={copiedFieldKey}
                      onCopy={handleCopyAccountField}
                    />
                  )}

                  {acc.accountNumber && (
                    <CopyableAccountField
                      label={isBank ? 'A/C' : 'Account'}
                      value={acc.accountNumber}
                      mono
                      fieldKey={`${acc.id}_account`}
                      copiedKey={copiedFieldKey}
                      onCopy={handleCopyAccountField}
                    />
                  )}

                  {acc.iban && (
                    <CopyableAccountField
                      label="IBAN"
                      value={acc.iban}
                      mono
                      fieldKey={`${acc.id}_iban`}
                      copiedKey={copiedFieldKey}
                      onCopy={handleCopyAccountField}
                    />
                  )}

                  {!acc.title && !acc.accountNumber && !acc.iban && (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 italic py-1">
                      Configure account details in Platform Settings.
                    </p>
                  )}
                </div>

                {acc.subtitle && (
                  <div className="text-[10px] text-slate-400 dark:text-slate-500 pt-1">
                    {acc.subtitle}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Payment Verification Submission Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Send className="w-4 h-4 text-emerald-600" />
          <span>Submit Payment Verification Proof for Approval</span>
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Once you have sent the payment via Bank / JazzCash / EasyPaisa, enter your transaction reference below:
        </p>

        <form onSubmit={handlePaymentSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Selected Plan
                </label>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  {MODULE_PLANS_DATA[activeIndustryTab]?.title?.split(' ')[0] || 'Store'} Plans
                </span>
              </div>
              <select
                value={selectedPlanId}
                onChange={(e) => handlePlanChange(e.target.value, activeIndustryTab)}
                className="w-full px-3 py-2.5 text-base sm:text-xs min-h-[44px] sm:min-h-[38px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl outline-none font-bold text-slate-900 dark:text-white cursor-pointer"
              >
                {(MODULE_PLANS_DATA[activeIndustryTab]?.plans || MODULE_PLANS_DATA.GENERAL_STORE?.plans || []).map((p) => {
                  const pPrice = billingCycle === 'yearly' ? (p.yearlyPrice ?? p.annualPrice ?? 0) : (p.monthlyPrice ?? 0);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name} (Rs. {Number(pPrice ?? 0).toLocaleString('en-PK')}/{billingCycle === 'yearly' ? 'year' : 'month'})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Payment Method Used *
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-3 py-2.5 text-base sm:text-xs min-h-[44px] sm:min-h-[38px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white"
              >
                <option value="JAZZCASH">
                  {paymentAccountsConfig.jazzCashName || 'JazzCash'}
                  {paymentAccountsConfig.jazzCashNumber ? ` (${paymentAccountsConfig.jazzCashNumber})` : ''}
                </option>
                <option value="EASYPAISA">
                  {paymentAccountsConfig.easyPaisaName || 'EasyPaisa'}
                  {paymentAccountsConfig.easyPaisaNumber ? ` (${paymentAccountsConfig.easyPaisaNumber})` : ''}
                </option>
                <option value="BANK_TRANSFER">
                  {paymentAccountsConfig.bankName || 'Bank Transfer'}
                  {paymentAccountsConfig.bankAccountNumber || paymentAccountsConfig.bankIban
                    ? ` (${paymentAccountsConfig.bankAccountNumber || paymentAccountsConfig.bankIban})`
                    : ''}
                </option>
                {(paymentAccountsConfig.additionalAccounts || []).some((a) => a.channelType === 'NAYAPAY') && (
                  <option value="NAYAPAY">NayaPay Wallet</option>
                )}
                {(paymentAccountsConfig.additionalAccounts || []).some((a) => a.channelType === 'SADAPAY') && (
                  <option value="SADAPAY">SadaPay Wallet</option>
                )}
                <option value="CARD">Debit / Credit Card</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Amount Paid (PKR) *
                </label>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  Auto-synced
                </span>
              </div>
              <input
                type="number"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 text-base sm:text-xs min-h-[44px] sm:min-h-[38px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl outline-none font-bold text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Transaction ID (TID) *
              </label>
              <input
                type="text"
                required
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="e.g. TID 987654321 or Bank Ref"
                className="w-full px-3 py-2.5 text-base sm:text-xs min-h-[44px] sm:min-h-[38px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl outline-none font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
              />
            </div>
          </div>

          {/* Screenshot / Proof Area */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Receipt Screenshot / Proof of Transfer
              </label>
              <span className="text-[10px] text-slate-400">
                File Upload, Clipboard Paste (Ctrl+V), or URL
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            {pasteNotice && (
              <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-1.5 animate-fade-in">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>Image screenshot pasted directly from your clipboard!</span>
              </div>
            )}

            {receiptPreview ? (
              <div className="p-3.5 bg-emerald-50/50 dark:bg-emerald-950/20 border-2 border-dashed border-emerald-500/50 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div
                    className="relative group cursor-pointer"
                    onClick={() => setLightboxImg(receiptPreview)}
                    title="Click to view full size"
                  >
                    <img
                      src={receiptPreview}
                      alt="Receipt preview"
                      className="w-16 h-16 object-cover rounded-xl border border-emerald-300 dark:border-emerald-700 shadow-sm"
                    />
                    <div className="absolute inset-0 bg-black/40 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition text-white">
                      <Eye className="w-4 h-4" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {receiptFile ? receiptFile.name : 'Screenshot Ready'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 uppercase">
                        ✓ Ready to Verify
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Image proof attached. Super Admin (Naveed) will inspect this slip to verify payment.
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setLightboxImg(receiptPreview)}
                    className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearReceipt}
                    className="px-3 py-1.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 rounded-xl text-xs font-bold hover:bg-red-100 dark:hover:bg-red-900/60 transition flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) processImageFile(file);
                }}
                className={`p-4 border-2 border-dashed rounded-2xl transition text-center flex flex-col items-center justify-center gap-2 ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:border-emerald-500/50'
                }`}
              >
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose Image File</span>
                  </button>
                  <span className="text-xs text-slate-400">or</span>
                  <span className="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-mono font-bold rounded-lg flex items-center gap-1">
                    <ImageIcon className="w-3 h-3 text-emerald-500" />
                    <span>Paste Screenshot (Ctrl + V)</span>
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Upload JazzCash / EasyPaisa / Bank transfer screenshot (PNG, JPG, WebP)
                </p>

                <div className="w-full max-w-md pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center gap-2">
                  <LinkIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <input
                    type="text"
                    value={receiptUrl}
                    onChange={(e) => setReceiptUrl(e.target.value)}
                    placeholder="Or enter direct image URL / link (optional)"
                    className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-6 py-3 sm:py-2.5 min-h-[44px] justify-center bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-xs rounded-xl shadow-md shadow-emerald-600/20 transition flex items-center space-x-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Submitting Verification...</span>
              ) : (
                <>
                  <span>Submit Payment Verification</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Payment History Table */}
      {(() => {
        const allPayments = Array.isArray(payments) ? payments : [];
        const approvedPayments = allPayments.filter((p) => p.status === 'approved');
        const pendingPayments = allPayments.filter((p) => p.status === 'pending');
        const rejectedPayments = allPayments.filter((p) => p.status === 'rejected');
        const approvedTotalAmount = approvedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const filteredPayments =
          historyFilter === 'all'
            ? allPayments
            : allPayments.filter((p) => p.status === historyFilter);

        return (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-emerald-500" />
                  <span>Payment Submissions &amp; Plan History</span>
                </h3>
                <button
                  type="button"
                  onClick={fetchBilling}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
                >
                  ↻ Refresh
                </button>
              </div>

              {/* Mobile-Responsive Transaction & Approval Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70">
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Total Transactions
                  </div>
                  <div className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {allPayments.length}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Paid: {formatCurrency(approvedTotalAmount)}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                  <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Approved (منظور شدہ)
                  </div>
                  <div className="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {approvedPayments.length}
                  </div>
                  <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80">
                    Verified &amp; Activated
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                  <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                    Pending (زیرِ التواء)
                  </div>
                  <div className="text-lg font-black text-amber-700 dark:text-amber-300 mt-0.5">
                    {pendingPayments.length}
                  </div>
                  <div className="text-[10px] text-amber-600/80 dark:text-amber-400/80">
                    Awaiting Super Admin
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60">
                  <div className="text-[10px] font-bold uppercase text-red-700 dark:text-red-400">
                    Rejected (مسترد)
                  </div>
                  <div className="text-lg font-black text-red-700 dark:text-red-300 mt-0.5">
                    {rejectedPayments.length}
                  </div>
                  <div className="text-[10px] text-red-600/80 dark:text-red-400/80">
                    Needs Resubmission
                  </div>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'all', label: `All (${allPayments.length})` },
                  { key: 'approved', label: `Approved (${approvedPayments.length})` },
                  { key: 'pending', label: `Pending (${pendingPayments.length})` },
                  { key: 'rejected', label: `Rejected (${rejectedPayments.length})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setHistoryFilter(tab.key)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                      historyFilter === tab.key
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile Card Stream (< md) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPayments.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-slate-400">
                  {allPayments.length === 0
                    ? 'No payment submissions yet. Transfer and submit your TID above to extend your license.'
                    : `No ${historyFilter} payment submissions found.`}
                </div>
              ) : (
                filteredPayments.map((p) => {
                  const proofImage = p.receiptImageUrl || p.receiptUrl;
                  return (
                    <div key={p._id} className="p-3.5 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {p.planName || p.plan || 'Supermart Standard'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {new Date(p.createdAt).toLocaleDateString('en-PK', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}{' '}
                            • {p.paymentMethod} • <span className="uppercase">{p.billingCycle || 'monthly'}</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="font-black text-slate-900 dark:text-white">
                            {formatCurrency(p.amount)}
                          </div>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase mt-0.5 ${
                              p.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : p.status === 'rejected'
                                ? 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                            }`}
                          >
                            {p.status === 'pending' ? '⏳ Under Review' : p.status === 'approved' ? '✓ Approved' : '✕ Rejected'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-slate-500 truncate">TID: {p.transactionId}</span>
                        {proofImage && (
                          <button
                            type="button"
                            onClick={() => setLightboxImg(proofImage)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-lg text-[10px] font-bold"
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>View Slip</span>
                          </button>
                        )}
                      </div>
                      {p.rejectionReason && (
                        <div className="text-[10px] text-red-500">{p.rejectionReason}</div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden md:block overflow-x-auto no-scrollbar">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Plan / Cycle</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Transaction ID</th>
                    <th className="py-3 px-4">Proof</th>
                    <th className="py-3 px-4">Verification Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">
                        {allPayments.length === 0
                          ? 'No payment submissions yet. Transfer and submit your TID above to extend your license.'
                          : `No ${historyFilter} payment submissions found.`}
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => {
                      const proofImage = p.receiptImageUrl || p.receiptUrl;
                      return (
                        <tr key={p._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 transition">
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {new Date(p.createdAt).toLocaleDateString('en-PK', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-800 dark:text-slate-200">
                              {p.planName || p.plan || 'Standard'}
                            </div>
                            <div className="text-[10px] uppercase font-semibold text-slate-400">
                              {p.billingCycle || 'monthly'}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
                            {p.paymentMethod}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {formatCurrency(p.amount)}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {p.transactionId}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {proofImage ? (
                              <button
                                type="button"
                                onClick={() => setLightboxImg(proofImage)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 rounded-lg text-[10px] font-bold transition shadow-2xs"
                              >
                                <ImageIcon className="w-3 h-3 text-emerald-600" />
                                <span>View Slip</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">TID Only</span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                p.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : p.status === 'rejected'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                              }`}
                            >
                              {p.status === 'pending' ? '⏳ Under Review' : p.status === 'approved' ? '✓ Approved' : '✕ Rejected'}
                            </span>
                            {p.rejectionReason && (
                              <div className="text-[10px] text-red-500 mt-0.5">{p.rejectionReason}</div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Lightbox Modal for Full Receipt View */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setLightboxImg(null)}
        >
          <div
            className="relative max-w-3xl max-h-[90vh] bg-slate-900 rounded-2xl overflow-hidden border border-slate-700 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" /> Payment Receipt Proof
              </span>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 overflow-auto flex items-center justify-center bg-black/50">
              <img
                src={lightboxImg}
                alt="Payment Receipt Slip"
                className="max-h-[75vh] w-auto object-contain rounded-lg shadow-lg"
              />
            </div>
            <div className="p-3 bg-slate-950 border-t border-slate-800 flex justify-end gap-2">
              <a
                href={lightboxImg}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-xl border border-slate-700 transition"
              >
                Open Full Size
              </a>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillingPage;
