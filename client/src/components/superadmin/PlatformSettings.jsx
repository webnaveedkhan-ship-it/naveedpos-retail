import React, { useEffect, useState } from 'react';
import {
  Settings,
  Save,
  Check,
  Building,
  Smartphone,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
  Wallet,
  ShieldCheck,
  Mail,
  Lock,
} from 'lucide-react';
import { superAdminService } from '../../services/api';
import {
  normalizePlatformSettings,
  readCachedPlatformSettings,
} from '../../utils/paymentAccounts';

const CHANNEL_OPTIONS = [
  { value: 'NAYAPAY', label: 'NayaPay Wallet' },
  { value: 'SADAPAY', label: 'SadaPay Wallet' },
  { value: 'BANK_TRANSFER', label: 'Bank Account (IBFT / Raast)' },
  { value: 'JAZZCASH', label: 'JazzCash (Secondary)' },
  { value: 'EASYPAISA', label: 'EasyPaisa (Secondary)' },
  { value: 'OTHER', label: 'Other Payment Account' },
];

const PlatformSettings = () => {
  const [settings, setSettings] = useState(() =>
    normalizePlatformSettings(readCachedPlatformSettings())
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let isMounted = true;
    superAdminService
      .getSettings()
      .then((res) => {
        if (isMounted && res.data?.success && res.data?.settings) {
          setSettings(normalizePlatformSettings(res.data.settings));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleChange = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
    if (savedSuccess) setSavedSuccess(false);
  };

  const handleAddAccount = () => {
    setSettings((prev) => ({
      ...prev,
      additionalAccounts: [
        ...(prev.additionalAccounts || []),
        {
          id: `extra_${Date.now()}`,
          label: 'SadaPay Wallet',
          channelType: 'SADAPAY',
          title: prev.bankAccountTitle || prev.jazzCashTitle || 'Naveed Khan',
          accountNumber: '',
          iban: '',
          note: 'Instant Raast / IBFT Transfer',
        },
      ],
    }));
  };

  const handleExtraAccountChange = (index, field, value) => {
    setSettings((prev) => {
      const updated = [...(prev.additionalAccounts || [])];
      if (!updated[index]) return prev;
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, additionalAccounts: updated };
    });
    if (savedSuccess) setSavedSuccess(false);
  };

  const handleRemoveExtraAccount = (index) => {
    setSettings((prev) => ({
      ...prev,
      additionalAccounts: (prev.additionalAccounts || []).filter((_, i) => i !== index),
    }));
    if (savedSuccess) setSavedSuccess(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      const res = await superAdminService.updateSettings(settings);
      if (res.data?.settings) {
        setSettings(normalizePlatformSettings(res.data.settings));
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Failed to save platform settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 overflow-x-hidden min-w-0">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Settings className="w-5 h-5 text-indigo-500 dark:text-indigo-400 flex-shrink-0" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Platform SaaS Configuration
            </h2>
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 dark:border-indigo-500/40 rounded-full">
              Global Platform
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Configure the official receiving accounts (Bank Transfer / IBFT, JazzCash, EasyPaisa, and extra wallets) shown to every store owner on the Billing &amp; Subscriptions page.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving || loading}
          className="flex items-center justify-center space-x-2 px-4 py-2.5 bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md active:scale-[0.97] transition min-h-[44px] flex-shrink-0"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : savedSuccess ? (
            <>
              <Check className="w-4 h-4 text-emerald-300" />
              <span>Settings Saved!</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Save Configuration</span>
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Security & Sign-In Access Control Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Sign-In Access Control &amp; Email Allowlist
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Control which store &amp; staff accounts are permitted to sign in through <code className="font-mono">/login</code>. Master Super Admin (<span className="font-mono font-semibold">web.naveedkhan@gmail.com</span>) always retains access.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 self-start sm:self-auto flex-shrink-0">
            <Lock className="w-3 h-3" />
            <span>Auth Gatekeeper</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Toggle: Require Approval */}
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer hover:border-brand-400/60 transition">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-slate-900 dark:text-white">
                Require Super Admin Approval
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Block sign-in for unapproved or pending stores until explicitly approved in Tenants Directory.
              </span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings.restrictLoginToApproved)}
              onChange={(e) => handleChange('restrictLoginToApproved', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 flex-shrink-0"
            />
          </label>

          {/* Toggle: Enforce Email / Domain Allowlist */}
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer hover:border-brand-400/60 transition">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-slate-900 dark:text-white">
                Allowed Emails / Domains Only
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Reject any sign-in whose email or domain does not match the allowlist below.
              </span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings.enforceEmailAllowlist)}
              onChange={(e) => handleChange('enforceEmailAllowlist', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 flex-shrink-0"
            />
          </label>

          {/* Toggle: Allow Public Trial Signups */}
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer hover:border-brand-400/60 transition">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-slate-900 dark:text-white">
                Allow Public Trial Signups
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Permit self-registration via <span className="font-mono">/free-trial</span>. Uncheck to require manual Super Admin onboarding.
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.allowPublicSignup !== false}
              onChange={(e) => handleChange('allowPublicSignup', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 flex-shrink-0"
            />
          </label>

          {/* Toggle: Allow Demo Accounts */}
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer hover:border-brand-400/60 transition">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-slate-900 dark:text-white">
                Allow Built-In Demo Accounts
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Allow signing into the Supermart demo store (<span className="font-mono">admin@naveedpos.com</span>). Turn off to lock demo access.
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.allowDemoAccounts !== false}
              onChange={(e) => handleChange('allowDemoAccounts', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 flex-shrink-0"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1.5">
              <Mail className="w-3.5 h-3.5 text-brand-500" />
              <span>Allowed Emails (comma or newline separated)</span>
            </label>
            <textarea
              rows={3}
              value={settings.allowedLoginEmails || ''}
              onChange={(e) => handleChange('allowedLoginEmails', e.target.value)}
              placeholder="e.g. owner@almadinamart.pk, cashier@almadinamart.pk"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Allowed Email Domains (comma separated)</span>
            </label>
            <textarea
              rows={3}
              value={settings.allowedLoginDomains || ''}
              onChange={(e) => handleChange('allowedLoginDomains', e.target.value)}
              placeholder="e.g. naveedpos.com, mycompany.pk"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>
      </div>

      {/* Grid: Payment Wallets & Receiving Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Mobile Wallets (JazzCash & EasyPaisa) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm min-w-0">
          <div className="flex items-center space-x-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Smartphone className="w-4 h-4 text-amber-500 dark:text-amber-400 flex-shrink-0" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Mobile Wallets (JazzCash &amp; EasyPaisa)
            </h3>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  JazzCash Account Title
                </label>
                <input
                  type="text"
                  value={settings.jazzCashTitle}
                  onChange={(e) => handleChange('jazzCashTitle', e.target.value)}
                  placeholder="e.g. Naveed Khan"
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  JazzCash Mobile / Account Number
                </label>
                <input
                  type="text"
                  value={settings.jazzCashNumber}
                  onChange={(e) => handleChange('jazzCashNumber', e.target.value)}
                  placeholder="e.g. 0300-1234567"
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                JazzCash IBAN / Raast ID (Optional)
              </label>
              <input
                type="text"
                value={settings.jazzCashIban}
                onChange={(e) => handleChange('jazzCashIban', e.target.value)}
                placeholder="Optional IBAN or Raast ID"
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  EasyPaisa Account Title
                </label>
                <input
                  type="text"
                  value={settings.easyPaisaTitle}
                  onChange={(e) => handleChange('easyPaisaTitle', e.target.value)}
                  placeholder="e.g. Naveed Khan"
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  EasyPaisa Mobile / Account Number
                </label>
                <input
                  type="text"
                  value={settings.easyPaisaNumber}
                  onChange={(e) => handleChange('easyPaisaNumber', e.target.value)}
                  placeholder="e.g. 0345-7654321"
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                EasyPaisa IBAN / Raast ID (Optional)
              </label>
              <input
                type="text"
                value={settings.easyPaisaIban}
                onChange={(e) => handleChange('easyPaisaIban', e.target.value)}
                placeholder="Optional IBAN or Raast ID"
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Bank Account IBFT & Support Contact */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm min-w-0">
          <div className="flex items-center space-x-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <Building className="w-4 h-4 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Bank Account Transfer (IBFT)
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Bank Name
              </label>
              <input
                type="text"
                value={settings.bankName}
                onChange={(e) => handleChange('bankName', e.target.value)}
                placeholder="e.g. Meezan Bank Limited"
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Account Title / Business Name
                </label>
                <input
                  type="text"
                  value={settings.bankAccountTitle}
                  onChange={(e) => handleChange('bankAccountTitle', e.target.value)}
                  placeholder="e.g. Naveed Khan"
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Account Number (A/C)
                </label>
                <input
                  type="text"
                  value={settings.bankAccountNumber}
                  onChange={(e) => handleChange('bankAccountNumber', e.target.value)}
                  placeholder="e.g. 02010108976543"
                  className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                IBAN Number
              </label>
              <input
                type="text"
                value={settings.bankIban}
                onChange={(e) => handleChange('bankIban', e.target.value)}
                placeholder="e.g. PK64MEZN0002010108976543"
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Merchant Support Helpline
              </label>
              <input
                type="text"
                value={settings.supportPhone}
                onChange={(e) => handleChange('supportPhone', e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-base sm:text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 min-h-[44px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Additional Payment Accounts Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <Wallet className="w-4 h-4 text-indigo-500 dark:text-indigo-400 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Additional Payment Accounts (NayaPay, SadaPay, Raast, Secondary Bank)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Optional extra receiving accounts displayed with one-click copy buttons in Store Billing.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddAccount}
            className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Payment Account</span>
          </button>
        </div>

        {(settings.additionalAccounts || []).length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 italic py-2">
            No additional accounts configured yet. Click &ldquo;Add Payment Account&rdquo; to add NayaPay, SadaPay, or another bank account.
          </p>
        ) : (
          <div className="space-y-4">
            {(settings.additionalAccounts || []).map((acc, idx) => (
              <div
                key={acc.id || idx}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Extra Account #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveExtraAccount(idx)}
                    className="inline-flex items-center space-x-1 text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Account / Wallet Name
                    </label>
                    <input
                      type="text"
                      value={acc.label}
                      onChange={(e) => handleExtraAccountChange(idx, 'label', e.target.value)}
                      placeholder="e.g. SadaPay / NayaPay / UBL"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Channel Type
                    </label>
                    <select
                      value={acc.channelType || 'OTHER'}
                      onChange={(e) => handleExtraAccountChange(idx, 'channelType', e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    >
                      {CHANNEL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Account Title
                    </label>
                    <input
                      type="text"
                      value={acc.title}
                      onChange={(e) => handleExtraAccountChange(idx, 'title', e.target.value)}
                      placeholder="e.g. Naveed Khan"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Account / Mobile Number
                    </label>
                    <input
                      type="text"
                      value={acc.accountNumber}
                      onChange={(e) => handleExtraAccountChange(idx, 'accountNumber', e.target.value)}
                      placeholder="e.g. 0300-XXXXXXX"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      IBAN (Optional)
                    </label>
                    <input
                      type="text"
                      value={acc.iban}
                      onChange={(e) => handleExtraAccountChange(idx, 'iban', e.target.value)}
                      placeholder="PK..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Note / Subtitle (Optional)
                    </label>
                    <input
                      type="text"
                      value={acc.note}
                      onChange={(e) => handleExtraAccountChange(idx, 'note', e.target.value)}
                      placeholder="e.g. Instant Raast / IBFT Transfer"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </form>
  );
};

export default PlatformSettings;
