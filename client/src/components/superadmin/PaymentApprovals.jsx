import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  Check,
  X,
  Eye,
  Copy,
  MessageSquare,
  Calendar,
  Search,
} from 'lucide-react';

const formatNumber = (val) => Number(val ?? 0).toLocaleString('en-PK');

const formatSafeDate = (date) => {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const PERIOD_OPTIONS = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

const STATUS_OPTIONS = ['pending', 'approved', 'rejected', 'all'];

const PaymentApprovals = ({
  payments = [],
  paymentStatusFilter = 'pending',
  setPaymentStatusFilter,
  paymentPeriodFilter = 'all',
  setPaymentPeriodFilter,
  onApprovePayment,
  onOpenRejectModal,
  onOpenLightbox,
}) => {
  const [copiedTid, setCopiedTid] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [processingId, setProcessingId] = useState('');

  const handleCopyTid = (tid) => {
    if (!tid) return;
    navigator.clipboard?.writeText(tid);
    setCopiedTid(tid);
    setTimeout(() => setCopiedTid(''), 2000);
  };

  const handleQuickApprove = async (paymentId) => {
    if (!onApprovePayment || processingId === paymentId) return;
    setProcessingId(paymentId);
    try {
      await onApprovePayment(paymentId);
    } finally {
      setProcessingId('');
    }
  };

  const statusCounts = useMemo(() => {
    const raw = Array.isArray(payments) ? payments : [];
    const counts = { pending: 0, approved: 0, rejected: 0, all: raw.length };
    raw.forEach((p) => {
      const st = String(p?.status || 'pending').toLowerCase();
      if (st === 'pending') counts.pending++;
      else if (st === 'approved') counts.approved++;
      else if (st === 'rejected') counts.rejected++;
    });
    return counts;
  }, [payments]);

  // Client-side instant filter (zero network lag, zero blocking spinners)
  const visiblePayments = useMemo(() => {
    const raw = Array.isArray(payments) ? payments : [];
    const statusTarget = String(paymentStatusFilter || 'all').toLowerCase();
    const periodTarget = String(paymentPeriodFilter || 'all').toLowerCase();
    const q = searchQuery.trim().toLowerCase();

    let start = null;
    if (periodTarget !== 'all') {
      const now = new Date();
      start = new Date(now);
      if (periodTarget === 'today') {
        start.setHours(0, 0, 0, 0);
      } else if (periodTarget === 'weekly') {
        const day = now.getDay();
        start.setDate(now.getDate() + (day === 0 ? -6 : 1) - day);
        start.setHours(0, 0, 0, 0);
      } else if (periodTarget === 'monthly') {
        start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      } else if (periodTarget === 'yearly') {
        start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      }
    }

    return raw.filter((p) => {
      if (!p) return false;
      if (statusTarget !== 'all' && String(p.status || '').toLowerCase() !== statusTarget) {
        return false;
      }
      if (start) {
        const d = new Date(p.createdAt || p.reviewedAt || 0);
        if (isNaN(d.getTime()) || d < start) return false;
      }
      if (q) {
        const haystack = [
          p.tenantName,
          p.storeName,
          p.ownerEmail,
          p.tenantPhone,
          p.transactionId,
          p.transactionReference,
          p.referenceNumber,
          p.tid,
          p.paymentMethod,
          p.plan,
          p.requestedPlan,
          p.planTier,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [payments, paymentStatusFilter, paymentPeriodFilter, searchQuery]);

  const emptyHeading =
    paymentStatusFilter === 'pending'
      ? 'No pending payment slips'
      : paymentStatusFilter === 'approved'
      ? 'No approved payment slips'
      : paymentStatusFilter === 'rejected'
      ? 'No rejected payment slips'
      : 'No payments found';

  const emptySubtext =
    'Real JazzCash, EasyPaisa, Nayapay, SadaPay, and Bank Transfer slips submitted by stores will appear here automatically.';

  return (
    <div className="space-y-4 sm:space-y-6 overflow-x-hidden min-w-0">
      {/* Header & Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm dark:shadow-md space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <CreditCard className="w-5 h-5 text-brand-600 dark:text-brand-400 flex-shrink-0" />
                <span>Pakistani Offline Payment Verification Queue</span>
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-brand-500/15 text-brand-700 dark:text-brand-300 border border-brand-500/30">
                Manual Clearing
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Review JazzCash, EasyPaisa, Nayapay, SadaPay, or Bank Transfer slips uploaded by shop owners.
            </p>
          </div>

          {/* Status Filter Pills with Live Counts */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700/60 self-start lg:self-auto">
            {STATUS_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setPaymentStatusFilter?.(st)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg capitalize transition flex items-center gap-1.5 ${
                  paymentStatusFilter === st
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{st}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
                    paymentStatusFilter === st
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {statusCounts[st] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Fast Search + Timeframe Filter Bar */}
        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search store, TID, method, plan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-14 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                {visiblePayments.length}
              </span>
            </div>
          </div>

          {setPaymentPeriodFilter && (
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                <span className="hidden md:inline">Period:</span>
              </div>
              <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800/90 p-1 rounded-xl border border-slate-200 dark:border-slate-700/60">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentPeriodFilter(opt.id)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition ${
                      paymentPeriodFilter === opt.id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Receipts View: Mobile Touch Cards (< md) + Desktop Table (md:) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm dark:shadow-md overflow-hidden">
        {/* Mobile View: High-Touch Slip Review Cards */}
        <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800/80">
          {visiblePayments.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400 px-4">
              <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
              <p className="font-semibold text-sm text-slate-700 dark:text-slate-300">{emptyHeading}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">{emptySubtext}</p>
            </div>
          ) : (
            visiblePayments.map((p) => {
              const tid = p.transactionId || p.transactionReference || p.referenceNumber || p.tid || '';
              const proofImg = p.receiptImageUrl || p.receiptUrl || p.receiptImage || p.proofUrl || p.screenshot || '';
              const statusLower = String(p.status || 'pending').toLowerCase();

              return (
                <div key={p._id} className="p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
                  {/* Store Name, Plan, & Amount */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-black text-slate-900 dark:text-white text-sm truncate">
                        {p.tenantName || p.storeName || 'Retail Store'}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {p.tenantPhone || 'No Phone'}
                        </span>
                        {p.whatsappUrl && (
                          <a
                            href={p.whatsappUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-600 dark:text-emerald-400 hover:underline text-[10px] font-bold inline-flex items-center space-x-1"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                        Rs. {formatNumber(p.amount)}
                      </span>
                      <span
                        className={`block text-[10px] font-black uppercase mt-0.5 ${
                          statusLower === 'approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : statusLower === 'rejected'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        ● {statusLower}
                      </span>
                    </div>
                  </div>

                  {/* Method, TID & Screenshot Thumbnail */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 dark:text-slate-200 uppercase">
                        {p.paymentMethod || 'Manual IBFT'}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono mt-0.5 flex items-center space-x-1.5">
                        <span className="truncate">TID: {tid || 'N/A'}</span>
                        {tid && (
                          <button
                            type="button"
                            onClick={() => handleCopyTid(tid)}
                            className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 flex-shrink-0"
                            title="Copy TID"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {copiedTid === tid && tid && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">Copied!</span>
                      )}
                      {p.createdAt && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                          Submitted: {formatSafeDate(p.createdAt)}
                        </div>
                      )}
                    </div>

                    {/* Thumbnail */}
                    {proofImg ? (
                      <button
                        type="button"
                        onClick={() => onOpenLightbox?.(proofImg)}
                        className="w-14 h-14 rounded-lg bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 overflow-hidden relative flex-shrink-0 group"
                      >
                        <img
                          src={proofImg}
                          alt="Slip proof"
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition text-white">
                          <Eye className="w-4 h-4" />
                        </div>
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 italic flex-shrink-0">
                        No image
                      </span>
                    )}
                  </div>

                  {/* Rejection / Approval History Info */}
                  {statusLower === 'rejected' && p.rejectionReason && (
                    <div className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-xl px-3 py-2">
                      Reason: {p.rejectionReason}
                    </div>
                  )}

                  {/* Big Touch Action Buttons for Mobile */}
                  {statusLower === 'pending' && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleQuickApprove(p._id)}
                        disabled={processingId === p._id}
                        className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-xl text-xs font-black shadow-sm transition flex items-center justify-center space-x-1.5 min-tap active:scale-[0.98]"
                      >
                        <Check className="w-4 h-4" />
                        <span>{processingId === p._id ? 'Approving...' : 'Approve (+30d)'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenRejectModal?.(p)}
                        className="py-2.5 px-3 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/80 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 min-tap active:scale-[0.98]"
                      >
                        <X className="w-4 h-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop View: Full Table (md:block) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Store &amp; Contact</th>
                <th className="py-3.5 px-4">Plan &amp; Cycle</th>
                <th className="py-3.5 px-4">Amount (PKR)</th>
                <th className="py-3.5 px-4">Payment Method</th>
                <th className="py-3.5 px-4">TID / Reference #</th>
                <th className="py-3.5 px-4 text-center">Receipt Screenshot</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Review Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-xs">
              {visiblePayments.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-14 text-center text-slate-500 dark:text-slate-400 px-6">
                    <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                    <p className="font-semibold text-sm text-slate-700 dark:text-slate-300">{emptyHeading}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                      {emptySubtext}
                    </p>
                  </td>
                </tr>
              ) : (
                visiblePayments.map((p) => {
                  const tid = p.transactionId || p.transactionReference || p.referenceNumber || p.tid || '';
                  const proofImg = p.receiptImageUrl || p.receiptUrl || p.receiptImage || p.proofUrl || p.screenshot || '';
                  const statusLower = String(p.status || 'pending').toLowerCase();

                  return (
                    <tr key={p._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition">
                      {/* Store Name & Contact */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {p.tenantName || p.storeName || 'Retail Store'}
                        </div>
                        <div className="flex items-center space-x-2 mt-0.5">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            {p.tenantPhone || 'No Phone'}
                          </span>
                          {p.whatsappUrl && (
                            <a
                              href={p.whatsappUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 hover:underline text-[10px] font-bold"
                              title="Chat on WhatsApp with Merchant"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Plan Tier & Billing Cycle */}
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {p.plan || p.planName || 'Standard'}
                        </span>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 capitalize">
                          {p.billingCycle === 'yearly' ? 'Annual (365 Days)' : 'Monthly (30 Days)'}
                        </div>
                      </td>

                      {/* Amount in PKR */}
                      <td className="py-3.5 px-4">
                        <div className="text-sm font-black text-brand-600 dark:text-brand-400">
                          Rs. {formatNumber(p.amount)}
                        </div>
                        {p.createdAt && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatSafeDate(p.createdAt)}
                          </div>
                        )}
                      </td>

                      {/* Payment Method Badge */}
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {p.paymentMethod || 'BANK_IBFT'}
                        </span>
                      </td>

                      {/* TID / Reference Number */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                            {tid || 'N/A'}
                          </span>
                          {tid && (
                            <button
                              type="button"
                              onClick={() => handleCopyTid(tid)}
                              className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
                              title="Copy Transaction Reference ID"
                            >
                              {copiedTid === tid ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Screenshot Preview */}
                      <td className="py-3.5 px-4 text-center">
                        {proofImg ? (
                          <button
                            type="button"
                            onClick={() => onOpenLightbox?.(proofImg)}
                            className="inline-flex items-center space-x-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition border border-slate-200 dark:border-slate-700"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                            <span>View Proof</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">No Image</span>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                            statusLower === 'approved'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : statusLower === 'rejected'
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          {statusLower}
                        </span>
                      </td>

                      {/* Review Actions */}
                      <td className="py-3.5 px-4 text-right">
                        {statusLower === 'pending' ? (
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              type="button"
                              onClick={() => handleQuickApprove(p._id)}
                              disabled={processingId === p._id}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow-xs transition flex items-center space-x-1"
                              title="Approve Payment & Shift Expiry +30 Days"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{processingId === p._id ? 'Approving...' : 'Approve'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenRejectModal?.(p)}
                              className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg text-xs font-bold transition"
                              title="Reject Payment Proof with Reason Note"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <div className="text-right">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                              {statusLower === 'approved' ? 'Verified' : 'Rejected'}
                            </span>
                            {p.reviewedAt && (
                              <div className="text-[10px] text-slate-400 dark:text-slate-500">
                                {formatSafeDate(p.reviewedAt)}
                              </div>
                            )}
                            {statusLower === 'rejected' && p.rejectionReason && (
                              <div
                                className="text-[10px] text-rose-600 dark:text-rose-400 max-w-[180px] ml-auto truncate"
                                title={p.rejectionReason}
                              >
                                {p.rejectionReason}
                              </div>
                            )}
                          </div>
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
    </div>
  );
};

export default PaymentApprovals;
