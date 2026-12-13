const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Tenant = require('../models/Tenant');
const CustomerKhata = require('../models/CustomerKhata');
const SalesReturn = require('../models/SalesReturn');
const memoryStore = require('../config/memoryStore');
const { normalizeBusinessType } = require('../config/businessModules');

const isMemoryMode = () => Boolean(global.useMemoryStore || !mongoose.connection || mongoose.connection.readyState !== 1);

const normalizePricingTier = (tier) => {
  const val = String(tier || 'WHOLESALE').trim().toUpperCase();
  if (['WHOLESALE', 'RETAIL', 'STANDARD', 'PREMIUM', 'BULK', 'CUSTOM'].includes(val)) {
    return val;
  }
  return 'WHOLESALE';
};

const generateOrderNumber = () => {
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `NPOS-${dateStr}-${rand}`;
};

const generateDailyTokenNumber = async (tenantId, requestedToken = '') => {
  const cleanRequested = String(requestedToken || '').trim();
  if (cleanRequested) {
    const digits = cleanRequested.replace(/[^0-9]/g, '');
    if (digits && cleanRequested.length <= 6) {
      return `#${digits.padStart(2, '0')}`;
    }
    return cleanRequested;
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  let todayOrders = [];
  if (isMemoryMode()) {
    todayOrders = (memoryStore.orders || []).filter(
      (o) =>
        o &&
        (o.tenantId || '').toString() === (tenantId || '').toString() &&
        new Date(o.createdAt || o.offlineCreatedAt || 0) >= startOfDay
    );
  } else {
    todayOrders = await Order.find({
      tenantId,
      createdAt: { $gte: startOfDay },
    })
      .select('tokenNumber')
      .lean();
  }

  let maxNum = 0;
  for (const o of todayOrders) {
    const n = parseInt(String(o?.tokenNumber || '').replace(/[^0-9]/g, ''), 10);
    if (!isNaN(n) && n > maxNum) maxNum = n;
  }
  const nextSeq = Math.max(todayOrders.length, maxNum) + 1;
  return `#${String(nextSeq).padStart(2, '0')}`;
};

const generateReturnNumber = () => {
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RET-${dateStr}-${rand}`;
};

// @desc    Process a new sale/order, handle Khata debt & atomically decrement stock
// @route   POST /api/orders
// @access  Private (Store Admin, Cashier)
const createOrder = async (req, res, next) => {
  try {
    const {
      items,
      subtotal,
      taxRate = 0,
      taxAmount = 0,
      discountType = 'fixed',
      discountValue = 0,
      discountAmount = 0,
      grandTotal,
      paymentMethod = 'CASH',
      paymentDetails = {},
      customer = {},
      notes = '',
      orderType = 'DINE_IN',
      tableNumber = '',
      tokenNumber = '',
      orderNote = '',
      patientName = '',
      doctorName = '',
      biltyNumber = '',
      transportName = '',
      routeArea = '',
      shopName = '',
      partyName = '',
      pricingTier = 'WHOLESALE',
      clientTxnId = '',
      isOfflineSync = false,
      offlineCreatedAt = null,
    } = req.body;

    const tenantId = req.user.tenantId;
    if (!tenantId) {
      return res.status(403).json({ success: false, message: 'No store tenant associated with user' });
    }

    // Idempotency check: if clientTxnId is provided and order already exists, return existing order cleanly
    if (clientTxnId && typeof clientTxnId === 'string' && clientTxnId.trim() !== '') {
      const cleanTxnId = clientTxnId.trim();
      if (isMemoryMode()) {
        const existing = memoryStore.orders.find(
          (o) => (o.tenantId || '').toString() === tenantId.toString() && o.clientTxnId === cleanTxnId
        );
        if (existing) {
          return res.status(200).json({
            success: true,
            message: `Order ${existing.orderNumber} already synced.`,
            order: existing,
            alreadySynced: true,
          });
        }
      } else {
        const existing = await Order.findOne({ tenantId, clientTxnId: cleanTxnId });
        if (existing) {
          return res.status(200).json({
            success: true,
            message: `Order ${existing.orderNumber} already synced.`,
            order: existing,
            alreadySynced: true,
          });
        }
      }
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Order must contain at least one item' });
    }

    let normalizedPaymentMethod = (paymentMethod || 'CASH').toString().toUpperCase();
    if (normalizedPaymentMethod === 'JAZZCASH' || normalizedPaymentMethod === 'EASYPAISA') {
      normalizedPaymentMethod = 'JAZZCASH_EASYPAISA';
    } else if (normalizedPaymentMethod === 'BANK_TRANSFER') {
      normalizedPaymentMethod = 'BANK';
    }

    // 1. Validation for Khata (Udhar) Payment
    let khataCustomer = null;
    const isKhataSale =
      normalizedPaymentMethod === 'KHATA' ||
      (normalizedPaymentMethod === 'SPLIT' && (paymentDetails.khataAmount || 0) > 0);
    const khataAmount =
      normalizedPaymentMethod === 'KHATA'
        ? Number(grandTotal)
        : Number(paymentDetails.khataAmount || 0);

    if (isKhataSale) {
      const khataId = customer.khataId || customer.customerId || customer._id || customer.id;
      const phone = customer.phone?.trim();

      if (!khataId && !phone) {
        return res.status(400).json({
          success: false,
          message: 'Customer information (or selection from Khata ledger) is required for Khata / Udhar sales.',
        });
      }

      if (isMemoryMode()) {
        khataCustomer = memoryStore.khatas.find(
          (k) => (khataId && k._id === khataId) || (phone && k.phone === phone && k.tenantId === tenantId)
        );

        if (!khataCustomer && customer.name && phone) {
          // Inline auto-create customer khata
          khataCustomer = {
            _id: `khata_${Date.now()}`,
            tenantId,
            name: customer.name.trim(),
            phone: phone,
            address: customer.address || '',
            creditLimit: 0,
            totalDebt: 0,
            status: 'active',
            transactions: [],
            createdAt: new Date(),
          };
          memoryStore.khatas.unshift(khataCustomer);
        }
      } else {
        if (khataId) {
          khataCustomer = await CustomerKhata.findOne({ _id: khataId, tenantId });
        } else if (phone) {
          khataCustomer = await CustomerKhata.findOne({ tenantId, phone });
          if (!khataCustomer && customer.name) {
            khataCustomer = await CustomerKhata.create({
              tenantId,
              name: customer.name.trim(),
              phone: phone,
              creditLimit: 0,
              totalDebt: 0,
            });
          }
        }
      }

      if (!khataCustomer) {
        return res.status(404).json({
          success: false,
          message: 'Selected Khata customer account not found in this store.',
        });
      }

      // Check credit limit
      if (khataCustomer.creditLimit > 0) {
        const potentialDebt = khataCustomer.totalDebt + khataAmount;
        if (potentialDebt > khataCustomer.creditLimit) {
          return res.status(400).json({
            success: false,
            message: `Credit Limit Exceeded! Customer limit is Rs. ${khataCustomer.creditLimit.toLocaleString()}. Current debt: Rs. ${khataCustomer.totalDebt.toLocaleString()}. Purchase would exceed limit by Rs. ${(potentialDebt - khataCustomer.creditLimit).toLocaleString()}.`,
          });
        }
      }
    }

    const orderNumber = generateOrderNumber();
    const resolvedTokenNumber = await generateDailyTokenNumber(tenantId, tokenNumber);

    const resolveBaseProductId = (item) => {
      if (item.originalProductId) return item.originalProductId;
      if (typeof item.product === 'string') {
        if (isMemoryMode() && memoryStore.products.some((p) => p._id === item.product)) {
          return item.product;
        }
        if (item.product.includes('_') && !item.product.startsWith('prod_')) {
          return item.product.split('_')[0];
        }
      }
      return item.product;
    };

    // 2. IN-MEMORY STORE PATH
    if (isMemoryMode()) {
      // Stock check, strict expiry guard & discount cap verification
      for (const item of items) {
        const baseId = resolveBaseProductId(item);
        let prod = memoryStore.products.find(
          (p) => (p._id || '').toString() === (baseId || '').toString() && p.tenantId === tenantId
        );
        if (!prod) {
          prod = memoryStore.products.find(
            (p) => (p._id || '').toString() === (baseId || '').toString() || (item.sku && p.sku === item.sku)
          );
        }
        if (!prod) {
          return res.status(404).json({ success: false, message: `Product "${item.title}" not found in catalog.` });
        }

        // Strict expired stock checkout block for Pharmacy & medical items
        if (prod.expiryDate) {
          const expTime = new Date(prod.expiryDate).getTime();
          if (!isNaN(expTime) && expTime < Date.now()) {
            return res.status(400).json({
              success: false,
              message: `Cannot sell expired batch of "${prod.title || prod.name}" (Batch #${prod.batchNumber || 'N/A'}, Expired: ${new Date(prod.expiryDate).toLocaleDateString()}). Expired medicines cannot be dispensed.`,
            });
          }
        }

        // Optional maxDiscountPercent cap verification
        if (discountType === 'percentage' && Number(discountValue) > 0) {
          const maxCap = prod.maxDiscountPercent || item.maxDiscountPercent;
          if (maxCap && Number(discountValue) > Number(maxCap)) {
            return res.status(400).json({
              success: false,
              message: `Maximum permitted discount for "${prod.title || prod.name}" is ${maxCap}%. You specified ${discountValue}%.`,
            });
          }
        }

        const mult = Number(item.unitMultiplier || 1);
        const requiredUnits = Number(item.quantity) * mult;
        const availStock = Number(prod.stock !== undefined ? prod.stock : prod.stockQuantity || 0);
        if (availStock < requiredUnits) {
          return res.status(400).json({
            success: false,
            message: `Insufficient stock for "${prod.name || prod.title}". Requested: ${item.quantity} ${item.soldUnitType || 'units'} (${requiredUnits} box eq.), Available: ${availStock}`,
          });
        }
      }

      for (const item of items) {
        const baseId = resolveBaseProductId(item);
        const prod = memoryStore.products.find(
          (p) => (p._id || '').toString() === (baseId || '').toString()
        );
        if (prod) {
          const mult = Number(item.unitMultiplier || 1);
          const deductUnits = Number(item.quantity) * mult;
          const currentStock = Number(prod.stock !== undefined ? prod.stock : prod.stockQuantity || 0);
          const newStock = Math.max(0, Math.round((currentStock - deductUnits) * 10000) / 10000);
          prod.stock = newStock;
          prod.stockQuantity = newStock;
          if (Array.isArray(prod.variants) && item.sku) {
            const v = prod.variants.find(
              (varItem) => (varItem.sku || '').toUpperCase() === (item.sku || '').toUpperCase()
            );
            if (v) {
              const currentVStock = Number(v.stock !== undefined ? v.stock : v.stockQuantity || 0);
              const newVStock = Math.max(0, Math.round((currentVStock - deductUnits) * 10000) / 10000);
              v.stock = newVStock;
              v.stockQuantity = newVStock;
            }
          }
        }
      }

      let previousDebt = 0;
      let balanceAfter = 0;

      // Process Khata Ledger entry if applicable
      if (isKhataSale && khataCustomer) {
        previousDebt = Number(khataCustomer.totalDebt || 0);
        balanceAfter = Number((previousDebt + khataAmount).toFixed(2));
        khataCustomer.totalDebt = balanceAfter;

        khataCustomer.transactions = khataCustomer.transactions || [];
        const splitPaidNow = Math.max(0, Number((effectiveGrandTotal - khataAmount).toFixed(2)));
        khataCustomer.transactions.unshift({
          _id: `tx_${Date.now()}`,
          type: 'UDHAR_GIVEN',
          amount: khataAmount,
          balanceAfter,
          orderId: `ord_${Date.now()}`,
          orderNumber,
          notes:
            normalizedPaymentMethod === 'SPLIT'
              ? `Split Sale (Bill: Rs. ${effectiveGrandTotal.toLocaleString()}, Paid Now: Rs. ${splitPaidNow.toLocaleString()}, Khata: Rs. ${khataAmount.toLocaleString()})`
              : `POS Udhar Sale (${items.length} items)`,
          date: new Date(),
          recordedBy: req.user._id,
          recordedByName: req.user.name,
        });
      }

      const computedSubtotal =
        subtotal !== undefined && !isNaN(Number(subtotal))
          ? Number(subtotal)
          : items.reduce(
              (sum, item) =>
                sum + (Number(item.subtotal) || Number(item.price || 0) * Number(item.quantity || 1)),
              0
            );
      const effectiveGrandTotal =
        grandTotal !== undefined && !isNaN(Number(grandTotal))
          ? Number(grandTotal)
          : Math.max(0, computedSubtotal - Number(discountAmount || 0));
      const totalCost = items.reduce(
        (sum, item) => sum + (Number(item.costPrice || 0) * Number(item.quantity || 1)),
        0
      );
      const tenant = memoryStore.tenants.find((t) => t._id === tenantId);
      const storeTenantName = tenant ? tenant.name : req.user.tenantName || 'Retail Store';

      const netProfit = Math.round((effectiveGrandTotal - totalCost) * 100) / 100;

      const newOrder = {
        _id: `ord_${Date.now()}`,
        tenantId,
        tenantName: storeTenantName,
        businessType: (req.body.businessType || tenant?.businessType || req.user.businessType || 'GENERAL_STORE').toUpperCase(),
        orderNumber,
        cashier: req.user._id,
        cashierName: req.user.name,
        customer: {
          khataId: khataCustomer ? khataCustomer._id : null,
          name: customer.name || (khataCustomer ? khataCustomer.name : 'Walk-in Customer'),
          phone: customer.phone || (khataCustomer ? khataCustomer.phone : ''),
        },
        items: items.map((i) => ({
          product: resolveBaseProductId(i),
          title: i.title,
          sku: i.sku,
          price: Number(i.price),
          costPrice: Number(i.costPrice || 0),
          quantity: Number(i.quantity),
          subtotal: Number(i.subtotal || i.price * i.quantity),
          size: i.size || '',
          color: i.color || '',
          servingOption: i.servingOption || '',
          addons: Array.isArray(i.addons) ? i.addons : [],
          kitchenNote: i.kitchenNote || '',
          genericName: i.genericName || i.formulaName || '',
          strength: i.strength || '',
          batchNumber: i.batchNumber || '',
          expiryDate: i.expiryDate || null,
          soldUnitType: i.soldUnitType || 'Box',
          unitMultiplier: Number(i.unitMultiplier || 1),
          stripsPerBox: Number(i.stripsPerBox || 1),
          tabletsPerStrip: Number(i.tabletsPerStrip || 1),
          maxDiscountPercent: Number(i.maxDiscountPercent || 0),
          piecesPerCarton: Number(i.piecesPerCarton || i.cartonSize || 1),
          pricingTier: normalizePricingTier(i.pricingTier || req.body.pricingTier || pricingTier),
        })),
        subtotal: computedSubtotal,
        taxRate: 0, // Zero Sales Tax
        taxAmount: 0,
        discountType,
        discountValue: Number(discountValue),
        discountAmount: Number(discountAmount),
        grandTotal: effectiveGrandTotal,
        total: effectiveGrandTotal,
        totalCost,
        netProfit,
        paymentMethod: normalizedPaymentMethod,
        paymentDetails: {
          ...paymentDetails,
          previousDebt,
          balanceAfter,
          khataAmount: isKhataSale ? khataAmount : 0,
        },
        orderType: (orderType || 'DINE_IN').toString().toUpperCase(),
        tableNumber: (tableNumber || '').toString().trim(),
        tokenNumber: resolvedTokenNumber,
        patientName: (patientName || req.body.patientName || customer?.patientName || '').toString().trim(),
        doctorName: (doctorName || req.body.doctorName || customer?.doctorName || '').toString().trim(),
        biltyNumber: (req.body.biltyNumber || biltyNumber || '').toString().trim(),
        transportName: (req.body.transportName || transportName || '').toString().trim(),
        routeArea: (req.body.routeArea || routeArea || customer?.routeArea || (khataCustomer ? khataCustomer.routeArea : '') || '').toString().trim(),
        shopName: (req.body.shopName || shopName || customer?.shopName || (khataCustomer ? khataCustomer.shopName : '') || '').toString().trim(),
        partyName: (req.body.partyName || partyName || customer?.name || '').toString().trim(),
        pricingTier: normalizePricingTier(req.body.pricingTier || pricingTier),
        moduleMetadata:
          req.body.moduleMetadata && typeof req.body.moduleMetadata === 'object'
            ? req.body.moduleMetadata
            : {},
        schemaVersion: 1,
        orderNote: orderNote || notes || '',
        status: 'completed',
        notes: orderNote || notes || '',
        clientTxnId: clientTxnId || '',
        isOfflineSync: Boolean(isOfflineSync),
        offlineCreatedAt: offlineCreatedAt ? new Date(offlineCreatedAt) : null,
        createdAt: offlineCreatedAt ? new Date(offlineCreatedAt) : new Date(),
      };

      memoryStore.orders.unshift(newOrder);

      return res.status(201).json({
        success: true,
        message: isKhataSale
          ? `Order ${orderNumber} completed and recorded as Udhar in Khata!`
          : `Order ${orderNumber} completed successfully.`,
        order: newOrder,
        customerKhata: khataCustomer,
      });
    }

    // 3. MONGODB ATOMIC PATH
    const decrementedProducts = [];
    for (const item of items) {
      const baseId = resolveBaseProductId(item);
      const product = await Product.findOne({ _id: baseId, tenantId });
      if (!product) {
        return res.status(404).json({ success: false, message: `Product "${item.title}" not found in your store.` });
      }

      // Strict expired stock checkout block for Pharmacy & medical items
      if (product.expiryDate) {
        const expTime = new Date(product.expiryDate).getTime();
        if (!isNaN(expTime) && expTime < Date.now()) {
          return res.status(400).json({
            success: false,
            message: `Cannot sell expired batch of "${product.name || product.title}" (Batch #${product.batchNumber || 'N/A'}, Expired: ${new Date(product.expiryDate).toLocaleDateString()}). Expired medicines cannot be dispensed.`,
          });
        }
      }

      // Optional maxDiscountPercent cap verification
      if (discountType === 'percentage' && Number(discountValue) > 0) {
        const maxCap = product.maxDiscountPercent || item.maxDiscountPercent;
        if (maxCap && Number(discountValue) > Number(maxCap)) {
          return res.status(400).json({
            success: false,
            message: `Maximum permitted discount for "${product.name || product.title}" is ${maxCap}%. You specified ${discountValue}%.`,
          });
        }
      }

      const mult = Number(item.unitMultiplier || 1);
      const requiredUnits = Number(item.quantity) * mult;
      const availStock = Number(product.stock !== undefined ? product.stock : product.stockQuantity || 0);
      if (availStock < requiredUnits) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product.name || product.title}". Requested: ${item.quantity} ${item.soldUnitType || 'units'} (${requiredUnits} box eq.), Available: ${availStock}`,
        });
      }
    }

    for (const item of items) {
      const baseId = resolveBaseProductId(item);
      const mult = Number(item.unitMultiplier || 1);
      const deductUnits = Number(item.quantity) * mult;
      let updatedProduct;
      // If variant sku matches, atomically decrement variant stock and total stock
      if (item.sku) {
        updatedProduct = await Product.findOneAndUpdate(
          {
            _id: baseId,
            tenantId,
            'variants.sku': item.sku.toUpperCase(),
            $or: [{ stock: { $gte: deductUnits } }, { stockQuantity: { $gte: deductUnits } }],
          },
          {
            $inc: {
              'variants.$.stock': -deductUnits,
              'variants.$.stockQuantity': -deductUnits,
              stock: -deductUnits,
              stockQuantity: -deductUnits,
            },
          },
          { new: true }
        );
      }

      if (!updatedProduct) {
        updatedProduct = await Product.findOneAndUpdate(
          {
            _id: baseId,
            tenantId,
            $or: [{ stock: { $gte: deductUnits } }, { stockQuantity: { $gte: deductUnits } }],
          },
          { $inc: { stock: -deductUnits, stockQuantity: -deductUnits } },
          { new: true }
        );
      }

      if (!updatedProduct) {
        for (const rolledBack of decrementedProducts) {
          await Product.findByIdAndUpdate(rolledBack.id, {
            $inc: { stock: rolledBack.quantity, stockQuantity: rolledBack.quantity },
          });
        }
        return res.status(400).json({ success: false, message: 'Stock update conflict. Please try again.' });
      }
      decrementedProducts.push({ id: baseId, quantity: deductUnits });
    }

    let previousDebt = 0;
    let balanceAfter = 0;

    const computedSubtotal =
      subtotal !== undefined && !isNaN(Number(subtotal))
        ? Number(subtotal)
        : items.reduce(
            (sum, item) =>
              sum + (Number(item.subtotal) || Number(item.price || 0) * Number(item.quantity || 1)),
            0
          );
    const effectiveGrandTotal =
      grandTotal !== undefined && !isNaN(Number(grandTotal))
        ? Number(grandTotal)
        : Math.max(0, computedSubtotal - Number(discountAmount || 0));
    const totalCost = items.reduce(
      (sum, item) => sum + (Number(item.costPrice || 0) * Number(item.quantity || 1)),
      0
    );
    const netProfit = Math.round((effectiveGrandTotal - totalCost) * 100) / 100;

    const order = await Order.create({
      tenantId,
      businessType: normalizeBusinessType(req.body.businessType || req.user?.businessType, 'GENERAL_STORE'),
      orderNumber,
      cashier: req.user._id,
      cashierName: req.user.name,
      customer: {
        khataId: khataCustomer ? khataCustomer._id : null,
        name: customer.name || (khataCustomer ? khataCustomer.name : 'Walk-in Customer'),
        phone: customer.phone || (khataCustomer ? khataCustomer.phone : ''),
      },
      items: items.map((i) => ({
        product: resolveBaseProductId(i),
        title: i.title,
        sku: i.sku,
        price: Number(i.price),
        costPrice: Number(i.costPrice || 0),
        quantity: Number(i.quantity),
        subtotal: Number(i.subtotal || i.price * i.quantity),
        size: i.size || '',
        color: i.color || '',
        servingOption: i.servingOption || '',
        addons: Array.isArray(i.addons) ? i.addons : [],
        kitchenNote: i.kitchenNote || '',
        genericName: i.genericName || i.formulaName || '',
        strength: i.strength || '',
        batchNumber: i.batchNumber || '',
        expiryDate: i.expiryDate || null,
        soldUnitType: i.soldUnitType || 'Box',
        unitMultiplier: Number(i.unitMultiplier || 1),
        stripsPerBox: Number(i.stripsPerBox || 1),
        tabletsPerStrip: Number(i.tabletsPerStrip || 1),
        piecesPerCarton: Number(i.piecesPerCarton || i.cartonSize || 1),
        pricingTier: normalizePricingTier(i.pricingTier || req.body.pricingTier || pricingTier),
        maxDiscountPercent: Number(i.maxDiscountPercent || 0),
      })),
      subtotal: computedSubtotal,
      taxRate: 0, // Zero Sales Tax
      taxAmount: 0,
      discountType,
      discountValue: Number(discountValue),
      discountAmount: Number(discountAmount),
      grandTotal: effectiveGrandTotal,
      totalCost,
      netProfit,
      paymentMethod: normalizedPaymentMethod,
      paymentDetails: {
        ...paymentDetails,
        khataAmount: isKhataSale ? khataAmount : 0,
      },
      orderType: (orderType || 'DINE_IN').toString().toUpperCase(),
      tableNumber: (tableNumber || '').toString().trim(),
      tokenNumber: resolvedTokenNumber,
      patientName: (patientName || req.body.patientName || customer?.patientName || '').toString().trim(),
      doctorName: (doctorName || req.body.doctorName || customer?.doctorName || '').toString().trim(),
      biltyNumber: (biltyNumber || req.body.biltyNumber || '').toString().trim(),
      transportName: (transportName || req.body.transportName || '').toString().trim(),
      routeArea: (routeArea || req.body.routeArea || khataCustomer?.routeArea || '').toString().trim(),
      shopName: (shopName || req.body.shopName || khataCustomer?.shopName || '').toString().trim(),
      partyName: (partyName || req.body.partyName || customer?.name || khataCustomer?.name || '').toString().trim(),
      pricingTier: normalizePricingTier(pricingTier || req.body.pricingTier),
      moduleMetadata:
        req.body.moduleMetadata && typeof req.body.moduleMetadata === 'object'
          ? req.body.moduleMetadata
          : {},
      schemaVersion: 1,
      orderNote: orderNote || notes || '',
      status: 'completed',
      notes: orderNote || notes || '',
      clientTxnId: clientTxnId || '',
      isOfflineSync: Boolean(isOfflineSync),
      offlineCreatedAt: offlineCreatedAt ? new Date(offlineCreatedAt) : null,
      createdAt: offlineCreatedAt ? new Date(offlineCreatedAt) : new Date(),
    });

    // Update Customer Khata if Udhar
    if (isKhataSale && khataCustomer) {
      previousDebt = Number(khataCustomer.totalDebt || 0);
      balanceAfter = Number((previousDebt + khataAmount).toFixed(2));

      khataCustomer.totalDebt = balanceAfter;
      khataCustomer.transactions = khataCustomer.transactions || [];
      const splitPaidNow = Math.max(0, Number((effectiveGrandTotal - khataAmount).toFixed(2)));
      khataCustomer.transactions.unshift({
        type: 'UDHAR_GIVEN',
        amount: khataAmount,
        balanceAfter,
        orderId: order._id,
        orderNumber,
        notes:
          normalizedPaymentMethod === 'SPLIT'
            ? `Split Sale (Bill: Rs. ${effectiveGrandTotal.toLocaleString()}, Paid Now: Rs. ${splitPaidNow.toLocaleString()}, Khata: Rs. ${khataAmount.toLocaleString()})`
            : `POS Udhar Sale (${items.length} items)`,
        date: new Date(),
        recordedBy: req.user._id,
        recordedByName: req.user.name,
      });

      if (typeof khataCustomer.markModified === 'function') {
        khataCustomer.markModified('transactions');
      }
      await khataCustomer.save();

      // Snapshot debt values on order
      order.paymentDetails.previousDebt = previousDebt;
      order.paymentDetails.balanceAfter = balanceAfter;
      await order.save();
    }

    const tenant = await Tenant.findById(tenantId);
    const storeTenantName = tenant ? tenant.name : req.user.tenantName || 'Retail Store';
    const orderObj = order.toObject ? order.toObject() : order;
    orderObj.tenantName = storeTenantName;

    res.status(201).json({
      success: true,
      message: isKhataSale
        ? `Order ${orderNumber} completed and recorded as Udhar in Khata!`
        : `Order ${orderNumber} completed successfully.`,
      order: orderObj,
      customerKhata: khataCustomer,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get order history for tenant
// @route   GET /api/orders
// @access  Private (Store Admin, Cashier)
const getOrders = async (req, res, next) => {
  try {
    const { startDate, endDate, cashier, paymentMethod, search, businessType, page = 1, limit = 20 } = req.query;
    const tenantId = req.user.tenantId;

    if (isMemoryMode()) {
      const tenant = memoryStore.tenants.find((t) => t._id === tenantId);
      const storeTenantName = tenant ? tenant.name : req.user.tenantName || 'Retail Store';

      let filtered = memoryStore.orders.filter((o) => !tenantId || o.tenantId === tenantId || o.tenantId?.toString() === tenantId?.toString());

      if (businessType && businessType !== 'all') {
        const bt = businessType.toUpperCase();
        filtered = filtered.filter((o) => (o.businessType || '').toUpperCase() === bt || !o.businessType);
      }
      if (paymentMethod && paymentMethod !== 'all') {
        filtered = filtered.filter((o) => o.paymentMethod.toUpperCase() === paymentMethod.toUpperCase());
      }
      if (search && search.trim() !== '') {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter((o) => o.orderNumber.toLowerCase().includes(q));
      }

      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 20;
      const skip = (pageNum - 1) * limitNum;
      const paginated = filtered.slice(skip, skip + limitNum).map((o) => ({
        ...o,
        tenantName: o.tenantName || storeTenantName,
      }));

      return res.status(200).json({
        success: true,
        count: paginated.length,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limitNum) || 1,
        currentPage: pageNum,
        orders: paginated,
      });
    }

    const tenant = await Tenant.findById(tenantId);
    const storeTenantName = tenant ? tenant.name : req.user.tenantName || 'Retail Store';

    const query = { tenantId };
    if (paymentMethod && paymentMethod !== 'all') {
      query.paymentMethod = paymentMethod.toUpperCase();
    }
    if (search && search.trim() !== '') {
      query.orderNumber = new RegExp(search.trim(), 'i');
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const total = await Order.countDocuments(query);
    const orders = await Order.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum);
    const ordersWithTenant = (orders || []).map((o) => {
      const obj = o.toObject ? o.toObject() : o;
      obj.tenantName = obj.tenantName || storeTenantName;
      return obj;
    });

    res.status(200).json({
      success: true,
      count: (orders || []).length,
      total: total || 0,
      totalPages: Math.ceil((total || 0) / limitNum) || 1,
      currentPage: pageNum,
      orders: ordersWithTenant,
    });
  } catch (error) {
    next(error);
  }
};

// Helper: Unified Order Lookup by ID, Order Number, or In-Memory identifier without CastErrors
const findOrderByIdentifier = async (identifier, tenantId, orderNumber = '') => {
  const targetId = (identifier || '').toString().trim();
  const targetNum = (orderNumber || '').toString().trim();

  // 1. Check in-memory store
  let memOrder = null;
  if (memoryStore && Array.isArray(memoryStore.orders)) {
    memOrder = memoryStore.orders.find(
      (o) =>
        (o._id === targetId ||
          o.orderNumber === targetId ||
          (targetNum && (o.orderNumber === targetNum || o._id === targetNum))) &&
        (!tenantId || o.tenantId === tenantId || o.tenantId?.toString() === tenantId?.toString())
    );
  }

  if (isMemoryMode()) {
    return { order: memOrder, isMemory: true };
  }

  // 2. Query MongoDB safely without CastError
  let mongoOrder = null;
  if (targetNum) {
    mongoOrder = await Order.findOne({ orderNumber: targetNum, tenantId });
  }
  if (!mongoOrder && targetId) {
    mongoOrder = await Order.findOne({ orderNumber: targetId, tenantId });
  }
  if (!mongoOrder && mongoose.isValidObjectId(targetId)) {
    mongoOrder = await Order.findOne({ _id: targetId, tenantId });
  }
  if (!mongoOrder && targetId) {
    mongoOrder = await Order.findOne({ orderNumber: new RegExp(`^${targetId}$`, 'i'), tenantId });
  }
  if (!mongoOrder && targetNum) {
    mongoOrder = await Order.findOne({ orderNumber: new RegExp(`^${targetNum}$`, 'i'), tenantId });
  }

  if (mongoOrder) {
    return { order: mongoOrder, isMemory: false };
  }

  if (memOrder) {
    return { order: memOrder, isMemory: true };
  }

  return { order: null, isMemory: false };
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const lookupId = (req.params.id || '').toString().trim();

    let tenant = null;
    if (mongoose.isValidObjectId(tenantId)) {
      tenant = await Tenant.findById(tenantId).catch(() => null);
    } else if (memoryStore && Array.isArray(memoryStore.tenants)) {
      tenant = memoryStore.tenants.find((t) => t._id === tenantId);
    }
    const storeTenantName = tenant ? tenant.name : req.user.tenantName || 'Retail Store';

    const { order, isMemory } = await findOrderByIdentifier(lookupId, tenantId);

    if (!order) {
      return res.status(404).json({ success: false, message: `Order "${lookupId}" not found in this store.` });
    }

    const orderObj = order.toObject ? order.toObject() : { ...order };
    orderObj.tenantName = orderObj.tenantName || storeTenantName;
    return res.status(200).json({ success: true, order: orderObj });
  } catch (error) {
    next(error);
  }
};

