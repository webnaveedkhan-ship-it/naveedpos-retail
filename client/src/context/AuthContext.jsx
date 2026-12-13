import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/api';
import {
  normalizeBusinessType,
  resolveModuleFeatures,
  hasModuleFeature,
} from '../config/businessVerticals';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [tenantName, setTenantName] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      if (savedUser) {
        const u = JSON.parse(savedUser);
        if (u.tenantName || u.storeName || u.shopName) {
          return u.tenantName || u.storeName || u.shopName;
        }
      }
      return localStorage.getItem('naveedpos_tenant_name') || 'My Store';
    } catch {
      return 'My Store';
    }
  });
  const [businessType, setBusinessTypeState] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      if (savedUser) {
        const u = JSON.parse(savedUser);
        if (u.businessType) return u.businessType;
      }
      return localStorage.getItem('naveedpos_business_type') || 'GENERAL_STORE';
    } catch {
      return 'GENERAL_STORE';
    }
  });
  const [loading, setLoading] = useState(() => {
    try {
      const savedToken = localStorage.getItem('token');
      const savedUser = localStorage.getItem('user');
      // If we already have a token and user in localStorage, don't block the UI with a full-screen loader
      return !(savedToken && savedUser);
    } catch {
      return false;
    }
  });
  const [isImpersonating, setIsImpersonating] = useState(() => !!localStorage.getItem('impersonatingFrom'));

  useEffect(() => {
    // Safety guard: ensure loading state never hangs indefinitely on mobile
    const watchdog = setTimeout(() => {
      setLoading(false);
    }, 2000);
    return () => clearTimeout(watchdog);
  }, []);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      setToken(null);
      setIsImpersonating(false);
    };
    window.addEventListener('auth-session-expired', handleSessionExpired);
    return () => window.removeEventListener('auth-session-expired', handleSessionExpired);
  }, []);

  useEffect(() => {
    const verifyUser = async () => {
      if (token) {
        try {
          const res = await authService.getMe();
          if (res?.data?.success && res.data.user) {
            const serverUser = res.data.user;
            const r = (serverUser.role || '').toUpperCase();
            const em = (serverUser.email || '').toLowerCase();
            const isMaster =
              (em === 'web.naveedkhan@gmail.com' || em === 'web.naveedkha@gmail.com' || em === 'naveed@naveedpos.com') &&
              (r === 'SUPER_ADMIN' || r === 'SUPERADMIN') &&
              !serverUser.tenantId &&
              serverUser.businessType !== 'RESTAURANT_CAFE' &&
              serverUser.businessType !== 'PHARMACY' &&
              serverUser.businessType !== 'WHOLESALE';
            const normalizedRole = isMaster
              ? 'SUPER_ADMIN'
              : (r === 'CASHIER' ? 'CASHIER' : 'STORE_OWNER');

            const demoOverride = ['admin@naveedpos.com', 'store@naveedpos.com'].includes(em)
              ? localStorage.getItem('naveedpos_demo_override_btype')
              : null;
            const resolvedBusinessType = demoOverride || serverUser.businessType || 'GENERAL_STORE';

            const storeName = serverUser.storeName || serverUser.tenantName || 'My Store';
            const nextUser = {
              ...serverUser,
              role: normalizedRole,
              storeName,
              tenantName: serverUser.tenantName || storeName,
              businessType: resolvedBusinessType,
            };

            setUser(nextUser);
            setTenantName(storeName);
            localStorage.setItem('naveedpos_tenant_name', storeName);
            if (resolvedBusinessType) {
              setBusinessTypeState(resolvedBusinessType);
              localStorage.setItem('naveedpos_business_type', resolvedBusinessType);
            }
            localStorage.setItem('user', JSON.stringify(nextUser));
          }
        } catch (error) {
          console.warn('Session verification notice:', error);
          if (error.response && error.response.status === 401 && error.response.data?.code === 'TOKEN_EXPIRED') {
            logout();
          }
        }
      }
      setLoading(false);
    };

    verifyUser();
  }, [token]);

  const normalizeUserData = (rawUser) => {
    if (!rawUser) return rawUser;
    const r = (rawUser.role || '').toUpperCase();
    const em = (rawUser.email || '').toLowerCase();
    const isMaster =
      (em === 'web.naveedkhan@gmail.com' || em === 'web.naveedkha@gmail.com' || em === 'naveed@naveedpos.com') &&
      (r === 'SUPER_ADMIN' || r === 'SUPERADMIN') &&
      !rawUser.tenantId &&
      rawUser.businessType !== 'RESTAURANT_CAFE' &&
      rawUser.businessType !== 'PHARMACY' &&
      rawUser.businessType !== 'WHOLESALE';
    const normalizedRole = isMaster
      ? 'SUPER_ADMIN'
      : (r === 'CASHIER' ? 'CASHIER' : 'STORE_OWNER');
    const storeName = rawUser.storeName || rawUser.tenantName || 'My Store';
    return {
      ...rawUser,
      role: normalizedRole,
      storeName,
      tenantName: rawUser.tenantName || storeName,
      businessType: rawUser.businessType || 'GENERAL_STORE',
    };
  };

  const login = async (email, password, businessType) => {
    window.__redirectingToLogin = false;
    localStorage.removeItem('impersonatingFrom');
    const bType = businessType || undefined;
    const res = await authService.login({ email, password, businessType: bType });

    // Intercept OTP requirement for Super Admin
    if (res?.data?.requireOtp) {
      return {
        requireOtp: true,
        email: res.data.email,
        otpToken: res.data.otpToken,
        message: res.data.message,
        devOtp: res.data.devOtp,
      };
    }

    const applyAuthenticatedUser = (rawUser, receivedToken) => {
      const emailLower = (rawUser?.email || '').toLowerCase().trim();
      const canOverrideDemo = ['admin@naveedpos.com', 'store@naveedpos.com'].includes(emailLower);
      const activeBType =
        (canOverrideDemo && bType)
          ? bType
          : (rawUser.businessType || bType || 'GENERAL_STORE');

      if (canOverrideDemo && bType) {
        localStorage.setItem('naveedpos_demo_override_btype', bType);
      } else {
        localStorage.removeItem('naveedpos_demo_override_btype');
      }

      rawUser.businessType = activeBType;
      if (['RESTAURANT_CAFE', 'PHARMACY', 'WHOLESALE', 'COSMETICS', 'GARMENTS', 'FOOTWEAR', 'PERFUME'].includes(activeBType)) {
        if (rawUser.role !== 'CASHIER') rawUser.role = 'STORE_OWNER';
      }

      const receivedUser = normalizeUserData(rawUser);
      receivedUser.businessType = activeBType;

      setToken(receivedToken);
      setUser(receivedUser);
      if (receivedUser.tenantName) {
        setTenantName(receivedUser.tenantName);
        localStorage.setItem('naveedpos_tenant_name', receivedUser.tenantName);
      }
      setBusinessTypeState(activeBType);
      localStorage.setItem('naveedpos_business_type', activeBType);
      localStorage.setItem('token', receivedToken);
      localStorage.setItem('user', JSON.stringify(receivedUser));
      localStorage.setItem('naveedpos_session_time', String(Date.now()));
      return receivedUser;
    };

    if (res?.data?.success && res.data.user) {
      return applyAuthenticatedUser(res.data.user, res.data.token);
    }
    if (res?.data?.user) {
      return applyAuthenticatedUser(res.data.user, res.data.token || 'demo-token');
    }
    throw new Error('Authentication failed');
  };

  const verifyOtp = async (email, otp, otpToken) => {
    window.__redirectingToLogin = false;
    const res = await authService.verifyOtp({ email, otp, otpToken });
    if (res?.data?.success && res.data.user) {
      const { token: receivedToken, user: rawUser } = res.data;
      const receivedUser = normalizeUserData(rawUser);
      setToken(receivedToken);
      setUser(receivedUser);
      if (receivedUser.tenantName) {
        setTenantName(receivedUser.tenantName);
        localStorage.setItem('naveedpos_tenant_name', receivedUser.tenantName);
      }
      localStorage.setItem('token', receivedToken);
      localStorage.setItem('user', JSON.stringify(receivedUser));
      localStorage.setItem('naveedpos_session_time', String(Date.now()));
      return receivedUser;
    }
    throw new Error(res?.data?.message || 'OTP verification failed');
  };

  const resendOtp = async (email, otpToken) => {
    const res = await authService.resendOtp({ email, otpToken });
    return res?.data;
  };

  const registerTrial = async (formData) => {
    window.__redirectingToLogin = false;
    const res = await authService.registerTrial(formData);
    if (res?.data?.pendingApproval) {
      return {
        pendingApproval: true,
        message:
          res.data.message ||
          'Your store registration is pending Super Admin approval before sign-in.',
        tenant: res.data.tenant || null,
      };
    }
    if (res?.data?.success && res.data.user) {
      const { token: receivedToken, user: rawUser } = res.data;
      const receivedUser = normalizeUserData(rawUser);
      setToken(receivedToken);
      setUser(receivedUser);
      const storeName = receivedUser.tenantName || formData.shopName || formData.storeName || 'My Store';
      setTenantName(storeName);
      localStorage.setItem('naveedpos_tenant_name', storeName);
      const bType = receivedUser.businessType || formData.businessType || 'GENERAL_STORE';
      setBusinessTypeState(bType);
      localStorage.setItem('naveedpos_business_type', bType);
      localStorage.setItem('token', receivedToken);
      localStorage.setItem('user', JSON.stringify(receivedUser));
      return receivedUser;
    }
    if (res?.data?.user) {
      const receivedUser = normalizeUserData(res.data.user);
      const receivedToken = res.data.token || 'demo-token';
      setToken(receivedToken);
      setUser(receivedUser);
      const storeName = receivedUser.tenantName || formData.shopName || formData.storeName || 'My Store';
      setTenantName(storeName);
      localStorage.setItem('naveedpos_tenant_name', storeName);
      const bType = receivedUser.businessType || formData.businessType || 'GENERAL_STORE';
      setBusinessTypeState(bType);
      localStorage.setItem('naveedpos_business_type', bType);
      localStorage.setItem('token', receivedToken);
      localStorage.setItem('user', JSON.stringify(receivedUser));
      return receivedUser;
    }
    throw new Error('Registration failed');
  };

  const impersonateStore = async (tenantId) => {
    const res = await authService.impersonate(tenantId);
    if (res.data.success) {
      if (!localStorage.getItem('impersonatingFrom')) {
        localStorage.setItem('impersonatingFrom', JSON.stringify({ token, user }));
      }
      const { token: receivedToken, user: receivedUser, tenant: receivedTenant } = res.data;
      const mergedUser = {
        ...receivedUser,
        tenantPlan: receivedUser?.tenantPlan || receivedTenant?.plan || 'trial',
        tenantStatus: receivedUser?.tenantStatus || receivedTenant?.status || 'active',
        businessType: 'SUPERMARKET',
        planLimits: receivedUser?.planLimits || receivedTenant?.planLimits || null,
        subscriptionExpiresAt: receivedUser?.subscriptionExpiresAt || receivedTenant?.subscriptionExpiresAt || null,
        enabledFeatures: receivedUser?.enabledFeatures || receivedTenant?.enabledFeatures,
      };
      const impStoreName =
        receivedUser?.tenantName || receivedUser?.storeName || receivedTenant?.name || 'Supermart Store';
      setToken(receivedToken);
      setUser(mergedUser);
      setTenantName(impStoreName);
      setBusinessTypeState('SUPERMARKET');
      setIsImpersonating(true);
      localStorage.setItem('token', receivedToken);
      localStorage.setItem('user', JSON.stringify(mergedUser));
      localStorage.setItem('naveedpos_tenant_name', impStoreName);
      localStorage.setItem('naveedpos_business_type', 'SUPERMARKET');
      localStorage.removeItem('naveedpos_demo_override_btype');
      return mergedUser;
    }
  };

  const exitImpersonation = () => {
    const saved = localStorage.getItem('impersonatingFrom');
    if (saved) {
      try {
        const { token: origToken, user: origUser } = JSON.parse(saved);
        localStorage.removeItem('impersonatingFrom');
        setIsImpersonating(false);
        setToken(origToken);
        setUser(origUser);
        localStorage.setItem('token', origToken);
        localStorage.setItem('user', JSON.stringify(origUser));
        window.location.href = '/super-admin';
      } catch (e) {
        logout();
      }
    }
  };

  const logout = async () => {
    window.__redirectingToLogin = false;
    try {
      await authService.logout();
    } catch (e) {
      // Ignore logout network errors
    } finally {
      setUser(null);
      setToken(null);
      setIsImpersonating(false);
      setTenantName('My Store');
      setBusinessTypeState('GENERAL_STORE');
      const keysToRemove = [
        'token',
        'user',
        'impersonatingFrom',
        'naveedpos_tenant_name',
        'naveedpos_business_type',
        'naveedpos_demo_override_btype',
        'naveedpos_session_time',
        'naveedpos_cart',
        'activeCategory',
        'naveedpos_sa_cache_v1',
      ];
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {}
      });
      try {
        sessionStorage.clear();
      } catch {}
      window.location.href = '/login';
    }
  };

  const switchBusinessType = async (newType) => {
    setBusinessTypeState(newType);
    try {
      localStorage.setItem('naveedpos_business_type', newType);
      if (user) {
        const updated = { ...user, businessType: newType };
        setUser(updated);
        localStorage.setItem('user', JSON.stringify(updated));
      }
      await authService.updateBusinessType(newType);
    } catch (e) {
      console.warn('Switch business type sync notice:', e);
    }
  };

  const userRole = (user?.role || '').toUpperCase();
  const userEmail = (user?.email || '').toLowerCase();
  // Role Guard: SUPER_ADMIN is exclusively the platform owner (web.naveedkhan@gmail.com).
  // Strictly requires user.email === 'web.naveedkhan@gmail.com' AND user.role === 'SUPER_ADMIN' AND no tenantId.
  // Store owners, retail managers, and cashiers are NEVER treated as Super Admin.
  const isSuperAdmin =
    (userEmail === 'web.naveedkhan@gmail.com' ||
      userEmail === 'web.naveedkha@gmail.com' ||
      userEmail === 'naveed@naveedpos.com') &&
    (userRole === 'SUPER_ADMIN' || userRole === 'SUPERADMIN') &&
    !user?.tenantId &&
    user?.businessType !== 'RESTAURANT_CAFE' &&
    user?.businessType !== 'PHARMACY' &&
    user?.businessType !== 'WHOLESALE';
  const isStoreAdmin = !isSuperAdmin && userRole !== 'CASHIER';
  const isCashier = userRole === 'CASHIER';
  const tenantPlan = user?.tenantPlan || user?.plan || user?.tenant?.plan || (isSuperAdmin ? 'premium' : 'trial');
  const normPlan = String(tenantPlan).toLowerCase();
  const isTrialOrPremium =
    isSuperAdmin ||
    normPlan === 'trial' ||
    normPlan === 'premium' ||
    normPlan === 'supermart_enterprise' ||
    normPlan === 'yearly' ||
    String(user?.tenantStatus || user?.status || '').toLowerCase() === 'trial';

  const canonicalPlanLimits = isTrialOrPremium
    ? {
        allowBarcodeGen: true,
        allowWhatsApp: true,
        allowDrawerReconciliation: true,
        allowFractionalUnits: true,
        allowBackupExport: true,
        allowCsvExport: true,
        allowSupplierGrn: true,
        allowMultiCounter: true,
        maxProducts: 999999,
        maxKhataCustomers: 999999,
      }
    : {
        allowBarcodeGen: true,
        allowWhatsApp: true,
        allowDrawerReconciliation: true,
        allowFractionalUnits: true,
        allowBackupExport: false,
        allowCsvExport: true,
        allowSupplierGrn: false,
        allowMultiCounter: false,
        maxProducts: 3500,
        maxKhataCustomers: 10000,
      };

  const serverLimits = user?.planLimits;
  const isLegacyStaleLimit =
    normPlan === 'trial' ||
    (serverLimits &&
      (serverLimits.maxProducts === 1500 || serverLimits.maxProducts === 300) &&
      (serverLimits.maxKhataCustomers === 50 || serverLimits.maxKhataCustomers === 10000));

  const planLimits = {
    ...canonicalPlanLimits,
    maxProducts:
      !isLegacyStaleLimit && typeof serverLimits?.maxProducts === 'number' && serverLimits.maxProducts > 0
        ? serverLimits.maxProducts
        : canonicalPlanLimits.maxProducts,
    maxKhataCustomers:
      !isLegacyStaleLimit && typeof serverLimits?.maxKhataCustomers === 'number' && serverLimits.maxKhataCustomers > 0
        ? serverLimits.maxKhataCustomers
        : canonicalPlanLimits.maxKhataCustomers,
  };

  const activeBusinessType = normalizeBusinessType(
    user?.businessType || businessType || 'GENERAL_STORE'
  );
  const enabledFeatures = resolveModuleFeatures(
    { ...(user || {}), businessType: activeBusinessType },
    planLimits
  );
  const enabledModules = Array.isArray(user?.enabledModules) && user.enabledModules.length > 0
    ? user.enabledModules
    : [activeBusinessType];
  const hasFeature = (featureKey) =>
    hasModuleFeature({ ...(user || {}), businessType: activeBusinessType, enabledFeatures }, featureKey, planLimits);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!token && !!user,
        isSuperAdmin,
        isStoreAdmin,
        isCashier,
        isAdmin: isStoreAdmin, // alias for backwards compatibility
        tenantName: isSuperAdmin
          ? 'Super Admin SaaS Console'
          : (tenantName || user?.tenantName || user?.storeName || 'My Store'),
        setTenantName: (name) => {
          setTenantName(name);
          localStorage.setItem('naveedpos_tenant_name', name);
        },
        tenantId: user?.tenantId || null,
        tenantPlan,
        businessType: user?.businessType || businessType || 'GENERAL_STORE',
        activeBusinessType,
        enabledModules,
        enabledFeatures,
        hasFeature,
        switchBusinessType,
        planLimits,
        isImpersonating,
        login,
        verifyOtp,
        resendOtp,
        registerTrial,
        impersonateStore,
        exitImpersonation,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
