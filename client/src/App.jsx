import React from 'react';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OfflineSyncProvider } from './context/OfflineSyncContext';
import { CartProvider } from './context/CartContext';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import LandingDashboardPage from './pages/LandingDashboardPage';
import SolutionsDetailPage from './pages/SolutionsDetailPage';
import BarcodeGeneratorPage from './pages/BarcodeGeneratorPage';
import SuppliersPage from './pages/SuppliersPage';
import ReportsPage from './pages/ReportsPage';
import ErrorBoundary from './components/common/ErrorBoundary';

// Super Admin Platform Console Modules
import {
  SuperAdminLayout,
  PlatformOverview,
  StoresDirectory,
  SubscriptionApprovals,
  PlansPage,
  PlatformSettingsPage,
} from './pages/superadmin';

// Retail Store Admin Modules
import {
  StoreLayout,
  StoreDashboard,
  PosTerminal,
  ProductsInventory,
  CustomerKhata,
  SalesAndExpenses,
  StaffManagement,
  StoreSubscription,
} from './pages/store';

// ----------------------------------------------------------------------
// 1. ROLE-BASED ROUTE GUARD WITH STRICT ARCHITECTURAL ISOLATION
// ----------------------------------------------------------------------
const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, isAuthenticated, isImpersonating, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200">
        <div className="w-9 h-9 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3" />
        <span className="text-xs font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
          Loading NaveedPOS...
        </span>
      </div>
    );
  }

  // Synchronous localStorage fallback to prevent React 18 state batching race conditions
  const savedToken = localStorage.getItem('token');
  const savedUserStr = localStorage.getItem('user');
  let effectiveUser = user;
  if (!effectiveUser && savedUserStr) {
    try {
      effectiveUser = JSON.parse(savedUserStr);
    } catch (e) {}
  }

  const hasSession = isAuthenticated || (!!savedToken && !!effectiveUser);

  if (!hasSession) {
    if (allowedRoles.includes('SUPER_ADMIN')) {
      return <Navigate to="/super-admin-login" state={{ from: location }} replace />;
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const effectiveRole = (effectiveUser?.role || '').toUpperCase();
  const effectiveEmail = (effectiveUser?.email || '').toLowerCase();
  const isSuperAdmin =
    (effectiveEmail === 'web.naveedkhan@gmail.com' ||
      effectiveEmail === 'web.naveedkha@gmail.com' ||
      effectiveEmail === 'naveed@naveedpos.com') &&
    (effectiveRole === 'SUPER_ADMIN' || effectiveRole === 'SUPERADMIN') &&
    !effectiveUser?.tenantId &&
    effectiveUser?.businessType !== 'RESTAURANT_CAFE' &&
    effectiveUser?.businessType !== 'PHARMACY' &&
    effectiveUser?.businessType !== 'WHOLESALE';

  // 1. Strict Isolation: Super Admin route requested
  if (allowedRoles.includes('SUPER_ADMIN')) {
    if (!isSuperAdmin) {
      // Store user attempting to visit Super Admin platform -> redirect to store dashboard
      return <Navigate to="/dashboard" replace />;
    }
    return children;
  }

  // 2. Strict Isolation: Store route requested
  // If Super Admin visits a store route (and is not actively impersonating a store)
  if (isSuperAdmin && !isImpersonating) {
    return <Navigate to="/super-admin" replace />;
  }

  // 3. Sub-role restriction: Only store owners can access owner-only routes (/staff, /billing)
  if (allowedRoles.includes('STORE_OWNER') && !allowedRoles.includes('CASHIER')) {
    const isOwner =
      effectiveRole === 'STORE_OWNER' ||
      effectiveRole === 'STORE_ADMIN' ||
      effectiveRole === 'ADMIN' ||
      effectiveRole === '' ||
      isImpersonating;
    if (!isOwner && effectiveRole === 'CASHIER') {
      return <Navigate to="/pos" replace />;
    }
  }

  return children;
};

// ----------------------------------------------------------------------
// 2. ROOT & DEFAULT REDIRECT
// ----------------------------------------------------------------------
const RootRedirect = () => {
  const { user, isAuthenticated, isImpersonating } = useAuth();
  const savedToken = localStorage.getItem('token');
  const savedUserStr = localStorage.getItem('user');
  let effectiveUser = user;
  if (!effectiveUser && savedUserStr) {
    try {
      effectiveUser = JSON.parse(savedUserStr);
    } catch (e) {}
  }

  const hasSession = isAuthenticated || (!!savedToken && !!effectiveUser);
  if (!hasSession) {
    return <LandingDashboardPage />;
  }

  const effectiveRole = (effectiveUser?.role || '').toUpperCase();
  const effectiveEmail = (effectiveUser?.email || '').toLowerCase();
  const isSuperAdmin =
    (effectiveEmail === 'web.naveedkhan@gmail.com' ||
      effectiveEmail === 'web.naveedkha@gmail.com' ||
      effectiveEmail === 'naveed@naveedpos.com') &&
    (effectiveRole === 'SUPER_ADMIN' || effectiveRole === 'SUPERADMIN') &&
    !effectiveUser?.tenantId &&
    effectiveUser?.businessType !== 'RESTAURANT_CAFE' &&
    effectiveUser?.businessType !== 'PHARMACY' &&
    effectiveUser?.businessType !== 'WHOLESALE';

  if (isSuperAdmin && !isImpersonating) {
    return <Navigate to="/super-admin" replace />;
  }

  return <Navigate to="/dashboard" replace />;
};

const SolutionRedirect = () => {
  const { industry } = useParams();
  const raw = (industry || '').toLowerCase();
  let normalized = 'GENERAL_STORE';
  if (raw.includes('footwear') || raw.includes('shoe')) normalized = 'FOOTWEAR';
  else if (raw.includes('garment') || raw.includes('boutique') || raw.includes('cloth')) normalized = 'GARMENTS';
  else if (raw.includes('perfume') || raw.includes('attar') || raw.includes('fragrance')) normalized = 'PERFUME';
  else if (raw.includes('cosmetic') || raw.includes('beauty') || raw.includes('makeup')) normalized = 'COSMETICS';
  else if (raw.includes('restaurant') || raw.includes('cafe') || raw.includes('food') || raw.includes('dine')) normalized = 'RESTAURANT_CAFE';
  else if (raw.includes('pharma') || raw.includes('medical') || raw.includes('medicine') || raw.includes('chemist')) normalized = 'PHARMACY';
  else if (raw.includes('wholesale') || raw.includes('distribution') || raw.includes('fmcg') || raw.includes('bulk') || raw.includes('carton')) normalized = 'WHOLESALE';
  else if (raw.includes('supermart') || raw.includes('kiryana') || raw.includes('general')) normalized = 'GENERAL_STORE';

  return <Navigate to={`/free-trial?industry=${normalized}`} replace />;
};

// ----------------------------------------------------------------------
// 3. MAIN APPLICATION ROUTING TABLE
// ----------------------------------------------------------------------
function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <OfflineSyncProvider>
          <CartProvider>
            <Routes>
            {/* ========================================================== */}
            {/* A. PUBLIC AUTHENTICATION & ONBOARDING ROUTES               */}
            {/* ========================================================== */}
            <Route path="/home" element={<LandingDashboardPage />} />
            <Route path="/landing" element={<LandingDashboardPage />} />
            <Route path="/showcase" element={<LandingDashboardPage />} />
            <Route path="/solutions/:industry" element={<SolutionsDetailPage />} />
            <Route path="/solution/:industry" element={<SolutionsDetailPage />} />
            <Route path="/login" element={<LoginPage defaultTab="login" />} />
            <Route path="/store-login" element={<LoginPage defaultTab="login" />} />
            <Route path="/register" element={<SignUpPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/free-trial" element={<SignUpPage />} />
            <Route path="/super-admin-login" element={<LoginPage defaultTab="superadmin" isPrivateAdminRoute={true} />} />
            <Route path="/superadmin" element={<LoginPage defaultTab="superadmin" isPrivateAdminRoute={true} />} />
            <Route path="/admin-portal" element={<LoginPage defaultTab="superadmin" isPrivateAdminRoute={true} />} />
            <Route path="/auth" element={<LoginPage defaultTab="login" />} />

            {/* ========================================================== */}
            {/* B. SUPER ADMIN PLATFORM CONSOLE (/super-admin/*)          */}
            {/*    Exclusively for SUPER_ADMIN role (tenantId: null)       */}
            {/* ========================================================== */}
            <Route
              path="/super-admin"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                  <SuperAdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<PlatformOverview />} />
              <Route path="stores" element={<StoresDirectory />} />
              <Route path="tenants" element={<Navigate to="/super-admin/stores" replace />} />
              <Route path="payments" element={<SubscriptionApprovals />} />
              <Route path="plans" element={<PlansPage />} />
              <Route path="settings" element={<PlatformSettingsPage />} />
              <Route path="*" element={<Navigate to="/super-admin" replace />} />
            </Route>

            {/* ========================================================== */}
            {/* C. STORE ADMIN & RETAIL COUNTER DASHBOARD                 */}
            {/*    Exclusively for STORE_OWNER & CASHIER (tenantId: id)    */}
            {/* ========================================================== */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['STORE_OWNER', 'CASHIER']}>
                  <StoreLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<StoreDashboard />} />
              <Route path="/pos" element={<PosTerminal />} />
              <Route path="/inventory" element={<ProductsInventory />} />
              <Route path="/products" element={<Navigate to="/inventory" replace />} />
              <Route path="/products/barcode-generator" element={<BarcodeGeneratorPage />} />
              <Route path="/barcode-generator" element={<Navigate to="/products/barcode-generator" replace />} />
              <Route path="/khata" element={<CustomerKhata />} />
              <Route path="/sales" element={<SalesAndExpenses />} />
              <Route path="/orders" element={<Navigate to="/sales" replace />} />
              <Route path="/cashbook" element={<Navigate to="/sales?tab=expenses" replace />} />
              <Route path="/expenses" element={<Navigate to="/sales?tab=expenses" replace />} />
              <Route path="/suppliers" element={<SuppliersPage />} />
              <Route path="/suppliers-khata" element={<SuppliersPage />} />
              <Route path="/reports" element={<ReportsPage />} />

              {/* Owner-Restricted Store Management Routes */}
              <Route
                path="/staff"
                element={
                  <ProtectedRoute allowedRoles={['STORE_OWNER']}>
                    <StaffManagement />
                  </ProtectedRoute>
                }
              />
              <Route path="/users" element={<Navigate to="/staff" replace />} />
              <Route
                path="/billing"
                element={
                  <ProtectedRoute allowedRoles={['STORE_OWNER']}>
                    <StoreSubscription />
                  </ProtectedRoute>
                }
              />
              <Route path="/settings" element={<Navigate to="/billing" replace />} />
              <Route path="/settings/billing" element={<Navigate to="/billing" replace />} />
            </Route>

            {/* ========================================================== */}
            {/* D. FALLBACKS & ROOT REDIRECTS                             */}
            {/* ========================================================== */}
            <Route path="/naveedpos" element={<RootRedirect />} />
            <Route path="/" element={<RootRedirect />} />
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </CartProvider>
      </OfflineSyncProvider>
    </AuthProvider>
  </ErrorBoundary>
  );
}

export default App;
