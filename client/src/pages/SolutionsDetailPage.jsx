import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Check,
  ArrowRight,
} from 'lucide-react';
import ThemeToggle from '../components/common/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const SUPERMART_SOLUTION = {
  id: 'GENERAL_STORE',
  slug: 'supermart',
  title: 'Supermart & Cash & Carry POS Software',
  urduTitle: 'سپر مارکیٹ اور کیش اینڈ کیری سافٹ ویئر',
  tagline:
    'Inventory barcode scanner, sub-second POS billing, loose KG & carton unboxing, 80mm Urdu thermal slips & smart Khata.',
  heroDesc:
    'Engineered exclusively for Pakistani supermarkets and cash & carry stores. Scan inventory with USB or camera, catch near-expiry stock early, speed through checkout counters, and track customer Khata effortlessly.',
  icon: '🛒',
  badge: 'Supermart & Cash & Carry',
  buttonColor:
    'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white',
  categories: [
    'Grocery & Staples',
    'Beverages & Tea',
    'Dairy & Bakery',
    'Snacks & Biscuits',
    'Cooking Oil & Ghee',
    'Household & Detergents',
  ],
  features: [
    {
      icon: '📷',
      title: 'USB & Camera Inventory Barcode Scanner',
      desc: 'Scan physical barcodes via USB scanner or mobile camera to add new items, verify shelf prices, or restock in 1 click.',
    },
    {
      icon: '⚡',
      title: 'Sub-Second POS Counter Billing',
      desc: 'Lightning-fast checkout with barcode scanning, F2/F4 shortcuts, and loose KG/gram fractional weight billing.',
    },
    {
      icon: '🧾',
      title: '80mm Urdu & English Thermal Receipts',
      desc: 'Print crisp bilingual thermal receipts with shop header, item breakdown, and 1-click WhatsApp digital bills.',
    },
    {
      icon: '⏳',
      title: 'Expiry & Low-Stock Watchdog',
      desc: 'Live alerts for dairy, bakery, and FMCG stock nearing expiry (<30 days) or falling below minimum shelf threshold.',
    },
    {
      icon: '📦',
      title: 'Carton-to-Shelf Auto Unboxing',
      desc: 'Manage wholesale master cartons and convert cartons into shelf units with real-time stock sync.',
    },
    {
      icon: '📒',
      title: 'Smart Khata & Day-End Cash Audit',
      desc: 'Track customer Udhar limits, collect Wasooli, and balance drawer cash down to Rs. 10 notes.',
    },
  ],
  pricingTiers: [
    {
      id: 'trial',
      name: '14-Day Free Trial',
      urdu: '14 دن کا مفت ٹرائل',
      monthly: 'Rs. 0',
      yearly: 'Rs. 0',
      period: '/ 14 days',
      badge: 'Free Trial · All Features',
      limits: 'ALL Standard + Premium Features Unlocked for 14 Days',
      features: [
        'Unlimited SKUs, Multi-Counter & Supplier GRN',
        'WhatsApp Digital Receipts & Direct Link',
        '80mm Urdu Thermal Receipt Printing',
        'Cloud JSON Backup, Scanner & Smart Khata',
      ],
    },
    {
      id: 'supermart_pro',
      name: 'Standard Plan',
      urdu: 'اسٹینڈرڈ پلان',
      monthly: 'Rs. 3,200',
      yearly: 'Rs. 32,000',
      period: '/ month',
      badge: 'Standard Plan · Popular',
      popular: true,
      limits: 'Max 3,500 SKUs • 10,000 Khata Accounts',
      features: [
        'USB & Camera Inventory Scanner + Stock Sync',
        'Barcode Sticker Generator & Printing',
        '30-Day Near-Expiry Watchdog Alerts',
        'Carton-to-Piece Auto Unboxing',
        'WhatsApp Digital Receipts & Day-End Cash Audit',
      ],
    },
    {
      id: 'supermart_enterprise',
      name: 'Premium Plan',
      urdu: 'پریمیم پلان',
      monthly: 'Rs. 5,800',
      yearly: 'Rs. 58,000',
      period: '/ month',
      badge: 'Premium Plan · VIP',
      limits: 'Unlimited SKUs • Multi-Counter & GRN',
      features: [
        'All Standard Plan Features + WhatsApp Digital Receipts',
        'Multi-Cashier Staff Counters & Role Permissions',
        'Supplier Purchases, GRN & Cloud JSON Backup',
        'Priority 24/7 WhatsApp & Phone Support',
      ],
    },
  ],
};

