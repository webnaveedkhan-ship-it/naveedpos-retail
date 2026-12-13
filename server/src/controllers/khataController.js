const mongoose = require('mongoose');
const CustomerKhata = require('../models/CustomerKhata');
const Tenant = require('../models/Tenant');
const memoryStore = require('../config/memoryStore');
const { getPlanLimits } = require('../config/plans');

const isMemoryMode = () => Boolean(global.useMemoryStore || !mongoose.connection || mongoose.connection.readyState !== 1);

const normalizePhoneDigits = (rawPhone = '') => {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('0092')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('92') && digits.length >= 12) digits = '0' + digits.slice(2);
  else if (digits.length === 10 && digits.startsWith('3')) digits = '0' + digits;
  return digits;
};

// @desc    Get all khata customers for tenant
// @route   GET /api/khata/customers
// @access  Private (Store Admin, Cashier)
const getCustomers = async (req, res, next) => {
  try {
    const { search, onlyDebtors } = req.query;
    const tenantId = req.user.tenantId;

    if (isMemoryMode()) {
      let list = memoryStore.khatas.filter((k) => k.tenantId === tenantId);

      if (search && search.trim() !== '') {
        const q = search.trim().toLowerCase();
        list = list.filter(
          (k) => k.name.toLowerCase().includes(q) || k.phone.includes(q)
        );
      }

      if (onlyDebtors === 'true') {
        list = list.filter((k) => k.totalDebt > 0);
      }

      list.sort((a, b) => b.totalDebt - a.totalDebt);

      return res.status(200).json({
        success: true,
        count: list.length,
        customers: list,
      });
    }

    const query = { tenantId };
    if (search && search.trim() !== '') {
      const q = search.trim();
      query.$or = [{ name: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }];
    }
    if (onlyDebtors === 'true') {
      query.totalDebt = { $gt: 0 };
    }

    const customers = await CustomerKhata.find(query).sort({ totalDebt: -1 });

    res.status(200).json({
      success: true,
      count: (customers || []).length,
      customers: customers || [],
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single khata customer with full ledger/passbook
// @route   GET /api/khata/customers/:id
// @access  Private
const getCustomerById = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;

    if (isMemoryMode()) {
      const customer = memoryStore.khatas.find(
        (k) => k._id === req.params.id && k.tenantId === tenantId
      );
      if (!customer) {
        return res.status(404).json({ success: false, message: 'Khata customer not found' });
      }
      return res.status(200).json({ success: true, customer });
    }

    const customer = await CustomerKhata.findOne({
      _id: req.params.id,
      tenantId,
    });

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Khata customer not found' });
    }

    res.status(200).json({ success: true, customer });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new khata customer
// @route   POST /api/khata/customers
// @access  Private (Store Admin, Cashier)
const createCustomer = async (req, res, next) => {
  try {
    const { name, phone, address, creditLimit = 0, initialDebt = 0, notes } = req.body;
    const tenantId = req.user.tenantId;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Customer name and phone number are required',
      });
    }

    // Check Plan Limits for Khata Customers
    let tenant;
    if (isMemoryMode()) {
      tenant = (memoryStore.tenants || []).find((t) => t._id === tenantId);
    } else {
      tenant = await Tenant.findById(tenantId);
    }

    const limits = tenant?.planLimits || getPlanLimits(tenant?.plan);
    const currentKhataCount = isMemoryMode()
      ? (memoryStore.khatas || []).filter((k) => k.tenantId === tenantId).length
      : await CustomerKhata.countDocuments({ tenantId });

    if (limits && currentKhataCount >= limits.maxKhataCustomers) {
      return res.status(403).json({
        success: false,
        code: 'PLAN_LIMIT_REACHED',
        message: `Khata customer ledger limit of ${limits.maxKhataCustomers} reached for your ${tenant?.plan?.toUpperCase() || 'CURRENT'} plan. Please upgrade to Standard or Premium for unlimited Khata accounts.`,
      });
    }

    if (isMemoryMode()) {
      const targetDigits = normalizePhoneDigits(phone);
      const existing = memoryStore.khatas.find(
        (k) =>
          k.tenantId === tenantId &&
          (k.phone === phone.trim() ||
            (targetDigits && normalizePhoneDigits(k.phone) === targetDigits))
      );
      if (existing) {
        return res.status(409).json({
          success: false,
          code: 'DUPLICATE_PHONE',
          message: `Phone number "${phone}" is already registered to "${existing.name}". Each Khata account must have a unique mobile number.`,
        });
      }

      const initialAmount = Number(initialDebt) || 0;
      const transactions = [];

      if (initialAmount > 0) {
        transactions.push({
          _id: `tx_${Date.now()}`,
          type: 'UDHAR_GIVEN',
          amount: initialAmount,
          balanceAfter: initialAmount,
          notes: notes || 'Opening Balance (Purana Udhar)',
          date: new Date(),
          recordedBy: req.user._id,
          recordedByName: req.user.name,
        });
      }

      const newCustomer = {
        _id: `khata_${Date.now()}`,
        tenantId,
        name: name.trim(),
        phone: phone.trim(),
        address: address?.trim() || '',
        creditLimit: Number(creditLimit) || 0,
        totalDebt: initialAmount,
        status: 'active',
        transactions,
        createdAt: new Date(),
      };

      memoryStore.khatas.unshift(newCustomer);

      return res.status(201).json({
        success: true,
        message: 'Customer khata created successfully',
        customer: newCustomer,
      });
    }

    const targetDigits = normalizePhoneDigits(phone);
    const existingList = await CustomerKhata.find({ tenantId }).select('name phone').lean();
    const existing = existingList.find(
      (k) =>
        (k.phone || '').trim() === phone.trim() ||
        (targetDigits && normalizePhoneDigits(k.phone) === targetDigits)
    );
    if (existing) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_PHONE',
        message: `Phone number "${phone}" is already registered to "${existing.name}". Each Khata account must have a unique mobile number.`,
      });
    }

    const initialAmount = Number(initialDebt) || 0;
    const transactions = [];

    if (initialAmount > 0) {
      transactions.push({
        type: 'UDHAR_GIVEN',
        amount: initialAmount,
        balanceAfter: initialAmount,
        notes: notes || 'Opening Balance (Purana Udhar)',
        date: new Date(),
        recordedBy: req.user._id,
        recordedByName: req.user.name,
      });
    }

    const customer = await CustomerKhata.create({
      tenantId,
      name: name.trim(),
      phone: phone.trim(),
      address: address?.trim() || '',
      creditLimit: Number(creditLimit) || 0,
      totalDebt: initialAmount,
      transactions,
    });

    res.status(201).json({
      success: true,
      message: 'Customer khata created successfully',
      customer,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record customer payment / collection (Wasooli)
// @route   POST /api/khata/customers/:id/payment
// @access  Private (Store Admin, Cashier)
const recordKhataPayment = async (req, res, next) => {
  try {
    const { amount, notes, paymentMethod = 'CASH', clientTxnId = '' } = req.body;
    const tenantId = req.user.tenantId;

    const paymentAmount = Number(amount);
    if (!paymentAmount || paymentAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid positive payment amount',
      });
    }

    if (isMemoryMode()) {
      const matchTenant = (k) => k && (k.tenantId || '').toString() === tenantId.toString();
      const customer = memoryStore.khatas.find(
        (k) => k._id === req.params.id && matchTenant(k)
      );
      if (!customer) {
        return res.status(404).json({ success: false, message: 'Customer not found' });
      }

      // Idempotency check
      if (clientTxnId) {
        const existingTx = (customer.transactions || []).find((t) => t.clientTxnId === clientTxnId);
        if (existingTx) {
          return res.status(200).json({
            success: true,
            message: 'Payment already synced.',
            transaction: existingTx,
            currentDebt: customer.totalDebt,
            customer,
            alreadySynced: true,
          });
        }
      }

      const prevDebt = Number(customer.totalDebt || 0);
      const newBalance = Number(Math.max(0, prevDebt - paymentAmount).toFixed(2));
      const tx = {
        _id: `tx_${Date.now()}`,
        type: 'PAYMENT_RECEIVED',
        amount: paymentAmount,
        balanceAfter: newBalance,
        notes: notes || `Payment Received via ${paymentMethod} (Wasooli)`,
        paymentMethod,
        clientTxnId: clientTxnId || '',
        date: new Date(),
        recordedBy: req.user._id,
        recordedByName: req.user.name,
      };

      customer.totalDebt = newBalance;
      if (!Array.isArray(customer.transactions)) customer.transactions = [];
      customer.transactions.unshift(tx);

      return res.status(200).json({
        success: true,
        message: `Wasooli of Rs. ${paymentAmount.toLocaleString()} recorded successfully`,
        transaction: tx,
        previousDebt: prevDebt,
        currentDebt: newBalance,
        customer,
      });
    }

    const customer = await CustomerKhata.findOne({ _id: req.params.id, tenantId });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    // Idempotency check
    if (clientTxnId) {
      const existingTx = (customer.transactions || []).find((t) => t.clientTxnId === clientTxnId);
      if (existingTx) {
        return res.status(200).json({
          success: true,
          message: 'Payment already synced.',
          transaction: existingTx,
          currentDebt: customer.totalDebt,
          customer,
          alreadySynced: true,
        });
      }
    }

    const prevDebt = Number(customer.totalDebt || 0);
    const newBalance = Number(Math.max(0, prevDebt - paymentAmount).toFixed(2));
    const tx = {
      type: 'PAYMENT_RECEIVED',
      amount: paymentAmount,
      balanceAfter: newBalance,
      notes: notes || `Payment Received via ${paymentMethod} (Wasooli)`,
      paymentMethod,
      clientTxnId: clientTxnId || '',
      date: new Date(),
      recordedBy: req.user._id,
      recordedByName: req.user.name,
    };

    customer.totalDebt = newBalance;
    customer.transactions.unshift(tx);
    await customer.save();

    res.status(200).json({
      success: true,
      message: `Wasooli of Rs. ${paymentAmount.toLocaleString()} recorded successfully`,
      transaction: tx,
      previousDebt: prevDebt,
      currentDebt: newBalance,
      customer,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record new udhar / credit given to customer (Not Paid)
// @route   POST /api/khata/customers/:id/udhar
// @access  Private (Store Admin, Cashier)
const recordUdharGiven = async (req, res, next) => {
  try {
    const { amount, notes, orderNumber } = req.body;
    const tenantId = req.user.tenantId;

    const udharAmount = Number(amount);
    if (!udharAmount || udharAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid positive udhar credit amount',
      });
    }

    if (isMemoryMode()) {
      const matchTenant = (k) => k && (k.tenantId || '').toString() === tenantId.toString();
      const customer = memoryStore.khatas.find(
        (k) => k._id === req.params.id && matchTenant(k)
      );
      if (!customer) {
        return res.status(404).json({ success: false, message: 'Khata customer not found' });
      }

      const prevDebt = Number(customer.totalDebt || 0);
      const newBalance = Number((prevDebt + udharAmount).toFixed(2));
      const tx = {
        _id: `tx_${Date.now()}`,
        type: 'UDHAR_GIVEN',
        amount: udharAmount,
        balanceAfter: newBalance,
        orderNumber: orderNumber || `UDH-${Date.now().toString().slice(-6)}`,
        notes: notes || 'New Udhar Given / Note Paid',
        date: new Date(),
        recordedBy: req.user._id,
        recordedByName: req.user.name,
      };

      customer.totalDebt = newBalance;
      if (!Array.isArray(customer.transactions)) customer.transactions = [];
      customer.transactions.unshift(tx);

      return res.status(200).json({
        success: true,
        message: `Udhar of Rs. ${udharAmount.toLocaleString()} recorded successfully for ${customer.name}`,
        transaction: tx,
        previousDebt: prevDebt,
        currentDebt: newBalance,
        customer,
      });
    }

    const customer = await CustomerKhata.findOne({ _id: req.params.id, tenantId });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Khata customer not found' });
    }

    const prevDebt = Number(customer.totalDebt || 0);
    const newBalance = Number((prevDebt + udharAmount).toFixed(2));
    const tx = {
      type: 'UDHAR_GIVEN',
      amount: udharAmount,
      balanceAfter: newBalance,
      orderNumber: orderNumber || `UDH-${Date.now().toString().slice(-6)}`,
      notes: notes || 'New Udhar Given / Note Paid',
      date: new Date(),
      recordedBy: req.user._id,
      recordedByName: req.user.name,
    };

    customer.totalDebt = newBalance;
    customer.transactions.unshift(tx);
    await customer.save();

    res.status(200).json({
      success: true,
      message: `Udhar of Rs. ${udharAmount.toLocaleString()} recorded successfully for ${customer.name}`,
      transaction: tx,
      previousDebt: prevDebt,
      currentDebt: newBalance,
      customer,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all recent Khata transactions across all customers (Wasooli, Udhar Given)
// @route   GET /api/khata/transactions
// @access  Private (Store Admin, Cashier)
const getKhataTransactions = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { type, limit = 100 } = req.query;

    if (isMemoryMode()) {
      const matchTenant = (k) => k && (k.tenantId || '').toString() === tenantId.toString();
      const tenantCustomers = memoryStore.khatas.filter(matchTenant);
      const allTx = [];

      tenantCustomers.forEach((c) => {
        (c.transactions || []).forEach((tx) => {
          if (!type || tx.type === type) {
            allTx.push({
              ...tx,
              customerId: c._id,
              customerName: c.name,
              customerPhone: c.phone,
              customerAddress: c.address,
              currentDebt: Number(c.totalDebt || 0),
            });
          }
        });
      });

      allTx.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

      return res.status(200).json({
        success: true,
        count: allTx.length,
        transactions: allTx.slice(0, Number(limit)),
      });
    }

    const customers = await CustomerKhata.find({ tenantId }).lean();
    const allTx = [];

    customers.forEach((c) => {
      (c.transactions || []).forEach((tx) => {
        if (!type || tx.type === type) {
          allTx.push({
            ...tx,
            customerId: c._id,
            customerName: c.name,
            customerPhone: c.phone,
            customerAddress: c.address,
            currentDebt: Number(c.totalDebt || 0),
          });
        }
      });
    });

    allTx.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    res.status(200).json({
      success: true,
      count: allTx.length,
      transactions: allTx.slice(0, Number(limit)),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Khata Dashboard Metrics (Total Market Debt, Debtors, Today's Wasooli & Udhar)
// @route   GET /api/khata/metrics
// @access  Private (Store Admin, Cashier)
const getKhataMetrics = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    if (isMemoryMode()) {
      const matchTenant = (k) => k && (k.tenantId || '').toString() === tenantId.toString();
      const tenantCustomers = memoryStore.khatas.filter(matchTenant);
      const totalMarketDebt = tenantCustomers.reduce((sum, c) => sum + (c.totalDebt > 0 ? c.totalDebt : 0), 0);
      const totalDebtorsCount = tenantCustomers.filter((c) => c.totalDebt > 0).length;

      let todayWasooli = 0;
      let todayUdhar = 0;
      let todayWasooliCount = 0;
      let todayUdharCount = 0;

      tenantCustomers.forEach((c) => {
        (c.transactions || []).forEach((tx) => {
          if (tx && new Date(tx.date) >= todayStart) {
            if (tx.type === 'PAYMENT_RECEIVED' || tx.type === 'WASOOLI') {
              todayWasooli += Number(tx.amount) || 0;
              todayWasooliCount += 1;
            } else if (tx.type === 'UDHAR_GIVEN') {
              todayUdhar += Number(tx.amount) || 0;
              todayUdharCount += 1;
            }
          }
        });
      });

      const topDebtors = [...tenantCustomers]
        .filter((c) => c.totalDebt > 0)
        .sort((a, b) => b.totalDebt - a.totalDebt)
        .slice(0, 5);

      return res.status(200).json({
        success: true,
        metrics: {
          totalMarketDebt: Math.round(totalMarketDebt * 100) / 100,
          totalDebtorsCount,
          todayWasooli: Math.round(todayWasooli * 100) / 100,
          todayUdhar: Math.round(todayUdhar * 100) / 100,
          todayWasooliCount,
          todayUdharCount,
          totalCustomers: tenantCustomers.length,
          cashSales: Math.round(todayWasooli * 100) / 100,
          udharGiven: Math.round(todayUdhar * 100) / 100,
          netProfit: 0,
          totalReceivable: Math.round(totalMarketDebt * 100) / 100,
        },
        stats: {
          cashSales: Math.round(todayWasooli * 100) / 100,
          udharGiven: Math.round(todayUdhar * 100) / 100,
          netProfit: 0,
          totalReceivable: Math.round(totalMarketDebt * 100) / 100,
        },
        summary: {
          cashSales: Math.round(todayWasooli * 100) / 100,
          udharGiven: Math.round(todayUdhar * 100) / 100,
          netProfit: 0,
          totalReceivable: Math.round(totalMarketDebt * 100) / 100,
          totalMarketDebt: Math.round(totalMarketDebt * 100) / 100,
          todayWasooli: Math.round(todayWasooli * 100) / 100,
          todayUdhar: Math.round(todayUdhar * 100) / 100,
        },
        topDebtors,
      });
    }

    const customers = await CustomerKhata.find({ tenantId });
    const totalMarketDebt = customers.reduce((sum, c) => sum + (c.totalDebt > 0 ? c.totalDebt : 0), 0);
    const totalDebtorsCount = customers.filter((c) => c.totalDebt > 0).length;

    let todayWasooli = 0;
    let todayUdhar = 0;
    let todayWasooliCount = 0;
    let todayUdharCount = 0;

    customers.forEach((c) => {
      (c.transactions || []).forEach((tx) => {
        if (tx && new Date(tx.date) >= todayStart) {
          if (tx.type === 'PAYMENT_RECEIVED' || tx.type === 'WASOOLI') {
            todayWasooli += Number(tx.amount) || 0;
            todayWasooliCount += 1;
          } else if (tx.type === 'UDHAR_GIVEN') {
            todayUdhar += Number(tx.amount) || 0;
            todayUdharCount += 1;
          }
        }
      });
    });

    const topDebtors = await CustomerKhata.find({ tenantId, totalDebt: { $gt: 0 } })
      .sort({ totalDebt: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      metrics: {
        totalMarketDebt: Math.round(totalMarketDebt * 100) / 100,
        totalDebtorsCount,
        todayWasooli: Math.round(todayWasooli * 100) / 100,
        todayUdhar: Math.round(todayUdhar * 100) / 100,
        todayWasooliCount,
        todayUdharCount,
        totalCustomers: customers.length,
        cashSales: Math.round(todayWasooli * 100) / 100,
        udharGiven: Math.round(todayUdhar * 100) / 100,
        netProfit: 0,
        totalReceivable: Math.round(totalMarketDebt * 100) / 100,
      },
      stats: {
        cashSales: Math.round(todayWasooli * 100) / 100,
        udharGiven: Math.round(todayUdhar * 100) / 100,
        netProfit: 0,
        totalReceivable: Math.round(totalMarketDebt * 100) / 100,
      },
      summary: {
        cashSales: Math.round(todayWasooli * 100) / 100,
        udharGiven: Math.round(todayUdhar * 100) / 100,
        netProfit: 0,
        totalReceivable: Math.round(totalMarketDebt * 100) / 100,
        totalMarketDebt: Math.round(totalMarketDebt * 100) / 100,
        todayWasooli: Math.round(todayWasooli * 100) / 100,
        todayUdhar: Math.round(todayUdhar * 100) / 100,
      },
      topDebtors,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a Khata customer account
// @route   DELETE /api/khata/customers/:id
// @access  Private (Store Admin, Cashier)
const deleteCustomer = async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const { id } = req.params;

    if (isMemoryMode()) {
      const idx = (memoryStore.khatas || []).findIndex(
        (k) => String(k._id) === String(id) && String(k.tenantId) === String(tenantId)
      );
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Khata customer not found' });
      }
      memoryStore.khatas.splice(idx, 1);
      return res.status(200).json({
        success: true,
        message: 'Khata customer account deleted successfully.',
      });
    }

    const deleted = await CustomerKhata.findOneAndDelete({ _id: id, tenantId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Khata customer not found' });
    }

    res.status(200).json({
      success: true,
      message: `Khata account for "${deleted.name}" deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomers,
  getCustomerById,
  createCustomer,
  deleteCustomer,
  recordKhataPayment,
  recordUdharGiven,
  getKhataMetrics,
  getKhataTransactions,
};
