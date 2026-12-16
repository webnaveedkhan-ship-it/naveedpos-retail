const mongoose = require('mongoose');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const Product = require('../models/Product');
const memoryStore = require('../config/memoryStore');

const isMemoryMode = () =>
  Boolean(global.useMemoryStore || !mongoose.connection || mongoose.connection.readyState !== 1);

const computePaidThisMonth = (suppliersList = []) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  let sum = 0;
  suppliersList.forEach((s) => {
    const txs = Array.isArray(s.transactions) ? s.transactions : [];
    txs.forEach((tx) => {
      const txDate = tx?.date ? new Date(tx.date) : null;
      if (!txDate || isNaN(txDate.getTime()) || txDate < monthStart) return;
      if (tx.type === 'PAYMENT_MADE') {
        sum += Number(tx.amount || 0);
      } else if (tx.type === 'BILL_ADDED' && Number(tx.paidAmount || 0) > 0) {
        sum += Number(tx.paidAmount || 0);
      }
    });
  });
  return Math.round(sum * 100) / 100;
};

// @desc    Get all suppliers with balances, totals, and Khata ledger
// @route   GET /api/suppliers
// @access  Private (Store Admin, Cashier)
const getSuppliers = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { search } = req.query;

    if (isMemoryMode()) {
      let filtered = (memoryStore.suppliers || []).filter(
        (s) => (!tenantId || String(s.tenantId) === String(tenantId)) && s.status !== 'inactive'
      );

      if (search && search.trim() !== '') {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter(
          (s) =>
            (s.name || '').toLowerCase().includes(q) ||
            (s.companyName && s.companyName.toLowerCase().includes(q)) ||
            (s.phone && s.phone.includes(q))
        );
      }

      const totalPayable = filtered.reduce((sum, s) => sum + Number(s.balancePayable || 0), 0);
      const paidThisMonth = computePaidThisMonth(filtered);
      const pendingSuppliersCount = filtered.filter((s) => Number(s.balancePayable || 0) > 0).length;

      return res.status(200).json({
        success: true,
        count: filtered.length,
        totalPayable,
        paidThisMonth,
        pendingSuppliersCount,
        suppliers: filtered,
      });
    }

    const query = { tenantId, status: { $ne: 'inactive' } };
    if (search && search.trim() !== '') {
      const q = new RegExp(search.trim(), 'i');
      query.$or = [{ name: q }, { companyName: q }, { phone: q }];
    }

    const suppliers = await Supplier.find(query).sort({ balancePayable: -1, name: 1 });
    const totalPayable = suppliers.reduce((sum, s) => sum + Number(s.balancePayable || 0), 0);
    const paidThisMonth = computePaidThisMonth(suppliers);
    const pendingSuppliersCount = suppliers.filter((s) => Number(s.balancePayable || 0) > 0).length;

    res.status(200).json({
      success: true,
      count: suppliers.length,
      totalPayable,
      paidThisMonth,
      pendingSuppliersCount,
      suppliers,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new wholesale supplier Khata account
// @route   POST /api/suppliers
// @access  Private (Store Admin)
const createSupplier = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { name, companyName, phone, email, address, notes, initialBalance, balancePayable } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Supplier name and phone number are required.',
      });
    }

    const cleanPhone = phone.trim();
    const startingBalance = Math.max(0, Number(balancePayable !== undefined ? balancePayable : initialBalance) || 0);

    const initialTxs =
      startingBalance > 0
        ? [
            {
              type: 'OPENING_BALANCE',
              amount: startingBalance,
              paidAmount: 0,
              balanceAfter: startingBalance,
              invoiceNumber: 'OPENING',
              paymentMethod: 'Khata / Credit',
              notes: 'Opening payable balance',
              date: new Date(),
              recordedBy: req.user._id,
              recordedByName: req.user.name || 'Store Admin',
            },
          ]
        : [];

    if (isMemoryMode()) {
      const exists = (memoryStore.suppliers || []).find(
        (s) => s.phone === cleanPhone && String(s.tenantId) === String(tenantId) && s.status !== 'inactive'
      );
      if (exists) {
        return res.status(400).json({
          success: false,
          message: `A supplier with phone number "${phone}" is already registered.`,
        });
      }

      const newSupplier = {
        _id: `sup_${Date.now()}`,
        tenantId,
        name: name.trim(),
        companyName: (companyName || '').trim(),
        phone: cleanPhone,
        email: (email || '').trim().toLowerCase(),
        address: (address || '').trim(),
        balancePayable: startingBalance,
        totalPurchases: startingBalance,
        totalPaid: 0,
        status: 'active',
        notes: (notes || '').trim(),
        transactions: initialTxs.map((t) => ({ _id: `stx_${Date.now()}`, ...t })),
        createdAt: new Date(),
      };

      if (!memoryStore.suppliers) {
        memoryStore.suppliers = [];
      }
      memoryStore.suppliers.unshift(newSupplier);

      return res.status(201).json({
        success: true,
        message: 'Supplier Khata account created successfully',
        supplier: newSupplier,
      });
    }

    const existing = await Supplier.findOne({ phone: cleanPhone, tenantId, status: { $ne: 'inactive' } });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A supplier with phone number "${phone}" is already registered.`,
      });
    }

    const supplier = await Supplier.create({
      tenantId,
      name: name.trim(),
      companyName: (companyName || '').trim(),
      phone: cleanPhone,
      email: (email || '').trim().toLowerCase(),
      address: (address || '').trim(),
      balancePayable: startingBalance,
      totalPurchases: startingBalance,
      notes: (notes || '').trim(),
      transactions: initialTxs,
    });

    res.status(201).json({
      success: true,
      message: 'Supplier Khata account created successfully',
      supplier,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add wholesale bill (purchase entry) to a supplier's Khata
// @route   POST /api/suppliers/:id/bill
// @access  Private (Store Admin)
const addSupplierBill = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { id } = req.params;
    const {
      invoiceNumber,
      invoiceDate,
      totalAmount: rawTotal,
      paidAmount: rawPaid = 0,
      paymentMethod = 'Cash',
      items = [],
      notes = '',
    } = req.body;

    const validItems = Array.isArray(items)
      ? items
          .filter((it) => it && (it.title || it.productId || it.product) && Number(it.quantity) > 0)
          .map((it) => {
            const qty = Number(it.quantity) || 1;
            const unitCost = Math.max(0, Number(it.unitCost) || 0);
            const subtotal = Math.round(qty * unitCost * 100) / 100;
            return {
              product: it.productId || it.product || null,
              title: (it.title || 'Wholesale Item').trim(),
              sku: it.sku || '',
              quantity: qty,
              unitCost,
              subtotal,
            };
          })
      : [];

    const itemsComputedTotal = validItems.reduce((sum, it) => sum + it.subtotal, 0);
    const totalAmount =
      rawTotal !== undefined && rawTotal !== '' && Number(rawTotal) > 0
        ? Math.round(Number(rawTotal) * 100) / 100
        : Math.round(itemsComputedTotal * 100) / 100;

    if (!totalAmount || totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid wholesale bill amount greater than zero.',
      });
    }

    const paid = Math.min(totalAmount, Math.max(0, Number(rawPaid) || 0));
    const remainingDue = Math.round((totalAmount - paid) * 100) / 100;
    const invNo = (invoiceNumber || `BILL-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
    const dateParsed = invoiceDate ? new Date(invoiceDate) : new Date();

    if (isMemoryMode()) {
      const supplier = (memoryStore.suppliers || []).find(
        (s) => s._id === id && (!tenantId || String(s.tenantId) === String(tenantId))
      );
      if (!supplier) {
        return res.status(404).json({ success: false, message: 'Supplier not found' });
      }

      supplier.totalPurchases = Math.round((Number(supplier.totalPurchases || 0) + totalAmount) * 100) / 100;
      supplier.totalPaid = Math.round((Number(supplier.totalPaid || 0) + paid) * 100) / 100;
      supplier.balancePayable = Math.round((Number(supplier.balancePayable || 0) + remainingDue) * 100) / 100;

      const txEntry = {
        _id: `stx_${Date.now()}`,
        type: 'BILL_ADDED',
        amount: totalAmount,
        paidAmount: paid,
        balanceAfter: supplier.balancePayable,
        invoiceNumber: invNo,
        paymentMethod: paid > 0 ? paymentMethod : 'Khata / Credit',
        items: validItems,
        notes: (notes || '').trim(),
        date: dateParsed,
        recordedBy: req.user._id,
        recordedByName: req.user.name || 'Store Admin',
      };
      if (!Array.isArray(supplier.transactions)) supplier.transactions = [];
      supplier.transactions.unshift(txEntry);

      // Update linked product stock if items are linked
      for (const it of validItems) {
        if (!it.product) continue;
        const prod = (memoryStore.products || []).find(
          (p) => (p._id === it.product || p.sku === it.sku) && (!tenantId || String(p.tenantId) === String(tenantId))
        );
        if (prod) {
          prod.stockQuantity = Number(prod.stockQuantity || 0) + it.quantity;
          if (it.unitCost > 0) prod.costPrice = it.unitCost;
        }
      }

      const newPurchase = {
        _id: `pur_${Date.now()}`,
        tenantId,
        supplier: supplier._id,
        supplierName: supplier.companyName || supplier.name,
        invoiceNumber: invNo,
        invoiceDate: dateParsed,
        items: validItems,
        totalAmount,
        paidAmount: paid,
        balanceDue: remainingDue,
        paymentMethod,
        status: 'Received',
        notes: (notes || '').trim(),
        createdAt: new Date(),
      };
      if (!memoryStore.purchases) memoryStore.purchases = [];
      memoryStore.purchases.unshift(newPurchase);

      return res.status(201).json({
        success: true,
        message: `Wholesale bill ${invNo} (Rs. ${totalAmount}) added to ${supplier.name}'s Khata.`,
        supplier,
        transaction: txEntry,
        purchase: newPurchase,
      });
    }

    const supplier = await Supplier.findOne({ _id: id, tenantId });
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    supplier.totalPurchases = Math.round((Number(supplier.totalPurchases || 0) + totalAmount) * 100) / 100;
    supplier.totalPaid = Math.round((Number(supplier.totalPaid || 0) + paid) * 100) / 100;
    supplier.balancePayable = Math.round((Number(supplier.balancePayable || 0) + remainingDue) * 100) / 100;

    const txEntry = {
      type: 'BILL_ADDED',
      amount: totalAmount,
      paidAmount: paid,
      balanceAfter: supplier.balancePayable,
      invoiceNumber: invNo,
      paymentMethod: paid > 0 ? paymentMethod : 'Khata / Credit',
      items: validItems,
      notes: (notes || '').trim(),
      date: dateParsed,
      recordedBy: req.user._id,
      recordedByName: req.user.name || 'Store Admin',
    };

    supplier.transactions = supplier.transactions || [];
    supplier.transactions.unshift(txEntry);
    supplier.markModified('transactions');
    await supplier.save();

    // Update linked product stock & log Purchase if any itemized products were provided
    let purchase = null;
    const stockItems = validItems.filter((it) => it.product && mongoose.Types.ObjectId.isValid(String(it.product)));
    if (stockItems.length > 0) {
      for (const it of stockItems) {
        await Product.findOneAndUpdate(
          { _id: it.product, tenantId },
          {
            $inc: { stockQuantity: it.quantity, stock: it.quantity },
            ...(it.unitCost > 0 ? { $set: { costPrice: it.unitCost } } : {}),
          }
        );
      }
      purchase = await Purchase.create({
        tenantId,
        supplier: supplier._id,
        supplierName: supplier.companyName || supplier.name,
        invoiceNumber: invNo,
        invoiceDate: dateParsed,
        items: stockItems,
        totalAmount,
        paidAmount: paid,
        balanceDue: remainingDue,
        paymentMethod,
        status: 'Received',
        notes: (notes || '').trim(),
      });
    }

    res.status(201).json({
      success: true,
      message: `Wholesale bill ${invNo} (Rs. ${totalAmount}) added to ${supplier.name}'s Khata.`,
      supplier,
      transaction: supplier.transactions[0],
      purchase,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record wholesale payment (Cash Out / Paid) to supplier
// @route   POST /api/suppliers/:id/pay
// @access  Private (Store Admin)
const recordSupplierPayment = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { id } = req.params;
    const { amount, paymentMethod = 'Cash', reference = '', notes = '', date } = req.body;

    const payAmount = Math.round(Number(amount) * 100) / 100;
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid payment amount greater than zero.',
      });
    }

    const payRef = `PAY-${Date.now().toString().slice(-6)}`;
    const dateParsed = date ? new Date(date) : new Date();

    if (isMemoryMode()) {
      const supplier = (memoryStore.suppliers || []).find(
        (s) => s._id === id && (!tenantId || String(s.tenantId) === String(tenantId))
      );
      if (!supplier) {
        return res.status(404).json({ success: false, message: 'Supplier not found' });
      }

      supplier.totalPaid = Math.round((Number(supplier.totalPaid || 0) + payAmount) * 100) / 100;
      supplier.balancePayable = Math.max(
        0,
        Math.round((Number(supplier.balancePayable || 0) - payAmount) * 100) / 100
      );

      const txEntry = {
        _id: `stx_${Date.now()}`,
        type: 'PAYMENT_MADE',
        amount: payAmount,
        paidAmount: payAmount,
        balanceAfter: supplier.balancePayable,
        invoiceNumber: payRef,
        paymentMethod,
        reference: (reference || '').trim(),
        notes: (notes || '').trim() || `Paid via ${paymentMethod}`,
        date: dateParsed,
        recordedBy: req.user._id,
        recordedByName: req.user.name || 'Store Admin',
      };
      if (!Array.isArray(supplier.transactions)) supplier.transactions = [];
      supplier.transactions.unshift(txEntry);

      return res.status(200).json({
        success: true,
        message: `Payment of Rs. ${payAmount} recorded for ${supplier.name}. Remaining payable: Rs. ${supplier.balancePayable}`,
        supplier,
        transaction: txEntry,
      });
    }

    const supplier = await Supplier.findOne({ _id: id, tenantId });
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    supplier.totalPaid = Math.round((Number(supplier.totalPaid || 0) + payAmount) * 100) / 100;
    supplier.balancePayable = Math.max(
      0,
      Math.round((Number(supplier.balancePayable || 0) - payAmount) * 100) / 100
    );

    const txEntry = {
      type: 'PAYMENT_MADE',
      amount: payAmount,
      paidAmount: payAmount,
      balanceAfter: supplier.balancePayable,
      invoiceNumber: payRef,
      paymentMethod,
      reference: (reference || '').trim(),
      notes: (notes || '').trim() || `Paid via ${paymentMethod}`,
      date: dateParsed,
      recordedBy: req.user._id,
      recordedByName: req.user.name || 'Store Admin',
    };
    supplier.transactions = supplier.transactions || [];
    supplier.transactions.unshift(txEntry);
    supplier.markModified('transactions');
    await supplier.save();

    res.status(200).json({
      success: true,
      message: `Payment of Rs. ${payAmount} recorded for ${supplier.name}. Remaining payable: Rs. ${supplier.balancePayable}`,
      supplier,
      transaction: supplier.transactions[0],
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete / archive a supplier Khata account
// @route   DELETE /api/suppliers/:id
// @access  Private (Store Admin)
const deleteSupplier = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { id } = req.params;

    if (isMemoryMode()) {
      const idx = (memoryStore.suppliers || []).findIndex(
        (s) => s._id === id && (!tenantId || String(s.tenantId) === String(tenantId))
      );
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Supplier not found' });
      }
      memoryStore.suppliers.splice(idx, 1);
      return res.status(200).json({ success: true, message: 'Supplier Khata account deleted.' });
    }

    const deleted = await Supplier.findOneAndDelete({ _id: id, tenantId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    res.status(200).json({ success: true, message: 'Supplier Khata account deleted.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSuppliers,
  createSupplier,
  addSupplierBill,
  recordSupplierPayment,
  deleteSupplier,
};
