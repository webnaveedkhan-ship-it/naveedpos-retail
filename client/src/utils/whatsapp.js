// WhatsApp Integration Utility for NaveedPOS

/**
 * Normalizes a phone number to Pakistani international standard format for WhatsApp.
 * e.g., '0300-1234567' -> '923001234567'
 *       '+92 300 1234567' -> '923001234567'
 */
export const normalizeWhatsAppPhone = (rawPhone) => {
  if (!rawPhone) return '';
  // Strip all non-digit characters
  let digits = rawPhone.toString().replace(/\D/g, '');

  if (digits.startsWith('0') && digits.length === 11) {
    // 03001234567 -> 923001234567
    digits = '92' + digits.substring(1);
  } else if (digits.length === 10 && digits.startsWith('3')) {
    // 3001234567 -> 923001234567
    digits = '92' + digits;
  } else if (digits.startsWith('0092')) {
    digits = digits.substring(2);
  }

  return digits;
};

/**
 * Formats a sales order into a professional WhatsApp receipt message.
 */
export const buildWhatsAppReceiptText = (order, storeName = 'NaveedPOS Store') => {
  const d = new Date(order.createdAt || Date.now());
  const dateStr = d.toLocaleDateString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const orderType = order.orderType ? order.orderType.toUpperCase() : null;
  let orderTypeLabel = null;
  if (orderType === 'DINE_IN' || orderType === 'DINE-IN') {
    orderTypeLabel = `🍽️ *DINE-IN*${order.tableNumber ? ` (Table: ${order.tableNumber})` : ''}`;
  } else if (orderType === 'TAKEAWAY') {
    orderTypeLabel = `🥡 *TAKEAWAY*${order.tokenNumber ? ` (Token: ${order.tokenNumber})` : ''}`;
  } else if (orderType === 'DELIVERY') {
    orderTypeLabel = `🛵 *DELIVERY*${order.tokenNumber ? ` (Token: ${order.tokenNumber})` : ''}`;
  }

  const lines = [
    `🧾 *SALES RECEIPT*`,
    `🏪 *${storeName.toUpperCase()}*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `Invoice: *#${order.orderNumber || 'N/A'}*`,
    orderTypeLabel,
    `Date: ${dateStr}`,
    order.shopName ? `Party / Shop: *${order.shopName}*` : null,
    order.routeArea ? `Route / Area: _${order.routeArea}_` : null,
    order.biltyNumber ? `Bilty #: *${order.biltyNumber}*` : null,
    order.transportName ? `Transport: _${order.transportName}_` : null,
    order.customer?.name && !order.shopName ? `Customer: ${order.customer.name}` : null,
    order.patientName ? `Patient: *${order.patientName}*` : null,
    order.doctorName ? `Doctor: _${order.doctorName}_` : null,
    order.orderNote ? `Order Note: _${order.orderNote}_` : null,
    `━━━━━━━━━━━━━━━━━━━━`,
    `*ITEMS ORDERED:*`,
  ].filter(Boolean);

  if (order.items && order.items.length > 0) {
    order.items.forEach((item) => {
      const unitLabel = item.unitType ? ` ${item.unitType}` : '';
      let itemTitle = item.title;
      if (item.soldUnitType && item.soldUnitType !== 'Box') {
        itemTitle += ` [${item.soldUnitType}]`;
      }
      if (item.servingOption) {
        itemTitle += ` (${item.servingOption})`;
      }
      lines.push(`• ${itemTitle}`);
      if (item.genericName || item.formulaName || item.strength) {
        const formulaStr = [item.genericName || item.formulaName, item.strength].filter(Boolean).join(' ');
        lines.push(`  ↳ _Formula: ${formulaStr}_`);
      }
      if (item.batchNumber || item.expiryDate) {
        const batchExp = [
          item.batchNumber ? `Batch: ${item.batchNumber}` : null,
          item.expiryDate ? `Exp: ${new Date(item.expiryDate).toLocaleDateString('en-GB', { month: '2-digit', year: 'numeric' })}` : null,
        ].filter(Boolean).join(' | ');
        lines.push(`  ↳ _${batchExp}_`);
      }
      if (Array.isArray(item.addons) && item.addons.length > 0) {
        const addonStr = item.addons.map((a) => `+${a.name || a} (+Rs ${a.price || 0})`).join(', ');
        lines.push(`  ↳ _Addons: ${addonStr}_`);
      }
      if (item.kitchenNote) {
        lines.push(`  ↳ _Prep: ${item.kitchenNote}_`);
      }
      lines.push(`  ${item.quantity}${unitLabel} × Rs ${item.price?.toLocaleString()} = *Rs ${item.subtotal?.toLocaleString()}*`);
    });
  }

  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`Subtotal: Rs ${order.subtotal?.toLocaleString()}`);

  if (order.discountAmount > 0) {
    lines.push(`Discount: -Rs ${order.discountAmount?.toLocaleString()}`);
  }

  const pMethod = (order.paymentMethod || 'CASH').toUpperCase();
  let paymentLabel = pMethod;
  if (pMethod === 'CASH') {
    paymentLabel = 'Cash (نقد)';
  } else if (pMethod === 'JAZZCASH_EASYPAISA' || pMethod === 'JAZZCASH' || pMethod === 'EASYPAISA') {
    const wallet = order.paymentDetails?.walletType || 'Mobile Wallet';
    const ref = order.paymentDetails?.transactionRef ? ` (TID: ${order.paymentDetails.transactionRef})` : '';
    paymentLabel = `${wallet} / موبائل والٹ${ref}`;
  } else if (pMethod === 'BANK' || pMethod === 'BANK_TRANSFER') {
    const bName = order.paymentDetails?.bankName ? ` - ${order.paymentDetails.bankName}` : '';
    const ref = order.paymentDetails?.transactionRef ? ` (Ref: ${order.paymentDetails.transactionRef})` : '';
    paymentLabel = `Bank Transfer${bName}${ref}`;
  } else if (pMethod === 'KHATA') {
    paymentLabel = 'Khata / Udhar (کھاتا - ادھار)';
  } else if (pMethod === 'SPLIT') {
    paymentLabel = 'Cash + Khata (نقد + کھاتہ)';
  }

  lines.push(`*GRAND TOTAL: Rs ${order.grandTotal?.toLocaleString()}*`);
  lines.push(`Payment Method: *${paymentLabel}*`);

  if (order.paymentDetails?.previousDebt !== undefined || pMethod === 'KHATA' || pMethod === 'SPLIT' || order.shopName) {
    const paidTodayVal =
      pMethod === 'KHATA'
        ? 0
        : pMethod === 'SPLIT'
        ? Number(order.paymentDetails?.cashAmount ?? order.paymentDetails?.cashTendered ?? 0)
        : Number(order.paymentDetails?.cashTendered || order.grandTotal || 0);
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`📊 *PARTY KHATA RUNNING BALANCE:*`);
    if (order.paymentDetails?.previousDebt !== undefined) {
      lines.push(`Previous Balance: Rs ${order.paymentDetails.previousDebt?.toLocaleString()}`);
    }
    lines.push(`+ Current Invoice: Rs ${order.grandTotal?.toLocaleString()}`);
    lines.push(`- Paid Today: Rs ${paidTodayVal.toLocaleString()}`);
    if (pMethod === 'SPLIT' && Number(order.paymentDetails?.khataAmount || 0) > 0) {
      lines.push(`Added to Khata: Rs ${Number(order.paymentDetails.khataAmount).toLocaleString()}`);
    }
    if (order.paymentDetails?.balanceAfter !== undefined) {
      lines.push(`*NET REMAINING BALANCE: Rs ${order.paymentDetails.balanceAfter?.toLocaleString()}*`);
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`Thank you for shopping with us!`);
  lines.push(`_Powered by NaveedPOS_`);

  return lines.join('\n');
};