// @desc    Process a universal sales return against an invoice/order
// @route   POST /api/orders/:id/return or POST /api/returns or POST /api/sales/:id/return
// @access  Private (Store Admin, Cashier)
const processSalesReturn = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    if (!tenantId) {
      return res.status(403).json({ success: false, message: 'No store tenant associated with user' });
    }

    const targetOrderId = (req.params.id || req.body.orderId || req.body.orderNumber || '').toString().trim();
    const targetOrderNumber = (req.body.orderNumber || '').toString().trim();
    const { items, notes = '', reason = 'Customer Return', refundMethod } = req.body;

    if (!targetOrderId && !targetOrderNumber) {
      return res.status(400).json({ success: false, message: 'Order ID or Order Number is required for return' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one return item must be specified' });
    }

    const { order, isMemory } = await findOrderByIdentifier(targetOrderId, tenantId, targetOrderNumber);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Original order/receipt "${targetOrderNumber || targetOrderId}" not found in this store.`,
      });
    }

    if (order.status === 'refunded' || order.status === 'cancelled') {
      return res.status(400).json({ success: false, message: `Cannot return items. Order is already ${order.status}.` });
    }

    const returnNumber = generateReturnNumber();

    const resolveBaseProductId = (item) => {
      if (item.originalProductId) return item.originalProductId;
      if (typeof item.product === 'string') {
        if (memoryStore && Array.isArray(memoryStore.products) && memoryStore.products.some((p) => p._id === item.product)) {
          return item.product;
        }
        if (item.product.includes('_') && !item.product.startsWith('prod_')) {
          return item.product.split('_')[0];
        }
      }
      return item.product;
    };

    // ============================================
    // IN-MEMORY STORE RETURN PATH
    // ============================================
    if (isMemory) {
      const returnedItems = [];
      let totalRefundAmount = 0;
      let totalCostRefunded = 0;

      for (const reqItem of items) {
        const orderItem = (order.items || []).find(
          (i) =>
            (reqItem.orderItemId && i._id && i._id.toString() === reqItem.orderItemId.toString()) ||
            (reqItem.sku && i.sku && i.sku.toUpperCase() === reqItem.sku.toUpperCase()) ||
            (reqItem.productId && (i.product || '').toString() === reqItem.productId.toString())
        );

        if (!orderItem) {
          return res.status(400).json({
            success: false,
            message: `Item "${reqItem.title || reqItem.sku || 'Unknown'}" was not part of this order.`,
          });
        }

        const qtyToReturn = Number(reqItem.quantity || 1);
        const alreadyReturned = Number(orderItem.returnedQuantity || 0);
        const returnableQty = Math.max(0, Number(orderItem.quantity) - alreadyReturned);

        if (qtyToReturn <= 0 || qtyToReturn > returnableQty) {
          return res.status(400).json({
            success: false,
            message: `Invalid return quantity (${qtyToReturn}) for "${orderItem.title}". Maximum returnable is ${returnableQty}.`,
          });
        }

        const subtotal = Math.round(Number(orderItem.price) * qtyToReturn * 100) / 100;
        const cost = Math.round(Number(orderItem.costPrice || 0) * qtyToReturn * 100) / 100;

        totalRefundAmount += subtotal;
        totalCostRefunded += cost;

        returnedItems.push({
          product: resolveBaseProductId(orderItem),
          title: orderItem.title,
          sku: orderItem.sku,
          price: orderItem.price,
          costPrice: orderItem.costPrice || 0,
          quantity: qtyToReturn,
          subtotal,
          size: orderItem.size || '',
          color: orderItem.color || '',
          shade: orderItem.shade || '',
          genericName: orderItem.genericName || '',
          strength: orderItem.strength || '',
          batchNumber: orderItem.batchNumber || '',
          expiryDate: orderItem.expiryDate || null,
          reason: reqItem.reason || reason,
        });

        // Restore stock in memory store
        const baseId = resolveBaseProductId(orderItem);
        const mult = Number(orderItem.unitMultiplier || 1);
        const unitsToRestore = Math.round(Number(qtyToReturn) * mult * 10000) / 10000;
        const prod = (memoryStore.products || []).find(
          (p) => (p._id || '').toString() === (baseId || '').toString() && (!tenantId || p.tenantId === tenantId)
        ) || (memoryStore.products || []).find((p) => p.sku === orderItem.sku && (!tenantId || p.tenantId === tenantId));

        if (prod) {
          prod.stock = Math.round((Number(prod.stock !== undefined ? prod.stock : prod.stockQuantity || 0) + unitsToRestore) * 10000) / 10000;
          prod.stockQuantity = prod.stock;
          if (Array.isArray(prod.variants) && orderItem.sku) {
            const v = prod.variants.find(
              (varItem) => (varItem.sku || '').toUpperCase() === (orderItem.sku || '').toUpperCase()
            );
            if (v) {
              v.stock = Math.round((Number(v.stock !== undefined ? v.stock : v.stockQuantity || 0) + unitsToRestore) * 10000) / 10000;
              v.stockQuantity = v.stock;
            }
          }
        }

        orderItem.returnedQuantity = alreadyReturned + qtyToReturn;
      }

      totalRefundAmount = Math.round(totalRefundAmount * 100) / 100;
      totalCostRefunded = Math.round(totalCostRefunded * 100) / 100;

      const isKhataSale =
        order.paymentMethod === 'KHATA' ||
        (order.paymentMethod === 'SPLIT' && Number(order.paymentDetails?.khataAmount || 0) > 0);

      let actualRefundMethod = refundMethod || (isKhataSale ? 'KHATA_CREDIT' : order.paymentMethod === 'CARD' ? 'CARD' : 'CASH');
      let khataCustomer = null;
      let khataPreviousDebt = 0;
      let khataBalanceAfter = 0;

      if (isKhataSale && order.customer?.khataId) {
        khataCustomer = (memoryStore.khatas || []).find(
          (k) => (k._id === order.customer.khataId || k.phone === order.customer.phone) && (!tenantId || k.tenantId === tenantId)
        );
        if (khataCustomer) {
          khataPreviousDebt = Number(khataCustomer.totalDebt || 0);
          khataBalanceAfter = Number(Math.max(0, khataPreviousDebt - totalRefundAmount).toFixed(2));
          khataCustomer.totalDebt = khataBalanceAfter;

          khataCustomer.transactions = khataCustomer.transactions || [];
          khataCustomer.transactions.unshift({
            _id: `tx_${Date.now()}`,
            type: 'RETURN_CREDIT',
            amount: totalRefundAmount,
            balanceAfter: khataBalanceAfter,
            orderId: order._id,
            orderNumber: order.orderNumber,
            notes: `Sales Return Credit: ${returnedItems.length} item(s) returned for order ${order.orderNumber}`,
            date: new Date(),
            recordedBy: req.user._id,
            recordedByName: req.user.name,
          });
          actualRefundMethod = 'KHATA_CREDIT';
        }
      }

      order.totalRefunded = Math.round((Number(order.totalRefunded || 0) + totalRefundAmount) * 100) / 100;
      order.totalCostRefunded = Math.round((Number(order.totalCostRefunded || 0) + totalCostRefunded) * 100) / 100;

      const allItemsReturned = order.items.every(
        (i) => Number(i.returnedQuantity || 0) >= Number(i.quantity)
      );
      order.status = allItemsReturned ? 'refunded' : 'partially_refunded';

      const newReturn = {
        _id: `ret_${Date.now()}`,
        tenantId,
        returnNumber,
        order: order._id,
        orderNumber: order.orderNumber,
        customer: order.customer,
        items: returnedItems,
        totalRefundAmount,
        totalCostRefunded,
        netProfitRefunded: Math.round((totalRefundAmount - totalCostRefunded) * 100) / 100,
        refundMethod: actualRefundMethod,
        originalPaymentMethod: order.paymentMethod,
        khataPreviousDebt,
        khataBalanceAfter,
        processedBy: req.user._id,
        processedByName: req.user.name,
        notes: notes || '',
        createdAt: new Date(),
      };

      if (!order.returns) order.returns = [];
      order.returns.unshift({
        returnId: newReturn._id,
        returnNumber,
        amount: totalRefundAmount,
        itemsCount: returnedItems.length,
        returnedAt: newReturn.createdAt,
      });

      if (!memoryStore.salesReturns) memoryStore.salesReturns = [];
      memoryStore.salesReturns.unshift(newReturn);

      return res.status(201).json({
        success: true,
        message: isKhataSale
          ? `Return processed! Rs. ${totalRefundAmount.toLocaleString()} credited to ${order.customer?.name || 'Customer'}'s Khata balance.`
          : `Return processed! Rs. ${totalRefundAmount.toLocaleString()} cash refund recorded and stock restored.`,
        salesReturn: newReturn,
        order,
        customerKhata: khataCustomer,
      });
    }

    // ============================================
    // MONGODB RETURN PATH
    // ============================================
    const returnedItems = [];
    let totalRefundAmount = 0;
    let totalCostRefunded = 0;

    for (const reqItem of items) {
      const orderItem = (order.items || []).find(
        (i) =>
          (reqItem.orderItemId && i._id && i._id.toString() === reqItem.orderItemId.toString()) ||
          (reqItem.sku && i.sku && i.sku.toUpperCase() === reqItem.sku.toUpperCase()) ||
          (reqItem.productId && (i.product || '').toString() === reqItem.productId.toString())
      );

      if (!orderItem) {
        return res.status(400).json({
          success: false,
          message: `Item "${reqItem.title || reqItem.sku || 'Unknown'}" was not part of this order.`,
        });
      }

      const qtyToReturn = Number(reqItem.quantity || 1);
      const alreadyReturned = Number(orderItem.returnedQuantity || 0);
      const returnableQty = Math.max(0, Number(orderItem.quantity) - alreadyReturned);

      if (qtyToReturn <= 0 || qtyToReturn > returnableQty) {
        return res.status(400).json({
          success: false,
          message: `Invalid return quantity (${qtyToReturn}) for "${orderItem.title}". Maximum returnable is ${returnableQty}.`,
        });
      }

      const subtotal = Math.round(Number(orderItem.price) * qtyToReturn * 100) / 100;
      const cost = Math.round(Number(orderItem.costPrice || 0) * qtyToReturn * 100) / 100;

      totalRefundAmount += subtotal;
      totalCostRefunded += cost;

      returnedItems.push({
        product: resolveBaseProductId(orderItem),
        title: orderItem.title,
        sku: orderItem.sku,
        price: orderItem.price,
        costPrice: orderItem.costPrice || 0,
        quantity: qtyToReturn,
        subtotal,
        size: orderItem.size || '',
        color: orderItem.color || '',
        shade: orderItem.shade || '',
        genericName: orderItem.genericName || '',
        strength: orderItem.strength || '',
        batchNumber: orderItem.batchNumber || '',
        expiryDate: orderItem.expiryDate || null,
        reason: reqItem.reason || reason,
      });

      // Restore stock atomically in MongoDB safely without CastError
      const baseId = resolveBaseProductId(orderItem);
      const isBaseIdValid = mongoose.isValidObjectId(baseId);
      const mult = Number(orderItem.unitMultiplier || 1);
      const unitsToRestore = Math.round(Number(qtyToReturn) * mult * 10000) / 10000;

      if (orderItem.sku) {
        const variantUpdate = await Product.findOneAndUpdate(
          {
            ...(isBaseIdValid ? { _id: baseId } : {}),
            tenantId,
            'variants.sku': orderItem.sku.toUpperCase(),
          },
          {
            $inc: {
              'variants.$.stock': unitsToRestore,
              'variants.$.stockQuantity': unitsToRestore,
              stock: unitsToRestore,
              stockQuantity: unitsToRestore,
            },
          }
        );
        if (!variantUpdate) {
          if (isBaseIdValid) {
            await Product.findOneAndUpdate(
              { _id: baseId, tenantId },
              { $inc: { stock: unitsToRestore, stockQuantity: unitsToRestore } }
            );
          } else {
            await Product.findOneAndUpdate(
              { sku: orderItem.sku.toUpperCase(), tenantId },
              { $inc: { stock: unitsToRestore, stockQuantity: unitsToRestore } }
            );
          }
        }
      } else if (isBaseIdValid) {
        await Product.findOneAndUpdate(
          { _id: baseId, tenantId },
          { $inc: { stock: unitsToRestore, stockQuantity: unitsToRestore } }
        );
      }

      orderItem.returnedQuantity = alreadyReturned + qtyToReturn;
    }

    totalRefundAmount = Math.round(totalRefundAmount * 100) / 100;
    totalCostRefunded = Math.round(totalCostRefunded * 100) / 100;

    const isKhataSale =
      order.paymentMethod === 'KHATA' ||
      (order.paymentMethod === 'SPLIT' && Number(order.paymentDetails?.khataAmount || 0) > 0);

    let actualRefundMethod = refundMethod || (isKhataSale ? 'KHATA_CREDIT' : order.paymentMethod === 'CARD' ? 'CARD' : 'CASH');
    let khataCustomer = null;
    let khataPreviousDebt = 0;
    let khataBalanceAfter = 0;

    if (isKhataSale && order.customer?.khataId) {
      if (mongoose.isValidObjectId(order.customer.khataId)) {
        khataCustomer = await CustomerKhata.findOne({ _id: order.customer.khataId, tenantId });
      }
      if (!khataCustomer && order.customer.phone) {
        khataCustomer = await CustomerKhata.findOne({ phone: order.customer.phone, tenantId });
      }
      if (khataCustomer) {
        khataPreviousDebt = Number(khataCustomer.totalDebt || 0);
        khataBalanceAfter = Number(Math.max(0, khataPreviousDebt - totalRefundAmount).toFixed(2));
        khataCustomer.totalDebt = khataBalanceAfter;

        khataCustomer.transactions = khataCustomer.transactions || [];
        khataCustomer.transactions.unshift({
          type: 'RETURN_CREDIT',
          amount: totalRefundAmount,
          balanceAfter: khataBalanceAfter,
          orderId: order._id,
          orderNumber: order.orderNumber,
          notes: `Sales Return: ${returnedItems.length} item(s) returned for order ${order.orderNumber}`,
          date: new Date(),
          recordedBy: req.user._id,
          recordedByName: req.user.name,
        });

        await khataCustomer.save();
        actualRefundMethod = 'KHATA_CREDIT';
      }
    }

    order.totalRefunded = Math.round((Number(order.totalRefunded || 0) + totalRefundAmount) * 100) / 100;
    order.totalCostRefunded = Math.round((Number(order.totalCostRefunded || 0) + totalCostRefunded) * 100) / 100;

    const allItemsReturned = order.items.every(
      (i) => Number(i.returnedQuantity || 0) >= Number(i.quantity)
    );
    order.status = allItemsReturned ? 'refunded' : 'partially_refunded';

    const salesReturn = await SalesReturn.create({
      tenantId,
      returnNumber,
      order: order._id,
      orderNumber: order.orderNumber,
      customer: order.customer,
      items: returnedItems,
      totalRefundAmount,
      totalCostRefunded,
      netProfitRefunded: Math.round((totalRefundAmount - totalCostRefunded) * 100) / 100,
      refundMethod: actualRefundMethod,
      originalPaymentMethod: order.paymentMethod,
      khataPreviousDebt,
      khataBalanceAfter,
      processedBy: req.user._id,
      processedByName: req.user.name,
      notes: notes || '',
    });

    if (!order.returns) order.returns = [];
    order.returns.unshift({
      returnId: salesReturn._id,
      returnNumber,
      amount: totalRefundAmount,
      itemsCount: returnedItems.length,
      returnedAt: salesReturn.createdAt,
    });

    await order.save();

    res.status(201).json({
      success: true,
      message: isKhataSale
        ? `Return processed! Rs. ${totalRefundAmount.toLocaleString()} credited to ${order.customer?.name || 'Customer'}'s Khata balance.`
        : `Return processed! Rs. ${totalRefundAmount.toLocaleString()} cash refund recorded and stock restored.`,
      salesReturn,
      order,
      customerKhata,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get returns associated with a specific order
// @route   GET /api/orders/:id/returns
// @access  Private
const getOrderReturns = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const targetOrderId = (req.params.id || '').toString().trim();

    const { order, isMemory } = await findOrderByIdentifier(targetOrderId, tenantId);

    if (isMemory || !order) {
      const returns = (memoryStore.salesReturns || []).filter(
        (r) =>
          (r.order === targetOrderId ||
            r.orderNumber === targetOrderId ||
            r._id === targetOrderId ||
            (order && (r.order === order._id || r.orderNumber === order.orderNumber))) &&
          (!tenantId || r.tenantId === tenantId || r.tenantId?.toString() === tenantId?.toString())
      );
      if (returns.length > 0 || !order) {
        return res.status(200).json({ success: true, count: returns.length, returns });
      }
    }

    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const returns = await SalesReturn.find({
      $or: [
        ...(mongoose.isValidObjectId(order._id) ? [{ order: order._id }] : [{ order: order._id.toString() }]),
        { orderNumber: order.orderNumber },
      ],
      tenantId,
    }).sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: returns.length, returns });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all sales returns for store
