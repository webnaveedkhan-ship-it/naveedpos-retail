import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { orderService, khataService } from '../../services/api';
import { useOfflineSync } from '../../context/OfflineSyncContext';
import { queueOfflineOrder, cacheCustomers, getCachedCustomers } from '../../utils/offlineDb';
import { formatCurrency, PAKISTANI_BANKNOTES } from '../../utils/currency';
import { consumeNextDailyToken, syncDailyTokenFloor, formatTokenNumber } from '../../utils/dailyToken';
import {
  Banknote,
  Smartphone,
  Building2,
  BookOpen,
  Split,
  Check,
  AlertCircle,
  UserPlus,
  Search,
  AlertTriangle,
  UserCheck,
  CreditCard,
  X,
  Phone,
  User,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';

const PAKISTANI_BANKS = [
  'Meezan Bank',
  'Habib Bank Limited (HBL)',
  'United Bank Limited (UBL)',
  'Bank Alfalah',
  'MCB Bank',
  'Allied Bank (ABL)',
  'Faysal Bank',
  'Askari Bank',
  'Bank of Punjab (BOP)',
  'Standard Chartered',
  'Other IBFT / Raast',
];

const PaymentModal = ({ isOpen, onClose, onOrderCompleted }) => {
  const {
    cartItems,
    subtotal,
    taxRate,
    taxAmount,
    discountType,
    discountValue,
    discountAmount,
    grandTotal,
    clearCart,
    restaurantOrderType,
    setRestaurantOrderType,
    restaurantTableNumber,
    setRestaurantTableNumber,
    restaurantOrderNote,
    setRestaurantOrderNote,
    activeDailyToken,
    getCartTokenPreview,
  } = useCart();

  // Payment Method: 'CASH' | 'CARD_DIGITAL' | 'KHATA' | 'SPLIT'
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [digitalSubMode, setDigitalSubMode] = useState('CARD'); // 'CARD' | 'WALLET' | 'BANK'
  const [cardTxRef, setCardTxRef] = useState('');

  // CASH Details
  const [cashTendered, setCashTendered] = useState('');

  // JAZZCASH / EASYPAISA Details
  const [walletType, setWalletType] = useState('JazzCash'); // 'JazzCash' | 'EasyPaisa' | 'Raast'
  const [walletTxRef, setWalletTxRef] = useState('');
  const [walletSenderPhone, setWalletSenderPhone] = useState('');

  // BANK TRANSFER Details
  const [bankName, setBankName] = useState('Meezan Bank');
  const [bankTxRef, setBankTxRef] = useState('');

  // SPLIT Details
  const [splitCash, setSplitCash] = useState('');

  // CUSTOMER Details
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');

  // RESTAURANT / CAFE Order Type Details
  const [orderType, setOrderType] = useState('DINE_IN'); // 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'
  const [tableNumber, setTableNumber] = useState('');
  const [tokenNumber, setTokenNumber] = useState('');
  const [orderNote, setOrderNote] = useState('');

  // PHARMACY & Medical Store Prescription Details
  const [patientName, setPatientName] = useState('');
  const [doctorName, setDoctorName] = useState('');

  // WHOLESALE & FMCG Distribution Details
  const [biltyNumber, setBiltyNumber] = useState('');
  const [transportName, setTransportName] = useState('');
  const [routeArea, setRouteArea] = useState('');
  const [shopName, setShopName] = useState('');

  const { user, businessType: authBusinessType } = useAuth();
  const { isOnline } = useOfflineSync();
  const tenantId = user?.tenantId || user?._id || localStorage.getItem('naveedpos_tenant_id') || 'default_store';
  const activeBusinessType = (
    user?.businessType ||
    user?.tenant?.businessType ||
    authBusinessType ||
    localStorage.getItem('naveedpos_business_type') ||
    'GENERAL_STORE'
  ).toUpperCase();

  // Strict business-type gating: pharmacy fields only for PHARMACY, wholesale only for WHOLESALE, restaurant only for RESTAURANT_CAFE
  const isPharmacy = activeBusinessType === 'PHARMACY';
  const isWholesale = activeBusinessType === 'WHOLESALE';
  const isRestaurant =
    activeBusinessType === 'RESTAURANT_CAFE' ||
    activeBusinessType === 'RESTAURANT' ||
    activeBusinessType === 'CAFE';

  // Processing & Errors
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // KHATA Customers State
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selectedKhataCustomer, setSelectedKhataCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showQuickAddCustomer, setShowQuickAddCustomer] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({
    name: '',
    phone: '',
    address: '',
    creditLimit: '10000',
  });
  const [quickAddLoading, setQuickAddLoading] = useState(false);

  // Fetch Khata customers (with offline cache fallback)
  const loadKhataCustomers = async (search = '') => {
    try {
      setLoadingCustomers(true);
      if (isOnline) {
        const res = await khataService.getCustomers({ search, limit: 60 });
        if (res.data?.success) {
          const fetched = Array.isArray(res.data.customers) ? res.data.customers : [];
          setCustomers(fetched);
          if (fetched.length > 0) {
            await cacheCustomers(tenantId, fetched);
          }
          return;
        }
      }
      // Offline fallback from local IndexedDB
      const cached = await getCachedCustomers(tenantId);
      const filtered = (cached || []).filter(
        (c) =>
          !search ||
          (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
          (c.phone || '').includes(search)
      );
      setCustomers(filtered);
    } catch (err) {
      console.warn('Network issue loading Khata customers, checking cache:', err);
      try {
        const cached = await getCachedCustomers(tenantId);
        const filtered = (cached || []).filter(
          (c) =>
            !search ||
            (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
            (c.phone || '').includes(search)
        );
        setCustomers(filtered);
      } catch (cacheErr) {
        setCustomers([]);
      }
    } finally {
      setLoadingCustomers(false);
    }
  };

  // Reset or preset values when modal opens
  useEffect(() => {
    if (isOpen) {
      setPaymentMethod('CASH');
      setDigitalSubMode('CARD');
      setCardTxRef('');
      setCashTendered(grandTotal.toString());
      setSplitCash((grandTotal / 2).toFixed(0));
      setWalletTxRef('');
      setWalletSenderPhone('');
      setBankTxRef('');
      setCustomerName('Walk-in Customer');
      setCustomerPhone('');
      setBiltyNumber('');
      setTransportName('');
      setRouteArea('');
      setShopName('');
      setPatientName('');
      setDoctorName('');
      setOrderType(restaurantOrderType || 'DINE_IN');
      setTableNumber(restaurantTableNumber || '');
      setTokenNumber(isRestaurant ? getCartTokenPreview(tenantId) : '');
      setOrderNote(restaurantOrderNote || '');
      setNotes(restaurantOrderNote || '');
      setErrorMsg('');
      setSelectedKhataCustomer(null);
      setShowQuickAddCustomer(false);
      setCustomerSearch('');
      loadKhataCustomers();
    }
  }, [isOpen, grandTotal]);

  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, tenderedNum - grandTotal);
  const remainingDue = Math.max(0, grandTotal - tenderedNum);

  // Split (Partial Cash + Remaining Khata) math
  const splitCashNum = Math.max(0, parseFloat(splitCash) || 0);
  const splitRemainingNum = Math.max(0, Number((grandTotal - splitCashNum).toFixed(2)));
  const khataAddAmount =
    paymentMethod === 'KHATA'
      ? grandTotal
      : paymentMethod === 'SPLIT'
      ? splitRemainingNum
      : 0;

  // Khata credit limit check
  const khataCurrentDebt = Number(selectedKhataCustomer?.totalDebt || 0);
  const khataLimit = Number(selectedKhataCustomer?.creditLimit || 0);
  const khataProjectedDebt = Number((khataCurrentDebt + khataAddAmount).toFixed(2));
  const isKhataLimitExceeded = khataLimit > 0 && khataAddAmount > 0 && khataProjectedDebt > khataLimit;

  // Handle Quick Tender Cash buttons
  const handleQuickCash = (amount) => {
    if (amount === 'exact') {
      setCashTendered(grandTotal.toFixed(0));
    } else {
      setCashTendered(amount.toString());
    }
  };

  // Quick register customer inline directly in checkout (with strict unique phone check)
  const handleQuickAddCustomer = async (e) => {
    e.preventDefault();
    if (!newCustomerForm.name.trim() || !newCustomerForm.phone.trim()) {
      setErrorMsg('Customer name and mobile number are required.');
      return;
    }

    const normalizeDigits = (p = '') => {
      let d = String(p || '').replace(/\D/g, '');
      if (d.startsWith('0092')) d = '0' + d.slice(4);
      else if (d.startsWith('92') && d.length >= 12) d = '0' + d.slice(2);
      else if (d.length === 10 && d.startsWith('3')) d = '0' + d;
      return d;
    };
    const targetDigits = normalizeDigits(newCustomerForm.phone);
    const dup = (customers || []).find(
      (c) =>
        (c.phone || '').trim() === newCustomerForm.phone.trim() ||
        (targetDigits && normalizeDigits(c.phone) === targetDigits)
    );
    if (dup) {
      setErrorMsg(
        `Phone number "${newCustomerForm.phone.trim()}" already belongs to "${dup.name}". Please use a unique mobile number.`
      );
      return;
    }

    try {
      setQuickAddLoading(true);
      setErrorMsg('');
      const res = await khataService.createCustomer({
        name: newCustomerForm.name.trim(),
        phone: newCustomerForm.phone.trim(),
        address: newCustomerForm.address.trim(),
        creditLimit: parseFloat(newCustomerForm.creditLimit) || 0,
        initialDebt: 0,
      });

      if (res.data?.success) {
        const created = res.data.customer;
        setCustomers((prev) => [created, ...(Array.isArray(prev) ? prev : [])]);
        setSelectedKhataCustomer(created);
        setCustomerName(created.name);
        setCustomerPhone(created.phone);
        setShowQuickAddCustomer(false);
        setNewCustomerForm({ name: '', phone: '', address: '', creditLimit: '10000' });
      }
    } catch (err) {
      console.error('Quick add customer error:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to create Khata customer account.');
    } finally {
      setQuickAddLoading(false);
    }
  };

  const handleSelectCustomer = (cust) => {
    setSelectedKhataCustomer(cust);
    setCustomerName(cust.name);
    setCustomerPhone(cust.phone);
    if (cust.shopName) setShopName(cust.shopName);
    if (cust.routeArea) setRouteArea(cust.routeArea);
    setErrorMsg('');
  };

  const handleProcessOrder = async () => {
    setErrorMsg('');

    // Validations
    if (paymentMethod === 'CASH' && tenderedNum < grandTotal) {
      setErrorMsg(`Insufficient cash tendered. Balance due: ${formatCurrency(remainingDue)}`);
      return;
    }

    if (paymentMethod === 'SPLIT') {
      if (splitCashNum < 0 || splitCashNum > grandTotal) {
        setErrorMsg('Paid amount cannot be negative or greater than total bill.');
        return;
      }
      if (splitRemainingNum > 0 && !selectedKhataCustomer) {
        setErrorMsg('Please select or add a Khata customer for the remaining unpaid balance.');
        return;
      }
      if (isKhataLimitExceeded) {
        setErrorMsg(
          `Credit Limit Exceeded! Customer limit is ${formatCurrency(khataLimit)}. Current Udhar is ${formatCurrency(
            khataCurrentDebt
          )}. Adding ${formatCurrency(splitRemainingNum)} would reach ${formatCurrency(khataProjectedDebt)}.`
        );
        return;
      }
    }

    if (paymentMethod === 'KHATA') {
      if (!selectedKhataCustomer) {
        setErrorMsg('Please select or add a Khata customer to record this sale as Udhar.');
        return;
      }

      if (isKhataLimitExceeded) {
        setErrorMsg(
          `Credit Limit Exceeded! Customer limit is ${formatCurrency(khataLimit)}. Current Udhar is ${formatCurrency(
            khataCurrentDebt
          )}. This sale would reach ${formatCurrency(khataProjectedDebt)}.`
        );
        return;
      }
    }

    setIsProcessing(true);

    try {
      let effectiveMethod = paymentMethod.toUpperCase();
      if (effectiveMethod === 'CARD_DIGITAL') {
        if (digitalSubMode === 'WALLET') effectiveMethod = 'JAZZCASH_EASYPAISA';
        else if (digitalSubMode === 'BANK') effectiveMethod = 'BANK';
        else effectiveMethod = 'CARD';
      }

      const orderPayload = {
        items: (cartItems || []).map((item) => ({
          product: item.originalProductId || item.product,
          title: item.title,
          sku: item.sku,
          price: Number(item.unitPrice || item.price),
          costPrice: Number(item.costPrice || 0),
          quantity: Number(item.quantity),
          subtotal: Number(item.subtotal || item.price * item.quantity),
          size: item.size || item.variant?.size || '',
          color: item.color || item.variant?.color || '',
          variant: item.variant || null,
          pricingMode: item.pricingMode || 'unit',
          unitType: item.unitType || 'piece',
          servingOption: item.servingOption || '',
          addons: Array.isArray(item.addons) ? item.addons : [],
          kitchenNote: item.kitchenNote || '',
          kitchenStation: item.kitchenStation || 'Main Kitchen',
          soldUnitType: item.soldUnitType || 'Box',
          unitMultiplier: Number(item.unitMultiplier || 1),
          piecesPerCarton: Number(item.piecesPerCarton || item.cartonSize || 1),
          pricingTier: item.pricingTier || 'WHOLESALE',
          stripsPerBox: Number(item.stripsPerBox || 1),
          tabletsPerStrip: Number(item.tabletsPerStrip || 1),
          genericName: item.genericName || item.formulaName || '',
          strength: item.strength || '',
          batchNumber: item.batchNumber || '',
          expiryDate: item.expiryDate || null,
        })),
        subtotal,
        taxRate: 0,
        taxAmount: 0,
        discountType,
        discountValue,
        discountAmount,
        grandTotal,
        paymentMethod: effectiveMethod,
        orderType: isRestaurant ? (orderType || 'DINE_IN').toUpperCase() : 'STANDARD',
        tableNumber: isRestaurant ? tableNumber.trim() : '',
        tokenNumber: isRestaurant ? (activeDailyToken || (tokenNumber !== getCartTokenPreview(tenantId) ? tokenNumber.trim() : '')) : '',
        patientName: isPharmacy ? patientName.trim() : '',
        doctorName: isPharmacy ? doctorName.trim() : '',
        biltyNumber: isWholesale ? biltyNumber.trim() : '',
        transportName: isWholesale ? transportName.trim() : '',
        routeArea: isWholesale ? (routeArea || selectedKhataCustomer?.routeArea || '').trim() : '',
        shopName: isWholesale ? (shopName || selectedKhataCustomer?.shopName || '').trim() : '',
        partyName: isWholesale ? (shopName || customerName || selectedKhataCustomer?.name || '').trim() : '',
        pricingTier: isWholesale ? (cartItems[0]?.pricingTier || 'WHOLESALE') : 'STANDARD',
        orderNote: (orderNote || notes || '').trim(),
        paymentDetails: {
          cashTendered:
            paymentMethod === 'CASH'
              ? tenderedNum
              : paymentMethod === 'SPLIT'
              ? splitCashNum
              : 0,
          changeGiven: paymentMethod === 'CASH' ? Number(changeDue.toFixed(2)) : 0,
          cashAmount: paymentMethod === 'SPLIT' ? splitCashNum : paymentMethod === 'CASH' ? grandTotal : 0,
          cardType: effectiveMethod === 'CARD' ? 'VISA / MASTERCARD / POS' : '',
          walletType: effectiveMethod === 'JAZZCASH_EASYPAISA' ? walletType : '',
          transactionRef:
            effectiveMethod === 'JAZZCASH_EASYPAISA'
              ? walletTxRef
              : effectiveMethod === 'BANK'
              ? bankTxRef
              : effectiveMethod === 'CARD'
              ? (cardTxRef || 'POS-TERMINAL')
              : '',
          bankName: effectiveMethod === 'BANK' ? bankName : '',
          khataAmount:
            paymentMethod === 'KHATA'
              ? grandTotal
              : paymentMethod === 'SPLIT'
              ? splitRemainingNum
              : 0,
          previousDebt:
            paymentMethod === 'KHATA' || paymentMethod === 'SPLIT' ? khataCurrentDebt : 0,
          balanceAfter:
            paymentMethod === 'KHATA' || paymentMethod === 'SPLIT' ? khataProjectedDebt : 0,
        },
        customer: {
          khataId: selectedKhataCustomer ? selectedKhataCustomer._id : null,
          name: customerName || 'Walk-in Customer',
          phone: customerPhone || (selectedKhataCustomer ? selectedKhataCustomer.phone : ''),
        },
        notes,
      };

      const clientTxnId = `off_ord_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const enrichedPayload = {
        ...orderPayload,
        clientTxnId,
        tenantId,
        businessType: activeBusinessType,
      };

      const completeLocallyAsOffline = async () => {
        const offlineToken = isRestaurant
          ? activeDailyToken ||
            (tokenNumber.trim() && tokenNumber.trim() !== getCartTokenPreview(tenantId)
              ? formatTokenNumber(tokenNumber.trim())
              : consumeNextDailyToken(tenantId))
          : '';
        const finalOfflinePayload = {
          ...enrichedPayload,
          tokenNumber: offlineToken || enrichedPayload.tokenNumber,
        };
        await queueOfflineOrder(tenantId, finalOfflinePayload);
        clearCart();
        onClose();
        const offlineOrder = {
          ...finalOfflinePayload,
          _id: clientTxnId,
          orderNumber: `NPOS-OFF-${Date.now().toString().slice(-6)}`,
          isOffline: true,
          isOfflineSync: true,
          status: 'COMPLETED',
          createdAt: new Date().toISOString(),
        };
        window.dispatchEvent(new CustomEvent('sale-completed', { detail: offlineOrder }));
        window.dispatchEvent(new CustomEvent('order-completed', { detail: offlineOrder }));
        window.dispatchEvent(new CustomEvent('dashboard-refresh', { detail: offlineOrder }));
        window.dispatchEvent(new CustomEvent('offline-queue-changed', { detail: { tenantId } }));
        if (offlineOrder.paymentMethod === 'KHATA' || offlineOrder.paymentMethod === 'SPLIT') {
          try {
            const khataAmt =
              offlineOrder.paymentMethod === 'SPLIT'
                ? Number(offlineOrder.paymentDetails?.khataAmount || 0)
                : Number(offlineOrder.grandTotal || 0);
            const cid = offlineOrder.customer?.khataId || selectedKhataCustomer?._id;
            if (cid && khataAmt > 0 && tenantId) {
              const cached = await getCachedCustomers(tenantId);
              if (Array.isArray(cached) && cached.length > 0) {
                const nextCached = cached.map((c) => {
                  if (c._id !== cid) return c;
                  const newDebt = Number((Number(c.totalDebt ?? c.netBalance ?? 0) + khataAmt).toFixed(2));
                  const txs = Array.isArray(c.transactions) ? c.transactions : [];
                  return {
                    ...c,
                    totalDebt: newDebt,
                    netBalance: newDebt,
                    totalUdhar: Number((Number(c.totalUdhar || 0) + khataAmt).toFixed(2)),
                    transactions: [
                      {
                        _id: `tx_off_${Date.now()}`,
                        type: 'UDHAR_GIVEN',
                        amount: khataAmt,
                        balanceAfter: newDebt,
                        orderNumber: offlineOrder.orderNumber,
                        notes:
                          offlineOrder.paymentMethod === 'SPLIT'
                            ? `Split Sale (Bill: Rs. ${Number(offlineOrder.grandTotal || 0).toLocaleString()}, Paid Now: Rs. ${Number(offlineOrder.paymentDetails?.cashAmount || 0).toLocaleString()}, Khata: Rs. ${khataAmt.toLocaleString()})`
                            : 'POS Udhar Sale',
                        date: new Date().toISOString(),
                      },
                      ...txs,
                    ],
                  };
                });
                await cacheCustomers(tenantId, nextCached);
              }
            }
            localStorage.setItem('naveedpos_last_khata_update', String(Date.now()));
          } catch (_) {}
          window.dispatchEvent(new CustomEvent('khata-updated', { detail: offlineOrder }));
        }
        try {
          localStorage.setItem(
            'naveedpos_last_order',
            JSON.stringify({ order: offlineOrder, timestamp: Date.now() })
          );
        } catch (_) {}
        if (onOrderCompleted) {
          onOrderCompleted(offlineOrder);
        }
      };

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await completeLocallyAsOffline();
        return;
      }

      try {
        const res = await orderService.createOrder(enrichedPayload);
        if (res.data?.success) {
          clearCart();
          onClose();
          const finishedOrder = res.data.order || {
            ...enrichedPayload,
            _id: `ord_${Date.now()}`,
            orderNumber: `NPOS-${Date.now().toString().slice(-6)}`,
            createdAt: new Date().toISOString(),
          };
          if (finishedOrder.tokenNumber) {
            syncDailyTokenFloor(tenantId, finishedOrder.tokenNumber);
          }

          // Instant cross-component & cross-tab dispatch
          window.dispatchEvent(new CustomEvent('sale-completed', { detail: finishedOrder }));
          window.dispatchEvent(new CustomEvent('order-completed', { detail: finishedOrder }));
          window.dispatchEvent(new CustomEvent('dashboard-refresh', { detail: finishedOrder }));
          if (finishedOrder.paymentMethod === 'KHATA' || finishedOrder.paymentMethod === 'SPLIT') {
            if (res.data?.customerKhata && tenantId) {
              try {
                const updatedK = res.data.customerKhata;
                const cached = await getCachedCustomers(tenantId);
                const base = Array.isArray(cached) ? cached : [];
                const exists = base.some((c) => c._id === updatedK._id);
                const nextCached = exists
                  ? base.map((c) => (c._id === updatedK._id ? updatedK : c))
                  : [updatedK, ...base];
                await cacheCustomers(tenantId, nextCached);
              } catch (_) {}
            }
            try {
              localStorage.setItem('naveedpos_last_khata_update', String(Date.now()));
            } catch (_) {}
            window.dispatchEvent(new CustomEvent('khata-updated', { detail: finishedOrder }));
          }
          try {
            localStorage.setItem(
              'naveedpos_last_order',
              JSON.stringify({ order: finishedOrder, timestamp: Date.now() })
            );
          } catch (_) {}

          if (onOrderCompleted) {
            onOrderCompleted(finishedOrder);
          }
        }
      } catch (err) {
        console.warn('Network issue or order submission error:', err);
        const isNetworkErr =
          !navigator.onLine ||
          !err.response ||
          err.code === 'ERR_NETWORK' ||
          err.code === 'ECONNABORTED' ||
          err.message?.includes('Network');

        if (isNetworkErr) {
          await completeLocallyAsOffline();
          return;
        }

        setErrorMsg(
          err.response?.data?.message || 'Transaction failed. Please check stock or connection.'
        );
      }
    } catch (err) {
      console.error('Order checkout error:', err);
      setErrorMsg(
        err.response?.data?.message || 'Transaction failed. Please check stock or connection.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const safeCustomers = Array.isArray(customers) ? customers : [];
  const filteredCustomers = safeCustomers.filter(
    (c) =>
      (c?.name || '').toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c?.phone || '').toLowerCase().includes(customerSearch.toLowerCase())
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="POS Billing & Checkout" maxWidth="max-w-xl">
      <div className="space-y-4 overflow-x-hidden w-full">
        {/* Total Banner */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white rounded-2xl p-4 flex items-center justify-between border border-slate-800 shadow-md">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold block">
                Total Amount Payable (کل رقم)
              </span>
              {!isOnline && (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                  <WifiOff className="w-2.5 h-2.5" />
                  <span>Offline Saved</span>
                </span>
              )}
            </div>
            <div className="text-3xl font-black text-emerald-400 tracking-tight">
              {formatCurrency(grandTotal)}
            </div>
          </div>
          <div className="text-right text-xs text-slate-400">
            <div className="font-semibold text-white">
              {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
            </div>
            {discountAmount > 0 && (
              <div className="text-rose-400 font-medium">
                Disc: -{formatCurrency(discountAmount)}
              </div>
            )}
            <div className="text-slate-500 font-mono">Tax: 0%</div>
          </div>
        </div>

        {/* Error notification */}
        {errorMsg && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl flex items-center text-xs text-red-700 dark:text-red-300 font-medium animate-fadeIn">
            <AlertCircle className="w-4 h-4 mr-2 flex-shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Pharmacy & Prescription Details (Patient / Doctor Name) */}
        {isPharmacy && (
          <div className="p-3 bg-teal-50/60 dark:bg-teal-950/20 rounded-2xl border border-teal-200 dark:border-teal-800/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wider flex items-center space-x-1.5">
                <span>💊</span>
                <span>Patient &amp; Prescribing Doctor (مریض اور ڈاکٹر کی تفصیلات)</span>
              </span>
              <span className="text-[10px] text-teal-600 dark:text-teal-400 font-bold">Optional / اختیاری</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  Patient Name (مریض کا نام)
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Tariq Mehmood"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  Doctor / Consultant (ڈاکٹر کا نام)
                </label>
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="e.g. Dr. Asif Ali (FCPS)"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>
            </div>
          </div>
        )}

        {/* Wholesale B2B Party & Gate Pass / Bilty Details */}
        {isWholesale && (
          <div className="p-3 bg-amber-50/70 dark:bg-amber-950/25 rounded-2xl border border-amber-200 dark:border-amber-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider flex items-center space-x-1">
                <span>📦</span>
                <span>Wholesale &amp; B2B Transport Details (بلٹی و ڈلیوری)</span>
              </span>
              <span className="text-[10px] text-amber-700 dark:text-amber-300 font-bold">B2B Order Info</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  Party / Shop Name (پارٹی یا دکان کا نام)
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Subhan Super Store"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white placeholder-slate-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  Route / Area (ڈلیوری روٹ یا علاقہ)
                </label>
                <input
                  type="text"
                  value={routeArea}
                  onChange={(e) => setRouteArea(e.target.value)}
                  placeholder="e.g. Anarkali Route #3 / GT Road"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  Bilty Number / Gate Pass (بلٹی نمبر)
                </label>
                <input
                  type="text"
                  value={biltyNumber}
                  onChange={(e) => setBiltyNumber(e.target.value)}
                  placeholder="e.g. BLT-9812-LHR"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white placeholder-slate-400 font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-0.5">
                  Goods Transport Name (ٹرانسپورٹ کمپنی)
                </label>
                <input
                  type="text"
                  value={transportName}
                  onChange={(e) => setTransportName(e.target.value)}
                  placeholder="e.g. Al-Makkah Goods Transport"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>
            </div>
          </div>
        )}

        {/* Order Type & Table/Token (Restaurant & Dine-In / Takeaway Support) */}
        {isRestaurant && (
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Order Type (آرڈر کی نوعیت)
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                {orderType === 'DINE_IN' ? '🍽️ Dine-In' : orderType === 'TAKEAWAY' ? '🥡 Takeaway' : '🛵 Delivery'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'DINE_IN', label: 'Dine-In', icon: '🍽️', desc: 'Table Service' },
                { id: 'TAKEAWAY', label: 'Takeaway', icon: '🥡', desc: 'Parcel / Token' },
                { id: 'DELIVERY', label: 'Delivery', icon: '🛵', desc: 'Rider Dispatch' },
              ].map((type) => {
                const isSelected = orderType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => {
                      setOrderType(type.id);
                      setRestaurantOrderType(type.id);
                    }}
                    className={`p-2 rounded-xl border text-center transition flex flex-col items-center justify-center min-h-[44px] ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-black shadow-xs ring-1 ring-emerald-500'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="text-base">{type.icon}</span>
                    <span className="text-xs font-bold mt-0.5">{type.label}</span>
                    <span className="text-[9px] opacity-75">{type.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {orderType === 'DINE_IN' && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                    Table Number (ٹیبل نمبر)
                  </label>
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => {
                      setTableNumber(e.target.value);
                      setRestaurantTableNumber(e.target.value);
                    }}
                    placeholder="e.g. Table 4 or Hall 2"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white font-bold"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                  Daily Token # (آٹو ٹوکن)
                </label>
                <input
                  type="text"
                  value={tokenNumber}
                  onChange={(e) => setTokenNumber(e.target.value)}
                  placeholder="Auto #01"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] font-mono font-black bg-white dark:bg-slate-900 border border-orange-300 dark:border-orange-700 rounded-xl outline-none text-orange-700 dark:text-orange-300"
                />
              </div>

              <div className={orderType === 'DINE_IN' ? '' : 'sm:col-span-2'}>
                <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 mb-0.5">
                  Kitchen Prep Note (باورچی کے لیے نوٹ)
                </label>
                <input
                  type="text"
                  value={orderNote}
                  onChange={(e) => {
                    setOrderNote(e.target.value);
                    setRestaurantOrderNote(e.target.value);
                    setNotes(e.target.value);
                  }}
                  placeholder="e.g. Extra spicy, less oil, no mayo"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs min-h-[44px] sm:min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* Multi-Mode Payment Method Pills / Buttons */}
        <div>
          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
            Select Payment Method (ادائیگی کا طریقہ)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* 1. Cash (نقد) */}
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('CASH');
                setErrorMsg('');
              }}
              className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col items-center justify-center space-y-1 font-black text-xs transition active:scale-95 ${
                paymentMethod === 'CASH'
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Banknote className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Cash (نقد)</span>
            </button>

            {/* 2. Card / Digital Payment (کارڈ / ڈیجیٹل) */}
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('CARD_DIGITAL');
                setErrorMsg('');
              }}
              className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col items-center justify-center space-y-1 font-black text-xs transition active:scale-95 ${
                paymentMethod === 'CARD_DIGITAL' || paymentMethod === 'JAZZCASH_EASYPAISA' || paymentMethod === 'BANK'
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 ring-2 ring-indigo-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <CreditCard className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Card / Digital</span>
              <span className="text-[10px] text-slate-400 font-normal">کارڈ / ڈیجیٹل</span>
            </button>

            {/* 3. Full Khata / Udhar (مکمل کھاتا) */}
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('KHATA');
                setErrorMsg('');
              }}
              className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col items-center justify-center space-y-1 font-black text-xs transition active:scale-95 ${
                paymentMethod === 'KHATA'
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 ring-2 ring-amber-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <span>Full Khata</span>
              <span className="text-[10px] text-slate-400 font-normal">مکمل کھاتا</span>
            </button>

            {/* 4. Cash + Khata Partial Split (نقد + کھاتہ) */}
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('SPLIT');
                if (!splitCash || Number(splitCash) >= grandTotal) {
                  setSplitCash(Math.round(grandTotal / 2).toString());
                }
                setErrorMsg('');
              }}
              className={`p-2.5 sm:p-3 rounded-2xl border flex flex-col items-center justify-center space-y-1 font-black text-xs transition active:scale-95 ${
                paymentMethod === 'SPLIT'
                  ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 ring-2 ring-teal-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Split className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <span>Cash + Khata</span>
              <span className="text-[10px] text-slate-400 font-normal">نقد + باقی کھاتہ</span>
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* PAYMENT DETAILS: CASH                                     */}
        {/* ========================================================= */}
        {paymentMethod === 'CASH' && (
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Cash Tendered (موصول نقد رقم)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                autoFocus
                placeholder="0"
                className="w-full px-3 py-2.5 text-xl sm:text-lg font-black bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white font-mono"
              />
            </div>

            {/* Quick Pakistani Banknotes */}
            <div>
              <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                Quick Pakistani Banknotes (نوٹ منتخب کریں):
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickCash('exact')}
                  className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 dark:text-emerald-400"
                >
                  Exact ({formatCurrency(grandTotal)})
                </button>
                {PAKISTANI_BANKNOTES.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleQuickCash(amt)}
                    className="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                  >
                    Rs. {amt.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            {/* Change Due Box + 1-Click Partial Cash -> Khata Shortcut */}
            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                Change to Return (واپسی رقم):
              </span>
              <span
                className={`text-xl font-black ${
                  tenderedNum >= grandTotal ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'
                }`}
              >
                {formatCurrency(changeDue)}
              </span>
            </div>

            {tenderedNum < grandTotal && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-amber-900 dark:text-amber-200">
                  <span className="font-bold">
                    Paid {formatCurrency(tenderedNum)} • Remaining {formatCurrency(remainingDue)}
                  </span>
                  <span className="block text-[11px] opacity-85">
                    باقی رقم گاہک کے کھاتہ میں ڈالیں؟
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSplitCash(String(Math.max(0, tenderedNum)));
                    setPaymentMethod('SPLIT');
                    setErrorMsg('');
                  }}
                  className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-xs flex items-center justify-center gap-1.5 flex-shrink-0 transition active:scale-95"
                >
                  <Split className="w-3.5 h-3.5" />
                  <span>Put {formatCurrency(remainingDue)} in Khata</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAYMENT DETAILS: CARD / DIGITAL PAYMENT (SUBMODES)        */}
        {/* ========================================================= */}
        {(paymentMethod === 'CARD_DIGITAL' || paymentMethod === 'JAZZCASH_EASYPAISA' || paymentMethod === 'BANK') && (
          <div className="bg-indigo-50/60 dark:bg-indigo-950/30 p-4 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-xs font-bold text-indigo-900 dark:text-indigo-300">
                <CreditCard className="w-4 h-4 text-indigo-600" />
                <span>Card &amp; Digital Channels (کارڈ اور ڈیجیٹل ادائیگی)</span>
              </div>
            </div>

            {/* Sub-Channel Switcher */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDigitalSubMode('CARD')}
                className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition flex items-center justify-center space-x-1 ${
                  digitalSubMode === 'CARD'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>POS Card</span>
              </button>
              <button
                type="button"
                onClick={() => setDigitalSubMode('WALLET')}
                className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition flex items-center justify-center space-x-1 ${
                  digitalSubMode === 'WALLET'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile Wallet</span>
              </button>
              <button
                type="button"
                onClick={() => setDigitalSubMode('BANK')}
                className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition flex items-center justify-center space-x-1 ${
                  digitalSubMode === 'BANK'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Bank / Raast</span>
              </button>
            </div>

            {/* Sub-Channel 1: Card / POS Terminal */}
            {digitalSubMode === 'CARD' && (
              <div className="space-y-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-indigo-100 dark:border-indigo-950">
                <div className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <span>Swipe / Tap Customer Card on POS Machine</span>
                  <span className="text-emerald-600 font-bold">Terminal Active</span>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    Card Slip Reference / Auth Code (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={cardTxRef}
                    onChange={(e) => setCardTxRef(e.target.value)}
                    placeholder="e.g. AUTH-849182"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-mono outline-none text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            {/* Sub-Channel 2: JazzCash / EasyPaisa / Raast */}
            {digitalSubMode === 'WALLET' && (
              <div className="space-y-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-indigo-100 dark:border-indigo-950">
                <div className="grid grid-cols-3 gap-2">
                  {['JazzCash', 'EasyPaisa', 'Raast'].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWalletType(w)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition ${
                        walletType === w
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Transaction ID / TID (ٹرانزیکشن آئی ڈی)
                    </label>
                    <input
                      type="text"
                      value={walletTxRef}
                      onChange={(e) => setWalletTxRef(e.target.value)}
                      placeholder="e.g. TID 0498172948"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-mono outline-none text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Sender Mobile # (بھیجنے والے کا نمبر)
                    </label>
                    <input
                      type="text"
                      value={walletSenderPhone}
                      onChange={(e) => setWalletSenderPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs outline-none text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Sub-Channel 3: Bank Transfer / IBFT */}
            {digitalSubMode === 'BANK' && (
              <div className="space-y-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-indigo-100 dark:border-indigo-950">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Receiving Bank
                    </label>
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none text-slate-900 dark:text-white"
                    >
                      {PAKISTANI_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      IBFT Reference / Cheque #
                    </label>
                    <input
                      type="text"
                      value={bankTxRef}
                      onChange={(e) => setBankTxRef(e.target.value)}
                      placeholder="e.g. IBFT-9182374"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-xs font-mono outline-none text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAYMENT DETAILS: KHATA OR SPLIT (CASH + REMAINING KHATA)  */}
        {/* ========================================================= */}
        {(paymentMethod === 'KHATA' || paymentMethod === 'SPLIT') && (
          <div className="bg-amber-50/70 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 space-y-3">
            {paymentMethod === 'SPLIT' && (
              <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-teal-300 dark:border-teal-800/70 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                    <Split className="w-4 h-4 text-teal-600" />
                    <span>Cash Paid Now (آج وصول شدہ نقد رقم)</span>
                  </span>
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                    Khata: {formatCurrency(splitRemainingNum)}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max={grandTotal}
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    placeholder="e.g. 2000"
                    className="flex-1 px-3 py-2 text-lg font-black bg-slate-50 dark:bg-slate-800 border border-teal-300 dark:border-teal-700 rounded-xl outline-none focus:ring-2 focus:ring-teal-500 text-slate-900 dark:text-white font-mono"
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    {[
                      { label: '50% Half', val: Math.round(grandTotal / 2) },
                      { label: 'Rs. 1,000', val: Math.min(1000, grandTotal) },
                      { label: 'Rs. 2,000', val: Math.min(2000, grandTotal) },
                      { label: 'Rs. 5,000', val: Math.min(5000, grandTotal) },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setSplitCash(String(preset.val))}
                        className="px-2.5 py-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 text-[11px] font-bold"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px]">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                    <div className="text-slate-500 dark:text-slate-400">Total Bill</div>
                    <div className="font-black text-slate-900 dark:text-white">{formatCurrency(grandTotal)}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                    <div className="text-emerald-700 dark:text-emerald-300">Paid Today</div>
                    <div className="font-black text-emerald-700 dark:text-emerald-300">{formatCurrency(splitCashNum)}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                    <div className="text-amber-700 dark:text-amber-300">Added to Khata</div>
                    <div className="font-black text-amber-700 dark:text-amber-300">{formatCurrency(splitRemainingNum)}</div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-xs font-black text-amber-900 dark:text-amber-300">
                <BookOpen className="w-4 h-4 text-amber-600" />
                <span>
                  {paymentMethod === 'SPLIT'
                    ? 'Select Customer for Remaining Khata Balance (کھاتہ دار منتخب کریں)'
                    : 'Customer Khata Ledger (کھاتا - ادھار فروخت)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickAddCustomer(!showQuickAddCustomer)}
                className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 flex items-center space-x-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{showQuickAddCustomer ? 'Cancel' : '+ Add New Customer'}</span>
              </button>
            </div>

            {/* Quick Add Form Inline Directly in Modal */}
            {showQuickAddCustomer ? (
              <form
                onSubmit={handleQuickAddCustomer}
                className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-amber-300 dark:border-amber-800/80 space-y-2.5 animate-fadeIn"
              >
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                  <span>Register New Khata Customer</span>
                  <span className="text-[10px] text-amber-600 font-normal">نیا کھاتہ دار</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Full Customer Name *"
                    value={newCustomerForm.name}
                    onChange={(e) =>
                      setNewCustomerForm({ ...newCustomerForm, name: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-white"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Mobile # (0300-1234567) *"
                    value={newCustomerForm.phone}
                    onChange={(e) =>
                      setNewCustomerForm({ ...newCustomerForm, phone: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-white font-mono"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Credit Limit Rs. (حد ادھار)"
                    value={newCustomerForm.creditLimit}
                    onChange={(e) =>
                      setNewCustomerForm({ ...newCustomerForm, creditLimit: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-white font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Address / Shop / Area"
                    value={newCustomerForm.address}
                    onChange={(e) =>
                      setNewCustomerForm({ ...newCustomerForm, address: e.target.value })
                    }
                    className="px-2.5 py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={quickAddLoading}
                  className="w-full min-h-[44px] py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1 shadow-xs active:scale-[0.98]"
                >
                  {quickAddLoading ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Save &amp; Select Customer (محفوظ اور منتخب کریں)</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div>
                {/* Search Bar */}
                <div className="relative mb-2">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search Customer by Name or Mobile (نام یا موبائل تلاش کریں)..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-amber-500 text-slate-900 dark:text-white"
                  />
                </div>

                {/* Dropdown / Selection List */}
                <div className="max-h-40 overflow-y-auto space-y-1 pr-1 border border-slate-200 dark:border-slate-800 rounded-xl p-1 bg-white dark:bg-slate-900">
                  {loadingCustomers ? (
                    <div className="p-3 text-center text-xs text-slate-400">Loading Khata accounts...</div>
                  ) : filteredCustomers.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-500">
                      No matching customer found.{' '}
                      <button
                        type="button"
                        onClick={() => setShowQuickAddCustomer(true)}
                        className="text-amber-600 dark:text-amber-400 font-bold hover:underline"
                      >
                        + Register as new
                      </button>
                    </div>
                  ) : (
                    (filteredCustomers || []).map((c) => {
                      const isSelected = selectedKhataCustomer?._id === c._id;
                      return (
                        <div
                          key={c._id}
                          onClick={() => handleSelectCustomer(c)}
                          className={`p-2 rounded-lg cursor-pointer flex items-center justify-between text-xs transition ${
                            isSelected
                              ? 'bg-amber-500 text-white font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div>
                            <div className="font-bold flex items-center space-x-1.5">
                              <span>{c.name}</span>
                              {c.totalDebt > 0 && (
                                <span
                                  className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                                    isSelected
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                  }`}
                                >
                                  Udhar
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-[10px] ${
                                isSelected ? 'text-amber-100' : 'text-slate-400'
                              }`}
                            >
                              {c.phone} {c.address ? `• ${c.address}` : ''}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono font-black">
                              Balance: {formatCurrency(c.totalDebt || 0)}
                            </div>
                            <div
                              className={`text-[10px] ${
                                isSelected ? 'text-amber-100' : 'text-slate-400'
                              }`}
                            >
                              Limit: {c.creditLimit > 0 ? formatCurrency(c.creditLimit) : 'No Limit'}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Selected Khata Customer Ledger Summary */}
            {selectedKhataCustomer && (
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-amber-300 dark:border-amber-800 space-y-1.5 text-xs animate-fadeIn">
                <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200">
                  <span className="flex items-center space-x-1">
                    <User className="w-3.5 h-3.5 text-amber-600" />
                    <span>Selected Account:</span>
                  </span>
                  <span className="text-amber-700 dark:text-amber-400 font-extrabold">
                    {selectedKhataCustomer.name} ({selectedKhataCustomer.phone})
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Current Outstanding Udhar (سابقہ ادھار):</span>
                  <span className="font-semibold">{formatCurrency(khataCurrentDebt)}</span>
                </div>
                <div className="flex justify-between text-amber-700 dark:text-amber-400 font-bold">
                  <span>
                    {paymentMethod === 'SPLIT'
                      ? '+ Remaining Added to Khata (باقی کھاتہ ادھار):'
                      : '+ This Bill Added (نیا بل شامل):'}
                  </span>
                  <span>+{formatCurrency(khataAddAmount)}</span>
                </div>
                <div className="flex justify-between font-black text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span>Total New Balance Due (کل بقایا رقم):</span>
                  <span className="text-sm text-red-600 dark:text-red-400">
                    {formatCurrency(khataProjectedDebt)}
                  </span>
                </div>

                {isKhataLimitExceeded && (
                  <div className="mt-2 p-2 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg flex items-center space-x-1.5 text-[11px] text-red-700 dark:text-red-300 font-bold">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 text-red-600" />
                    <span>
                      Exceeds Credit Limit of {formatCurrency(khataLimit)} by{' '}
                      {formatCurrency(khataProjectedDebt - khataLimit)}! Please adjust bill or extend limit.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Walk-in Customer Info (For Cash/JazzCash/Bank) */}
        {paymentMethod !== 'KHATA' && paymentMethod !== 'SPLIT' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Customer Name (اختیاری)
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
                className="w-full px-2.5 py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Customer Mobile (+92) (اختیاری)
              </label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-2.5 py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>
        )}

        {/* Order Notes */}
        <div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Order / Bill Note (Optional)..."
            className="w-full px-3 py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none text-slate-900 dark:text-white"
          />
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col-reverse sm:flex-row items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={() => onClose && onClose()}
            className="w-full sm:w-1/3 min-h-[46px] py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl text-xs active:scale-[0.97] transition flex items-center justify-center"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isProcessing || ((paymentMethod === 'KHATA' || paymentMethod === 'SPLIT') && isKhataLimitExceeded)}
            onClick={() => handleProcessOrder()}
            className={`w-full sm:w-2/3 min-h-[46px] py-3 px-4 disabled:opacity-50 text-white font-extrabold rounded-xl text-sm shadow-md flex items-center justify-center space-x-2 active:scale-[0.97] transition ${
              paymentMethod === 'KHATA'
                ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-500/20'
                : paymentMethod === 'SPLIT'
                ? 'bg-teal-600 hover:bg-teal-700 shadow-teal-500/20'
                : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
            }`}
          >
            {isProcessing ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>
                  {paymentMethod === 'KHATA'
                    ? 'Confirm Khata (Udhar) Sale'
                    : paymentMethod === 'SPLIT'
                    ? `Confirm (${formatCurrency(splitCashNum)} Cash + ${formatCurrency(splitRemainingNum)} Khata)`
                    : 'Confirm & Complete Sale'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default PaymentModal;
