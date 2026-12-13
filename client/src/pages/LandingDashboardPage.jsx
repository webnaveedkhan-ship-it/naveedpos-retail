import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/common/ThemeToggle';
import { HeaderInstallButtons } from '../components/common/InstallAppButton';
import {
  Store,
  ShoppingCart,
  Package,
  BookOpen,
  TrendingUp,
  Receipt,
  Sparkles,
  Zap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Printer,
  MessageSquare,
  Building2,
  HelpCircle,
  Phone,
  BarChart3,
  Layers,
  Check,
  DollarSign,
  ChevronRight,
  ChevronDown,
  Play,
  Lock,
  Menu,
  X,
} from 'lucide-react';

const LandingDashboardPage = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated, isSuperAdmin, isImpersonating } = useAuth();
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [activeDemoModule] = useState('SUPERMARKET');
  const [pricingModule] = useState('SUPERMARKET');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const SUPERMART_PLAN = {
    id: 'SUPERMARKET',
    title: 'Standard Plan',
    urdu: 'اسٹینڈرڈ پلان',
    price: 'Rs. 3,200',
    period: '/ month',
    desc: 'Paid Plan 1 — Complete Supermart POS, WhatsApp Digital Receipts, Barcode Scanner & Smart Khata.',
    features: [
      'Up to 3,500 SKUs & 10,000 Khata Accounts',
      'USB & Camera Inventory Barcode Scanner',
      'Loose KG / Gram Scales & Carton Unboxing',
      '30-Day Near-Expiry Watchdog & Low-Stock Alerts',
      'WhatsApp Digital Receipts & 80mm Urdu Thermal Slips',
      'Smart Customer Khata & Day-End Cash Audit',
    ],
  };

  // If already logged in, quick redirect button
  const handleGoToApp = () => {
    if (isSuperAdmin && !isImpersonating) {
      navigate('/super-admin');
    } else {
      navigate('/dashboard');
    }
  };

  // 1-Click Instant Demo Experience for Retail, Grocery & Supermart
  const handleLaunchDemo = async () => {
    try {
      setIsDemoLoading(true);
      localStorage.removeItem('impersonatingFrom');
      localStorage.setItem('naveedpos_business_type', 'SUPERMARKET');
      await login('admin@naveedpos.com', 'admin123', 'SUPERMARKET');
      navigate('/dashboard');
    } catch {
      navigate('/login');
    } finally {
      setIsDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 transition-colors duration-200 selection:bg-emerald-500 selection:text-white">
      {/* ------------------------------------------------------------- */}
      {/* 1. TOP GLOBAL NAVIGATION BAR                                 */}
      {/* ------------------------------------------------------------- */}
      <nav className="fixed top-0 left-0 right-0 z-50 w-full backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800/80 transition-colors shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 min-w-0">
          {/* Logo & Brand */}
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0 shrink">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform flex-shrink-0">
              <Store className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  Naveed<span className="text-emerald-500">POS</span>
                </span>
                <span className="hidden sm:inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                  Cloud SaaS
                </span>
              </div>
              <span className="hidden md:block text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
                Pakistan&apos;s Retail POS &amp; Smart Khata
              </span>
            </div>
          </Link>

          {/* Center Navigation Links (Desktop) */}
          <div className="hidden lg:flex items-center space-x-6 text-xs font-bold text-slate-600 dark:text-slate-300">
            <a href="#about" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
              About Us
            </a>

            {/* Solutions ▾ Dropdown */}
            <div className="relative group">
              <a
                href="#solutions"
                className="hover:text-emerald-600 dark:hover:text-emerald-400 transition flex items-center space-x-1 py-2"
              >
                <span>Solutions</span>
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:rotate-180" />
              </a>

              <div className="absolute top-full -left-4 w-72 pt-2 hidden group-hover:block hover:block z-50 animate-in fade-in-50 zoom-in-95 duration-150">
                <div className="p-2.5 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Supermart &amp; Cash &amp; Carry Solution
                  </div>
                  <Link
                    to="/solutions/supermart"
                    className="flex items-center space-x-2.5 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <span className="text-xl">🛒</span>
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">Supermart &amp; Cash &amp; Carry</span>
                      <span className="text-[10px] text-slate-500 block">Inventory barcode scanner, fast POS &amp; Khata</span>
                    </div>
                  </Link>
                </div>
              </div>
            </div>

            <a href="#features" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
              Features
            </a>
            <a href="#pricing" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
              Pricing Plans
            </a>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <HeaderInstallButtons layout="header" />
            <ThemeToggle />

            {isAuthenticated ? (
              <button
                onClick={handleGoToApp}
                className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-black rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <span>Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <>
                {/* 1. Login / Sign In Button (compact on tablet+, available inside mobile drawer on small phones) */}
                <Link
                  to="/login"
                  className="hidden sm:inline-flex px-3 sm:px-4 py-2 text-xs font-bold rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-slate-200 dark:border-slate-700/80 items-center gap-1.5 whitespace-nowrap"
                  title="Sign In to Existing Store"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Login</span>
                </Link>

                {/* 2. Start 14-Day Free Trial Button */}
                <Link
                  to="/free-trial"
                  className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-black rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-md shadow-emerald-500/25 hover:shadow-lg hover:shadow-emerald-500/30 transition-all flex items-center gap-1 sm:gap-1.5 active:scale-95 ring-1 ring-white/20 whitespace-nowrap"
                  title="Start 14-Day Free Trial (No Card Needed)"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-900 fill-amber-900/30 flex-shrink-0" />
                  <span>Free Trial</span>
                </Link>
              </>
            )}

            {/* Mobile & Tablet Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center border border-slate-200 dark:border-slate-700/80 flex-shrink-0"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-emerald-500" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Menu Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-4 pt-3 pb-6 space-y-3 max-h-[calc(100vh-3.5rem)] overflow-y-auto shadow-2xl">
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Navigation
              </div>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                About Us
              </a>
              <a
                href="#solutions"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Live Demo &amp; Modules
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Features
              </a>
              <a
                href="#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Pricing Plans
              </a>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Dedicated Solution
              </div>
              <Link
                to="/solutions/supermart"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center space-x-2 px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                <span>🛒</span>
                <span>Supermart &amp; Cash &amp; Carry POS</span>
              </Link>
              <div className="pt-2">
                <div className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Quick Install App
                </div>
                <HeaderInstallButtons
                  layout="drawer"
                  onAfterClick={() => setMobileMenuOpen(false)}
                />
              </div>
            </div>

            {!isAuthenticated && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
                <Link
                  to="/free-trial"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-xs rounded-xl shadow-md text-center flex items-center justify-center space-x-1.5 min-h-[44px]"
                >
                  <Sparkles className="w-4 h-4 text-amber-950" />
                  <span>Start 14-Day Free Trial</span>
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-2.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl text-center flex items-center justify-center space-x-1.5 min-h-[44px]"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Login to Store</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLaunchDemo();
                  }}
                  className="w-full py-2.5 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-bold text-xs rounded-xl text-center flex items-center justify-center space-x-1.5 min-h-[44px]"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Test Live Demo Dashboard</span>
                </button>
              </div>
            )}
          </div>
        )}
      </nav>
      <div className="h-14 sm:h-16 shrink-0" aria-hidden="true" />

      {/* ------------------------------------------------------------- */}
      {/* 2. HERO SECTION WITH DUAL CTAS & URDU VALUE PROPOSITION      */}
      {/* ------------------------------------------------------------- */}
      <section className="relative overflow-hidden pt-8 pb-12 sm:pt-14 sm:pb-16 lg:pt-20 lg:pb-24">
        {/* Glow ambient background effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] sm:w-[600px] h-[360px] sm:h-[600px] bg-emerald-500/10 dark:bg-emerald-500/15 rounded-full blur-3xl pointer-events-none -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5 sm:space-y-6">
          {/* Badge */}
          <div className="inline-flex items-center space-x-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold max-w-full">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 flex-shrink-0" />
            <span>14-Day Free Trial • No Card Required • Instant Setup</span>
          </div>

          {/* Main Title */}
          <h1 className="text-2xl sm:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white tracking-tight max-w-4xl mx-auto leading-[1.15]">
            Modern Pakistani Supermart &amp; Cash &amp; Carry{' '}
            <span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500 bg-clip-text text-transparent">
              POS &amp; Smart Khata
            </span>{' '}
            Software
          </h1>

          {/* Urdu Tagline */}
          <p
            dir="rtl"
            className="text-sm sm:text-xl font-bold text-emerald-700 dark:text-emerald-400 max-w-2xl mx-auto font-sans leading-relaxed"
          >
            کاغذی کھاتہ، مسنگ اسٹاک اور مینوئل بلنگ کو خیرباد کہیں — سپر مارکیٹ اور کیش اینڈ کیری پر فوری چالو کریں
          </p>

          <p className="text-xs sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Engineered exclusively for Pakistani Supermart &amp; Cash &amp; Carry stores. Includes USB &amp; camera inventory barcode scanner, fast checkout billing, 80mm Urdu thermal receipts, expiry alerts, WhatsApp bills, and customer Khata.
          </p>

          {/* Dual Action Buttons: [ Start Free Trial ] & [ Store Login ] & [ Live Demo ] */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 pt-2 max-w-md sm:max-w-none mx-auto w-full">
            <Link
              to="/free-trial"
              className="w-full sm:w-auto justify-center px-5 sm:px-6 py-3 sm:py-3.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/40 transition-all flex items-center space-x-2 active:scale-95 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4 text-amber-900 flex-shrink-0" />
              <span>Create Store &amp; Start 14-Day Free Trial</span>
              <ArrowRight className="w-4 h-4 flex-shrink-0" />
            </Link>

            <Link
              to="/login"
              className="w-full sm:w-auto justify-center px-5 sm:px-6 py-3 sm:py-3.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm transition-all flex items-center space-x-2 active:scale-95 min-h-[44px]"
            >
              <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 flex-shrink-0" />
              <span>Sign In to Existing Store</span>
            </Link>

            <button
              type="button"
              onClick={() => handleLaunchDemo()}
              disabled={isDemoLoading}
              className="w-full sm:w-auto justify-center px-5 py-3 sm:py-3.5 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold text-xs sm:text-sm rounded-xl border border-indigo-200 dark:border-indigo-800 transition-all flex items-center space-x-2 active:scale-95 min-h-[44px]"
              title="Test Live Demo Dashboard with 1-Click"
            >
              <Play className="w-3.5 h-3.5 fill-indigo-600 dark:fill-indigo-400 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
              <span>{isDemoLoading ? 'Launching Demo...' : '⚡ Test Live Demo Dashboard'}</span>
            </button>
          </div>

          {/* Trust Chips */}
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center justify-center gap-2.5 sm:gap-6 pt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              100% Offline Resilience
            </span>
            <span className="flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              80mm Urdu Thermal Printing
            </span>
            <span className="flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              Fast Barcode &amp; Stock Control
            </span>
            <span className="flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              Pakistani Banknotes Day-End Audit
            </span>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 2. ABOUT US: BUILT FOR PAKISTANI RETAILERS                   */}
      {/* ------------------------------------------------------------- */}
      <section id="about" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 p-6 sm:p-10 shadow-sm space-y-6">
          <div className="max-w-3xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              About NaveedPOS Cloud SaaS
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Engineered Exclusively for Pakistani High-Velocity Retail &amp; Smart Khata
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-sans">
              NaveedPOS is Pakistan&apos;s leading Multi-Tenant Cloud Point of Sale and Digital Khata platform. Designed to eliminate ledger disputes and inventory guesswork, NaveedPOS natively supports bilingual Urdu/English workflows, 80mm thermal receipt printing, JazzCash/EasyPaisa/Raast payments, and 1-tap WhatsApp bill sharing and payment reminders.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-slate-100 dark:border-slate-700/60">
            <div className="space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                🇵🇰
              </div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">100% Localized for Pakistan</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pre-configured with Pakistani rupee (PKR), Urdu terms (نقد, ادھار, وصولی), and local payment rails.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                📱
              </div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Smart Khata &amp; WhatsApp</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track customer receivables, set credit limits, and send polite automated payment reminder slips via WhatsApp.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                ⚡
              </div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Zero Installation Cloud SaaS</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Runs instantly in your web browser, tablet, or mobile phone. Your store data is backed up safely to the cloud.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 3. SUPERMART & CASH & CARRY LIVE DEMO SHOWCASE                */}
      {/* ------------------------------------------------------------- */}
      <section id="solutions" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 shadow-2xl p-4 sm:p-8 backdrop-blur-xl space-y-5 sm:space-y-6">
          {/* Single Dedicated Supermart & Cash & Carry Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-transparent border border-emerald-500/25">
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 flex items-center justify-center text-2xl shadow-md flex-shrink-0">
                🛒
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    Supermart &amp; Cash &amp; Carry
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 uppercase tracking-wider">
                    Only Active Module
                  </span>
                </div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-sans block" dir="rtl">
                  سپر مارکیٹ اور کیش اینڈ کیری — انوینٹری بارکوڈ اسکینر، تیز بلنگ اور آسان مالیاتی تجزیہ
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/free-trial?industry=GENERAL_STORE"
                className="w-full sm:w-auto justify-center text-xs font-black px-3.5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 rounded-xl hover:brightness-105 transition shadow-sm flex items-center space-x-1"
                title="Start 14-day free trial for Supermart & Cash & Carry"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-900 flex-shrink-0" />
                <span className="truncate">Start 14-Day Free Trial ➔</span>
              </Link>
              <button
                type="button"
                onClick={() => handleLaunchDemo()}
                disabled={isDemoLoading}
                className="w-full sm:w-auto justify-center text-xs font-bold px-3.5 py-2 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition shadow-sm flex items-center space-x-1"
              >
                <span>⚡ Launch Live Demo</span>
              </button>
            </div>
          </div>

          {/* Latest Supermart & Cash & Carry 4 Core KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs text-slate-500 font-bold block">Inventory Barcode Scanner</span>
              <div className="text-2xl font-black text-emerald-600">USB &amp; Camera</div>
              <div className="text-[11px] font-bold text-slate-500">Scan to add, lookup or restock</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs text-slate-500 font-bold block">Loose Weight &amp; Cartons</span>
              <div className="text-2xl font-black text-cyan-600">KG / Carton Sync</div>
              <div className="text-[11px] text-slate-500">Auto-unboxing &amp; fractional scales</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs text-slate-500 font-bold block">Expiry Watchdog (&lt;30 days)</span>
              <div className="text-2xl font-black text-rose-600">Live Alerts</div>
              <div className="text-[11px] text-rose-500">Prevent dead dairy &amp; FMCG stock</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs text-slate-500 font-bold block">Urdu Thermal + Khata</span>
              <div className="text-2xl font-black text-indigo-600">80mm + WhatsApp</div>
              <div className="text-[11px] text-indigo-600 font-bold">Instant slips &amp; Udhar reminders</div>
            </div>
          </div>

          {/* Easy-to-Understand Visual Sales vs Profit Summary Diagram + Live Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* Easy-to-Read Store Profit & Cash Breakdown Visual Diagram */}
            <div className="lg:col-span-7 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-xs font-black text-slate-800 dark:text-slate-200 block">
                    Easy-to-Read Cash Flow &amp; Profit Analysis
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Simple visual breakdown: Cash Collected vs Net Profit vs Khata Udhar
                  </span>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  آسان حساب
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-700 dark:text-slate-300">💵 Cash &amp; Digital Sales (نقد + جیز کیش)</span>
                    <span className="text-emerald-600 font-black">Rs. 142,500 (78%)</span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: '78%' }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-700 dark:text-slate-300">📈 Net Profit Earned (خالص منافع)</span>
                    <span className="text-sky-600 font-black">Rs. 44,800 (24.5%)</span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-sky-500 rounded-full" style={{ width: '32%' }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-700 dark:text-slate-300">📒 Khata Udhar Given (ادھار کھاتہ)</span>
                    <span className="text-amber-600 font-black">Rs. 28,400 (16%)</span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: '16%' }} />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-700 dark:text-slate-300">🔄 Customer Returns (واپسی)</span>
                    <span className="text-rose-600 font-black">Rs. 4,200 (2%)</span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-rose-500 rounded-full" style={{ width: '4%' }} />
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-slate-600 dark:text-slate-300">📷 Recent Inventory Scan:</span>
                <span className="font-mono font-bold text-emerald-600 truncate">Tapal Danedar 900g • Stock +24 Pcs</span>
              </div>
            </div>

            {/* Khata Ledger & Cash Reconciliation Column */}
            <div className="lg:col-span-5 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 space-y-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Khata &amp; Day-End Sham Ka Hisaab
              </span>
              <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Market Udhar Receivable:</span>
                  <span className="font-black text-amber-600 flex-shrink-0">Rs. 184,500</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Opening Register Cash:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300 flex-shrink-0">Rs. 5,000</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Cash Expenses (Chaye / Bill):</span>
                  <span className="font-bold text-rose-600 flex-shrink-0">- Rs. 1,450</span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs font-black">
                  <span>Physical Cash in Drawer:</span>
                  <span className="text-emerald-600 flex-shrink-0">Rs. 116,150</span>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>Want to see this in your own shop?</span>
                <Link
                  to="/free-trial"
                  className="font-bold underline hover:text-emerald-950 dark:hover:text-emerald-100 whitespace-nowrap"
                >
                  Start Free Trial →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 4. FOUR CORE PAKISTANI RETAIL & SUPERMART CAPABILITIES         */}
      {/* ------------------------------------------------------------- */}
      <section id="features" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Engineered for Pakistani Retail, Grocery &amp; Supermarts
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Unlike foreign POS systems that require expensive hardware and complex setup, NaveedPOS is tailored to the exact daily workflow of grocery, Kiryana, and retail shop owners.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* 1. POS Billing & Barcode Scanning */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all space-y-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              POS Billing &amp; Barcode
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Sub-second USB &amp; camera barcode scanning, loose KG/gram weight billing, keyboard shortcuts (F2, F4), and 80mm Urdu thermal receipt printing.
            </p>
          </div>

          {/* 2. Khata & Udhar */}
          <div id="khata" className="p-6 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all space-y-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Smart Customer Khata
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Eliminate lost paper registers. Track customer Udhar, set credit limits, record Wasooli, and send 1-click WhatsApp bill slips &amp; reminders.
            </p>
          </div>

          {/* 3. Inventory Barcode Scanner & Stock Control */}
          <div id="inventory" className="p-6 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all space-y-3">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Package className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Inventory Barcode Scanner
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Scan physical barcodes with USB scanner or mobile camera to add stock, verify prices, unbox cartons, and catch near-expiry items (&lt;30 days).
            </p>
          </div>

          {/* 4. Sham Ka Hisaab */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all space-y-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <DollarSign className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Day-End Cash Audit
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Pakistani banknote counter (Rs. 5000 down to Rs. 10 coins). Instantly matches counted drawer cash against cash sales, wasooli, and expenses.
            </p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 5. TRANSPARENT PRICING PLANS (FREE TRIAL VS PAID)             */}
      {/* ------------------------------------------------------------- */}
      <section id="pricing" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8 sm:space-y-12">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="inline-flex items-center space-x-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full text-xs font-bold">
            <DollarSign className="w-3.5 h-3.5" />
            <span>Honest Pakistani Rupee Pricing</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Start Free. Upgrade As Your Store Grows.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            No credit card needed to begin. Pay via JazzCash, EasyPaisa, or direct bank transfer when you&apos;re ready.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 max-w-5xl mx-auto items-stretch">
          {/* Card 1: 14-Day Free Trial */}
          <div className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/60 border-2 border-emerald-500/40 shadow-xl flex flex-col justify-between relative overflow-hidden">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Full-Access Evaluation
                </span>
                <span className="bg-emerald-500 text-slate-950 font-black text-[10px] uppercase px-2.5 py-1 rounded-full">
                  Recommended
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                14-Day Free Trial
              </h3>
              <div className="flex items-baseline gap-1 text-slate-900 dark:text-white">
                <span className="text-3xl sm:text-4xl font-black">Rs. 0</span>
                <span className="text-xs text-slate-500">/ 14 days</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Includes ALL Standard Plan &amp; Premium Plan features free for 14 days in your live supermart with zero commitment.
              </p>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>ALL Standard + Premium Features Included</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>Unlimited SKUs, Multi-Counter &amp; Supplier GRN</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>WhatsApp Digital Receipts &amp; 80mm Urdu Slips</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>Barcode Stock Scanner &amp; Expiry Watchdog</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>Switch cleanly to Standard or Premium anytime</span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <Link
                to="/free-trial?industry=GENERAL_STORE"
                className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-xs rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center space-x-1.5 active:scale-95 min-h-[44px]"
              >
                <span>Start 14-Day Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Card 2: Dedicated Supermart & Cash & Carry Plan */}
          {(() => {
            const plan = SUPERMART_PLAN;
            return (
              <div className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/60 border-2 border-indigo-500/40 shadow-xl flex flex-col justify-between relative overflow-hidden">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {plan.urdu}
                    </span>
                    <span className="bg-indigo-500 text-white font-black text-[10px] uppercase px-2.5 py-1 rounded-full">
                      Paid Plan 1 · Popular
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                    {plan.title}
                  </h3>
                  <div className="flex items-baseline gap-1 text-slate-900 dark:text-white">
                    <span className="text-3xl sm:text-4xl font-black">{plan.price}</span>
                    <span className="text-xs text-slate-500">{plan.period}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {plan.desc}
                  </p>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    {(plan?.features || []).map((feat, fIdx) => (
                      <div key={fIdx} className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-6">
                  <Link
                    to="/free-trial?industry=GENERAL_STORE"
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center space-x-1.5 active:scale-95 min-h-[44px]"
                  >
                    <span>Choose {plan.title}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })()}

          {/* Card 3: Paid Plan 2 — Premium Plan */}
          <div className="p-5 sm:p-8 rounded-3xl bg-white dark:bg-slate-800/40 border-2 border-purple-500/30 shadow-xl flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  پریمیم پلان
                </span>
                <span className="bg-purple-600 text-white font-black text-[10px] uppercase px-2.5 py-1 rounded-full">
                  Paid Plan 2 · VIP
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                Premium Plan
              </h3>
              <div className="flex items-baseline gap-1 text-slate-900 dark:text-white">
                <span className="text-3xl sm:text-4xl font-black">Rs. 5,800</span>
                <span className="text-xs text-slate-500">/ month</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Built for high-volume hypermarkets, wholesale cash &amp; carry chains, and multi-staff counters.
              </p>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>All Standard Plan Features + WhatsApp Digital Receipts</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>Unlimited FMCG Products &amp; Multi-Lane Counters</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>Full Supplier Ledger &amp; Goods Received Notes (GRN)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>Full Cloud JSON Backup &amp; Data Export</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <span>Priority 24/7 Phone &amp; WhatsApp Support</span>
                </div>
              </div>
            </div>

            <div className="pt-6">
              <Link
                to="/free-trial?industry=GENERAL_STORE"
                className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center space-x-1.5 active:scale-95 min-h-[44px]"
              >
                <span>Choose Premium Plan</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 6. CALL TO ACTION FOOTER BANNER                               */}
      {/* ------------------------------------------------------------- */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white p-6 sm:p-12 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-xl sm:text-3xl font-black tracking-tight">
              Ready to modernise your retail store?
            </h2>
            <p className="text-sm text-emerald-100 leading-relaxed font-sans">
              شروع کریں 14 دن کا مفت ٹرائل بغیر کسی کارڈ کے — چند منٹوں میں اپنا اسٹور چالو کریں۔
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 flex-shrink-0 w-full md:w-auto">
            <Link
              to="/free-trial"
              className="w-full sm:w-auto text-center px-6 py-3.5 bg-white text-slate-950 font-black text-sm rounded-xl shadow-lg hover:bg-slate-100 transition-all active:scale-95 min-h-[44px] flex items-center justify-center"
            >
              Start 14-Day Free Trial
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto text-center px-6 py-3.5 bg-slate-950/30 hover:bg-slate-950/50 text-white font-bold text-sm rounded-xl border border-white/20 transition-all active:scale-95 min-h-[44px] flex items-center justify-center"
            >
              Store Login
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- */}
      {/* 7. FOOTER                                                     */}
      {/* ------------------------------------------------------------- */}
      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-8 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1">
            <span className="font-bold text-slate-800 dark:text-slate-200">NaveedPOS</span>
            <span>• Pakistan&apos;s #1 Retail POS &amp; Smart Khata Cloud SaaS</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 font-semibold">
            <Link to="/login" className="hover:text-emerald-600 transition">Store Login</Link>
            <Link to="/free-trial" className="hover:text-emerald-600 transition">Free Trial</Link>
            <Link to="/super-admin-login" className="hover:text-indigo-500 transition">Super Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingDashboardPage;
