import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { productService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/currency';
import StockBadge from '../components/inventory/StockBadge';
import ProductModal from '../components/inventory/ProductModal';
import BarcodeCameraModal from '../components/common/BarcodeCameraModal';
import {
  useBarcodeScanner,
  parseBarcodePayload,
  playScanBeep,
  playErrorBeep,
} from '../utils/barcodeScanner';
import {
  Package,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Edit2,
  Trash2,
  ArrowUpDown,
  CheckCircle,
  Barcode,
  Zap,
  Layers,
  Camera,
  Sparkles,
  X,
} from 'lucide-react';

const getIndustryBadge = () => ({
  label: '🛒 Supermart & Cash & Carry',
  cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
});

const InventoryPage = () => {
  const { user, isAdmin, businessType: authBusinessType } = useAuth();
  const activeBusinessType = (user?.businessType || authBusinessType || localStorage.getItem('naveedpos_business_type') || 'GENERAL_STORE').toUpperCase();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(['All']);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [notification, setNotification] = useState(null);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [highlightedProductId, setHighlightedProductId] = useState(null);
  const [pendingBarcodeData, setPendingBarcodeData] = useState(null);
  const [newBarcodeNotification, setNewBarcodeNotification] = useState(null);

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // Smart Barcode / QR Scanning Handler (Both Hardware USB/Bluetooth and Camera)
  const processInventoryScan = useCallback(
    async (scannedCode, parsedPayload) => {
      if (!scannedCode) return;
      const code = String(scannedCode).trim().toUpperCase();
      const parsed = parsedPayload || parseBarcodePayload(code);
      const cleanCode = (parsed.barcode || code).toUpperCase();

      const normalizeCode = (val) => String(val || '').trim().toUpperCase();
      const stripLeadingZeros = (val) => normalizeCode(val).replace(/^0+/, '');

      const normCode = normalizeCode(code);
      const normClean = normalizeCode(cleanCode);
      const strippedClean = stripLeadingZeros(cleanCode);

      let foundProduct = null;

      // 1. Check loaded products first
      for (const p of products) {
        if (!p) continue;
        const pBarcode = normalizeCode(p.barcode);
        const pSku = normalizeCode(p.sku);

        if (
          pBarcode === normCode ||
          pSku === normCode ||
          pBarcode === normClean ||
          pSku === normClean ||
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
            break;
          }
        }
      }

      // 2. If not found in current page, query API to see if it exists in store catalog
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
            return (
              pBarcode === normCode ||
              pSku === normCode ||
              pBarcode === normClean ||
              pSku === normClean ||
              (strippedClean.length > 5 && stripLeadingZeros(pBarcode) === strippedClean)
            );
          });
          if (foundProduct) {
            setProducts((prev) => [foundProduct, ...(Array.isArray(prev) ? prev : [])]);
          }
        } catch (_) {}
      }

      // 3. If found: Open / Highlight for fast stock addition or editing
      if (foundProduct) {
        playScanBeep();
        setHighlightedProductId(foundProduct._id);
        setSearchTerm(cleanCode);
        setPage(1);
        setEditingProduct(foundProduct);
        setPendingBarcodeData(null);
        setNewBarcodeNotification(null);
        setIsModalOpen(true);
        showNotification(
          `Scanned: "${foundProduct.title}" — Opened for quick stock update`,
          'success'
        );
        setTimeout(() => setHighlightedProductId(null), 6000);
        return;
      }

      // 4. If NOT found: Show "New Barcode — Add to Catalog Once"
      playErrorBeep();
      const newBarcodeData = {
        barcode: cleanCode,
        sku: cleanCode,
        batchNumber: parsed.batchNumber || '',
        expiryDate: parsed.expiryDate || '',
      };
      setPendingBarcodeData(newBarcodeData);
      setEditingProduct(null);
      setNewBarcodeNotification({
        code: cleanCode,
        parsedData: newBarcodeData,
      });
      setIsModalOpen(true);
      showNotification(
        `New Barcode: ${cleanCode} — Add to Catalog Once`,
        'info'
      );
    },
    [products, activeBusinessType]
  );

  // Physical Barcode Scanner listener (USB / Bluetooth) on Inventory
  useBarcodeScanner((code, parsed) => processInventoryScan(code, parsed), {
    enabled: !isModalOpen && !isCameraScannerOpen,
    minLength: 3,
  });

  // Live Camera Scanner callback
  const handleCameraScanned = (scannedCode, parsed) => {
    processInventoryScan(scannedCode, parsed);
  };

  const safeProducts = Array.isArray(products) ? products.filter(Boolean) : [];

  const handleSeedDummyProducts = async () => {
    try {
      setSeedingDemo(true);
      const res = await productService.seedDummyProducts({ businessType: activeBusinessType, force: true });
      showNotification(res.data?.message || 'Authentic Pakistani retail demo products loaded successfully');
      await fetchProducts();
      await fetchCategories();
    } catch (err) {
      console.error('Failed to load dummy products:', err);
      showNotification('Failed to load demo products', 'error');
    } finally {
      setSeedingDemo(false);
    }
  };

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 15,
        search: debouncedSearch,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        businessType: activeBusinessType,
        lowStock: lowStockOnly ? 'true' : 'false',
      };

      const res = await productService.getProducts(params);
      if (res.data?.success) {
        const list = Array.isArray(res.data.products) ? res.data.products : [];
        setProducts(list);
        setTotalPages(res.data.totalPages || 1);
        setTotalCount(res.data.total || list.length);
      } else {
        setProducts([]);
      }
    } catch (err) {
      console.error('Error fetching inventory:', err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, selectedCategory, activeBusinessType, lowStockOnly]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await productService.getCategories({ businessType: activeBusinessType });
      if (res.data?.success) {
        const rawCats = Array.isArray(res.data.categories) ? res.data.categories : [];
        setCategories(['All', ...rawCats.filter(Boolean)]);
      } else {
        setCategories(['All']);
      }
    } catch (err) {
      console.error('Error fetching categories:', err);
      setCategories(['All']);
    }
  }, [activeBusinessType]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // Handle direct navigation shortcuts (?action=add, ?action=scan, or custom event)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (action === 'add' || params.get('add') === 'true') {
      setEditingProduct(null);
      setIsModalOpen(true);
    } else if (action === 'scan' || params.get('scan') === 'true') {
      setIsCameraScannerOpen(true);
    }

    const handleOpenAdd = () => {
      setEditingProduct(null);
      setIsModalOpen(true);
    };
    const handleOpenScan = () => {
      setIsCameraScannerOpen(true);
    };

    window.addEventListener('open-add-product', handleOpenAdd);
    window.addEventListener('open-inventory-scan', handleOpenScan);
    return () => {
      window.removeEventListener('open-add-product', handleOpenAdd);
      window.removeEventListener('open-inventory-scan', handleOpenScan);
    };
  }, []);

  const handleSaveProduct = async (formData, id) => {
    try {
      if (id) {
        await productService.updateProduct(id, formData);
        showNotification('Product updated successfully');
      } else {
        await productService.createProduct(formData);
        showNotification('Product created successfully');
      }
      fetchProducts();
      fetchCategories();
    } catch (err) {
      console.error('Save product error:', err);
      throw err;
    }
  };

  const handleDeleteProduct = async (id, title) => {
    if (window.confirm(`Are you sure you want to remove "${title}" from inventory?`)) {
      try {
        await productService.deleteProduct(id);
        showNotification(`"${title}" has been removed`);
        fetchProducts();
      } catch (err) {
        alert(err.response?.data?.message || 'Failed to delete product');
      }
    }
  };

  return (
    <div className="flex-1 p-3 sm:p-6 overflow-y-auto bg-slate-50 dark:bg-slate-950 animate-fadeIn">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Package className="w-6 h-6 text-brand-600" />
            Inventory &amp; Product Catalog
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage product items, prices, barcodes, industry variants, and low-stock alerts ({totalCount} total products)
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <Link
            to="/products/barcode-generator"
            className="min-h-[44px] flex items-center space-x-1.5 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl shadow-xs active:scale-[0.97] transition"
            title="Generate & print Code 128 barcode sticker labels"
          >
            <Barcode className="w-4 h-4 text-indigo-600" />
            <span>Barcode Generator</span>
          </Link>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => handleSeedDummyProducts()}
                disabled={seedingDemo}
                className="min-h-[44px] flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-bold text-xs rounded-xl shadow-xs active:scale-[0.97] transition disabled:opacity-50"
                title="Load authentic Pakistani demo products tailored to your store"
              >
                <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{seedingDemo ? 'Loading...' : '⚡ Load Demo Products'}</span>
              </button>

              <button
                onClick={() => {
                  setEditingProduct(null);
                  setIsModalOpen(true);
                }}
                className="min-h-[44px] flex items-center space-x-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 active:scale-[0.97] text-white font-bold text-xs rounded-xl shadow-md shadow-brand-500/20 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Floating Notification */}
      {notification && (
        <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-xl flex items-center text-xs text-emerald-800 dark:text-emerald-300 font-medium animate-fadeIn">
          <CheckCircle className="w-4 h-4 mr-2 text-emerald-600" />
          <span>{notification.message}</span>
        </div>
      )}

      {/* 1-Tap Notification: New Barcode — Add to Catalog Once */}
      {newBarcodeNotification && (
        <div className="mb-4 bg-slate-900/95 text-white border-2 border-amber-500/80 p-3 sm:p-4 rounded-2xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 flex-shrink-0">
              <Barcode className="w-5 h-5" />
            </div>
            <div>
              <div className="text-amber-400 text-[11px] uppercase font-black tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>New Barcode — Add to Catalog Once</span>
              </div>
              <div className="text-xs font-bold text-slate-200">
                Scanned code <span className="font-mono text-amber-300 font-extrabold">{newBarcodeNotification.code}</span> not in store catalog.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setPendingBarcodeData(newBarcodeNotification.parsedData);
                setIsModalOpen(true);
              }}
              className="px-3.5 py-1.5 text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl shadow-md transition active:scale-95 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add to Inventory</span>
            </button>
            <button
              type="button"
              onClick={() => setNewBarcodeNotification(null)}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Filters & Search Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xs mb-6 flex flex-col md:flex-row items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search by title, SKU, or scan barcode..."
            className="w-full min-h-[44px] pl-9 pr-24 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={() => setIsCameraScannerOpen(true)}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[32px] px-2.5 flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-300 dark:border-sky-800 rounded-lg transition active:scale-95 shadow-xs"
            title="Scan physical barcode or QR code with Camera"
          >
            <Camera className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Scan</span>
          </button>
        </div>

        {/* Category Dropdown */}
        <div className="w-full md:w-52">
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white"
          >
            {(Array.isArray(categories) ? categories : ['All']).filter(Boolean).map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : `Category: ${c}`}
              </option>
            ))}
          </select>
        </div>

        {/* Low Stock Toggle */}
        <button
          onClick={() => {
            setLowStockOnly(!lowStockOnly);
            setPage(1);
          }}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 w-full md:w-auto border ${
            lowStockOnly
              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-700'
              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <span>Low Stock Only</span>
        </button>
      </div>

      {/* Main Inventory Card / Table Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Mobile View: Cards */}
        <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {loading && safeProducts.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading inventory records...
            </div>
          ) : safeProducts.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <Package className="w-10 h-10 stroke-1 mx-auto mb-2 text-slate-500" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No products found</p>
              <p className="text-xs text-slate-500 mt-0.5 mb-3">Add your first product to begin billing in POS</p>
              {isAdmin && (
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleSeedDummyProducts()}
                    disabled={seedingDemo}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition active:scale-95 inline-flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <Zap className="w-4 h-4" />
                    <span>{seedingDemo ? 'Loading...' : '⚡ Load Demo Products'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setIsModalOpen(true);
                    }}
                    className="px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-sm transition active:scale-95 inline-flex items-center space-x-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Add Product</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            safeProducts.map((item) => {
              if (!item) return null;
              const prodTitle = item.name || item.title || 'Untitled Item';
              const prodBarcode = item.barcode || item.sku || 'N/A';
              const price = Number(item.salePrice !== undefined ? item.salePrice : item.price || 0);
              const costPrice = Number(item.costPrice || 0);
              const stock = item.stock !== undefined ? item.stock : item.stockQuantity;
              const minAlert = item.minStockAlert !== undefined ? item.minStockAlert : item.lowStockAlert;
              const profit = price - costPrice;
              const marginPct = price > 0 ? ((profit / price) * 100).toFixed(0) : 0;
              const indBadge = getIndustryBadge(item.businessType);

              const isHighlighted = highlightedProductId === item._id;

              return (
                <div
                  key={item._id}
                  id={`product-card-${item._id}`}
                  className={`p-3.5 space-y-2.5 transition duration-300 ${
                    isHighlighted
                      ? 'bg-amber-100/90 dark:bg-amber-950/80 ring-2 ring-amber-500 rounded-2xl shadow-lg'
                      : 'bg-slate-50/50 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white text-sm leading-tight flex items-center gap-1.5">
                        <span>{prodTitle}</span>
                        {isHighlighted && (
                          <span className="text-[10px] font-black bg-amber-500 text-white px-1.5 py-0.5 rounded animate-pulse">
                            🎯 Scanned
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="font-mono font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-[10px] text-slate-700 dark:text-slate-300">
                          {prodBarcode}
                        </span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${indBadge.cls}`}>
                          {indBadge.label}
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          {item.category}
                        </span>
                        {item.variants && item.variants.length > 0 && (() => {
                          const uniqueColors = [...new Set(item.variants.map((v) => v.color).filter(Boolean))];
                          const uniqueSizes = [...new Set(item.variants.map((v) => v.size).filter(Boolean))];
                          return (
                            <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/80">
                              {indBadge.label.split(' ')[0]} {uniqueSizes.length > 0 ? `Sizes: ${uniqueSizes.join(', ')}` : `${item.variants.length} variants`}
                              {uniqueColors.length > 0 ? ` • Colors: ${uniqueColors.join(', ')}` : ''}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {(() => {
                          const vPrices = Array.isArray(item.variants)
                            ? item.variants.map((v) => Number(v.price ?? v.salePrice ?? price)).filter((n) => n > 0)
                            : [];
                          if (vPrices.length > 1 && Math.min(...vPrices) !== Math.max(...vPrices)) {
                            return `${formatCurrency(Math.min(...vPrices))} – ${Math.max(...vPrices).toLocaleString()}`;
                          }
                          return formatCurrency(price);
                        })()}
                      </div>
                      {isAdmin && (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          Margin: {marginPct}%
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/80">
                    {item.isAvailable === false ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        Out of Stock (Menu Off)
                      </span>
                    ) : (
                      <StockBadge
                        stockQuantity={stock}
                        lowStockAlert={minAlert}
                      />
                    )}

                    {isAdmin && (
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(item);
                            setIsModalOpen(true);
                          }}
                          className="min-h-[38px] px-3 py-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 rounded-xl active:scale-[0.97] transition flex items-center space-x-1"
                          title="Edit Product"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(item._id, prodTitle)}
                          className="min-h-[38px] px-2.5 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 hover:bg-red-100 dark:bg-red-950/50 rounded-xl active:scale-[0.97] transition flex items-center"
                          title="Delete Product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop View: Full Data Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
              <tr>
                <th className="py-3.5 px-4">Item Details</th>
                <th className="py-3.5 px-4">SKU / Barcode</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Price</th>
                {isAdmin && <th className="py-3.5 px-4">Cost Price</th>}
                {isAdmin && <th className="py-3.5 px-4">Margin</th>}
                <th className="py-3.5 px-4">Stock Level</th>
                {isAdmin && <th className="py-3.5 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && safeProducts.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Loading inventory records...
                  </td>
                </tr>
              ) : safeProducts.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center py-4">
                      <Package className="w-10 h-10 stroke-1 mb-2 text-slate-500" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Your store catalog is empty</p>
                      <p className="text-xs text-slate-500 mt-0.5 mb-3">Add your first product to begin billing in POS</p>
                      {isAdmin && (
                        <div className="flex items-center justify-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(null);
                              setIsModalOpen(true);
                            }}
                            className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-md transition active:scale-95 inline-flex items-center space-x-1.5"
                          >
                            <Plus className="w-4 h-4" />
                            <span>+ Add First Product</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSeedDummyProducts()}
                            disabled={seedingDemo}
                            className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 font-bold text-xs rounded-xl shadow-sm transition active:scale-95 inline-flex items-center space-x-1.5 disabled:opacity-50"
                          >
                            <Zap className="w-4 h-4 text-emerald-600" />
                            <span>{seedingDemo ? 'Loading...' : '⚡ Load Demo Products'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                safeProducts.map((item) => {
                  if (!item) return null;
                  const prodTitle = item.name || item.title || 'Untitled Item';
                  const prodBarcode = item.barcode || item.sku || 'N/A';
                  const price = Number(item.salePrice !== undefined ? item.salePrice : item.price || 0);
                  const costPrice = Number(item.costPrice || 0);
                  const stock = item.stock !== undefined ? item.stock : item.stockQuantity;
                  const minAlert = item.minStockAlert !== undefined ? item.minStockAlert : item.lowStockAlert;
                  const profit = price - costPrice;
                  const marginPct = price > 0 ? ((profit / price) * 100).toFixed(0) : 0;
                  const indBadge = getIndustryBadge(item.businessType);

                  const isHighlighted = highlightedProductId === item._id;

                  return (
                    <tr
                      key={item._id}
                      id={`product-row-${item._id}`}
                      className={`transition duration-300 ${
                        isHighlighted
                          ? 'bg-amber-100/90 dark:bg-amber-950/80 ring-2 ring-amber-500 font-semibold'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-850/60'
                      }`}
                    >
                      {/* Product Name */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{prodTitle}</span>
                          {isHighlighted && (
                            <span className="text-[10px] font-black bg-amber-500 text-white px-1.5 py-0.5 rounded animate-pulse">
                              🎯 Scanned Target
                            </span>
                          )}
                          {item.variants && item.variants.length > 0 && (() => {
                            const uniqueColors = [...new Set(item.variants.map((v) => v.color).filter(Boolean))];
                            const uniqueSizes = [...new Set(item.variants.map((v) => v.size).filter(Boolean))];
                            return (
                              <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/80">
                                {indBadge.label.split(' ')[0]} {uniqueSizes.length > 0 ? `Sizes: ${uniqueSizes.join(', ')}` : `${item.variants.length} variants`}
                                {uniqueColors.length > 0 ? ` • ${uniqueColors.join(', ')}` : ''}
                              </span>
                            );
                          })()}
                        </div>
                        {item.description && (
                          <div className="text-[10px] text-slate-400 truncate max-w-xs">
                            {item.description}
                          </div>
                        )}
                      </td>

                      {/* SKU */}
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-[11px] text-slate-700 dark:text-slate-300">
                          {prodBarcode}
                        </span>
                      </td>

                      {/* Industry & Category */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${indBadge.cls}`}>
                            {indBadge.label}
                          </span>
                          <span className="text-slate-600 dark:text-slate-300 font-medium text-[11px]">
                            {item.category}
                          </span>
                        </div>
                      </td>

                      {/* Price */}
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {(() => {
                          const vPrices = Array.isArray(item.variants)
                            ? item.variants.map((v) => Number(v.price ?? v.salePrice ?? price)).filter((n) => n > 0)
                            : [];
                          if (vPrices.length > 1 && Math.min(...vPrices) !== Math.max(...vPrices)) {
                            return `${formatCurrency(Math.min(...vPrices))} – ${Math.max(...vPrices).toLocaleString()}`;
                          }
                          return formatCurrency(price);
                        })()}
                      </td>

                      {/* Cost Price (Admin) */}
                      {isAdmin && (
                        <td className="py-3 px-4 text-slate-500 font-mono">
                          {formatCurrency(costPrice)}
                        </td>
                      )}

                      {/* Margin (Admin) */}
                      {isAdmin && (
                        <td className="py-3 px-4">
                          <span
                            className={`font-semibold ${
                              profit >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-500'
                            }`}
                          >
                            {marginPct}%
                          </span>
                        </td>
                      )}

                      {/* Stock Level Badge */}
                      <td className="py-3 px-4">
                        {item.isAvailable === false ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            Out of Stock (Menu Off)
                          </span>
                        ) : (
                          <StockBadge
                            stockQuantity={stock}
                            lowStockAlert={minAlert}
                          />
                        )}
                      </td>

                      {/* Actions */}
                      {isAdmin && (
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => {
                                setEditingProduct(item);
                                setIsModalOpen(true);
                              }}
                              className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
                              title="Edit Product"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(item._id, prodTitle)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({totalCount} items)
            </span>
            <div className="flex space-x-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg disabled:opacity-40 font-semibold"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg disabled:opacity-40 font-semibold"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      <ProductModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingProduct(null);
          setPendingBarcodeData(null);
        }}
        onSave={handleSaveProduct}
        product={editingProduct}
        categories={categories}
        initialBarcode={typeof pendingBarcodeData?.barcode === 'string' ? pendingBarcodeData.barcode : ''}
        initialData={pendingBarcodeData}
      />

      {/* Camera Barcode & QR Scanner Modal */}
      <BarcodeCameraModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={handleCameraScanned}
        autoCloseOnScan={true}
        title="Inventory Barcode & QR Scanner"
        subtitle="Scan item to find in inventory or quick edit stock"
      />
    </div>
  );
};

export default InventoryPage;