// @route   GET /api/returns
// @access  Private
const getAllSalesReturns = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { search, page = 1, limit = 20 } = req.query;

    if (isMemoryMode()) {
      let filtered = (memoryStore.salesReturns || []).filter((r) => r.tenantId === tenantId);
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter(
          (r) => r.returnNumber.toLowerCase().includes(q) || r.orderNumber.toLowerCase().includes(q)
        );
      }
      const pageNum = parseInt(page, 10) || 1;
      const limitNum = parseInt(limit, 10) || 20;
      const paginated = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum);

      return res.status(200).json({
        success: true,
        count: paginated.length,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limitNum) || 1,
        returns: paginated,
      });
    }

    const query = { tenantId };
    if (search && search.trim()) {
      query.$or = [
        { returnNumber: new RegExp(search.trim(), 'i') },
        { orderNumber: new RegExp(search.trim(), 'i') },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const total = await SalesReturn.countDocuments(query);
    const returns = await SalesReturn.find(query).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum);

    res.status(200).json({
      success: true,
      count: returns.length,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      returns,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a specific sales return by ID or returnNumber
// @route   GET /api/returns/:id
// @access  Private
const getSalesReturnById = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const id = req.params.id;

    if (isMemoryMode()) {
      const ret = (memoryStore.salesReturns || []).find(
        (r) => (r._id === id || r.returnNumber === id) && r.tenantId === tenantId
      );
      if (!ret) return res.status(404).json({ success: false, message: 'Sales return not found' });
      return res.status(200).json({ success: true, salesReturn: ret });
    }

    const ret = id.startsWith('RET-')
      ? await SalesReturn.findOne({ returnNumber: id, tenantId })
      : await SalesReturn.findOne({ _id: id, tenantId });

    if (!ret) return res.status(404).json({ success: false, message: 'Sales return not found' });
    res.status(200).json({ success: true, salesReturn: ret });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrder,
  getOrders,
  getOrderById,
  processSalesReturn,
  getOrderReturns,
  getAllSalesReturns,
  getSalesReturnById,
};
