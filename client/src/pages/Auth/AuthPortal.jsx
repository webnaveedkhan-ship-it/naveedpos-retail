import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ThemeToggle from '../../components/common/ThemeToggle';
import Modal from '../../components/common/Modal';
import {
  Store,
  Mail,
  User,
  Phone,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Zap,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Rocket,
  Sparkles,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Check,
  MessageSquare,
  BookOpen,
  TrendingUp,
  Headphones,
  Building2,
  CreditCard,
  Activity,
  Home,
  Menu,
  X,
} from 'lucide-react';

// Pakistani Phone Formatter (03XX-XXXXXXX)
const formatPakistaniPhone = (val) => {
  const digits = val.replace(/\D/g, '');
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4, 11)}`;
};

const validatePakistaniPhone = (val) => {
  const clean = val.replace(/[- ]/g, '');
  return /^03\d{9}$/.test(clean);
};

const validateEmail = (val) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
};

const getIndustryFromUrl = (loc) => {
  try {
    const params = new URLSearchParams(loc?.search || window.location.search);
    const ind = (params.get('industry') || params.get('businessType') || params.get('module') || '').toUpperCase();
    if (ind === 'SUPERMARKET') return 'SUPERMARKET';
    if (ind === 'GENERAL_STORE' || ind === 'GROCERY' || ind === 'KIRYANA' || ind === 'RETAIL') return 'GENERAL_STORE';

    const path = (loc?.pathname || window.location.pathname || '').toLowerCase();
    if (path.includes('supermart')) return 'SUPERMARKET';
    if (path.includes('kiryana') || path.includes('grocery') || path.includes('general-store') || path.includes('retail')) return 'GENERAL_STORE';
  } catch {
    // ignore
  }
  return null;
};

const AuthPortal = ({ defaultTab = 'login', isPrivateAdminRoute = false }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, verifyOtp, resendOtp, registerTrial, isAuthenticated, isSuperAdmin, isImpersonating } = useAuth();

  // Determine route context
  const isSuperAdminPath =
    isPrivateAdminRoute ||
    location.pathname === '/super-admin-login' ||
    location.pathname === '/superadmin' ||
    location.pathname === '/admin-portal' ||
    defaultTab === 'superadmin';

  const isSignUpPath =
    location.pathname === '/signup' ||
    location.pathname === '/free-trial' ||
    defaultTab === 'signup';

  // If already authenticated, redirect immediately to appropriate platform view
  useEffect(() => {
    if (isAuthenticated) {
      if (isSuperAdmin && !isImpersonating && isSuperAdminPath) {
        navigate('/super-admin', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, isSuperAdmin, isImpersonating, isSuperAdminPath, navigate]);

  // Active tab state: 'login' | 'signup' | 'superadmin'
  // Regular store visitors strictly see two tabs: [ Sign In ] and [ Start 14-Day Free Trial ]
  // Super Admin tab is strictly isolated to /super-admin-login
  const [activeTab, setActiveTab] = useState(() => {
    if (isSuperAdminPath) return 'superadmin';
    if (
      location.pathname === '/signup' ||
      location.pathname === '/free-trial' ||
      location.pathname === '/register' ||
      defaultTab === 'signup'
    ) {
      return 'signup';
    }
    return 'login'; // Default to Store Sign In
  });

  // Independent Form Fields State (Zero Cross-Filling between Store & Super Admin)
  const [storeIdentifier, setStoreIdentifier] = useState('');
  const [storePassword, setStorePassword] = useState('');
  const [showStorePassword, setShowStorePassword] = useState(false);

  const [superAdminEmail, setSuperAdminEmail] = useState('');
  const [superAdminPassword, setSuperAdminPassword] = useState('');
  const [showSuperAdminPassword, setShowSuperAdminPassword] = useState(false);

  const preselectedIndustry = getIndustryFromUrl(location);
  const isLockedIndustry = Boolean(preselectedIndustry);

  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [selectedBusinessModule, setSelectedBusinessModule] = useState(() => {
    return getIndustryFromUrl(location) || 'GENERAL_STORE';
  });

  const businessModuleDetails = {
    SUPERMARKET: {
      id: 'SUPERMARKET',
      label: 'Supermart & Cash & Carry',
      urdu: 'سپر مارکیٹ اور کیش اینڈ کیری',
      icon: '🛒',
      tagline: 'Supermart POS • Inventory Scanner, Thermal Slips & Khata',
      urduTagline: 'انوینٹری بارکوڈ اسکینر، تیز کاؤنٹر بلنگ، ایکسپائری واچ ڈاگ اور اسمارٹ کھاتہ',
      features: [
        { title: 'Inventory Barcode Scanner', desc: 'Scan barcodes with USB or phone camera to add & restock in 1 click.' },
        { title: 'Sub-Second POS Billing', desc: 'Fast checkout with F2/F4 shortcuts & loose KG/gram weight scales.' },
        { title: '80mm Urdu Thermal Receipts', desc: 'Instant Urdu/English receipts & 1-click WhatsApp customer bills.' },
        { title: 'Smart Khata & Cash Audit', desc: 'Manage customer Udhar limits, Wasooli & day-end drawer tally.' },
      ],
    },
    GENERAL_STORE: {
      id: 'GENERAL_STORE',
      label: 'Supermart & Cash & Carry',
      urdu: 'سپر مارکیٹ اور کیش اینڈ کیری',
      icon: '🛒',
      tagline: 'Supermart POS • Inventory Scanner, Thermal Slips & Khata',
      urduTagline: 'انوینٹری بارکوڈ اسکینر، تیز کاؤنٹر بلنگ، ایکسپائری واچ ڈاگ اور اسمارٹ کھاتہ',
      features: [
        { title: 'Inventory Barcode Scanner', desc: 'Scan barcodes with USB or phone camera to add & restock in 1 click.' },
        { title: 'Sub-Second POS Billing', desc: 'Fast checkout with F2/F4 shortcuts & loose KG/gram weight scales.' },
        { title: '80mm Urdu Thermal Receipts', desc: 'Instant Urdu/English receipts & 1-click WhatsApp customer bills.' },
        { title: 'Smart Khata & Cash Audit', desc: 'Manage customer Udhar limits, Wasooli & day-end drawer tally.' },
      ],
    },
  };

  const handleLaunchModuleDemo = async () => {
    try {
      localStorage.removeItem('impersonatingFrom');
      setActiveTab('login');
      localStorage.setItem('naveedpos_business_type', 'SUPERMARKET');
      setSelectedBusinessModule('SUPERMARKET');
      await handleLoginSubmit(null, 'admin@naveedpos.com', 'admin123', 'SUPERMARKET');
    } catch (err) {
      console.error('Launch Demo Error:', err);
    }
  };

  // UI States
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [accessDeniedMsg, setAccessDeniedMsg] = useState('');
  const [pendingApprovalMsg, setPendingApprovalMsg] = useState('');
  const [subscriptionError, setSubscriptionError] = useState('');
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [registeredCredentialsModal, setRegisteredCredentialsModal] = useState(null);
  const [copiedRegisteredCredentials, setCopiedRegisteredCredentials] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // OTP 2-Factor State for Super Admin
  const [otpStep, setOtpStep] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccessMsg, setOtpSuccessMsg] = useState('');

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer;
    if (otpCountdown > 0) {
      timer = setInterval(() => {
        setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [otpCountdown]);

  // Sync tab with URL path changes and query parameters
  useEffect(() => {
    const preInd = getIndustryFromUrl(location);
    if (preInd) {
      setSelectedBusinessModule(preInd);
    }

    const params = new URLSearchParams(location.search);
    if (params.get('session_expired') === 'true') {
      setErrorMsg('Your login session has expired. Please enter your credentials to log in again.');
    }

    if (isSuperAdminPath) {
      setActiveTab('superadmin');
    } else if (location.pathname === '/signup' || location.pathname === '/free-trial') {
      setActiveTab('signup');
    } else {
      setActiveTab('login');
    }
  }, [location.pathname, location.search, defaultTab, isSuperAdminPath]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setOtpStep(false);
    setOtpValue('');
    setOtpError('');
    setOtpSuccessMsg('');
    setErrorMsg('');
    setAccessDeniedMsg('');
    setPendingApprovalMsg('');
    setSubscriptionError('');
    setSuperAdminPassword('');
    if (tab === 'superadmin') {
      navigate('/super-admin-login', { replace: true });
    } else if (tab === 'signup') {
      navigate('/free-trial', { replace: true });
    } else {
      // Store Sign In (Login)
      navigate('/login', { replace: true });
    }
  };

  // 1. Submit Store or Super Admin Login
  const handleLoginSubmit = async (e, overrideId = null, overridePass = null, overrideBusinessType = null) => {
    if (e) e.preventDefault();

    let idToUse;
    let passToUse;

    if (overrideId !== null) {
      idToUse = String(overrideId).trim();
      passToUse = overridePass !== null ? String(overridePass) : '';
    } else if (activeTab === 'superadmin') {
      idToUse = (superAdminEmail || '').trim();
      passToUse = superAdminPassword || '';
    } else {
      idToUse = (storeIdentifier || '').trim();
      passToUse = storePassword || '';
    }

    if (!idToUse || !passToUse) {
      setErrorMsg('Please enter both your email/phone and password.');
      return;
    }

    try {
      setIsLoading(true);
      setErrorMsg('');
      setAccessDeniedMsg('');
      setPendingApprovalMsg('');
      setSubscriptionError('');

      const lowerId = idToUse.toLowerCase();
      const targetBType =
        overrideBusinessType ||
        (lowerId.includes('cafe') || lowerId.includes('restaurant')
          ? 'RESTAURANT_CAFE'
          : lowerId.includes('pharmacy') || lowerId.includes('medical') || lowerId.includes('chemist')
          ? 'PHARMACY'
          : lowerId.includes('wholesale') || lowerId.includes('distribution')
          ? 'WHOLESALE'
          : lowerId.includes('cosmetic') || lowerId.includes('makeup') || lowerId.includes('beauty')
          ? 'COSMETICS'
          : lowerId.includes('khan@naveedpos') || lowerId === 'khan' || lowerId.includes('footwear')
          ? 'FOOTWEAR'
          : lowerId.includes('metro@naveedpos') || lowerId === 'metro' || lowerId.includes('garment')
          ? 'GARMENTS'
          : lowerId.includes('trial@naveedpos') || lowerId === 'trial' || lowerId.includes('perfume')
          ? 'PERFUME'
          : lowerId === 'admin@naveedpos.com' || lowerId === 'store@naveedpos.com'
          ? selectedBusinessModule
          : undefined);
      const loggedInUser = await login(idToUse, passToUse, targetBType);

      // Intercept OTP requirement for Super Admin (web.naveedkhan@gmail.com)
      if (loggedInUser?.requireOtp) {
        setOtpStep(true);
        setOtpEmail(loggedInUser.email || idToUse);
        setOtpToken(loggedInUser.otpToken || '');
        setOtpMessage(loggedInUser.message || 'Please enter the 6-digit verification code.');
        setDevOtp(loggedInUser.devOtp || '');
        setOtpValue('');
        setOtpError('');
        setOtpSuccessMsg('');
        setOtpCountdown(60);
        setSuperAdminPassword('');
        return;
      }

      if (loggedInUser) {
        // Strict Super Admin Access Gate:
        // Exclusively if user.email === 'web.naveedkhan@gmail.com' AND user.role === 'SUPER_ADMIN' AND no tenantId
        // RESTAURANT_CAFE, PHARMACY, and all store/demo accounts ALWAYS route directly to /dashboard
        const role = (loggedInUser.role || '').toUpperCase();
        const email = (loggedInUser.email || '').toLowerCase();
        const isMasterSuperAdmin =
          (email === 'web.naveedkhan@gmail.com' ||
            email === 'web.naveedkha@gmail.com' ||
            email === 'naveed@naveedpos.com') &&
          (role === 'SUPER_ADMIN' || role === 'SUPERADMIN') &&
          !loggedInUser.tenantId &&
          loggedInUser.businessType !== 'RESTAURANT_CAFE' &&
          loggedInUser.businessType !== 'PHARMACY' &&
          loggedInUser.businessType !== 'WHOLESALE';

        if (isMasterSuperAdmin && activeTab === 'superadmin') {
          navigate('/super-admin', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      }
    } catch (err) {
      console.error('Login Error:', err);
      const code = err.response?.data?.code;

      let msg = err.response?.data?.message;
      if (!msg) {
        if (!err.response || err.code === 'ERR_NETWORK' || err.message?.includes('Network Error')) {
          msg = 'Unable to connect to backend server. Please verify connection.';
        } else if (err.response?.status === 401) {
          msg =
            activeTab === 'superadmin'
              ? 'Invalid Super Admin password. Please check your master key.'
              : 'Invalid credentials. Please verify your email/phone and password.';
        } else {
          msg = 'Login failed. Please check your credentials and try again.';
        }
      }

      if (code === 'SUBSCRIPTION_LOCKED' || code === 'SUBSCRIPTION_EXPIRED') {
        setSubscriptionError(msg);
      } else if (
        code === 'UNAUTHORIZED_ACCESS' ||
        code === 'DEMO_DISABLED' ||
        code === 'ACCOUNT_DEACTIVATED' ||
        err.response?.status === 403
      ) {
        setAccessDeniedMsg(msg);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Submit OTP Code for Super Admin
  const handleVerifyOtpSubmit = async (e) => {
    if (e) e.preventDefault();
    const cleanOtp = (otpValue || '').trim();
    if (!cleanOtp || cleanOtp.length !== 6) {
      setOtpError('Please enter the full 6-digit verification code.');
      return;
    }

    try {
      setIsVerifyingOtp(true);
      setOtpError('');
      const verifiedUser = await verifyOtp(otpEmail, cleanOtp, otpToken);
      if (verifiedUser) {
        navigate('/super-admin', { replace: true });
      }
    } catch (err) {
      console.error('OTP Verification Error:', err);
      setOtpError(err.response?.data?.message || err.message || 'Invalid or expired OTP code.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // 3. Resend OTP Code
  const handleResendOtp = async () => {
    if (otpCountdown > 0 || isResendingOtp) return;
    try {
      setIsResendingOtp(true);
      setOtpError('');
      setOtpSuccessMsg('');
      const data = await resendOtp(otpEmail, otpToken);
      if (data?.otpToken) {
        setOtpToken(data.otpToken);
      }
      if (data?.devOtp) {
        setDevOtp(data.devOtp);
      }
      setOtpCountdown(60);
      setOtpSuccessMsg(`A fresh 6-digit verification code has been sent to ${otpEmail || 'web.naveedkhan@gmail.com'}.`);
      setTimeout(() => setOtpSuccessMsg(''), 5000);
    } catch (err) {
      console.error('Resend OTP Error:', err);
      setOtpError(err.response?.data?.message || err.message || 'Failed to resend verification code.');
    } finally {
      setIsResendingOtp(false);
    }
  };

  // 4. Submit Start Free Trial (Create Store)
  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    if (!shopName.trim() || !ownerName.trim() || !signUpPhone.trim() || !signUpEmail.trim() || !password) {
      setErrorMsg('Please complete all 5 fields (Store Name, Owner Name, Mobile Number, Email, Password).');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (!validateEmail(signUpEmail)) {
      setErrorMsg('Please enter a valid store email address.');
      return;
    }

    const cleanEmail = signUpEmail.trim().toLowerCase();
    const cleanPhone = signUpPhone.replace(/[- ]/g, '');
    if (!validatePakistaniPhone(cleanPhone)) {
      setErrorMsg('Please enter a valid Pakistani mobile number (03XX-XXXXXXX).');
      return;
    }

      const resolvedSignupBusinessType =
        selectedBusinessModule === 'RETAIL' ? 'GENERAL_STORE' : selectedBusinessModule;

      const payload = {
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        email: cleanEmail,
        phone: cleanPhone || '',
        city: 'Islamabad',
        password,
        businessType: resolvedSignupBusinessType,
      };

    try {
      setIsLoading(true);
      setErrorMsg('');
      setAccessDeniedMsg('');
      setPendingApprovalMsg('');
      setSubscriptionError('');

      const registeredUser = await registerTrial(payload);

      if (registeredUser?.pendingApproval) {
        setPendingApprovalMsg(
          registeredUser.message ||
            'Your store account request has been submitted and is awaiting Super Admin approval before sign-in.'
        );
        return;
      }

      if (registeredUser) {
        setRegisteredCredentialsModal({
          storeName: shopName.trim(),
          ownerName: ownerName.trim(),
          email: cleanEmail,
          password: password,
          phone: cleanPhone || '',
        });
      }
    } catch (err) {
      console.error('Sign Up Error:', err);
      const code = err.response?.data?.code;
      const msg = err.response?.data?.message || 'Failed to create trial store. Please try again.';
      if (code === 'UNAUTHORIZED_ACCESS' || code === 'SIGNUP_DISABLED' || err.response?.status === 403) {
        setAccessDeniedMsg(msg);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] w-full overflow-x-clip flex flex-col justify-between bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 transition-colors duration-200 select-none relative">
      {/* Dynamic Ambient Glow Gradients (Dark Mode) */}
      <div className="hidden dark:block fixed top-0 left-1/4 w-[500px] h-[500px] bg-gradient-to-br from-slate-800/40 via-cyan-950/20 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="hidden dark:block fixed bottom-0 right-10 w-[450px] h-[450px] bg-gradient-to-tl from-[#0A1128]/70 via-emerald-950/20 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* ------------------------------------------------------------- */}
      {/* 1. FIXED RESPONSIVE HEADER (LIGHT & DARK MODE)                */}
      {/* ------------------------------------------------------------- */}
      <header className="fixed top-0 left-0 right-0 z-50 w-full backdrop-blur-xl bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 shadow-xs transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 min-w-0">
          {/* Brand Logo & Name */}
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0 shrink">
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shadow-md group-hover:scale-105 transition-transform flex-shrink-0 ${
                activeTab === 'superadmin'
                  ? 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-indigo-500/20'
                  : 'bg-gradient-to-tr from-emerald-500 to-teal-500 text-slate-950 shadow-emerald-500/20'
              }`}
            >
              {activeTab === 'superadmin' ? (
                <ShieldCheck className="w-4 h-4 text-white" />
              ) : (
                <Store className="w-4 h-4 text-slate-950" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  Naveed<span className={activeTab === 'superadmin' ? 'text-indigo-500' : 'text-emerald-500'}>POS</span>
                </span>
                <span
                  className={`hidden sm:inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap ${
                    activeTab === 'superadmin'
                      ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20'
                      : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  }`}
                >
                  {activeTab === 'superadmin' ? 'Super Admin Portal' : 'Retail SaaS'}
                </span>
              </div>
            </div>
          </Link>

          {/* Desktop Center Quick Links */}
          <div className="hidden lg:flex items-center space-x-6 text-xs font-bold text-slate-600 dark:text-slate-300">
            <Link to="/" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
              Home
            </Link>
            <Link to="/#solutions" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
              Retail Solutions
            </Link>
            <Link to="/#pricing" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
              Pricing Plans
            </Link>
          </div>

          {/* Right Controls: Home, Support, Theme Toggle & Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition whitespace-nowrap"
              title="Back to Home Showcase"
            >
              <Home className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              <span>Home</span>
            </Link>

            <div className="hidden md:flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
              <Headphones className="w-3.5 h-3.5 text-emerald-500" />
              <span>+92 300 0000000</span>
            </div>

            <ThemeToggle />

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 transition min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center border border-slate-200 dark:border-slate-700 flex-shrink-0"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-emerald-500" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Quick Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 px-4 py-4 space-y-2 shadow-2xl max-h-[calc(100dvh-3.5rem)] overflow-y-auto">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Home className="w-4 h-4 text-emerald-500" />
              <span>Public Home &amp; Live Demo Showcase</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleTabChange('login');
              }}
              className="w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
            >
              <Store className="w-4 h-4 text-emerald-500" />
              <span>Sign In to Existing Store</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleTabChange('signup');
              }}
              className="w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Start 14-Day Free Trial</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleTabChange('superadmin');
              }}
              className="w-full flex items-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-left"
            >
              <ShieldCheck className="w-4 h-4 text-indigo-500" />
              <span>Super Admin Console</span>
            </button>
          </div>
        )}
      </header>
      <div className="h-14 sm:h-16 shrink-0" aria-hidden="true" />

      {/* ------------------------------------------------------------- */}
      {/* 2. MAIN SPLIT HERO SECTION                                    */}
      {/* ------------------------------------------------------------- */}
      <main className="flex-1 flex items-center justify-center min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center w-full max-h-full">
          {/* Left Column: High-Converting Value Copy (Hidden on Mobile) */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-4 text-left">
            {activeTab === 'superadmin' ? (
              /* Super Admin Platform Highlights */
              <>
                <div className="inline-flex items-center space-x-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 px-3 py-1 rounded-full text-xs font-bold w-fit">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                  <span>🛡️ Platform Owner Scope</span>
                </div>

                <div>
                  <h2 className="text-2xl xl:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                    SaaS Fleet Management &amp;{' '}
                    <span className="bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">
                      Super Admin Console
                    </span>
                  </h2>
                  <p className="text-sm font-medium text-indigo-600 dark:text-indigo-300/90 mt-1.5 font-sans">
                    Private administrative gateway: Multi-tenant telemetry, subscription approvals, live broadcasts &amp; audit trails.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div className="bg-white/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl p-3 backdrop-blur-sm">
                    <div className="flex items-center space-x-2 mb-1">
                      <Building2 className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Tenants Directory
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Manage plan tiers, extend subscriptions &amp; 1-click store impersonation.
                    </p>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl p-3 backdrop-blur-sm">
                    <div className="flex items-center space-x-2 mb-1">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Payment Approvals
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Review &amp; verify JazzCash, EasyPaisa, and bank transfer receipts.
                    </p>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl p-3 backdrop-blur-sm">
                    <div className="flex items-center space-x-2 mb-1">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        System Broadcasts
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Push urgent announcements &amp; alerts to all retail POS terminals.
                    </p>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl p-3 backdrop-blur-sm">
                    <div className="flex items-center space-x-2 mb-1">
                      <Activity className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Security &amp; Audit Trail
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Complete activity logs with IP tracking and actor timestamps.
                    </p>
                  </div>
                </div>
              </>
            ) : (
              /* Retail Store Highlights (Public View with Clean Solution Header) */
              <>
                {/* Active Solution Header Badge */}
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isLockedIndustry ? 'Selected Solution Module:' : 'Industry Solution:'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center space-x-1">
                    <span>{businessModuleDetails[selectedBusinessModule]?.icon}</span>
                    <span>{businessModuleDetails[selectedBusinessModule]?.label}</span>
                  </span>
                </div>

                <div>
                  <div className="inline-flex items-center space-x-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25 px-3 py-1 rounded-full text-xs font-bold w-fit mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    <span>{businessModuleDetails[selectedBusinessModule]?.tagline}</span>
                  </div>

                  <h2 className="text-2xl xl:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                    Dedicated POS &amp; Khata for{' '}
                    <span className="bg-gradient-to-r from-emerald-500 to-teal-500 bg-clip-text text-transparent">
                      {businessModuleDetails[selectedBusinessModule]?.label}
                    </span>
                  </h2>
                  <p
                    dir="rtl"
                    className="text-sm font-bold text-emerald-600 dark:text-emerald-300/90 mt-1 font-sans"
                  >
                    {businessModuleDetails[selectedBusinessModule]?.urduTagline}
                  </p>
                </div>

                {/* 4 Dynamic Module Features */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  {businessModuleDetails[selectedBusinessModule]?.features.map((feat, idx) => (
                    <div
                      key={idx}
                      className="bg-white/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl p-3 backdrop-blur-sm"
                    >
                      <div className="flex items-center space-x-2 mb-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {feat.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                        {feat.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Column: Clean Compact Card (No Overflow) */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="bg-white/95 dark:bg-slate-800/85 backdrop-blur-xl border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-xl dark:shadow-2xl dark:shadow-black/60 p-5 sm:p-6 transition-all duration-200">
              {/* ------------------------------------------------------------- */}
              {/* TOP SEGMENTED SWITCHER: [ Sign In ] | [ 14-Day Free Trial ]   */}
              {/* [ Super Admin Portal ] - Convenient 3-way portal switcher     */}
              {/* ------------------------------------------------------------- */}
              <div className="grid grid-cols-3 p-1 bg-slate-100 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 mb-3.5 transition-all duration-300 gap-1">
                {/* 1. SIGN IN TAB - Default for returning Store Owners, Cashiers */}
                <button
                  type="button"
                  onClick={() => handleTabChange('login')}
                  className={`min-h-[44px] px-1 sm:px-2 py-2 text-[10px] sm:text-xs font-black rounded-xl transition-all duration-200 flex items-center justify-center space-x-1 sm:space-x-1.5 active:scale-[0.97] ${
                    activeTab === 'login'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black shadow-md shadow-emerald-500/20 ring-1 ring-white/20'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                  }`}
                  title="Sign In to Existing Client Store (/login)"
                >
                  <Store className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span className="truncate">Sign In</span>
                </button>

                {/* 2. 14-DAY FREE TRIAL TAB - For new store owners to register their store */}
                <button
                  type="button"
                  onClick={() => handleTabChange('signup')}
                  className={`min-h-[44px] px-1 sm:px-2 py-2 text-[10px] sm:text-xs font-black rounded-xl transition-all duration-200 flex items-center justify-center space-x-1 sm:space-x-1.5 active:scale-[0.97] ${
                    activeTab === 'signup'
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black shadow-md shadow-emerald-500/20 ring-1 ring-white/20'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                  }`}
                  title="Start 14-Day Free Store Trial (/free-trial)"
                >
                  <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0 text-amber-500 dark:text-amber-300" />
                  <span className="truncate"><span className="hidden sm:inline">14-Day </span>Free Trial</span>
                </button>

                {/* 3. SUPER ADMIN TAB - Direct 1-click access to Platform Master Console */}
                <button
                  type="button"
                  onClick={() => handleTabChange('superadmin')}
                  className={`min-h-[44px] px-1 sm:px-2 py-2 text-[10px] sm:text-xs font-black rounded-xl transition-all duration-200 flex items-center justify-center space-x-1 sm:space-x-1.5 active:scale-[0.97] ${
                    activeTab === 'superadmin'
                      ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/25 ring-1 ring-white/20'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                  }`}
                  title="Platform Master Super Admin Portal"
                >
                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span className="truncate">Super Admin</span>
                </button>
              </div>

              {/* Context / URL Indicator Badge */}
              {otpStep ? (
                <div className="mb-3 p-2 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40 flex items-center justify-between gap-2 text-xs text-indigo-700 dark:text-indigo-300">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                    <span className="text-[11px] font-bold truncate">2-Step Security Verification</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-indigo-500/10 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-400 whitespace-nowrap flex-shrink-0">
                    OTP Required
                  </span>
                </div>
              ) : activeTab === 'superadmin' ? (
                <div className="mb-3 p-2 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40 flex items-center justify-between gap-2 text-xs text-indigo-700 dark:text-indigo-300">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                    <span className="text-[11px] font-bold truncate">Platform Owner Gateway</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-indigo-500/10 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-400 whitespace-nowrap flex-shrink-0">
                    /super-admin-login
                  </span>
                </div>
              ) : activeTab === 'login' ? (
                <div className="mb-3 p-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <Store className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <span className="text-[11px] font-bold truncate">Sign In to Existing Store</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded text-emerald-600 dark:text-emerald-400 whitespace-nowrap flex-shrink-0">
                    /login
                  </span>
                </div>
              ) : (
                <div className="mb-3 p-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <Sparkles className="w-4 h-4 text-amber-500 flex-shrink-0" />
                    <span className="text-[11px] font-bold truncate">Instant 14-Day Free Trial (No Card)</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded text-emerald-600 dark:text-emerald-400 whitespace-nowrap flex-shrink-0">
                    /free-trial
                  </span>
                </div>
              )}

              {/* Pending Super Admin Approval Banner */}
              {pendingApprovalMsg && (
                <div className="mb-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2.5 shadow-xs">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-snug min-w-0">
                    <span className="font-bold block">Approval Required Before Sign-In</span>
                    <span>{pendingApprovalMsg}</span>
                  </div>
                </div>
              )}

              {/* Unauthorized / Unapproved Sign-In Access Alert Banner */}
              {accessDeniedMsg && (
                <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700/80 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5 shadow-xs">
                  <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-snug min-w-0">
                    <span className="font-bold block">Sign-In Access Restricted</span>
                    <span>{accessDeniedMsg}</span>
                  </div>
                </div>
              )}

              {/* Subscription Alert Banner */}
              {subscriptionError && (
                <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-tight">
                    <span className="font-bold block">Subscription Notice:</span>
                    <span>{subscriptionError}</span>
                  </div>
                </div>
              )}

              {/* Standard Error Banner */}
              {errorMsg && (
                <div className="mb-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                  <span className="text-[11px] font-medium">{errorMsg}</span>
                </div>
              )}

              {/* Form Views */}
              {otpStep ? (
                /* ------------------------------------------------------- */
                /* 2-STEP OTP VERIFICATION FORM                            */
                /* ------------------------------------------------------- */
                <form onSubmit={handleVerifyOtpSubmit} className="space-y-3.5">
                  {/* Email OTP Verification Status Toast */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-xs text-emerald-800 dark:text-emerald-200 flex items-start space-x-2.5 shadow-xs">
                    <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div className="leading-tight">
                      <span className="font-bold block text-xs text-emerald-900 dark:text-emerald-100">6-Digit Passkey Dispatched</span>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5 leading-snug">
                        A 6-digit verification code has been sent to{' '}
                        <strong className="text-emerald-950 dark:text-white font-bold">{otpEmail || 'web.naveedkhan@gmail.com'}</strong>. Please check your inbox.
                      </p>
                    </div>
                  </div>

                  {otpSuccessMsg && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                      <span className="text-[11px] font-medium">{otpSuccessMsg}</span>
                    </div>
                  )}

                  {otpError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                      <span className="text-[11px] font-medium">{otpError}</span>
                    </div>
                  )}

                  {/* 6-Digit Passkey Monospace Input */}
                  <div className="space-y-1.5 text-center">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Enter 6-Digit Verification Code
                    </label>
                    <div className="relative max-w-[240px] mx-auto">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={otpValue}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                          setOtpValue(val);
                          if (otpError) setOtpError('');
                        }}
                        placeholder="••••••"
                        autoFocus
                        autoComplete="one-time-code"
                        className="w-full py-2.5 px-3 bg-slate-50 dark:bg-slate-900 border-2 border-indigo-400 dark:border-indigo-500/60 text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-600 dark:focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 rounded-2xl text-2xl font-mono font-black text-center tracking-[0.4em] outline-none transition"
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                      Code expires in 10 minutes.
                    </span>
                  </div>

                  {/* On-Screen Local Dev Passkey & 1-Click Auto Fill */}
                  {devOtp && (
                    <div className="p-3 rounded-2xl bg-amber-500/10 dark:bg-amber-500/15 border-2 border-amber-500/40 dark:border-amber-500/60 flex items-center justify-between text-xs shadow-md">
                      <div className="flex items-center space-x-2.5 text-amber-900 dark:text-amber-200">
                        <Zap className="w-4 h-4 text-amber-500 flex-shrink-0 animate-bounce" />
                        <div>
                          <span className="text-[10px] uppercase font-black tracking-wider text-amber-700 dark:text-amber-400 block">
                            Local Dev Code (Testing)
                          </span>
                          <span className="text-base font-mono font-black tracking-widest text-slate-900 dark:text-white">
                            {devOtp}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpValue(devOtp);
                          setOtpError('');
                        }}
                        className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition active:scale-95 flex items-center space-x-1"
                      >
                        <span>Auto Fill</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Submit CTA */}
                  <div className="space-y-2 pt-1">
                    <button
                      type="submit"
                      disabled={isVerifyingOtp || (otpValue || '').trim().length !== 6}
                      className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-indigo-500/25 active:scale-[0.98] transition-all flex items-center justify-center space-x-1.5 group disabled:opacity-50 min-h-[44px]"
                    >
                      {isVerifyingOtp ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>Verify &amp; Enter Super Admin</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setOtpStep(false);
                          setOtpValue('');
                          setOtpError('');
                          setOtpSuccessMsg('');
                          setDevOtp('');
                          setSuperAdminPassword('');
                        }}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition font-medium"
                      >
                        ← Back to Login
                      </button>

                      <button
                        type="button"
                        disabled={otpCountdown > 0 || isResendingOtp}
                        onClick={handleResendOtp}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 disabled:no-underline"
                      >
                        {isResendingOtp
                          ? 'Resending...'
                          : otpCountdown > 0
                          ? `Resend Code (${otpCountdown}s)`
                          : 'Resend New Code'}
                      </button>
                    </div>
                  </div>
                </form>
              ) : activeTab === 'superadmin' ? (
                /* ------------------------------------------------------- */
                /* PRIVATE SUPER ADMIN FORM (Autofill & Remember Disabled) */
                /* ------------------------------------------------------- */
                <form onSubmit={handleLoginSubmit} autoComplete="off" className="space-y-3">
                  <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 flex items-center space-x-2 text-xs text-indigo-700 dark:text-indigo-300">
                    <ShieldCheck className="w-4 h-4 flex-shrink-0 text-indigo-500" />
                    <span className="text-[11px] font-medium leading-tight">
                      Platform Owner Scope: 2-Step Email OTP required on every sign-in.
                    </span>
                  </div>

                  {/* Super Admin Email */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Super Admin Email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        type="email"
                        name="sa_email_nocache"
                        value={superAdminEmail}
                        onChange={(e) => setSuperAdminEmail(e.target.value)}
                        placeholder="Enter Super Admin email"
                        required
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500 rounded-xl text-base sm:text-sm font-medium outline-none transition min-h-[44px]"
                      />
                    </div>
                  </div>

                  {/* Master Password */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Master Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showSuperAdminPassword ? 'text' : 'password'}
                        name="sa_password_nocache"
                        value={superAdminPassword}
                        onChange={(e) => setSuperAdminPassword(e.target.value)}
                        placeholder="Enter master password"
                        required
                        autoComplete="new-password"
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-1 focus:ring-indigo-500 rounded-xl text-base sm:text-sm font-medium outline-none transition min-h-[44px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSuperAdminPassword(!showSuperAdminPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-white transition focus:outline-none min-h-[44px]"
                        tabIndex="-1"
                      >
                        {showSuperAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* CTA: Verify Password & Send Email OTP */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-indigo-500/25 active:scale-[0.98] transition-all flex items-center justify-center space-x-1.5 group disabled:opacity-50 min-h-[44px]"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verify Credentials &amp; Send Email OTP</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </>
                    )}
                  </button>

                  {/* Local Dev Quick Fill & Offline Preview Helper (Non-Production Only) */}
                  {(import.meta.env.DEV ||
                    (typeof window !== 'undefined' &&
                      (['localhost', '127.0.0.1'].includes(window.location.hostname) ||
                        window.location.hostname.endsWith('.devtunnels.ms')))) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSuperAdminEmail('web.naveedkha@gmail.com');
                        setSuperAdminPassword('admin123');
                        handleLoginSubmit(null, 'web.naveedkha@gmail.com', 'admin123');
                      }}
                      className="w-full py-2 px-3 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300/80 dark:border-amber-700/70 text-amber-800 dark:text-amber-300 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Local Dev Preview (web.naveedkha@gmail.com)</span>
                    </button>
                  )}
                </form>
              ) : activeTab === 'login' ? (
                /* ------------------------------------------------------- */
                /* PUBLIC STORE LOGIN FORM (Independent State)             */
                /* ------------------------------------------------------- */
                <form onSubmit={handleLoginSubmit} className="space-y-3">
                  {/* Email or Phone Input */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Store Email or Mobile Number
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={storeIdentifier}
                        onChange={(e) => setStoreIdentifier(e.target.value)}
                        placeholder="owner@myshop.com or 03XX-XXXXXXX"
                        required
                        autoComplete="username"
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-emerald-500 dark:focus:ring-cyan-400 rounded-xl text-base sm:text-sm font-medium outline-none transition min-h-[44px]"
                      />
                    </div>
                  </div>

                  {/* Password Input */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setForgotModalOpen(true)}
                        className="text-[11px] text-emerald-600 dark:text-cyan-400 hover:underline font-semibold"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showStorePassword ? 'text' : 'password'}
                        value={storePassword}
                        onChange={(e) => setStorePassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        autoComplete="current-password"
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-emerald-500 dark:focus:ring-cyan-400 rounded-xl text-base sm:text-sm font-medium outline-none transition min-h-[44px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStorePassword(!showStorePassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-white transition focus:outline-none min-h-[44px]"
                        tabIndex="-1"
                      >
                        {showStorePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Fill Demo Shortcut Button */}
                  <div className="flex items-center justify-between pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setStoreIdentifier('admin@naveedpos.com');
                        setStorePassword('admin123');
                        setErrorMsg('');
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-emerald-600 dark:hover:text-cyan-400 transition flex items-center space-x-1"
                    >
                      <Zap className="w-3 h-3 text-amber-500" />
                      <span>Fill Demo (admin@naveedpos.com)</span>
                    </button>
                    <label className="flex items-center space-x-1.5 cursor-pointer text-[11px] text-slate-500 dark:text-slate-400">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-3.5 h-3.5 rounded text-emerald-500 bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700"
                      />
                      <span>Remember</span>
                    </label>
                  </div>

                  {/* Full-Width CTA 1: Login to Store */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-md shadow-emerald-500/20 active:scale-[0.98] transition-all flex items-center justify-center space-x-1.5 group disabled:opacity-50 min-h-[44px]"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Store className="w-4 h-4" />
                        <span>Login to Store</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </>
                    )}
                  </button>

                  {/* 1-Click Retail / Grocery / Supermart Live Demo */}
                  <div className="pt-1 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block text-center">
                      ⚡ 1-Click Live Test for Retail &amp; Supermart:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleLaunchModuleDemo()}
                      disabled={isLoading}
                      className="w-full py-2 px-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-bold text-xs rounded-xl border border-emerald-200 dark:border-emerald-800 transition flex items-center justify-center space-x-2"
                      title="Test Live Retail, Grocery & Supermart Dashboard"
                    >
                      <span>🛒</span>
                      <span>Launch Live Supermart &amp; Retail Demo</span>
                    </button>
                  </div>

                  {/* Switch to Free Trial */}
                  <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                    New to NaveedPOS?{' '}
                    <button
                      type="button"
                      onClick={() => handleTabChange('signup')}
                      className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center space-x-1"
                    >
                      <span>Start 14-Day Free Trial</span>
                      <Sparkles className="w-3 h-3 text-amber-500" />
                    </button>
                  </div>
                </form>
              ) : (
                /* ------------------------------------------------------- */
                /* PUBLIC START FREE TRIAL FORM                           */
                /* ------------------------------------------------------- */
                <form onSubmit={handleSignUpSubmit} className="space-y-2.5">
                  {/* Business Category Selection / Locked Solution Badge */}
                  {isLockedIndustry ? (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 flex items-center justify-between shadow-xs">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <span className="text-xl flex-shrink-0">
                          {businessModuleDetails[selectedBusinessModule]?.icon || '🏬'}
                        </span>
                        <div className="min-w-0">
                          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block leading-tight">
                            Selected Module
                          </span>
                          <span className="text-xs font-black truncate block">
                            {businessModuleDetails[selectedBusinessModule]?.label} ({businessModuleDetails[selectedBusinessModule]?.urdu})
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs flex-shrink-0">
                        Locked
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 flex items-center justify-between shadow-xs">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <span className="text-xl flex-shrink-0">🛒</span>
                        <div className="min-w-0">
                          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block leading-tight">
                            Active Store Solution
                          </span>
                          <span className="text-xs font-black truncate block">
                            Supermart &amp; Cash &amp; Carry (سپر مارکیٹ اور کیش اینڈ کیری)
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs flex-shrink-0">
                        Ready
                      </span>
                    </div>
                  )}

                  {/* Grid 1: Store Name & Owner Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Store Name Input */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Store Name <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Store className="w-3.5 h-3.5" />
                        </div>
                        <input
                          type="text"
                          value={shopName}
                          onChange={(e) => setShopName(e.target.value)}
                          placeholder="e.g. Al-Madina Supermart & Cash & Carry"
                          required
                          className="w-full pl-8 pr-2.5 py-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-emerald-500 dark:focus:ring-cyan-400 rounded-xl text-xs sm:text-sm font-medium outline-none transition min-h-[40px]"
                        />
                      </div>
                    </div>

                    {/* Owner Name Input */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Owner Name <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <input
                          type="text"
                          value={ownerName}
                          onChange={(e) => setOwnerName(e.target.value)}
                          placeholder="e.g. Muhammad Naveed"
                          required
                          className="w-full pl-8 pr-2.5 py-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-emerald-500 dark:focus:ring-cyan-400 rounded-xl text-xs sm:text-sm font-medium outline-none transition min-h-[40px]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Grid 2: Mobile Number & Store Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Mobile Number Input */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Mobile Number <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Phone className="w-3.5 h-3.5" />
                        </div>
                        <input
                          type="tel"
                          value={signUpPhone}
                          onChange={(e) => setSignUpPhone(formatPakistaniPhone(e.target.value))}
                          placeholder="0300-1234567"
                          required
                          className="w-full pl-8 pr-2.5 py-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-emerald-500 dark:focus:ring-cyan-400 rounded-xl text-xs sm:text-sm font-medium outline-none transition min-h-[40px]"
                        />
                      </div>
                    </div>

                    {/* Store Email Input */}
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Store Email <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <Mail className="w-3.5 h-3.5" />
                        </div>
                        <input
                          type="email"
                          value={signUpEmail}
                          onChange={(e) => setSignUpEmail(e.target.value)}
                          placeholder="owner@myshop.com"
                          required
                          className="w-full pl-8 pr-2.5 py-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-emerald-500 dark:focus:ring-cyan-400 rounded-xl text-xs sm:text-sm font-medium outline-none transition min-h-[40px]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Password Input */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Create Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        required
                        autoComplete="new-password"
                        className="w-full pl-8 pr-10 py-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-emerald-500 dark:focus:ring-cyan-400 rounded-xl text-xs sm:text-sm font-medium outline-none transition min-h-[40px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-white transition focus:outline-none min-h-[40px]"
                        tabIndex="-1"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Full-Width CTA: Create My Store */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-md shadow-emerald-500/20 active:scale-[0.98] transition-all flex items-center justify-center space-x-1.5 group disabled:opacity-50 min-h-[42px] mt-1"
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Rocket className="w-4 h-4" />
                        <span>Create My Store (14-Day Free Trial)</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </>
                    )}
                  </button>

                  {/* Switch to Sign In */}
                  <div className="pt-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
                    Already have a registered account?{' '}
                    <button
                      type="button"
                      onClick={() => handleTabChange('login')}
                      className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      Sign In here
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ------------------------------------------------------------- */}
      {/* 3. MINIMAL FOOTER STRIP                                       */}
      {/* ------------------------------------------------------------- */}
      <footer className="min-h-[44px] w-full max-w-6xl mx-auto flex items-center justify-between px-3 sm:px-6 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800/80 z-10 flex-shrink-0 py-2">
        <p>&copy; 2026 NaveedPOS • Built for Pakistani Retailers &amp; Marts</p>

        {/* Discreet Owner Gateway Trigger */}
        <button
          type="button"
          onClick={() => {
            navigate('/super-admin-login');
          }}
          className="inline-flex items-center text-slate-400 hover:text-indigo-500 transition opacity-40 hover:opacity-100 p-1 min-h-[36px] min-w-[36px] justify-center active:scale-95"
          title="Platform Owner Console"
        >
          <Lock className="w-3.5 h-3.5" />
        </button>
      </footer>

      {/* Forgot Password Modal */}
      <Modal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        title="Store Account Recovery"
        maxWidth="max-w-sm"
      >
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            In NaveedPOS multi-tenant architecture, store passwords can be safely reset by reaching platform technical support with your registered shop email or phone number.
          </p>
          <div className="p-3 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 font-mono text-slate-800 dark:text-slate-200">
            <p>
              <strong className="font-sans text-slate-500 dark:text-slate-400">Support:</strong> support@naveedpos.com
            </p>
            <p>
              <strong className="font-sans text-slate-500 dark:text-slate-400">WhatsApp:</strong> +92 300 0000000
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForgotModalOpen(false)}
            className="w-full py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold rounded-xl text-xs transition"
          >
            Close
          </button>
        </div>
      </Modal>

      {/* Registration Credentials Confirmation Modal */}
      {registeredCredentialsModal && (
        <Modal
          isOpen={!!registeredCredentialsModal}
          onClose={() => navigate('/dashboard', { replace: true })}
          title="🎉 Store Created Successfully! (14-Day Free Trial)"
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-2xl flex items-center space-x-2.5 text-emerald-900 dark:text-emerald-200 text-xs">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              <span>
                Your 14-day free trial has been activated for <strong>{registeredCredentialsModal.storeName}</strong>. Please copy your login details below!
              </span>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Store Name:</span>
                <span className="font-bold text-slate-900 dark:text-white">{registeredCredentialsModal.storeName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Owner Name:</span>
                <span className="font-bold text-slate-900 dark:text-white">{registeredCredentialsModal.ownerName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Login Email:</span>
                <span className="font-mono font-bold text-brand-600 dark:text-brand-400">{registeredCredentialsModal.email}</span>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 font-medium">Password:</span>
                <span className="font-mono font-black text-slate-900 dark:text-white text-sm">{registeredCredentialsModal.password}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const text = [
                    `🔐 NaveedPOS Store Login Details:`,
                    `Store: ${registeredCredentialsModal.storeName}`,
                    `Owner: ${registeredCredentialsModal.ownerName}`,
                    `Login Email: ${registeredCredentialsModal.email}`,
                    `Password: ${registeredCredentialsModal.password}`,
                    `Login URL: ${window.location.origin}/login`,
                  ].join('\n');
                  if (navigator?.clipboard?.writeText) {
                    navigator.clipboard.writeText(text);
                  }
                  setCopiedRegisteredCredentials(true);
                  setTimeout(() => setCopiedRegisteredCredentials(false), 3000);
                }}
                className="flex-1 min-h-[44px] py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center space-x-2 transition active:scale-[0.97]"
              >
                {copiedRegisteredCredentials ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Copied Login Details!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Login Details (Email &amp; Password)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('/dashboard', { replace: true })}
                className="min-h-[44px] px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1"
              >
                <span>Go to Store</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AuthPortal;