/**
 * Builds a direct wa.me link for sending a sales receipt.
 */
export const getWhatsAppReceiptUrl = (order, storeName, customPhone = '') => {
  const targetPhone = customPhone || order?.customer?.phone || '';
  const normalized = normalizeWhatsAppPhone(targetPhone);
  const message = buildWhatsAppReceiptText(order, storeName);
  const encoded = encodeURIComponent(message);

  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
};

/**
 * Formats a polite Udhar / Khata balance reminder for WhatsApp.
 */
export const buildWhatsAppReminderText = (customer, storeName = 'NaveedPOS Store') => {
  const debt = Number(customer.totalDebt || 0);

  const lines = [
    `السلام علیکم / Hello *${customer.name}*,`,
    ``,
    `This is a friendly reminder from *${storeName}* regarding your Khata (Udhar) ledger balance.`,
    ``,
    `💰 *Outstanding Balance Due: Rs ${debt.toLocaleString()}*`,
    ``,
    `We kindly request you to clear the balance at your earliest convenience. You may pay in cash at our counter or via direct bank transfer / Raast.`,
    ``,
    `Thank you for your valued cooperation and continued patronage!`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `*${storeName}*`,
  ];

  return lines.join('\n');
};

/**
 * Formats a Khata Payment (Wasooli) or Udhar (Credit Given) into a professional WhatsApp receipt slip.
 */
