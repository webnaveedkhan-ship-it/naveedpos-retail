import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { broadcastService } from '../../services/api';
import ThemeToggle from '../../components/common/ThemeToggle';
import OfflineStatusIndicator from '../../components/common/OfflineStatusIndicator';
import InstallAppButton from '../../components/common/InstallAppButton';
import MobileBottomNav from '../../components/common/MobileBottomNav';
import ErrorBoundary from '../../components/common/ErrorBoundary';
import { useBarcodeScanner } from '../../utils/barcodeScanner';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  BookOpen,
  Receipt,
  Users,
  CreditCard,
  LogOut,
  Menu,
  X,
  Store,
  UserCheck,
  ArrowRight,
  Megaphone,
  Sparkles,
  Zap,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShieldCheck,
  Search,
} from 'lucide-react';

const StoreLayout = () => {
  const { user, logout, isImpersonating, exitImpersonation, tenantName, tenantPlan, isSuperAdmin, businessType } = useAuth();
  const { totalItemCount } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const effectiveBusinessType = (
    businessType ||
    user?.businessType ||
    localStorage.getItem('naveedpos_business_type') ||
    'GENERAL_STORE'
  ).toUpperCase();

  const getBusinessModelBadge = () => {
    return { icon: '🛒', label: 'Supermart & Cash & Carry' };
  };
  const bizBadge = getBusinessModelBadge();

  const isMasterAdmin =
    Boolean(isSuperAdmin) ||
    Boolean(isImpersonating) ||
    Boolean(localStorage.getItem('impersonatingFrom')) ||
    ((['web.naveedkhan@gmail.com', 'web.naveedkha@gmail.com', 'naveed@naveedpos.com'].includes(
      (user?.email || '').toLowerCase()
    )) &&
      !user?.tenantId);

  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('naveedpos_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [activeBroadcast, setActiveBroadcast] = useState(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [headerSearchQuery, setHeaderSearchQuery] = useState('');

  const handleHeaderSearch = (e) => {
    e.preventDefault();
    const q = headerSearchQuery.trim();
    if (!q) return;
    if (location.pathname.startsWith('/pos')) {
      window.dispatchEvent(new CustomEvent('pos-search-product', { detail: q }));
    } else if (location.pathname.startsWith('/inventory')) {
      window.dispatchEvent(new CustomEvent('inventory-search-product', { detail: q }));
    } else {
      navigate(`/pos?search=${encodeURIComponent(q)}`);
    }
  };

  // Check if current user is owner or admin (can see staff & billing)
  const isOwner =
    user?.role === 'STORE_OWNER' ||
    user?.role === 'STORE_ADMIN' ||
    user?.role === 'ADMIN' ||
    !user?.role ||
    user?.role === 'SUPER_ADMIN'; // when impersonating

  // Calculate remaining trial days
  const isTrial =
    tenantPlan === 'trial' ||
    user?.tenantPlan === 'trial' ||
    user?.plan === 'trial';

  const getRemainingTrialDays = () => {
    if (!isTrial) return null;
    const expiresAt = user?.subscriptionExpiresAt || user?.trialEndsAt;
    if (expiresAt) {
      const diff = new Date(expiresAt).getTime() - Date.now();
      const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
      return days > 0 ? days : 0;
    }
    return 14; // Default trial duration
  };
  const remainingDays = getRemainingTrialDays();

  // Toggle sidebar for both mobile (< 1024px drawer) and desktop (collapsed / expanded)
  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileOpen((prev) => !prev);
    } else {
      setIsSidebarCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('naveedpos_sidebar_collapsed', String(next));
        } catch {}
        return next;
      });
    }
  };

  // Global USB / Bluetooth Gun Scanner Listener across all store routes
  // Scanning any barcode outside /pos instantly redirects to POS Billing and adds the product
  useBarcodeScanner(
    (scannedCode, parsedPayload) => {
      if (!scannedCode || location.pathname.startsWith('/pos')) return;
      try {
        sessionStorage.setItem(
          'naveedpos_pending_scan',
          JSON.stringify({ code: scannedCode, parsedPayload, ts: Date.now() })
        );
      } catch (_) {}
      navigate('/pos', {
        state: { scannedBarcode: scannedCode, parsedPayload, ts: Date.now() },
      });
    },
    {
      enabled: !location.pathname.startsWith('/pos'),
      ignoreInputs: true,
    }
  );

  // Keyboard shortcut: Ctrl+B or Cmd+B to toggle sidebar anywhere
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleToggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Compute active module title for top bar display
  const getModuleLabel = (pathname) => {
    if (pathname.startsWith('/pos')) return 'POS Billing Counter';
    if (pathname.startsWith('/inventory') || pathname.startsWith('/products')) return 'Products & Inventory';
    if (pathname.startsWith('/khata')) return 'Customer Udhar (Khata)';
    if (pathname.startsWith('/suppliers')) return 'Suppliers Khata';
    if (pathname.startsWith('/sales') || pathname.startsWith('/orders') || pathname.startsWith('/cashbook') || pathname.startsWith('/expenses'))
      return 'Sales & Expenses';
    if (pathname.startsWith('/staff') || pathname.startsWith('/users')) return 'Staff & Cashiers';
    if (pathname.startsWith('/billing') || pathname.startsWith('/settings')) return 'Store Plan & Billing';
    return 'Store Dashboard';
  };
  const currentModuleLabel = getModuleLabel(location.pathname);

  // Fetch active broadcast announcement
  useEffect(() => {
    let isMounted = true;
    broadcastService
      .getActive()
      .then((res) => {
        if (isMounted && res.data?.success && res.data?.broadcast) {
          const bcast = res.data.broadcast;
          const dismissedId = sessionStorage.getItem(`dismissed_bcast_${bcast._id}`);
          if (!dismissedId) {
            setActiveBroadcast(bcast);
          }
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const handleDismissBroadcast = () => {
    if (activeBroadcast?._id) {
      sessionStorage.setItem(`dismissed_bcast_${activeBroadcast._id}`, 'true');
    }
    setIsDismissed(true);
  };

  // Lock body scroll when mobile off-canvas drawer is open
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileOpen]);

  // Auto-close mobile drawer on route change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  // Global custom event listeners
  useEffect(() => {
    const handleToggle = () => handleToggleSidebar();
    const handleOpen = () => setIsMobileOpen(true);
    const handleClose = () => setIsMobileOpen(false);

    window.addEventListener('toggle-sidebar', handleToggle);
    window.addEventListener('open-sidebar', handleOpen);
    window.addEventListener('close-sidebar', handleClose);

    return () => {
      window.removeEventListener('toggle-sidebar', handleToggle);
      window.removeEventListener('open-sidebar', handleOpen);
      window.removeEventListener('close-sidebar', handleClose);
    };
  }, []);

  // Strict 7 Retail-Focused Items for Store Sidebar
  const navItems = [
    {
      to: '/dashboard',
      end: true,
      label: 'Dashboard',
      icon: LayoutDashboard,
      iconColor: 'text-indigo-500 dark:text-indigo-400',
    },
    {
      to: '/pos',
      label: 'POS Billing',
      icon: ShoppingCart,
      iconColor: 'text-emerald-500 dark:text-emerald-400',
      isPrimaryAction: true,
      badge: totalItemCount > 0 ? totalItemCount : 'Active',
      badgeColor: 'bg-emerald-600 text-white font-black',
    },
    {
      to: '/inventory',
      label: 'Inventory & Variants',
      icon: Package,
      iconColor: 'text-cyan-500 dark:text-cyan-400',
    },
    {
      to: '/khata',
      label: 'Customer Khata',
      icon: BookOpen,
      iconColor: 'text-amber-500 dark:text-amber-400',
    },
    {
      to: '/suppliers',
      label: 'Suppliers Khata',
      icon: Store,
      iconColor: 'text-teal-500 dark:text-teal-400',
    },
    {
      to: '/sales',
      label: 'Sales & Expenses',
      icon: Receipt,
      iconColor: 'text-purple-500 dark:text-purple-400',
    },
    ...(isOwner
      ? [
          {
            to: '/staff',
            label: 'Staff & Cashiers',
            icon: Users,
            iconColor: 'text-rose-500 dark:text-rose-400',
          },
          {
            to: '/billing',
            label: 'My Subscription',
            icon: CreditCard,
            iconColor: 'text-emerald-500 dark:text-emerald-400',
            badge: isTrial ? `${remainingDays}d left` : null,
            badgeColor: 'bg-amber-500 text-slate-950 font-black',
          },
        ]
      : []),
  ];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* ------------------------------------------------------------- */}
      {/* 0. BANNERS: IMPERSONATION & SYSTEM BROADCAST                  */}
      {/* ------------------------------------------------------------- */}
      {isImpersonating && (
        <div className="no-print bg-indigo-900 text-indigo-100 px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs flex items-center justify-between gap-2 border-b border-indigo-700 shadow-md z-50">
          <div className="flex items-center space-x-1.5 sm:space-x-2 font-medium min-w-0">
            <UserCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-300 animate-pulse flex-shrink-0" />
            <span className="truncate">
              <strong className="hidden sm:inline">Support Impersonation Mode: </strong>
              <span className="hidden sm:inline">You are viewing as Store Admin for </span>
              <span className="sm:hidden font-semibold">Admin View: </span>
              <strong className="underline underline-offset-2">{tenantName || 'Store'}</strong>
            </span>
          </div>

          <button
            onClick={exitImpersonation}
            className="px-2.5 sm:px-3 py-1 bg-white text-indigo-900 hover:bg-indigo-50 font-bold rounded-lg text-[11px] sm:text-xs shadow-xs transition flex items-center space-x-1 active:scale-95 whitespace-nowrap flex-shrink-0"
          >
            <span className="sm:hidden">Exit Admin</span>
            <span className="hidden sm:inline">Exit &amp; Return to Super Admin</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
          </button>
        </div>
      )}

      {activeBroadcast && !isDismissed && (
        <div
          className={`no-print px-4 py-2 text-xs flex items-center justify-between border-b shadow-xs z-40 transition-colors ${
            activeBroadcast.type === 'maintenance'
              ? 'bg-rose-600 text-white border-rose-700'
              : activeBroadcast.type === 'promo'
              ? 'bg-emerald-600 text-white border-emerald-700'
              : 'bg-indigo-600 text-white border-indigo-700'
          }`}
        >
          <div className="flex items-center space-x-2 font-medium truncate">
            <Megaphone className="w-4 h-4 flex-shrink-0 animate-bounce" />
            <span className="font-extrabold uppercase tracking-wider text-[10px] bg-white/20 px-1.5 py-0.5 rounded">
              {activeBroadcast.type}
            </span>
            <span className="font-bold">{activeBroadcast.title}:</span>
            <span className="truncate opacity-95">{activeBroadcast.message}</span>
          </div>
          <button
            onClick={handleDismissBroadcast}
            className="p-1 hover:bg-white/20 rounded-md transition text-white ml-2 flex-shrink-0"
            title="Dismiss Announcement"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 1. UNIVERSAL TOP BAR (Desktop + Tablet + Mobile)              */}
      {/* ------------------------------------------------------------- */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-white/95 dark:bg-slate-950/95 border-b border-slate-200 dark:border-slate-800 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 shadow-2xs select-none">
        {/* Left: Sidebar Toggle Icon Button + Brand Logo + Title + Status Pill */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 lg:flex-initial">
          {/* THE PROMINENT SIDEBAR ICON IN THE TOP BAR */}
          <button
            type="button"
            onClick={handleToggleSidebar}
            aria-label="Toggle Navigation Sidebar (Ctrl+B)"
            title="Toggle Sidebar (Ctrl+B)"
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center p-2 sm:p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 transition-all text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700/80 shadow-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 flex-shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Store Brand / Logo */}
          <Link to="/dashboard" className="flex items-center gap-2 group min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform flex-shrink-0">
              <Store className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white leading-tight block truncate max-w-[140px] sm:max-w-[200px]">
                  {tenantName || user?.tenantName || user?.storeName || 'My Store'}
                </span>
                {isTrial ? (
                  <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap flex-shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                    14-Day Trial ({remainingDays}d)
                  </span>
                ) : (
                  <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 whitespace-nowrap flex-shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium leading-none truncate">
                  {currentModuleLabel}
                </span>
                <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap flex-shrink-0">
                  <span>{bizBadge.icon}</span>
                  <span>{bizBadge.label}</span>
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Center: Quick Search & Instant Shortcuts in the Software Header */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {/* Quick Shoe / Article Search Input */}
          <form
            onSubmit={handleHeaderSearch}
            className="hidden xl:flex items-center relative w-44 lg:w-56"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={headerSearchQuery}
              onChange={(e) => setHeaderSearchQuery(e.target.value)}
              placeholder="Search barcode, SKU or item..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-xl bg-slate-100 hover:bg-slate-200/60 dark:bg-slate-900 dark:hover:bg-slate-850 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all"
            />
          </form>

          {/* 1. [+ POS Counter / Sale] */}
          <NavLink
            to="/pos"
            className={({ isActive }) =>
              `h-9 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black transition-all flex items-center space-x-1 sm:space-x-1.5 active:scale-95 shadow-xs whitespace-nowrap ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-emerald-600/30'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-800'
              }`
            }
            title="Open POS Terminal (F2)"
          >
            <ShoppingCart className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="hidden sm:inline">+ New Sale</span>
            <span className="sm:hidden">POS</span>
            {totalItemCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black">
                {totalItemCount}
              </span>
            )}
          </NavLink>

          {/* 2. [+ Add Product] */}
          <button
            type="button"
            onClick={() => {
              if (location.pathname.startsWith('/inventory') || location.pathname.startsWith('/products')) {
                window.dispatchEvent(new CustomEvent('open-add-product'));
              } else if (location.pathname.startsWith('/pos')) {
                window.dispatchEvent(new CustomEvent('open-add-product'));
              } else {
                navigate('/inventory?action=add');
                setTimeout(() => window.dispatchEvent(new CustomEvent('open-add-product')), 60);
              }
            }}
            className="hidden sm:flex h-9 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 active:scale-95 transition-all items-center space-x-1.5 whitespace-nowrap"
            title="Add New Product to Inventory Catalog"
          >
            <Package className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>+ Add Product</span>
          </button>

          {/* 3. [+ Add Khata Customer] */}
          <button
            type="button"
            onClick={() => {
              if (location.pathname.startsWith('/khata')) {
                window.dispatchEvent(new CustomEvent('open-add-customer'));
              } else {
                navigate('/khata?action=add');
                setTimeout(() => window.dispatchEvent(new CustomEvent('open-add-customer')), 60);
              }
            }}
            className="hidden md:flex h-9 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/80 active:scale-95 transition-all items-center space-x-1.5 whitespace-nowrap"
            title="Register New Customer in Khata Ledger"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>+ Khata</span>
          </button>

          {/* 4. [📊 Sales History] */}
          <NavLink
            to="/sales"
            className={({ isActive }) =>
              `hidden lg:flex h-9 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all items-center space-x-1.5 active:scale-95 whitespace-nowrap ${
                isActive
                  ? 'bg-purple-600 text-white shadow-purple-600/30'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`
            }
            title="View Sales Invoices & Hisaab History"
          >
            <Receipt className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span>📊 Sales</span>
          </NavLink>
        </div>

        {/* Right Actions: Trial Countdown Badge + Super Admin Button + Theme Toggle + User Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {/* Prominent Open Super Admin Console Switcher for Master Admin */}
          {isMasterAdmin && (
            <Link
              to="/super-admin"
              className="h-9 px-2 sm:px-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-[11px] sm:text-xs font-black shadow-md shadow-indigo-600/30 transition-all flex items-center space-x-1 sm:space-x-1.5 active:scale-95 ring-1 ring-white/20 whitespace-nowrap"
              title="Open Super Admin Platform Console"
            >
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-200 flex-shrink-0" />
              <span className="hidden lg:inline">Open Super Admin Console</span>
              <span className="hidden sm:inline lg:hidden">Super Admin</span>
              <span className="sm:hidden">Admin</span>
            </Link>
          )}

          {/* Subtle 14-Day Free Trial Countdown Badge */}
          {isTrial && (
            <Link
              to="/billing"
              className="hidden lg:flex h-9 px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold transition items-center space-x-1.5 active:scale-95 whitespace-nowrap"
              title="14-Day Free Trial Active. Click to Upgrade Plan"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{remainingDays}d trial</span>
            </Link>
          )}

          {/* PWA Direct Installation Prompt (Desktop Header; available inside Mobile Drawer on phones) */}
          <div className="hidden md:flex">
            <InstallAppButton />
          </div>

          {/* Real-Time Connectivity & Offline Sync Status */}
          <OfflineStatusIndicator />

          {/* Theme Toggle (Light / Dark Mode) */}
          <ThemeToggle className="!min-h-[36px] !min-w-[36px] h-9 w-9 sm:h-auto sm:w-auto justify-center" />

          {/* User Sign Out (Desktop/Tablet Header; available inside Mobile Drawer on phones) */}
          <button
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            className="hidden sm:flex h-9 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 transition items-center space-x-1 active:scale-95 whitespace-nowrap"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* ------------------------------------------------------------- */}
      {/* 2. BODY LAYOUT: DESKTOP SIDEBAR + MAIN CONTENT                */}
      {/* ------------------------------------------------------------- */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* DESKTOP SIDEBAR (visible on >= 1024px) */}
        <aside
          className={`hidden lg:flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md transition-all duration-300 z-30 select-none ${
            isSidebarCollapsed ? 'w-20' : 'w-64'
          }`}
        >
          {/* Top of Sidebar: Store Indicator & Collapse Toggle */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            {!isSidebarCollapsed ? (
              <div className="flex items-center space-x-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-extrabold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  {user?.role === 'CASHIER' ? 'Cashier Mode' : 'Store Admin'}
                </span>
              </div>
            ) : (
              <div className="mx-auto">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
            )}

            <button
              onClick={handleToggleSidebar}
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
            >
              {isSidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Navigation Links (7 Items Only) */}
          <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center rounded-xl text-xs font-bold transition-all duration-150 min-h-[44px] ${
                      isSidebarCollapsed
                        ? 'justify-center px-2 py-2.5'
                        : 'space-x-3 px-3.5 py-2.5'
                    } ${
                      isActive
                        ? item.isPrimaryAction
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                          : 'bg-brand-600 text-white shadow-md shadow-brand-600/25'
                        : item.isPrimaryAction
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 border border-emerald-200/60 dark:border-emerald-800/40'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                    }`
                  }
                  title={isSidebarCollapsed ? item.label : undefined}
                >
                  <Icon className={`w-4.5 h-4.5 flex-shrink-0 ${item.iconColor}`} />
                  {!isSidebarCollapsed && (
                    <span className="flex-1 truncate tracking-tight">{item.label}</span>
                  )}
                  {!isSidebarCollapsed && item.badge && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-black tracking-tight ${item.badgeColor}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Sidebar Install App Prompt */}
          {!isSidebarCollapsed && (
            <div className="px-2 mb-2">
              <InstallAppButton variant="sidebar" />
            </div>
          )}

          {/* Sidebar Footer: Trial badge & cashier indicator */}
          {!isSidebarCollapsed && (
            <div className="p-3 m-2 rounded-2xl bg-slate-100/80 dark:bg-slate-850/60 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-800 dark:text-slate-200">
                  {user?.name || 'Store Staff'}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300 font-bold uppercase">
                  {user?.role || 'Staff'}
                </span>
              </div>
              {isTrial && (
                <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800 text-[10px]">
                  <span className="text-amber-600 dark:text-amber-400 font-bold">14-Day Free Trial</span>
                  <Link to="/billing" className="text-brand-600 dark:text-brand-400 font-extrabold hover:underline">
                    Upgrade
                  </Link>
                </div>
              )}
            </div>
          )}
        </aside>

        {/* ----------------------------------------------------------- */}
        {/* MOBILE SLIDE-OVER DRAWER (< 1024px)                         */}
        {/* ----------------------------------------------------------- */}
        {isMobileOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden bg-slate-950/75 backdrop-blur-md transition-opacity animate-fadeIn"
            onClick={() => setIsMobileOpen(false)}
            aria-hidden="true"
          />
        )}

        <div
          className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl transform transition-transform duration-300 ease-in-out lg:hidden flex flex-col ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Store Navigation Menu"
        >
          {/* Mobile Drawer Header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
            <div className="flex items-center space-x-2.5">
              <div className="w-8.5 h-8.5 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md">
                <Store className="w-4.5 h-4.5" />
              </div>
              <div>
                <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white leading-tight block truncate max-w-[160px]">
                  {tenantName || user?.tenantName || user?.storeName || 'My Store'}
                </span>
                <span className="text-[10px] text-slate-400 block font-medium">
                  {user?.role === 'CASHIER' ? 'Cashier Terminal' : 'Retail Management'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsMobileOpen(false)}
              aria-label="Close Navigation Menu"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition min-tap"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mobile Navigation Links (7 Items Only) */}
          <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setIsMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-3.5 py-3 rounded-xl text-xs font-bold transition-all min-h-[44px] active:scale-[0.97] ${
                      isActive
                        ? item.isPrimaryAction
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                          : 'bg-brand-600 text-white shadow-md shadow-brand-600/25'
                        : item.isPrimaryAction
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`
                  }
                >
                  <Icon className={`w-5 h-5 flex-shrink-0 ${item.iconColor}`} />
                  <span className="flex-1 truncate tracking-tight">{item.label}</span>
                  {item.badge && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-black tracking-tight ${item.badgeColor}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Mobile Drawer Footer */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 space-y-3">
            <InstallAppButton variant="sidebar" />
            {isTrial && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs flex items-center justify-between">
                <span className="font-bold text-amber-700 dark:text-amber-300">14-Day Free Trial</span>
                <span className="font-black text-amber-600 dark:text-amber-400">{remainingDays}d left</span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-medium">Dark / Light Mode</span>
              <ThemeToggle />
            </div>

            <button
              onClick={() => {
                setIsMobileOpen(false);
                logout();
                navigate('/login', { replace: true });
              }}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 hover:bg-rose-100 transition flex items-center justify-center space-x-2 active:scale-[0.97]"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out of Store</span>
            </button>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* 3. MAIN OUTLET CONTENT AREA                                   */}
        {/* ------------------------------------------------------------- */}
        <main className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden w-full min-w-0 bg-slate-50 dark:bg-slate-950 focus:outline-none pb-16 lg:pb-0">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. MOBILE BOTTOM QUICK NAVIGATION DOCK (< 1024px)             */}
      {/* ------------------------------------------------------------- */}
      <MobileBottomNav />
    </div>
  );
};

export default StoreLayout;
