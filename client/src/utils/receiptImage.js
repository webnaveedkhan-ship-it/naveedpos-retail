import { CURRENCY_SYMBOL } from './currency';

/**
 * Generates a crisp high-contrast PNG File representing the 80mm thermal sales receipt
 * so shopkeepers can share it directly as a picture on WhatsApp.
 */
export const createReceiptPngFile = async (order, storeName = 'NaveedPOS Store', paymentModeText = 'CASH') => {
  const items = Array.isArray(order?.items) ? order.items : [];
  const lineHeight = 24;
  const headerHeight = 195;
  const itemsHeight = Math.max(1, items.length) * 44;
  const khataExtra =
    order?.paymentDetails?.previousDebt !== undefined ||
    String(order?.paymentMethod || '').toUpperCase() === 'KHATA'
      ? 110
      : 0;
  const footerHeight = 230 + khataExtra;
  const width = 520;
  const height = headerHeight + itemsHeight + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Solid crisp white thermal paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const pad = 28;
  let y = 38;

  const drawCenter = (text, font, color = '#0f172a', spacing = lineHeight) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(String(text || ''), width / 2, y);
    y += spacing;
  };

  const drawRow = (left, right, font = '14px monospace', color = '#0f172a', spacing = lineHeight) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(String(left || ''), pad, y);
    ctx.textAlign = 'right';
    ctx.fillText(String(right || ''), width - pad, y);
    y += spacing;
  };

  const drawDashedLine = () => {
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, y - 8);
    ctx.lineTo(width - pad, y - 8);
    ctx.stroke();
    ctx.restore();
    y += 14;
  };

  // Header
  drawCenter(String(storeName).toUpperCase(), 'bold 22px sans-serif', '#000000', 28);
  drawCenter('SUPERMART & CASH & CARRY RECEIPT', 'bold 12px monospace', '#334155', 22);
  drawDashedLine();

  const dateText = new Date(order?.createdAt || Date.now()).toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  drawRow(`Bill #: ${order?.orderNumber || 'POS-NEW'}`, dateText, '13px monospace', '#0f172a', 22);
  drawRow(
    `Customer: ${order?.customer?.name || 'Walk-in Customer'}`,
    order?.customer?.phone ? `${order.customer.phone}` : '',
    '13px monospace',
    '#0f172a',
    24
  );
  drawDashedLine();

  // Table header
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', pad, y);
  ctx.textAlign = 'center';
  ctx.fillText('QTY', 300, y);
  ctx.textAlign = 'right';
  ctx.fillText('TOTAL', width - pad, y);
  y += 18;
  drawDashedLine();

  // Line items
  items.forEach((item) => {
    const title = String(item.title || item.name || 'Item').slice(0, 26);
    const qty = `${item.quantity} ${item.unit || 'pc'}`;
    const rate = `${CURRENCY_SYMBOL} ${Number(item.price || item.unitPrice || 0).toLocaleString()}`;
    const total = `${CURRENCY_SYMBOL} ${Number(
      item.subtotal || (item.quantity || 1) * (item.price || item.unitPrice || 0)
    ).toLocaleString()}`;

    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    ctx.fillText(title, pad, y);

    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(qty, 300, y);

    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(total, width - pad, y);
    y += 18;

    ctx.font = '11px monospace';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'left';
    ctx.fillText(`${item.size || ''} @ ${rate}`.trim(), pad, y);
    y += 22;
  });

  drawDashedLine();

  // Totals
  drawRow('Subtotal:', `${CURRENCY_SYMBOL} ${Number(order?.subtotal ?? order?.grandTotal ?? 0).toLocaleString()}`, '14px monospace', '#0f172a', 24);
  if (Number(order?.discountAmount || 0) > 0) {
    drawRow('Discount:', `- ${CURRENCY_SYMBOL} ${Number(order.discountAmount).toLocaleString()}`, '14px monospace', '#b91c1c', 24);
  }
  drawRow(
    'GRAND TOTAL:',
    `${CURRENCY_SYMBOL} ${Number(order?.grandTotal || 0).toLocaleString()}`,
    'bold 19px monospace',
    '#000000',
    28
  );
  drawRow('Payment Mode:', paymentModeText, '13px monospace', '#0f172a', 22);

  if (order?.paymentDetails?.cashTendered !== undefined) {
    drawRow(
      'Cash Tendered:',
      `${CURRENCY_SYMBOL} ${Number(order.paymentDetails.cashTendered || 0).toLocaleString()}`,
      '13px monospace',
      '#334155',
      20
    );
  }
  if (Number(order?.paymentDetails?.changeGiven || 0) > 0) {
    drawRow(
      'Change Given:',
      `${CURRENCY_SYMBOL} ${Number(order.paymentDetails.changeGiven).toLocaleString()}`,
      '13px monospace',
      '#334155',
      20
    );
  }

  if (
    order?.paymentDetails?.previousDebt !== undefined ||
    String(order?.paymentMethod || '').toUpperCase() === 'KHATA' ||
    String(order?.paymentMethod || '').toUpperCase() === 'SPLIT'
  ) {
    const pMethod = String(order?.paymentMethod || '').toUpperCase();
    const paidToday =
      pMethod === 'KHATA'
        ? 0
        : pMethod === 'SPLIT'
        ? Number(order?.paymentDetails?.cashAmount ?? order?.paymentDetails?.cashTendered ?? 0)
        : Number(order?.paymentDetails?.cashTendered || order?.grandTotal || 0);
    drawDashedLine();
    drawCenter('--- PARTY KHATA BALANCE ---', 'bold 12px monospace', '#0f172a', 20);
    if (order?.paymentDetails?.previousDebt !== undefined) {
      drawRow(
        'Previous Balance:',
        `${CURRENCY_SYMBOL} ${Number(order.paymentDetails.previousDebt).toLocaleString()}`,
        '13px monospace',
        '#334155',
        20
      );
    }
    drawRow('Paid Today:', `${CURRENCY_SYMBOL} ${paidToday.toLocaleString()}`, '13px monospace', '#047857', 20);
    if (pMethod === 'SPLIT' && Number(order?.paymentDetails?.khataAmount || 0) > 0) {
      drawRow(
        'Added to Khata:',
        `${CURRENCY_SYMBOL} ${Number(order.paymentDetails.khataAmount).toLocaleString()}`,
        'bold 13px monospace',
        '#b45309',
        20
      );
    }
    if (order?.paymentDetails?.balanceAfter !== undefined) {
      drawRow(
        'Net Balance:',
        `${CURRENCY_SYMBOL} ${Number(order.paymentDetails.balanceAfter).toLocaleString()}`,
        'bold 14px monospace',
        '#000000',
        24
      );
    }
  }

  drawDashedLine();
  drawCenter(`THANK YOU FOR SHOPPING AT ${String(storeName).toUpperCase()}!`, 'bold 12px sans-serif', '#0f172a', 20);
  drawCenter('Powered by NaveedPOS • Supermart & Cash & Carry', '11px monospace', '#64748b', 20);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1.0));
  const safeBill = String(order?.orderNumber || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `Receipt-${safeBill}.png`;
  return {
    blob,
    filename,
    file: new File([blob], filename, { type: 'image/png' }),
    dataUrl: canvas.toDataURL('image/png'),
  };
};