export default function SolutionsDetailPage() {
  useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isSuperAdmin, isImpersonating } = useAuth();
  const [billingCycle, setBillingCycle] = useState('monthly');

  const data = SUPERMART_SOLUTION;

  const handleLaunchTrial = (planId = null) => {
    navigate(`/free-trial?industry=${data.id}${planId ? `&plan=${planId}` : ''}`);
  };

  const handleGoToApp = () => {
    if (isSuperAdmin && !isImpersonating) navigate('/super-admin');
    else navigate('/dashboard');
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl bg-white/90 dark:bg-slate-950/90 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 min-w-0">
          <Link to="/" className="flex items-center gap-2 min-w-0 shrink">
            <span className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Naveed<span className="text-emerald-500">POS</span>
            </span>
            <span className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-full whitespace-nowrap">
              Supermart &amp; Cash &amp; Carry
            </span>
          </Link>

          <div className="hidden lg:flex items-center space-x-2 px-3 py-1.5 bg-emerald-500/10 dark:bg-emerald-950/50 rounded-2xl border border-emerald-500/20 text-xs font-black text-emerald-700 dark:text-emerald-300">
            <span>{data.icon}</span>
            <span>{data.badge}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
            <ThemeToggle />
            {isAuthenticated ? (
              <button
                onClick={handleGoToApp}
                className="px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-black rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition active:scale-95 flex items-center space-x-1.5 whitespace-nowrap"
              >
                <span>Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Login
                </Link>
                <button
                  onClick={() => handleLaunchTrial()}
                  className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-black rounded-xl shadow-md transition active:scale-95 whitespace-nowrap ${data.buttonColor}`}
                >
                  <span className="sm:hidden">Free Trial</span>
                  <span className="hidden sm:inline">Start 14-Day Free Trial</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 lg:pt-20 lg:pb-24 border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full border text-xs font-bold shadow-xs bg-white dark:bg-slate-900">
            <span className="text-lg">{data.icon}</span>
            <span className="font-extrabold text-slate-800 dark:text-slate-200">{data.badge}</span>
            <span className="text-slate-400">•</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">100% Pakistani Supermart Ready</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
            {data.title}
          </h1>

          <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-sans" dir="rtl">
            {data.urduTitle}
          </p>

          <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 max-w-3xl mx-auto leading-relaxed">
            {data.heroDesc}
          </p>

          {Array.isArray(data.categories) && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Presets:</span>
              {data.categories.map((c) => (
                <span
                  key={c}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700"
                >
                  {c}
                </span>
              ))}
            </div>
          )}

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => handleLaunchTrial()}
              className={`w-full sm:w-auto px-6 py-3.5 rounded-xl font-black text-sm shadow-xl flex items-center justify-center space-x-2 transition active:scale-95 ${data.buttonColor}`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Start 14-Day Free Trial (No Card Needed)</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <Link
              to="/showcase"
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl font-bold text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center justify-center space-x-1.5"
            >
              <span>Explore Live Showcase</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Capabilities Grid */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Latest Supermart &amp; Cash &amp; Carry Features
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Inventory Scanner, POS, Stock &amp; Khata Built In
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Everything your counters need to scan inventory rapidly, print 80mm thermal receipts, prevent stock leakage, and manage customer Khata.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.features.map((feat, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm hover:shadow-md transition space-y-3 relative overflow-hidden"
            >
              <div className="text-3xl">{feat.icon}</div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                {feat.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-16 bg-slate-100/70 dark:bg-slate-900/40 border-t border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              PKR Subscription Plans
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Honest, Transparent Pricing for Supermart &amp; Cash &amp; Carry
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Pay via JazzCash, EasyPaisa, or direct bank transfer. No hidden setup fees.
            </p>

            <div className="pt-2 flex items-center justify-center space-x-2">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  billingCycle === 'monthly'
                    ? 'bg-brand-600 text-white shadow-md font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                  billingCycle === 'yearly'
                    ? 'bg-brand-600 text-white shadow-md font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <span>Annual Billing</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-500 text-slate-950 font-black">
                  2 Months Free
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 max-w-6xl mx-auto items-stretch">
            {data.pricingTiers.map((tier) => {
              const price = billingCycle === 'yearly' ? tier.yearly : tier.monthly;
              const period = billingCycle === 'yearly' ? '/ year' : '/ month';
              return (
                <div
                  key={tier.id}
                  className={`bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border flex flex-col justify-between transition relative shadow-lg ${
                    tier.popular
                      ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-brand-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {tier.popular && (
                    <div className="absolute top-4 right-4 bg-brand-500 text-slate-950 font-black text-[10px] uppercase px-2.5 py-1 rounded-full shadow-xs">
                      {tier.badge}
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      {!tier.popular && (
                        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {tier.badge}
                        </span>
                      )}
                      <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
                        {tier.name}
                      </h3>
                      {tier.urdu && (
                        <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-sans" dir="rtl">
                          {tier.urdu}
                        </p>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1 text-slate-900 dark:text-white">
                      <span className="text-3xl font-black">{price}</span>
                      <span className="text-xs text-slate-500">{period}</span>
                    </div>

                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {tier.limits}
                    </p>

                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {tier.features.map((feat, fIdx) => (
                        <div key={fIdx} className="flex items-center space-x-2">
                          <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6">
                    <button
                      onClick={() => handleLaunchTrial(tier.id)}
                      className={`w-full py-3 rounded-xl font-black text-xs transition active:scale-95 flex items-center justify-center space-x-1.5 shadow-md ${
                        tier.popular
                          ? data.buttonColor
                          : 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100'
                      }`}
                    >
                      <span>Get Started with {tier.name}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-16 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
        <div className="bg-gradient-to-r from-brand-600 to-indigo-700 text-white rounded-3xl p-8 sm:p-12 shadow-2xl space-y-4">
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
            Ready to upgrade your Supermart &amp; Cash &amp; Carry store?
          </h2>
          <p className="text-sm sm:text-base text-brand-100 max-w-2xl mx-auto">
            Get complete setup in 60 seconds with inventory barcode scanning, fast POS billing, 80mm thermal receipts, and customer Khata.
          </p>
          <div className="pt-4">
            <button
              onClick={() => handleLaunchTrial()}
              className="px-8 py-4 bg-white text-slate-950 font-black text-sm rounded-2xl shadow-xl hover:bg-slate-100 transition active:scale-95 inline-flex items-center space-x-2"
            >
              <span>Start 14-Day Free Trial Now</span>
              <ArrowRight className="w-4 h-4 text-brand-600" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
