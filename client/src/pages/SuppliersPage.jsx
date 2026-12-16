import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supplierService, purchaseService, productService } from '../services/api';
import { formatCurrency } from '../utils/currency';
import StatCard from '../components/common/StatCard';
import Modal from '../components/common/Modal';
import {
  BookOpen,
  Building2,
  Phone,
  PlusCircle,
  Search,
  FileText,
  ArrowUpRight,
  ArrowDownLeft,
  AlertCircle,
  Package,
  Printer,
  Trash2,
  MessageSquare,
  ArrowLeft,
  Users,
  Wallet,
  TrendingDown,
  Plus,
  X,
  Clock,
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
} from 'lucide-react';

const PAYMENT_METHOD_OPTIONS = [
  { id: 'Cash', label: 'Cash (نقد)', icon: Banknote },
  { id: 'Debit / Card', label: 'Debit / Card', icon: CreditCard },
  { id: 'Bank / Online', label: 'Bank / Online', icon: Landmark },
  { id: 'JazzCash / EasyPaisa', label: 'JazzCash / EasyPaisa', icon: Smartphone },
];

const SuppliersPage = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'cleared'
  const [activeMainTab, setActiveMainTab] = useState('accounts'); // 'accounts' | 'payments' | 'bills' | 'feed'

  // Active Supplier Khata view (null = directory; id = inside supplier's Khata ledger)
  const [activeSupplierId, setActiveSupplierId] = useState(null);

  // Modals
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [receiptModalTx, setReceiptModalTx] = useState(null);

  // New Supplier form
  const [newSupplier, setNewSupplier] = useState({
    name: '',
    companyName: '',
    phone: '',
    email: '',
    address: '',
    balancePayable: '',
  });
  const [supplierError, setSupplierError] = useState('');
  const [supplierSubmitting, setSupplierSubmitting] = useState(false);

  // Add Wholesale Bill form
  const [billForm, setBillForm] = useState({
    supplierId: '',
    invoiceNumber: '',
    invoiceDate: new Date().toISOString().slice(0, 10),
    totalAmount: '',
    paidAmount: '',
    paymentMethod: 'Cash',
    notes: '',
    linkStockItems: false,
    items: [{ productId: '', title: '', sku: '', quantity: 1, unitCost: 0, subtotal: 0 }],
  });
  const [billError, setBillError] = useState('');
  const [billSubmitting, setBillSubmitting] = useState(false);

  // Record Payment (Cash Out / Settlement) form
  const [payTargetSupplierId, setPayTargetSupplierId] = useState('');
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentMethod: 'Cash',
    reference: '',
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [payError, setPayError] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  const fetchData = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const [supRes, purRes, prodRes] = await Promise.all([
        supplierService.getSuppliers(),
        purchaseService.getPurchases(),
        productService.getProducts({ limit: 150 }),
      ]);

      if (supRes.data?.success) {
        setSuppliers(Array.isArray(supRes.data.suppliers) ? supRes.data.suppliers : []);
      }
      if (purRes.data?.success) {
        setPurchases(Array.isArray(purRes.data.purchases) ? purRes.data.purchases : []);
      }
      if (prodRes.data?.products) {
        setAllProducts(Array.isArray(prodRes.data.products) ? prodRes.data.products : []);
      }
    } catch (err) {
      console.error('Failed to load Suppliers Khata data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);

  // Live derived metrics + unified ledger entries (Customer Khata parity)
  const {
    totalPayable,
    totalPaidAll,
    paidThisMonth,
    pendingSuppliersCount,
    totalPurchasesVolume,
    allLedgerEntries,
    allPaymentEntries,
    allBillEntries,
  } = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    let payable = 0;
    let paidSum = 0;
    let monthPaid = 0;
    let pendingCount = 0;
    let purchasesSum = 0;
    const entries = [];

    suppliers.forEach((s) => {
      if (!s) return;
      const bal = Math.max(0, Number(s.balancePayable ?? s.balanceDue ?? 0));
      payable += bal;
      paidSum += Number(s.totalPaid || 0);
      purchasesSum += Number(s.totalPurchases || 0);
      if (bal > 0) pendingCount++;

      const txs = Array.isArray(s.transactions) ? s.transactions : [];
      txs.forEach((tx) => {
        if (!tx) return;
        const dt = tx.date ? new Date(tx.date) : null;
        if (dt && !isNaN(dt.getTime()) && dt >= monthStart) {
          if (tx.type === 'PAYMENT_MADE') {
            monthPaid += Number(tx.amount || 0);
          } else if (tx.type === 'BILL_ADDED' && Number(tx.paidAmount || 0) > 0) {
            monthPaid += Number(tx.paidAmount || 0);
          }
        }
        entries.push({
          ...tx,
          supplierId: s._id,
          supplierName: s.name || 'Supplier',
          supplierCompany: s.companyName || '',
          supplierPhone: s.phone || '',
          currentSupplierPayable: bal,
        });
      });
    });

    entries.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    const paymentEntries = entries.filter((e) => e.type === 'PAYMENT_MADE');
    const billEntries = entries.filter((e) => e.type === 'BILL_ADDED' || e.type === 'OPENING_BALANCE');

    return {
      totalPayable: payable,
      totalPaidAll: paidSum,
      paidThisMonth: monthPaid,
      pendingSuppliersCount: pendingCount,
      totalPurchasesVolume: purchasesSum,
      allLedgerEntries: entries,
      allPaymentEntries: paymentEntries,
      allBillEntries: billEntries,
    };
  }, [suppliers]);

  const activeSupplier = useMemo(
    () => suppliers.find((s) => s._id === activeSupplierId) || null,
    [suppliers, activeSupplierId]
  );

  const payTargetSupplier = useMemo(
    () => suppliers.find((s) => s._id === payTargetSupplierId) || null,
    [suppliers, payTargetSupplierId]
  );

  const filteredSuppliers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return suppliers.filter((s) => {
      const bal = Number(s.balancePayable ?? s.balanceDue ?? 0);
      if (statusFilter === 'pending' && bal <= 0) return false;
      if (statusFilter === 'cleared' && bal > 0) return false;
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.companyName || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
      );
    });
  }, [suppliers, searchTerm, statusFilter]);

  const upsertSupplierInState = (updatedSupplier) => {
    if (!updatedSupplier?._id) return;
    setSuppliers((prev) => {
      const exists = prev.some((s) => s._id === updatedSupplier._id);
      return exists
        ? prev.map((s) => (s._id === updatedSupplier._id ? updatedSupplier : s))
        : [updatedSupplier, ...prev];
    });
  };

  // Create Supplier
  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    setSupplierError('');
    if (!newSupplier.name.trim()) {
      setSupplierError('Supplier name is required.');
      return;
    }
    if (!newSupplier.phone.trim()) {
      setSupplierError('Phone / WhatsApp number is required.');
      return;
    }

    try {
      setSupplierSubmitting(true);
      const res = await supplierService.createSupplier({
        ...newSupplier,
        balancePayable: Number(newSupplier.balancePayable || 0),
      });
      if (res.data?.success && res.data?.supplier) {
        upsertSupplierInState(res.data.supplier);
        setIsSupplierModalOpen(false);
        setNewSupplier({ name: '', companyName: '', phone: '', email: '', address: '', balancePayable: '' });
      }
    } catch (err) {
      setSupplierError(err.response?.data?.message || 'Failed to create supplier Khata.');
    } finally {
      setSupplierSubmitting(false);
    }
  };

  // Delete Supplier
  const handleDeleteSupplier = async (supplier, e) => {
    if (e) e.stopPropagation();
    if (!supplier?._id) return;
    if (!window.confirm(`Delete "${supplier.name}" from Suppliers Khata?`)) return;
    try {
      await supplierService.deleteSupplier(supplier._id);
      setSuppliers((prev) => prev.filter((s) => s._id !== supplier._id));
      if (activeSupplierId === supplier._id) setActiveSupplierId(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete supplier.');
    }
  };

  // Open Add Wholesale Bill Modal
  const openBillModal = (supplier = null) => {
    const targetId = supplier?._id || activeSupplierId || suppliers[0]?._id || '';
    setBillForm({
      supplierId: targetId,
      invoiceNumber: `INV-${Date.now().toString().slice(-5)}`,
      invoiceDate: new Date().toISOString().slice(0, 10),
      totalAmount: '',
      paidAmount: '',
      paymentMethod: 'Cash',
      notes: '',
      linkStockItems: false,
      items: [{ productId: '', title: '', sku: '', quantity: 1, unitCost: 0, subtotal: 0 }],
    });
    setBillError('');
    setIsBillModalOpen(true);
  };

  const handleBillItemProduct = (idx, prodId) => {
    const prod = allProducts.find((p) => p._id === prodId);
    setBillForm((prev) => {
      const next = [...prev.items];
      if (prod) {
        const qty = Number(next[idx].quantity || 1);
        const cost = Number(prod.costPrice || prod.price || 0);
        next[idx] = {
          productId: prod._id,
          title: prod.title,
          sku: prod.sku || '',
          quantity: qty,
          unitCost: cost,
          subtotal: Math.round(qty * cost * 100) / 100,
        };
      }
      const sum = next.reduce((acc, it) => acc + Number(it.subtotal || 0), 0);
      return { ...prev, items: next, totalAmount: sum > 0 ? String(sum) : prev.totalAmount };
    });
  };

  const handleBillItemField = (idx, field, val) => {
    setBillForm((prev) => {
      const next = [...prev.items];
      const item = { ...next[idx], [field]: val };
      const qty = Number(field === 'quantity' ? val : item.quantity) || 0;
      const cost = Number(field === 'unitCost' ? val : item.unitCost) || 0;
      item.subtotal = Math.round(qty * cost * 100) / 100;
      next[idx] = item;
      const sum = next.reduce((acc, it) => acc + Number(it.subtotal || 0), 0);
      return {
        ...prev,
        items: next,
        totalAmount: prev.linkStockItems && sum > 0 ? String(sum) : prev.totalAmount,
      };
    });
  };

  const handleAddBillSubmit = async (e) => {
    e.preventDefault();
    setBillError('');
    if (!billForm.supplierId) {
      setBillError('Please select a supplier.');
      return;
    }
    const totalAmt = Number(billForm.totalAmount || 0);
    if (!totalAmt || totalAmt <= 0) {
      setBillError('Please enter a valid wholesale bill amount.');
      return;
    }
    const paidAmt = Math.min(totalAmt, Math.max(0, Number(billForm.paidAmount || 0)));

    try {
      setBillSubmitting(true);
      const payload = {
        invoiceNumber: billForm.invoiceNumber.trim() || `BILL-${Date.now().toString().slice(-5)}`,
        invoiceDate: billForm.invoiceDate,
        totalAmount: totalAmt,
        paidAmount: paidAmt,
        paymentMethod: billForm.paymentMethod,
        notes: billForm.notes.trim(),
        items: billForm.linkStockItems
          ? billForm.items.filter((it) => it.productId && Number(it.quantity) > 0)
          : [],
      };
      const res = await supplierService.addBill(billForm.supplierId, payload);
      if (res.data?.success) {
        if (res.data.supplier) upsertSupplierInState(res.data.supplier);
        if (res.data.purchase) {
          setPurchases((prev) => [res.data.purchase, ...prev]);
        }
        if (billForm.linkStockItems) {
          window.dispatchEvent(new CustomEvent('inventory-updated'));
        }
        setIsBillModalOpen(false);
        fetchData(false);
      }
    } catch (err) {
      setBillError(err.response?.data?.message || 'Failed to add wholesale bill.');
    } finally {
      setBillSubmitting(false);
    }
  };

  // Open Payment (Cash Out / Settlement) Modal
  const openPayModal = (supplier = null, e = null) => {
    if (e) e.stopPropagation();
    const target =
      supplier ||
      activeSupplier ||
      suppliers.find((s) => Number(s.balancePayable ?? s.balanceDue ?? 0) > 0) ||
      suppliers[0] ||
      null;
    const due = target ? Number(target.balancePayable ?? target.balanceDue ?? 0) : 0;
    setPayTargetSupplierId(target?._id || '');
    setPayForm({
      amount: due > 0 ? String(due) : '',
      paymentMethod: 'Cash',
      reference: '',
      date: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setPayError('');
    setIsPayModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setPayError('');
    if (!payTargetSupplierId) {
      setPayError('Please select a supplier.');
      return;
    }
    const amt = Number(payForm.amount || 0);
    if (!amt || amt <= 0) {
      setPayError('Please enter a valid payment amount.');
      return;
    }

    try {
      setPaySubmitting(true);
      const res = await supplierService.paySupplier(payTargetSupplierId, {
        amount: amt,
        paymentMethod: payForm.paymentMethod,
        reference: payForm.reference.trim(),
        date: payForm.date,
        notes: payForm.notes.trim(),
      });
      if (res.data?.success) {
        if (res.data.supplier) upsertSupplierInState(res.data.supplier);
        setIsPayModalOpen(false);
        setPayTargetSupplierId('');
        fetchData(false);
      }
    } catch (err) {
      setPayError(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setPaySubmitting(false);
    }
  };

  const formatWhatsAppLink = (phone, text) => {
    const digits = String(phone || '').replace(/[^0-9]/g, '');
    if (!digits) return '';
    const intl = digits.startsWith('0') ? `92${digits.slice(1)}` : digits.startsWith('92') ? digits : `92${digits}`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  };

  const formatDate = (d) => {
    if (!d) return '—';
    const parsed = new Date(d);
    if (isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // =========================================================================
  // MODALS RENDERER
  // =========================================================================
  function renderModals() {
    const billTotalNum = Number(billForm.totalAmount || 0);
    const billPaidNum = Math.min(billTotalNum, Math.max(0, Number(billForm.paidAmount || 0)));
    const billRemainingDue = Math.max(0, Math.round((billTotalNum - billPaidNum) * 100) / 100);
    const currentPayDue = Number(payTargetSupplier?.balancePayable ?? payTargetSupplier?.balanceDue ?? 0);

    return (
      <>
        {/* 1. New Supplier Modal */}
        <Modal
          isOpen={isSupplierModalOpen}
          onClose={() => setIsSupplierModalOpen(false)}
          title="New Supplier Khata (نیا سپلائر کھاتہ)"
        >
          <form onSubmit={handleCreateSupplier} className="space-y-3 text-xs">
            {supplierError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{supplierError}</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Supplier Name *
                </label>
                <input
                  type="text"
                  required
                  value={newSupplier.name}
                  onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
                  placeholder="e.g. Haji Tariq"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm sm:text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Company / Distributor
                </label>
                <input
                  type="text"
                  value={newSupplier.companyName}
                  onChange={(e) => setNewSupplier({ ...newSupplier, companyName: e.target.value })}
                  placeholder="e.g. Nestle / Dalda Agency"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm sm:text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Phone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={newSupplier.phone}
                  onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })}
                  placeholder="0300-1234567"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm sm:text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Opening Payable Balance (PKR)
                </label>
                <input
                  type="number"
                  min="0"
                  value={newSupplier.balancePayable}
                  onChange={(e) => setNewSupplier({ ...newSupplier, balancePayable: e.target.value })}
                  placeholder="0"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm sm:text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Address / Mandi Location
              </label>
              <input
                type="text"
                value={newSupplier.address}
                onChange={(e) => setNewSupplier({ ...newSupplier, address: e.target.value })}
                placeholder="e.g. Akbari Mandi, Lahore"
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm sm:text-xs"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsSupplierModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={supplierSubmitting}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold disabled:opacity-60"
              >
                {supplierSubmitting ? 'Saving...' : 'Create Supplier Khata'}
              </button>
            </div>
          </form>
        </Modal>

        {/* 2. Add Wholesale Bill Modal */}
        <Modal
          isOpen={isBillModalOpen}
          onClose={() => setIsBillModalOpen(false)}
          title="Add Wholesale Bill (ہول سیل بل درج کریں)"
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleAddBillSubmit} className="space-y-3.5 text-xs">
            {billError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{billError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Supplier *</label>
                <select
                  required
                  value={billForm.supplierId}
                  onChange={(e) => setBillForm({ ...billForm, supplierId: e.target.value })}
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm sm:text-xs"
                >
                  <option value="">Select Supplier...</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} {s.companyName ? `(${s.companyName})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Bill / Invoice #
                </label>
                <input
                  type="text"
                  value={billForm.invoiceNumber}
                  onChange={(e) => setBillForm({ ...billForm, invoiceNumber: e.target.value })}
                  placeholder="INV-1024"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm sm:text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Bill Date</label>
                <input
                  type="date"
                  value={billForm.invoiceDate}
                  onChange={(e) => setBillForm({ ...billForm, invoiceDate: e.target.value })}
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm sm:text-xs"
                />
              </div>
            </div>

            {/* Optional Stock Linking */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-2">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                  <span>Link Store Products to Auto-Increment Stock (Optional)</span>
                </span>
                <input
                  type="checkbox"
                  checked={billForm.linkStockItems}
                  onChange={(e) => setBillForm({ ...billForm, linkStockItems: e.target.checked })}
                  className="w-4 h-4 accent-indigo-600 flex-shrink-0"
                />
              </label>

              {billForm.linkStockItems && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  {billForm.items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 rounded-xl bg-white dark:bg-slate-900/70 sm:bg-transparent sm:p-0">
                      <select
                        value={it.productId}
                        onChange={(e) => handleBillItemProduct(idx, e.target.value)}
                        className="sm:col-span-5 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      >
                        <option value="">Select Product...</option>
                        {allProducts.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-2 sm:col-span-5 gap-2">
                        <input
                          type="number"
                          min="1"
                          value={it.quantity}
                          onChange={(e) => handleBillItemField(idx, 'quantity', e.target.value)}
                          placeholder="Qty"
                          className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                        <input
                          type="number"
                          min="0"
                          value={it.unitCost}
                          onChange={(e) => handleBillItemField(idx, 'unitCost', e.target.value)}
                          placeholder="Cost"
                          className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-1 font-bold text-slate-700 dark:text-slate-300">
                        <span>{formatCurrency(it.subtotal)}</span>
                        {billForm.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setBillForm((prev) => ({
                                ...prev,
                                items: prev.items.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-red-500 p-1"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setBillForm((prev) => ({
                        ...prev,
                        items: [...prev.items, { productId: '', title: '', sku: '', quantity: 1, unitCost: 0, subtotal: 0 }],
                      }))
                    }
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 py-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Another Item
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Total Bill Amount (PKR) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={billForm.totalAmount}
                  onChange={(e) => setBillForm({ ...billForm, totalAmount: e.target.value })}
                  placeholder="e.g. 45000"
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-black text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Upfront Paid Now (PKR)
                </label>
                <input
                  type="number"
                  min="0"
                  value={billForm.paidAmount}
                  onChange={(e) => setBillForm({ ...billForm, paidAmount: e.target.value })}
                  placeholder="0 (full credit)"
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-base sm:text-sm"
                />
              </div>
            </div>

            {/* Store-aligned Payment Method Selector */}
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Upfront Payment Method (ادائیگی کا طریقہ)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PAYMENT_METHOD_OPTIONS.map((pm) => {
                  const Icon = pm.icon;
                  const active = billForm.paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setBillForm({ ...billForm, paymentMethod: pm.id })}
                      className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition min-h-[52px] ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-center leading-tight">{pm.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {billTotalNum > 0 && (
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 text-center">
                <div>
                  <div className="text-[10px] text-slate-500">Bill Total</div>
                  <div className="font-black text-slate-900 dark:text-white">{formatCurrency(billTotalNum)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-emerald-600">Paid Now</div>
                  <div className="font-black text-emerald-600">{formatCurrency(billPaidNum)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-rose-600">Added to Khata</div>
                  <div className="font-black text-rose-600">{formatCurrency(billRemainingDue)}</div>
                </div>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Items / Bill Notes</label>
              <input
                type="text"
                value={billForm.notes}
                onChange={(e) => setBillForm({ ...billForm, notes: e.target.value })}
                placeholder="e.g. 20 cartons Dalda Oil + 15 packs Tapal Tea"
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm sm:text-xs"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBillModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={billSubmitting}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-60"
              >
                {billSubmitting ? 'Saving...' : 'Save Wholesale Bill'}
              </button>
            </div>
          </form>
        </Modal>

        {/* 3. Record Payment (Cash Out / Settlement) Modal */}
        <Modal
          isOpen={isPayModalOpen}
          onClose={() => setIsPayModalOpen(false)}
          title="Record Supplier Payment (ادائیگی)"
        >
          <form onSubmit={handleRecordPayment} className="space-y-3.5 text-xs">
            {payError && (
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{payError}</span>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Supplier *</label>
              <select
                required
                value={payTargetSupplierId}
                onChange={(e) => {
                  const id = e.target.value;
                  setPayTargetSupplierId(id);
                  const found = suppliers.find((s) => s._id === id);
                  const due = found ? Number(found.balancePayable ?? found.balanceDue ?? 0) : 0;
                  setPayForm((prev) => ({ ...prev, amount: due > 0 ? String(due) : '' }));
                }}
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-sm sm:text-xs"
              >
                <option value="">Select Supplier...</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} — Payable: {formatCurrency(s.balancePayable ?? s.balanceDue ?? 0)}
                  </option>
                ))}
              </select>
            </div>

            {payTargetSupplier && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between gap-2">
                <span className="font-bold text-rose-800 dark:text-rose-300">Remaining Payable:</span>
                <span className="text-base font-black text-rose-700 dark:text-rose-300">
                  {formatCurrency(currentPayDue)}
                </span>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Payment Amount (PKR) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                placeholder="Enter amount paid"
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-black text-base"
              />
              {currentPayDue > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setPayForm({ ...payForm, amount: String(currentPayDue) })}
                    className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 text-[11px] font-bold"
                  >
                    Full Payable
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPayForm({
                        ...payForm,
                        amount: String(Math.round(currentPayDue / 2)),
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[11px] font-bold"
                  >
                    50% Half
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Payment Method (ادائیگی کا طریقہ)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PAYMENT_METHOD_OPTIONS.map((pm) => {
                  const Icon = pm.icon;
                  const active = payForm.paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPayForm({ ...payForm, paymentMethod: pm.id })}
                      className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition min-h-[52px] ${
                        active
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-center leading-tight">{pm.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Payment Date</label>
                <input
                  type="date"
                  value={payForm.date}
                  onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm sm:text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Reference / TID (Optional)
                </label>
                <input
                  type="text"
                  value={payForm.reference}
                  onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                  placeholder="e.g. TID-984312"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm sm:text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Note</label>
              <input
                type="text"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                placeholder="e.g. Paid via Meezan Bank / Counter Cash"
                className="w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm sm:text-xs"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPayModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={paySubmitting}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-60"
              >
                {paySubmitting ? 'Recording...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        </Modal>

        {/* 4. Printable / WhatsApp Khata Receipt Modal */}
        <Modal
          isOpen={!!receiptModalTx}
          onClose={() => setReceiptModalTx(null)}
          title="Suppliers Khata Voucher / Receipt"
        >
          {receiptModalTx && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 font-mono">
                <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-600 pb-2">
                  <div className="font-black text-sm text-slate-900 dark:text-white">
                    {receiptModalTx.supplier?.name}
                  </div>
                  {receiptModalTx.supplier?.companyName && (
                    <div className="text-[11px] text-slate-500">{receiptModalTx.supplier.companyName}</div>
                  )}
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {formatDate(receiptModalTx.tx?.date)} • {receiptModalTx.tx?.invoiceNumber || 'ENTRY'}
                  </div>
                </div>
                <div className="flex justify-between">
                  <span>Type:</span>
                  <span className="font-bold">
                    {receiptModalTx.tx?.type === 'PAYMENT_MADE' ? 'Payment Sent' : 'Wholesale Bill'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Method:</span>
                  <span className="font-bold">{receiptModalTx.tx?.paymentMethod || 'Cash'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Amount:</span>
                  <span className="font-black text-sm">{formatCurrency(receiptModalTx.tx?.amount)}</span>
                </div>
                {Number(receiptModalTx.tx?.paidAmount || 0) > 0 && receiptModalTx.tx?.type === 'BILL_ADDED' && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Upfront Paid:</span>
                    <span className="font-bold">{formatCurrency(receiptModalTx.tx?.paidAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-dashed border-slate-300 dark:border-slate-600 pt-2">
                  <span>Remaining Payable:</span>
                  <span className="font-black text-rose-600 dark:text-rose-400">
                    {formatCurrency(receiptModalTx.tx?.balanceAfter)}
                  </span>
                </div>
                {receiptModalTx.tx?.notes && (
                  <div className="text-[11px] text-slate-500 pt-1">Note: {receiptModalTx.tx.notes}</div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-2">
                {receiptModalTx.supplier?.phone && (
                  <a
                    href={formatWhatsAppLink(
                      receiptModalTx.supplier.phone,
                      `Suppliers Khata Receipt (${receiptModalTx.supplier.name})\nRef: ${receiptModalTx.tx?.invoiceNumber || ''}\nDate: ${formatDate(receiptModalTx.tx?.date)}\nType: ${receiptModalTx.tx?.type === 'PAYMENT_MADE' ? 'Payment Sent' : 'Wholesale Bill'}\nAmount: ${formatCurrency(receiptModalTx.tx?.amount)}\nRemaining Payable: ${formatCurrency(receiptModalTx.tx?.balanceAfter)}`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Share on WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </div>
          )}
        </Modal>
      </>
    );
  }

  // =========================================================================
  // RENDER: SINGLE SUPPLIER KHATA LEDGER VIEW
  // =========================================================================
  if (activeSupplier) {
    const supBal = Math.max(0, Number(activeSupplier.balancePayable ?? activeSupplier.balanceDue ?? 0));
    const supTotalBills = Number(activeSupplier.totalPurchases || 0);
    const supTotalPaid = Number(activeSupplier.totalPaid || 0);
    const ledgerTxs = Array.isArray(activeSupplier.transactions) ? activeSupplier.transactions : [];

    return (
      <div className="flex-1 p-3 sm:p-6 overflow-y-auto overflow-x-hidden bg-slate-50 dark:bg-slate-950 space-y-5 max-w-full">
        {/* Top Back & Supplier Header */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveSupplierId(null)}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition flex-shrink-0"
                title="Back to All Suppliers"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
                    {activeSupplier.name}
                  </h1>
                  {activeSupplier.companyName && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                      {activeSupplier.companyName}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="w-3.5 h-3.5 text-teal-500" />
                    {activeSupplier.phone}
                  </span>
                  {activeSupplier.address && <span className="truncate">• {activeSupplier.address}</span>}
                  {activeSupplier.phone && (
                    <a
                      href={formatWhatsAppLink(
                        activeSupplier.phone,
                        `Assalam-o-Alaikum ${activeSupplier.name}, NaveedPOS Suppliers Khata Statement:\nTotal Wholesale Bills: ${formatCurrency(supTotalBills)}\nTotal Paid: ${formatCurrency(supTotalPaid)}\nRemaining Payable: ${formatCurrency(supBal)}`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>WhatsApp Statement</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openBillModal(activeSupplier)}
                className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition inline-flex items-center justify-center gap-1.5 min-tap"
              >
                <PlusCircle className="w-4 h-4 flex-shrink-0" />
                <span>+ Wholesale Bill</span>
              </button>
              <button
                type="button"
                onClick={(e) => openPayModal(activeSupplier, e)}
                className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition inline-flex items-center justify-center gap-1.5 min-tap"
              >
                <ArrowUpRight className="w-4 h-4 flex-shrink-0" />
                <span>Pay Out (ادائیگی)</span>
              </button>
            </div>
          </div>

          {/* Supplier Account Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
              <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Total Wholesale Bills (کل خریداری)
              </div>
              <div className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(supTotalBills)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
              <div className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                Total Paid (کل ادائیگی)
              </div>
              <div className="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                {formatCurrency(supTotalPaid)}
              </div>
            </div>
            <div
              className={`p-3.5 rounded-xl border ${
                supBal > 0
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
              }`}
            >
              <div
                className={`text-[11px] font-bold uppercase ${
                  supBal > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                Remaining Payable Balance (باقی ادائیگی)
              </div>
              <div
                className={`text-lg font-black mt-0.5 ${
                  supBal > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {formatCurrency(supBal)}
              </div>
            </div>
          </div>
        </div>

        {/* Chronological Khata Ledger */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-500" />
              <span>Khata Ledger Entries ({ledgerTxs.length})</span>
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Bills &amp; Payments in chronological order
            </span>
          </div>

          {ledgerTxs.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-slate-400">
              <FileText className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
              <p className="font-semibold text-slate-600 dark:text-slate-300">No Khata entries yet for this supplier.</p>
              <p className="mt-1">Click &quot;+ Wholesale Bill&quot; or &quot;Pay Out&quot; above to start the ledger.</p>
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {ledgerTxs.map((tx, idx) => {
                  const isBill = tx.type === 'BILL_ADDED' || tx.type === 'OPENING_BALANCE';
                  return (
                    <div key={tx._id || idx} className="p-3.5 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              isBill
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            {tx.type === 'OPENING_BALANCE'
                              ? 'Opening Balance'
                              : isBill
                              ? 'Wholesale Bill'
                              : 'Payment Sent'}
                          </span>
                          <div className="font-bold text-slate-800 dark:text-slate-200 mt-1 truncate">
                            {tx.invoiceNumber || '—'} • {formatDate(tx.date)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                            {tx.paymentMethod || 'Cash'}
                            {tx.reference ? ` • Ref: ${tx.reference}` : ''}
                            {tx.notes ? ` • ${tx.notes}` : ''}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div
                            className={`font-black text-sm ${
                              isBill ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {isBill ? '+' : '-'}
                            {formatCurrency(tx.amount)}
                          </div>
                          {isBill && Number(tx.paidAmount || 0) > 0 && (
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                              Paid: {formatCurrency(tx.paidAmount)}
                            </div>
                          )}
                          <div className="text-[10px] font-bold text-slate-500 mt-0.5">
                            Bal: {formatCurrency(tx.balanceAfter)}
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setReceiptModalTx({ tx, supplier: activeSupplier })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-bold"
                        >
                          <Printer className="w-3 h-3" />
                          <span>Print / Share</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Entry Type</th>
                      <th className="py-3 px-4">Bill / Ref #</th>
                      <th className="py-3 px-4">Method &amp; Notes</th>
                      <th className="py-3 px-4 text-right">Bill / Paid Amount</th>
                      <th className="py-3 px-4 text-right">Running Balance</th>
                      <th className="py-3 px-4 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {ledgerTxs.map((tx, idx) => {
                      const isBill = tx.type === 'BILL_ADDED' || tx.type === 'OPENING_BALANCE';
                      return (
                        <tr key={tx._id || idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 transition">
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {formatDate(tx.date)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                isBill
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              {tx.type === 'OPENING_BALANCE'
                                ? 'Opening'
                                : isBill
                                ? 'Wholesale Bill'
                                : 'Payment Sent'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {tx.invoiceNumber || '—'}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {tx.paymentMethod || 'Cash'}
                            </span>
                            {tx.reference && <span className="ml-1.5 font-mono text-[11px]">({tx.reference})</span>}
                            {tx.notes && <div className="text-[11px] text-slate-500 mt-0.5">{tx.notes}</div>}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div
                              className={`font-black ${
                                isBill ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {isBill ? '+' : '-'}
                              {formatCurrency(tx.amount)}
                            </div>
                            {isBill && Number(tx.paidAmount || 0) > 0 && (
                              <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                Upfront Paid: {formatCurrency(tx.paidAmount)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                            {formatCurrency(tx.balanceAfter)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setReceiptModalTx({ tx, supplier: activeSupplier })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Receipt</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {renderModals()}
      </div>
    );
  }

  // =========================================================================
  // RENDER: SUPPLIERS KHATA DIRECTORY (CUSTOMER KHATA PARITY + MOBILE READY)
  // =========================================================================
  const renderEntryFeed = (entries, emptyText) => {
    if (!entries || entries.length === 0) {
      return (
        <div className="py-12 px-4 text-center text-xs text-slate-400">
          <FileText className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
          <p className="font-semibold text-slate-600 dark:text-slate-300">{emptyText}</p>
        </div>
      );
    }

    return (
      <>
        {/* Mobile Cards (< md) */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {entries.map((tx, idx) => {
            const isBill = tx.type === 'BILL_ADDED' || tx.type === 'OPENING_BALANCE';
            return (
              <div key={tx._id || idx} className="p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-black text-slate-900 dark:text-white truncate">{tx.supplierName}</div>
                    <div className="text-[11px] text-slate-500">
                      {tx.invoiceNumber || '—'} • {formatDate(tx.date)} • {tx.paymentMethod || 'Cash'}
                    </div>
                    {tx.notes && <div className="text-[11px] text-slate-400 mt-0.5 break-words">{tx.notes}</div>}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div
                      className={`font-black ${
                        isBill ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isBill ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </div>
                    <div className="text-[10px] text-slate-500">Bal: {formatCurrency(tx.balanceAfter)}</div>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSupplierId(tx.supplierId)}
                    className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[10px] font-bold"
                  >
                    Open Khata
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReceiptModalTx({
                        tx,
                        supplier: suppliers.find((s) => s._id === tx.supplierId),
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-bold inline-flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" /> Receipt
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Bill / Ref #</th>
                <th className="py-3 px-4">Method &amp; Notes</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Balance After</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {entries.map((tx, idx) => {
                const isBill = tx.type === 'BILL_ADDED' || tx.type === 'OPENING_BALANCE';
                return (
                  <tr key={tx._id || idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 transition">
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatDate(tx.date)}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{tx.supplierName}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          isBill
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {isBill ? 'Wholesale Bill' : 'Payment Sent'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {tx.invoiceNumber || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {tx.paymentMethod || 'Cash'}
                      </span>
                      {tx.notes && <div className="text-[11px] text-slate-500">{tx.notes}</div>}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-black whitespace-nowrap ${
                        isBill ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isBill ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatCurrency(tx.balanceAfter)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setActiveSupplierId(tx.supplierId)}
                        className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold"
                      >
                        Open Khata
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  return (
    <div className="flex-1 p-3 sm:p-6 overflow-y-auto overflow-x-hidden bg-slate-50 dark:bg-slate-950 space-y-5 max-w-full">
      {/* Page Header (Customer Khata Parity) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-teal-600 flex-shrink-0" />
            <span>Suppliers Khata &amp; Wholesale Ledger</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Track distributor payables (Baaqaya), wholesale bills, and cash/bank settlements (Ada Shuda)
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openBillModal(null)}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-500/20 transition min-tap"
          >
            <ArrowUpRight className="w-4 h-4 flex-shrink-0" />
            <span>+ Wholesale Bill</span>
          </button>

          <button
            type="button"
            onClick={() => openPayModal(null)}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-500/20 transition min-tap"
          >
            <ArrowDownLeft className="w-4 h-4 flex-shrink-0" />
            <span>Pay Out (ادائیگی)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSupplierModalOpen(true)}
            className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-md shadow-teal-500/20 transition min-tap"
          >
            <Building2 className="w-4 h-4 flex-shrink-0" />
            <span>+ New Supplier</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Payable (کل بقایا)"
          value={formatCurrency(totalPayable)}
          icon={TrendingDown}
          color="rose"
          subtitle="Remaining payable to suppliers"
        />
        <StatCard
          title="Total Paid (ادائیگی)"
          value={formatCurrency(totalPaidAll)}
          icon={Wallet}
          color="emerald"
          subtitle={`This month: ${formatCurrency(paidThisMonth)}`}
        />
        <StatCard
          title="Wholesale Bills (کل خریداری)"
          value={formatCurrency(totalPurchasesVolume)}
          icon={Package}
          color="indigo"
          subtitle={`${purchases.length + allBillEntries.length} ledger bill records`}
        />
        <StatCard
          title="Suppliers With Dues"
          value={`${pendingSuppliersCount} / ${suppliers.length}`}
          icon={Users}
          color="amber"
          subtitle="Distributors with pending balance"
        />
      </div>

      {/* Customer Khata-Style 4 Navigation Tabs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 shadow-xs grid grid-cols-2 sm:flex sm:flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setActiveMainTab('accounts')}
          className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold transition min-tap ${
            activeMainTab === 'accounts'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Suppliers ({suppliers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('payments')}
          className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold transition min-tap ${
            activeMainTab === 'payments'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <ArrowDownLeft className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Payments ({allPaymentEntries.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('bills')}
          className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold transition min-tap ${
            activeMainTab === 'bills'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <ArrowUpRight className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Wholesale Bills ({allBillEntries.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('feed')}
          className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold transition min-tap ${
            activeMainTab === 'feed'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Clock className="w-4 h-4 flex-shrink-0" />
          <span className="truncate">Updates ({allLedgerEntries.length})</span>
        </button>
      </div>

      {/* TAB 1: SUPPLIERS LEDGER DIRECTORY */}
      {activeMainTab === 'accounts' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="relative flex-1 min-w-0 sm:max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search supplier by name, company, or phone..."
                className="w-full pl-9 pr-3 py-2 text-sm sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: `All (${suppliers.length})` },
                { id: 'pending', label: `Dues (${pendingSuppliersCount})` },
                { id: 'cleared', label: `Cleared (${suppliers.length - pendingSuppliersCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    statusFilter === tab.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                Loading Suppliers Khata...
              </div>
            ) : filteredSuppliers.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-slate-400">
                <BookOpen className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
                <p className="font-semibold text-slate-600 dark:text-slate-300">No supplier Khata accounts found.</p>
                <p className="mt-1">Click &quot;+ New Supplier&quot; to add a distributor or wholesale vendor.</p>
              </div>
            ) : (
              <>
                {/* Mobile Card Stream (< md) */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSuppliers.map((sup) => {
                    const bal = Math.max(0, Number(sup.balancePayable ?? sup.balanceDue ?? 0));
                    return (
                      <div
                        key={sup._id}
                        onClick={() => setActiveSupplierId(sup._id)}
                        className="p-3.5 space-y-3 hover:bg-slate-50 dark:hover:bg-slate-850/60 cursor-pointer transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-black text-sm text-slate-900 dark:text-white truncate">{sup.name}</div>
                            {sup.companyName && (
                              <div className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 truncate">
                                {sup.companyName}
                              </div>
                            )}
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5">{sup.phone}</div>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="text-[10px] uppercase font-bold text-slate-400">Payable</div>
                            <div
                              className={`text-base font-black ${
                                bal > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {formatCurrency(bal)}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl">
                          <div>
                            <span className="text-slate-400">Bills: </span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {formatCurrency(sup.totalPurchases || 0)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-400">Paid: </span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(sup.totalPaid || 0)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSupplierId(sup._id);
                            }}
                            className="flex-1 py-2 px-2.5 rounded-xl bg-teal-600 text-white text-[11px] font-bold min-h-[36px]"
                          >
                            Open Khata
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openBillModal(sup);
                            }}
                            className="py-2 px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-bold min-h-[36px]"
                          >
                            + Bill
                          </button>
                          <button
                            type="button"
                            onClick={(e) => openPayModal(sup, e)}
                            className="py-2 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold min-h-[36px]"
                          >
                            Pay Out
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSupplier(sup, e)}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete Supplier"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                      <tr>
                        <th className="py-3.5 px-4">Supplier / Distributor</th>
                        <th className="py-3.5 px-4">Phone / WhatsApp</th>
                        <th className="py-3.5 px-4 text-right">Wholesale Bills</th>
                        <th className="py-3.5 px-4 text-right">Total Paid</th>
                        <th className="py-3.5 px-4 text-right">Remaining Payable</th>
                        <th className="py-3.5 px-4 text-right">Khata Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredSuppliers.map((sup) => {
                        const bal = Math.max(0, Number(sup.balancePayable ?? sup.balanceDue ?? 0));
                        return (
                          <tr
                            key={sup._id}
                            onClick={() => setActiveSupplierId(sup._id)}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 cursor-pointer transition"
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-black text-slate-900 dark:text-white">{sup.name}</div>
                              {sup.companyName && (
                                <div className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                                  {sup.companyName}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                              <div>{sup.phone}</div>
                              {sup.phone && (
                                <a
                                  href={formatWhatsAppLink(
                                    sup.phone,
                                    `Assalam-o-Alaikum ${sup.name}, Remaining Khata Payable: ${formatCurrency(bal)}`
                                  )}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[10px] font-sans font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-slate-800 dark:text-slate-200">
                              {formatCurrency(sup.totalPurchases || 0)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(sup.totalPaid || 0)}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <span
                                className={`font-black text-sm ${
                                  bal > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {formatCurrency(bal)}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveSupplierId(sup._id);
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold transition"
                                >
                                  Open Khata
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openBillModal(sup);
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-bold transition"
                                >
                                  + Bill
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => openPayModal(sup, e)}
                                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition"
                                >
                                  Pay Out
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteSupplier(sup, e)}
                                  className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                                  title="Delete Supplier"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* TAB 2: PAYMENTS (ADA SHUDA) */}
      {activeMainTab === 'payments' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          {renderEntryFeed(allPaymentEntries, 'No supplier payments recorded yet.')}
        </div>
      )}

      {/* TAB 3: WHOLESALE BILLS */}
      {activeMainTab === 'bills' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          {renderEntryFeed(allBillEntries, 'No wholesale bills logged yet.')}
        </div>
      )}

      {/* TAB 4: RECENT UPDATES FEED */}
      {activeMainTab === 'feed' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          {renderEntryFeed(allLedgerEntries, 'No supplier Khata activity recorded yet.')}
        </div>
      )}

      {renderModals()}
    </div>
  );
};

export default SuppliersPage;