export const buildWhatsAppKhataReceiptText = (receiptData, storeName = 'NaveedPOS Store') => {
  const isPayment = receiptData.type === 'PAYMENT_RECEIVED' || receiptData.type === 'WASOOLI';
  const typeBadge = isPayment ? 'WASOOLI RECEIPT (وصولی رسید)' : 'UDHAR PARCHI (ادھار پرچی)';
  const dateStr = receiptData.date
    ? new Date(receiptData.date).toLocaleString('en-PK', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('en-PK');

  const lines = [
    `🧾 *${typeBadge}*`,
    `🏪 *${storeName.toUpperCase()}*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    receiptData.receiptNumber ? `Receipt #: *#${receiptData.receiptNumber}*` : null,
    `Date & Time: ${dateStr}`,
    `Customer: *${receiptData.customerName || 'Valued Customer'}*`,
    receiptData.customerPhone ? `Phone: ${receiptData.customerPhone}` : null,
    `━━━━━━━━━━━━━━━━━━━━`,
    isPayment
      ? `💵 *Wasool Shuda (Amount Paid): Rs. ${Number(receiptData.amount || 0).toLocaleString()}*`
      : `📦 *Naya Udhar (Credit Given): Rs. ${Number(receiptData.amount || 0).toLocaleString()}*`,
    isPayment && receiptData.paymentMethod ? `Payment Mode: *${receiptData.paymentMethod.toUpperCase()}*` : null,
    receiptData.notes ? `Details / Items: _${receiptData.notes}_` : null,
    receiptData.previousDebt !== undefined
      ? `Pichla Baqaya (Prev Due): Rs. ${Number(receiptData.previousDebt || 0).toLocaleString()}`
      : null,
    `━━━━━━━━━━━━━━━━━━━━`,
    `*NAYA BAQAYA (Total Balance): Rs. ${Number(receiptData.balanceAfter ?? receiptData.currentDebt ?? 0).toLocaleString()}*`,
    `━━━━━━━━━━━━━━━━━━━━`,
    isPayment
      ? `Shukriya! Aap ki wasooli darj ho chuki hai.`
      : `Udhar ki digital pohnch. Baraye mehrbani waqt par adaigi farmayein.`,
    `_Powered by NaveedPOS_`,
  ].filter(Boolean);

  return lines.join('\n');
};

/**
 * Builds a direct wa.me link for sending a Khata Wasooli / Udhar receipt slip.
 */
export const getWhatsAppKhataReceiptUrl = (receiptData, storeName = 'NaveedPOS Store') => {
  const targetPhone = receiptData.customerPhone || '';
  const normalized = normalizeWhatsAppPhone(targetPhone);
  const message = buildWhatsAppKhataReceiptText(receiptData, storeName);
  const encoded = encodeURIComponent(message);

  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
};

/**
 * Builds a direct wa.me link for an Udhar reminder.
 */
export const getWhatsAppReminderUrl = (customer, storeName) => {
  const normalized = normalizeWhatsAppPhone(customer?.phone);
  const message = buildWhatsAppReminderText(customer, storeName);
  const encoded = encodeURIComponent(message);

  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
};
