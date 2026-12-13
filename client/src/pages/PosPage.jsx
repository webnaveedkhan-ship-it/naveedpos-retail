import React, { useState, useEffect, useCallback } from 'react';
import ProductGrid from '../components/pos/ProductGrid';
import CartPane from '../components/pos/CartPane';
import PaymentModal from '../components/pos/PaymentModal';
import ReceiptModal from '../components/pos/ReceiptModal';
import QuickAddProductModal from '../components/pos/QuickAddProductModal';
import CashDrawerModal from '../components/pos/CashDrawerModal';
import SalesReturnModal from '../components/pos/SalesReturnModal';
import MobileBottomSheet from '../components/common/MobileBottomSheet';
import { productService } from '../services/api';
import { cacheProducts, getCachedProducts } from '../utils/offlineDb';
import { getSafeImageUrl, handleImageError } from '../utils/offlineImage';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/currency';
import {
  useBarcodeScanner,
  parseBarcodePayload,
  isProductExpired,
  playScanBeep,
  playErrorBeep,
} from '../utils/barcodeScanner';
import {
  ShoppingCart,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  PlusCircle,
  X,
  Barcode,
  Sparkles,
  Plus,
} from 'lucide-react';

const PosPage = () => {
  const { user, businessType: authBusinessType } = useAuth();
  const activeBusinessType = (user?.businessType || authBusinessType || localStorage.getItem('naveedpos_business_type') || 'GENERAL_STORE').toUpperCase();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(['All']);
  const [activeCategory, setActiveCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isCashDrawerOpen, setIsCashDrawerOpen] = useState(false);
  const [isSalesReturnOpen, setIsSalesReturnOpen] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [receiptInitialTab, setReceiptInitialTab] = useState('RECEIPT');
  const [successToast, setSuccessToast] = useState(null);
  const [expiryAlertToast, setExpiryAlertToast] = useState(null);
  const [pendingQuickAddBarcode, setPendingQuickAddBarcode] = useState(null);
  const [newBarcodeNotification, setNewBarcodeNotification] = useState(null);

  const {
    cartItems,
    addToCart,
    totalItemCount,
    subtotal,
    discountType,
    discountValue,
    discountAmount,
    grandTotal,
    restaurantOrderType,
    restaurantTableNumber,
    restaurantOrderNote,
    ensureCartToken,
  } = useCart();

  const tenantId = user?.tenantId || user?._id || localStorage.getItem('naveedpos_tenant_id') || 'default_store';

  const fetchCatalog = useCallback(async () => {
    let hadCached = false;
    try {
      // Cache-first immediate hydration so POS counter renders instantaneously
      const cached = await getCachedProducts(tenantId, activeBusinessType);
      if (cached && cached.length > 0) {
        hadCached = true;
        setProducts(cached);
        const cachedCats = cached.map((p) => p.category).filter(Boolean);
        setCategories(['All', ...Array.from(new Set(cachedCats))]);
        setLoading(false);
      }

      const [prodRes, catRes] = await Promise.all([
        productService.getProducts({ all: 'true', businessType: activeBusinessType }),
        productService.getCategories({ businessType: activeBusinessType }),
      ]);
      const productList = Array.isArray(prodRes?.data?.products) ? prodRes.data.products : [];
      setProducts(productList);

      if (productList.length > 0) {
        cacheProducts(tenantId, productList).catch(() => {});
      }

      const distinctProdCats = productList.map((p) => p.category).filter(Boolean);
      const metaCats = Array.isArray(catRes?.data?.categories) ? catRes.data.categories.filter(Boolean) : [];
      const distinct = Array.from(new Set([...distinctProdCats, ...metaCats]));
      setCategories(['All', ...distinct]);
    } catch (err) {
      if (!hadCached) {
        console.warn('Network issue fetching POS catalog:', err);
        setProducts([]);
        setCategories(['All']);
      }
    } finally {
      setLoading(false);
    }
  }, [activeBusinessType, tenantId]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  // Sync catalog whenever store comes back online or offline queue deducts stock
  useEffect(() => {
    const handleReconnected = () => fetchCatalog();
    const handleQueueChanged = () => fetchCatalog();
    window.addEventListener('online', handleReconnected);
    window.addEventListener('offline-queue-changed', handleQueueChanged);
    return () => {
      window.removeEventListener('online', handleReconnected);
      window.removeEventListener('offline-queue-changed', handleQueueChanged);
    };
  }, [fetchCatalog]);

  // Listen for global open-add-product event
  useEffect(() => {
    const handleOpenAdd = () => setIsQuickAddOpen(true);
    window.addEventListener('open-add-product', handleOpenAdd);
    return () => window.removeEventListener('open-add-product', handleOpenAdd);
  }, []);

  const handleSeedDummyProducts = async () => {
    try {
      setLoading(true);
      await productService.seedDummyProducts({ businessType: activeBusinessType, force: true });
      await fetchCatalog();
      setSuccessToast(`Demo ${activeBusinessType} products loaded successfully!`);
      setTimeout(() => setSuccessToast(null), 3000);
    } catch (err) {
      console.error('Failed to load dummy products:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOrderSuccess = (order) => {
    setCompletedOrder(order);
    setReceiptInitialTab('RECEIPT');
    setIsReceiptOpen(true);
    window.dispatchEvent(new CustomEvent('sale-completed', { detail: order }));
    window.dispatchEvent(new CustomEvent('order-completed', { detail: order }));
    window.dispatchEvent(new CustomEvent('dashboard-refresh', { detail: order }));
    if (order?.paymentMethod === 'KHATA') {
      window.dispatchEvent(new CustomEvent('khata-updated', { detail: order }));
    }
    try {
      localStorage.setItem('naveedpos_last_order', JSON.stringify({ order, timestamp: Date.now() }));
    } catch (_) {}
    fetchCatalog();
  };

  const handleOpenKotPreview = () => {
    if (!cartItems || cartItems.length === 0) return;
    const tok = ensureCartToken(tenantId);
    const kotDraftOrder = {
      _id: `kot_preview_${Date.now()}`,
      isKotPreview: true,
      orderNumber: `KOT-${tok.replace('#', '')}`,
      tokenNumber: tok,
      orderType: restaurantOrderType || 'DINE_IN',
      tableNumber: restaurantOrderType === 'DINE_IN' ? restaurantTableNumber : '',
      orderNote: restaurantOrderNote,
      businessType: activeBusinessType,
      cashierName: user?.name || 'Counter',
      createdAt: new Date().toISOString(),
      items: cartItems.map((item) => ({
        title: item.title,
        sku: item.sku,
        quantity: item.quantity,
        price: item.unitPrice || item.price,
        subtotal: item.subtotal,
        servingOption: item.servingOption,
        addons: item.addons,
        kitchenNote: item.kitchenNote,
        kitchenStation: item.kitchenStation || 'Main Kitchen',
      })),
      subtotal,
      discountType,
      discountValue,
      discountAmount,
      grandTotal,
      paymentMethod: 'CASH',
    };
    setCompletedOrder(kotDraftOrder);
    setReceiptInitialTab('KOT');
    setIsReceiptOpen(true);
  };

  // Smart Barcode / QR Scanning Handler (Both Hardware USB/Bluetooth and Camera)
  const handleBarcodeScanned = useCallback(
    async (scannedCode, parsedPayload) => {
      if (!scannedCode) return;
      let rawStr = '';
      if (typeof scannedCode === 'string') {
        rawStr = scannedCode.trim();
      } else if (typeof scannedCode === 'object' && scannedCode?.barcode && typeof scannedCode.barcode === 'string') {
        rawStr = scannedCode.barcode.trim();
      } else {
        return;
      }
      if (!rawStr) return;

      const code = rawStr.toUpperCase();
      const parsed = parsedPayload || parseBarcodePayload(code);
      const cleanCode = (parsed.barcode || code).toUpperCase();

      const normalizeCode = (val) => String(val || '').trim().toUpperCase();
      const stripLeadingZeros = (val) => normalizeCode(val).replace(/^0+/, '');

      const normCode = normalizeCode(code);
      const normClean = normalizeCode(cleanCode);
      const strippedClean = stripLeadingZeros(cleanCode);

      let foundProduct = null;
      let matchedVariant = null;

      // 1. Search in in-memory catalog
      for (const p of products) {
        if (!p) continue;
        const pBarcode = normalizeCode(p.barcode);
        const pSku = normalizeCode(p.sku);
        const pTitle = normalizeCode(p.title || p.name);
        const pGeneric = normalizeCode(p.genericName || p.formulaName);

        if (
          pBarcode === normCode ||
          pSku === normCode ||
          pBarcode === normClean ||
          pSku === normClean ||
          pTitle === normCode ||
          pTitle === normClean ||
          (normCode.length >= 3 && pTitle.includes(normCode)) ||
          (normClean.length >= 3 && pTitle.includes(normClean)) ||
          (pGeneric && (pGeneric === normCode || (normCode.length >= 3 && pGeneric.includes(normCode)))) ||
          (strippedClean.length > 5 && stripLeadingZeros(pBarcode) === strippedClean) ||
          (strippedClean.length > 5 && stripLeadingZeros(pSku) === strippedClean)
        ) {
          foundProduct = p;
          break;
        }

        if (Array.isArray(p.variants)) {
          const v = p.variants.find((vr) => {
            const vSku = normalizeCode(vr.sku);
            const vBarcode = normalizeCode(vr.barcode);
            return (
              vSku === normCode ||
              vBarcode === normCode ||
              vSku === normClean ||
              vBarcode === normClean ||
              (strippedClean.length > 5 && stripLeadingZeros(vSku) === strippedClean) ||
              (strippedClean.length > 5 && stripLeadingZeros(vBarcode) === strippedClean)
            );
          });
          if (v) {
            foundProduct = p;
            matchedVariant = v;
            break;
          }
        }
      }

      // 2. Fallback to API if not loaded in memory
      if (!foundProduct) {
        try {
          const res = await productService.getProducts({
            search: cleanCode,
            businessType: activeBusinessType,
            all: 'true',
          });
          const fetchedList = Array.isArray(res?.data?.products) ? res.data.products : [];
          foundProduct = fetchedList.find((p) => {
            const pBarcode = normalizeCode(p.barcode);
            const pSku = normalizeCode(p.sku);
            const pTitle = normalizeCode(p.title || p.name);
            return (
              pBarcode === normCode ||
              pSku === normCode ||
              pBarcode === normClean ||
              pSku === normClean ||
              pTitle === normCode ||
              (normCode.length >= 3 && pTitle.includes(normCode)) ||
              (strippedClean.length > 5 && stripLeadingZeros(pBarcode) === strippedClean)
            );
          });
          if (foundProduct) {
            setProducts((prev) => [foundProduct, ...(Array.isArray(prev) ? prev : [])]);
          }
        } catch (_) {}
      }

      if (foundProduct) {
        // Expiry check (strict block for Pharmacy & Supermarket)
        if (
          isProductExpired(foundProduct) ||
          (matchedVariant && isProductExpired(matchedVariant))
        ) {
          playErrorBeep();
          const expDate = foundProduct.expiryDate
            ? new Date(foundProduct.expiryDate).toLocaleDateString()
            : 'Expired date';
          setExpiryAlertToast(
            `⚠️ Expired Item Blocked: "${foundProduct.title}" (Expired on ${expDate}). Cannot sell expired stock!`
          );
          setTimeout(() => setExpiryAlertToast(null), 6000);
          return { found: true, expired: true, product: foundProduct };
        }

        // Add 1 unit / increment quantity in active cart
        playScanBeep();
        addToCart(foundProduct, 1, 'unit', matchedVariant);
        setNewBarcodeNotification(null);
        setSuccessToast({
          title: matchedVariant ? `${foundProduct.title} (${matchedVariant.size || matchedVariant.color})` : foundProduct.title,
          price: matchedVariant?.price || foundProduct.price || foundProduct.salePrice,
          image: foundProduct.image || foundProduct.imageUrl,
          barcode: foundProduct.barcode || foundProduct.sku,
        });
        setTimeout(() => setSuccessToast(null), 3500);
        return { found: true, product: foundProduct, variant: matchedVariant };
      }

      // Barcode NOT in store catalog yet: Prompt 1-Tap Quick Add Product
      playErrorBeep();
      const newBarcodeData = {
        barcode: cleanCode,
        sku: cleanCode,
        batchNumber: parsed.batchNumber || '',
        expiryDate: parsed.expiryDate || '',
      };
      setPendingQuickAddBarcode(newBarcodeData);
      setNewBarcodeNotification({
        code: cleanCode,
        parsedData: newBarcodeData,
      });
      setIsQuickAddOpen(true);
      return { found: false, code: cleanCode, parsedData: newBarcodeData };
    },
    [products, addToCart, activeBusinessType]
  );

  // Global Hardware USB / Bluetooth Keyboard-Wedge Scanner Listener
  useBarcodeScanner(handleBarcodeScanned, {
    enabled: !isPaymentOpen && !isQuickAddOpen && !isSalesReturnOpen && !isCashDrawerOpen,
  });

  // Consume any barcode scanned from another store page (Dashboard, Inventory, Khata, Billing, etc.)
  const consumedGlobalScanRef = React.useRef(null);
  useEffect(() => {
    if (loading || !products || products.length === 0) return;
    let pending = null;
    try {
      const raw = sessionStorage.getItem('naveedpos_pending_scan');
      if (raw) {
        pending = JSON.parse(raw);
      }
    } catch (_) {}

    if (!pending?.code) return;
    // Ignore stale scans older than 15 seconds or already consumed
    if (Date.now() - Number(pending.ts || 0) > 15000) {
      try {
        sessionStorage.removeItem('naveedpos_pending_scan');
      } catch (_) {}
      return;
    }
    const scanKey = `${pending.code}_${pending.ts}`;
    if (consumedGlobalScanRef.current === scanKey) return;
    consumedGlobalScanRef.current = scanKey;
    try {
      sessionStorage.removeItem('naveedpos_pending_scan');
    } catch (_) {}
    handleBarcodeScanned(pending.code, pending.parsedPayload);
  }, [loading, products, handleBarcodeScanned]);

  const handleProductCreated = (newProduct) => {
    if (!newProduct) return;
    setProducts((prev) => [newProduct, ...(Array.isArray(prev) ? prev.filter((p) => p._id !== newProduct._id) : [])]);
    setActiveCategory('All');
    if (newProduct.category && !(categories || []).includes(newProduct.category)) {
      setCategories((prev) => [...(Array.isArray(prev) ? prev : ['All']), newProduct.category]);
    }
    if (Number(newProduct.stockQuantity || newProduct.stock || 1) > 0) {
      addToCart(newProduct, 1);
    }
    playScanBeep();
    setSuccessToast({
      title: newProduct.title,
      price: newProduct.price || newProduct.salePrice,
      image: newProduct.image || newProduct.imageUrl,
      isNew: true,
    });
    setPendingQuickAddBarcode(null);
    setNewBarcodeNotification(null);
    setTimeout(() => setSuccessToast(null), 4000);
    window.dispatchEvent(new CustomEvent('inventory-updated', { detail: newProduct }));
    fetchCatalog();
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden overflow-x-hidden relative">
      {/* Visual Product Grid */}
      <ProductGrid
        products={products}
        categories={categories}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        loading={loading}
        onOpenQuickAdd={(scannedCode, parsedData) => {
          if (typeof scannedCode === 'string' && scannedCode.trim()) {
            const clean = scannedCode.trim();
            setPendingQuickAddBarcode(parsedData || { barcode: clean, sku: clean });
          } else {
            setPendingQuickAddBarcode(null);
          }
          setIsQuickAddOpen(true);
        }}
        onOpenSalesReturn={() => setIsSalesReturnOpen(true)}
        onOpenCashDrawer={() => setIsCashDrawerOpen(true)}
        onOpenMobileCart={() => setIsMobileCartOpen(true)}
        onSeedDummyProducts={() => handleSeedDummyProducts()}
        onScanBarcode={handleBarcodeScanned}
        businessType={activeBusinessType}
      />

      {/* Desktop Cart Pane (Visible on lg and larger) */}
      <div className="hidden lg:block h-full">
        <CartPane
          onOpenPayment={() => setIsPaymentOpen(true)}
          onOpenKotPreview={handleOpenKotPreview}
          onOpenQuickAdd={() => {
            setPendingQuickAddBarcode(null);
            setIsQuickAddOpen(true);
          }}
        />
      </div>

      {/* 1-Tap Notification: New Barcode — Add to Catalog Once */}
      {newBarcodeNotification && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white border-2 border-amber-500/80 px-4 py-2.5 rounded-2xl shadow-2xl flex flex-col sm:flex-row items-center gap-3 animate-fadeIn max-w-lg backdrop-blur-md">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 flex-shrink-0">
              <Barcode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-amber-400 text-[10px] uppercase font-black tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>New Barcode — Add to Catalog Once</span>
              </div>
              <div className="text-xs font-bold text-slate-200 truncate">
                Code: <span className="font-mono text-amber-300 font-extrabold">{String(newBarcodeNotification.code || '')}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => {
                setPendingQuickAddBarcode(newBarcodeNotification.parsedData);
                setIsQuickAddOpen(true);
              }}
              className="px-3 py-1.5 text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl shadow-md transition active:scale-95 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
            <button
              type="button"
              onClick={() => setNewBarcodeNotification(null)}
              className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Strict Expired Item Alert Toast */}
      {expiryAlertToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-rose-950/95 text-rose-200 border-2 border-rose-500 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs sm:text-sm font-black animate-fadeIn max-w-md">
          <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0 animate-bounce" />
          <span className="flex-1">{expiryAlertToast}</span>
          <button
            type="button"
            onClick={() => setExpiryAlertToast(null)}
            className="p-1 hover:bg-rose-900 rounded-lg text-rose-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Rich Success Notification Toast (With Saved Product Photo Preview) */}
      {successToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-2xl shadow-2xl flex items-center space-x-3 text-xs font-bold animate-fadeIn border border-emerald-500/50 backdrop-blur-md max-w-sm">
          {typeof successToast === 'object' && successToast.image ? (
            <img
              src={getSafeImageUrl(successToast.image, '', successToast.title)}
              alt={successToast.title}
              className="w-9 h-9 rounded-xl object-cover border border-emerald-500/40 flex-shrink-0"
              onError={(e) => handleImageError(e, '', successToast.title)}
            />
          ) : (
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 flex-shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          )}

          <div className="truncate flex-1">
            <div className="text-emerald-400 text-[10px] uppercase font-black tracking-wider flex items-center gap-1">
              <span>{successToast.isNew ? 'Catalog Updated' : 'Scanned & Added'}</span>
            </div>
            <div className="font-extrabold text-white text-xs truncate">
              {typeof successToast === 'object' ? successToast.title : successToast}
            </div>
            {typeof successToast === 'object' && successToast.price && (
              <div className="text-[11px] font-mono text-slate-300">
                {typeof successToast.price === 'number' ? formatCurrency(successToast.price) : successToast.price}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Checkout Action Bar (Visible only on Mobile < lg) */}
      {totalItemCount > 0 && (
        <div className="lg:hidden fixed bottom-16 md:bottom-3 inset-x-2 md:inset-x-auto md:right-4 md:w-96 bg-slate-900/95 backdrop-blur-xl border border-slate-800/80 px-4 py-2.5 flex items-center justify-between z-30 shadow-2xl rounded-2xl">
          <div
            onClick={() => setIsMobileCartOpen(true)}
            className="flex items-center space-x-2.5 cursor-pointer active:opacity-80"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">
                {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} in cart
              </div>
              <div className="text-sm font-black text-white">
                Total: {formatCurrency(grandTotal)}
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsPaymentOpen(true)}
            className="min-h-[44px] py-2.5 px-5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 active:scale-[0.97] transition flex items-center space-x-1.5"
          >
            <span>Charge / Bill</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile Cart Bottom Sheet */}
      <MobileBottomSheet
        isOpen={isMobileCartOpen}
        onClose={() => setIsMobileCartOpen(false)}
        title="Current Order Cart"
        subtitle={`${totalItemCount} items • ${formatCurrency(grandTotal)}`}
      >
        <div className="-m-5">
          <CartPane
            onOpenPayment={() => {
              setIsMobileCartOpen(false);
              setIsPaymentOpen(true);
            }}
            onOpenKotPreview={() => {
              setIsMobileCartOpen(false);
              handleOpenKotPreview();
            }}
          />
        </div>
      </MobileBottomSheet>

      {/* Quick Add Product Modal */}
      <QuickAddProductModal
        isOpen={isQuickAddOpen}
        onClose={() => {
          setIsQuickAddOpen(false);
          setPendingQuickAddBarcode(null);
        }}
        onProductCreated={handleProductCreated}
        initialBarcode={pendingQuickAddBarcode?.barcode}
        initialData={pendingQuickAddBarcode}
      />

      {/* Day-End Cash Drawer Reconciliation (Sham ka Hisaab) */}
      <CashDrawerModal
        isOpen={isCashDrawerOpen}
        onClose={() => setIsCashDrawerOpen(false)}
      />

      {/* Payment Processing Modal (Renders as mobile bottom sheet on phones) */}
      <PaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        onOrderCompleted={handleOrderSuccess}
      />

      {/* Thermal Receipt & KOT Print Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        order={completedOrder}
        initialTab={receiptInitialTab}
      />

      {/* Universal Sales Return Modal */}
      <SalesReturnModal
        isOpen={isSalesReturnOpen}
        onClose={() => setIsSalesReturnOpen(false)}
        onReturnSuccess={() => {
          fetchCatalog();
          setSuccessToast('Return processed! Stock restored in catalog.');
          setTimeout(() => setSuccessToast(null), 4000);
        }}
      />
    </div>
  );
};

export default PosPage;
