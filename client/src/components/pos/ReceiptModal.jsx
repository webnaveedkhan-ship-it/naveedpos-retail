import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import { formatCurrency, CURRENCY_SYMBOL } from '../../utils/currency';
import { useAuth } from '../../context/AuthContext';
import {
  Printer,
  CheckCircle2,
  RotateCcw,
  MessageSquare,
  Send,
  Smartphone,
  Lock,
  UtensilsCrossed,
  ImageDown,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { getWhatsAppReceiptUrl, buildWhatsAppReceiptText, normalizeWhatsAppPhone } from '../../utils/whatsapp';
import { createReceiptPngFile } from '../../utils/receiptImage';

const formatReceiptDate = (dateVal) => {
  const d = new Date(dateVal || Date.now());
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 || 12;
  return `${day}-${month}-${year} ${hours}:${minutes} ${ampm}`;
};

const ReceiptModal = ({ isOpen, onClose, order, initialTab = 'RECEIPT' }) => {
  const { user, tenantName, planLimits } = useAuth();
  const [customPhone, setCustomPhone] = useState(order?.customer?.phone || '');
  const [activeView, setActiveView] = useState(initialTab || 'RECEIPT');
  const [waNotice, setWaNotice] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveView(order?.isKotPreview ? 'KOT' : initialTab || 'RECEIPT');
      setCustomPhone(order?.customer?.phone || '');
      setWaNotice('');
      setCopiedLink(false);
    }
  }, [isOpen, initialTab, order?._id, order?.isKotPreview, order?.customer?.phone]);

  if (!order) return null;

  const isRestaurantOrder = Boolean(
    order.isKotPreview ||
      order.businessType === 'RESTAURANT_CAFE' ||
      order.businessType === 'RESTAURANT' ||
      ['DINE_IN', 'TAKEAWAY', 'DELIVERY'].includes((order.orderType || '').toUpperCase())
  );
  const showKot = isRestaurantOrder && activeView === 'KOT';

  const handlePrint = () => {
    // Ensure document.body overflow is visible during printing so nothing is clipped
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'visible';
    window.print();
    setTimeout(() => {
      document.body.style.overflow = originalOverflow;
    }, 500);
  };

  const storeName =
    order.tenantName ||
    order.shopName ||
    order.storeName ||
    tenantName ||
    user?.tenantName ||
    user?.storeName ||
    user?.shopName ||
    localStorage.getItem('naveedpos_tenant_name') ||
    'Retail Store';

  const rawMethod = (order.paymentMethod || 'CASH').toUpperCase();
  const isKhata = rawMethod === 'KHATA';
  const isSplitKhata = rawMethod === 'SPLIT';
  const paidTodayAmount = isKhata
    ? 0
    : isSplitKhata
    ? Number(order.paymentDetails?.cashAmount ?? order.paymentDetails?.cashTendered ?? 0)
    : Number(order.paymentDetails?.cashTendered || order.grandTotal || 0);
  const khataAddedAmount = isKhata
    ? Number(order.grandTotal || 0)
    : Number(order.paymentDetails?.khataAmount || 0);
  const paymentModeText =
    rawMethod === 'CASH'
      ? 'CASH (نقد)'
      : rawMethod === 'SPLIT'
      ? 'CASH + KHATA (نقد + کھاتہ)'
      : rawMethod === 'JAZZCASH_EASYPAISA' || rawMethod === 'JAZZCASH' || rawMethod === 'EASYPAISA'
      ? `${order.paymentDetails?.walletType || 'MOBILE WALLET'}`
      : rawMethod === 'BANK' || rawMethod === 'BANK_TRANSFER'
      ? `${order.paymentDetails?.bankName || 'BANK TRANSFER'}`
      : rawMethod === 'CARD'
      ? `${order.paymentDetails?.cardType || 'CARD / POS'}`
      : rawMethod === 'KHATA'
      ? 'KHATA / ادھار'
      : rawMethod;

  const defaultPhone = order.customer?.phone || '';
  const effectivePhone = customPhone.trim() || defaultPhone;
  const normalizedPhone = normalizeWhatsAppPhone(effectivePhone);
  const whatsappUrl = getWhatsAppReceiptUrl(order, storeName, effectivePhone);
  const allowWhatsApp = planLimits?.allowWhatsApp !== false;

  const handleCopyWhatsAppLink = () => {
    try {
      navigator.clipboard?.writeText(whatsappUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  const handleShareReceiptPicture = async () => {
    try {
      setIsExportingImage(true);
      const { file, dataUrl, filename } = await createReceiptPngFile(order, storeName, paymentModeText);
      const receiptText = buildWhatsAppReceiptText(order, storeName);

      // Try native share sheet with PNG file first (mobile Chrome/Android/iOS/Edge)
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `Receipt #${order.orderNumber || ''} - ${storeName}`,
            text: receiptText,
          });
          setWaNotice('Receipt picture shared via device share sheet.');
          return;
        } catch (shareErr) {
          if (shareErr?.name === 'AbortError') return;
        }
      }

      // Desktop fallback: download crisp PNG receipt image + open direct WhatsApp customer link
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      setWaNotice(
        normalizedPhone
          ? `Downloaded "${filename}" & opened WhatsApp chat (+${normalizedPhone}). Attach or paste the receipt picture in chat.`
          : `Downloaded "${filename}" & opened WhatsApp. Pick your customer contact and attach the picture.`
      );
    } catch (err) {
      setWaNotice('Could not generate receipt picture. Opening WhatsApp digital text link instead.');
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setIsExportingImage(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={showKot ? 'KOT — Kitchen Order Ticket' : 'Receipt & Sale Complete'}
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        {/* Restaurant Receipt vs KOT Print Switcher */}
        {isRestaurantOrder && (
          <div className="no-print grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveView('RECEIPT')}
              className={`py-2 px-3 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                !showKot
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Customer Receipt</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('KOT')}
              className={`py-2 px-3 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                showKot
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>KOT (Kitchen Ticket)</span>
            </button>
          </div>
        )}

        {/* Success Banner (Hidden during print) */}
        <div className={`no-print p-3 rounded-xl flex items-center space-x-2.5 text-xs ${
          order.isKotPreview
            ? 'bg-orange-50 dark:bg-orange-950/40 border border-orange-300 dark:border-orange-800/60 text-orange-900 dark:text-orange-200'
            : order.isOffline
            ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-amber-900 dark:text-amber-300'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300'
        }`}>
          <CheckCircle2 className={`w-5 h-5 flex-shrink-0 ${order.isKotPreview ? 'text-orange-600' : order.isOffline ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
          <div className="font-semibold">
            {order.isKotPreview ? (
              <span>
                Kitchen Order Ticket ready for <strong>Token {order.tokenNumber || '#01'}</strong>. Send to kitchen and settle bill when finished.
              </span>
            ) : order.isOffline ? (
              <div>
                <span>Offline Bill <span className="font-mono font-bold">{order.orderNumber}</span> saved locally.</span>
                <span className="block text-[11px] text-amber-700 dark:text-amber-400 font-normal mt-0.5">
                  ⚡ Stored offline in device memory — will sync automatically when internet returns.
                </span>
              </div>
            ) : (
              <span>Order <span className="font-mono font-bold">{order.orderNumber}</span> recorded successfully.</span>
            )}
          </div>
        </div>

        {/* 80mm Clean Thermal Receipt or KOT Layout */}
        <div
          id="thermal-receipt-print"
          className="bg-white p-4 sm:p-5 border border-dashed border-slate-300 rounded-xl font-mono text-xs text-black shadow-inner leading-relaxed select-text overflow-x-hidden"
          style={{ width: '100%', maxWidth: '340px', margin: '0 auto' }}
        >
          {showKot ? (
            <>
              <div className="text-center pb-2 border-b-2 border-dashed border-black">
                <h2 className="text-sm font-black uppercase tracking-wider text-black">
                  *** KITCHEN ORDER TICKET ***
                </h2>
                <p className="text-[11px] font-bold text-black uppercase">{storeName}</p>
                {order.tokenNumber && (
                  <div className="mt-1.5 inline-block border-2 border-black px-3 py-1 font-black text-base tracking-wider">
                    TOKEN: {order.tokenNumber}
                  </div>
                )}
              </div>

              <div className="text-[11px] py-1.5 border-b border-dashed border-black space-y-0.5">
                <div className="flex justify-between font-black">
                  <span>ORDER TYPE:</span>
                  <span>
                    {order.orderType === 'DINE_IN'
                      ? `DINE-IN${order.tableNumber ? ` (${order.tableNumber})` : ''}`
                      : order.orderType === 'TAKEAWAY'
                      ? 'TAKEAWAY'
                      : 'DELIVERY'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>TIME      :</span>
                  <span>{formatReceiptDate(order.createdAt)}</span>
                </div>
                {order.cashierName && (
                  <div className="flex justify-between text-[10px]">
                    <span>WAITER/BY :</span>
                    <span>{order.cashierName}</span>
                  </div>
                )}
                {order.orderNote && (
                  <div className="pt-1 font-bold text-[11px] border-t border-dotted border-black/50">
                    ORDER NOTE: {order.orderNote}
                  </div>
                )}
              </div>

              <div className="flex justify-between text-[11px] font-black py-1 border-b border-dashed border-black">
                <span className="w-2/12">QTY</span>
                <span className="w-10/12">DISH / PORTION / INSTRUCTIONS</span>
              </div>

              <div className="py-1.5 space-y-2 border-b border-dashed border-black">
                {(order.items || []).map((item, idx) => {
                  const addonsList = Array.isArray(item.addons)
                    ? item.addons.map((a) => a?.name || a).filter(Boolean).join(', ')
                    : '';
                  return (
                    <div key={idx} className="flex items-start text-[11px] leading-snug border-b border-dotted border-black/30 pb-1.5 last:border-b-0">
                      <div className="w-2/12 font-black text-sm">{item.quantity}x</div>
                      <div className="w-10/12">
                        <div className="font-black text-black break-words">{item.title}</div>
                        <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                          {item.kitchenStation && <span>[{item.kitchenStation}]</span>}
                          {item.servingOption && <span>Portion: {item.servingOption}</span>}
                        </div>
                        {addonsList && (
                          <div className="text-[10px] font-semibold">+ Add-ons: {addonsList}</div>
                        )}
                        {item.kitchenNote && (
                          <div className="text-[10px] font-black italic mt-0.5">
                            * NOTE: {item.kitchenNote}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-center pt-2 text-[10px] font-bold">
                <p>PREPARE IMMEDIATELY • CHECK TOKEN {order.tokenNumber || '#01'}</p>
              </div>
            </>
          ) : (
            <>
          {/* Header */}
          <div className="text-center pb-2">
            <h2 className="text-sm sm:text-base font-black tracking-wider uppercase text-black break-words">
              {storeName}
            </h2>
            <p className="text-[11px] text-black font-semibold">Point of Sale &amp; Inventory Management</p>
            <p className="text-[10px] text-black">Pakistan • Official Sales Invoice</p>
            {order.tokenNumber && (
              <div className="mt-1 inline-block border border-black px-2.5 py-0.5 font-black text-xs">
                TOKEN {order.tokenNumber}
              </div>
            )}
          </div>

          <div className="text-[11px] py-1 border-t border-dashed border-black space-y-0.5">
            <div className="flex justify-between">
              <span>Receipt :</span>
              <span className="font-bold">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Date    :</span>
              <span>{formatReceiptDate(order.createdAt)}</span>
            </div>
            {order.customer?.name && (
              <div className="flex justify-between">
                <span>Customer:</span>
                <span className="font-semibold">{order.customer.name}</span>
              </div>
            )}
            {order.shopName && (
              <div className="flex justify-between font-bold text-black">
                <span>Party   :</span>
                <span>{order.shopName}</span>
              </div>
            )}
            {order.routeArea && (
              <div className="flex justify-between text-[10px]">
                <span>Route   :</span>
                <span>{order.routeArea}</span>
              </div>
            )}
            {order.biltyNumber && (
              <div className="flex justify-between font-mono font-bold text-black">
                <span>Bilty # :</span>
                <span>{order.biltyNumber}</span>
              </div>
            )}
            {order.transportName && (
              <div className="flex justify-between text-[10px]">
                <span>Transp. :</span>
                <span>{order.transportName}</span>
              </div>
            )}
            {order.patientName && (
              <div className="flex justify-between font-bold text-black">
                <span>Patient :</span>
                <span>{order.patientName}</span>
              </div>
            )}
            {order.doctorName && (
              <div className="flex justify-between text-[10px] text-black">
                <span>Doctor  :</span>
                <span className="italic">{order.doctorName}</span>
              </div>
            )}
            {order.customer?.phone && (
              <div className="flex justify-between text-[10px]">
                <span>Phone   :</span>
                <span className="font-mono">{order.customer.phone}</span>
              </div>
            )}
            {order.cashierName && (
              <div className="flex justify-between text-[10px]">
                <span>Cashier :</span>
                <span>{order.cashierName}</span>
              </div>
            )}
            {order.orderType && order.orderType !== 'STANDARD' && (
              <div className="flex justify-between font-bold text-black border-t border-dotted border-black/40 pt-0.5">
                <span>Type    :</span>
                <span>
                  {order.orderType === 'DINE_IN'
                    ? `DINE-IN ${order.tableNumber ? `(Table: ${order.tableNumber})` : ''}`
                    : order.orderType === 'TAKEAWAY'
                    ? 'TAKEAWAY'
                    : 'DELIVERY'}
                  {order.tokenNumber ? ` • ${order.tokenNumber}` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="border-t border-dashed border-black my-1" />

          {/* Items Header */}
          <div className="flex justify-between text-[11px] font-bold py-0.5">
            <span className="w-5/12">Item</span>
            <span className="w-2/12 text-center">Qty</span>
            <span className="w-2/12 text-right">Price</span>
            <span className="w-3/12 text-right">Total</span>
          </div>

          <div className="border-t border-dashed border-black my-1" />

          {/* Item Rows */}
          <div className="py-0.5 space-y-1.5">
            {Array.isArray(order?.items) && order.items.length > 0 ? (
              order.items.map((item, idx) => {
                const size = item.size || item.variant?.size;
                const color = item.color || item.variant?.color;
                const serving = item.servingOption;
                const addonsList = Array.isArray(item.addons) ? item.addons.map((a) => a?.name || a).join(', ') : '';
                const variantParts = [];
                if (size) variantParts.push(`Size: ${size}`);
                if (color) variantParts.push(`Color: ${color}`);
                if (serving) variantParts.push(`${serving}`);
                if (addonsList) variantParts.push(`+${addonsList}`);
                const variantText = variantParts.join(' • ');

                const pharmaParts = [];
                if (item.genericName || item.formulaName) pharmaParts.push(`${item.genericName || item.formulaName}`);
                if (item.strength) pharmaParts.push(`${item.strength}`);
                if (item.batchNumber) pharmaParts.push(`B#: ${item.batchNumber}`);
                if (item.expiryDate) {
                  const expD = new Date(item.expiryDate);
                  pharmaParts.push(`Exp: ${expD.toLocaleDateString('en-GB', { month: '2-digit', year: 'numeric' })}`);
                }
                const pharmaText = pharmaParts.join(' • ');

                return (
                  <div key={idx} className="flex justify-between items-start text-[11px] leading-snug">
                    <div className="w-5/12 pr-1">
                      <div className="font-bold break-words text-black">
                        {item.title}
                        {item.soldUnitType === 'Carton' || item.pricingMode === 'carton'
                          ? ` [Carton (${item.piecesPerCarton || 1} pcs)]`
                          : item.soldUnitType && item.soldUnitType !== 'Box'
                          ? ` [${item.soldUnitType}]`
                          : ''}
                      </div>
                      {variantText && (
                        <div className="text-[10px] font-semibold text-neutral-800 print:text-black">
                          {variantText}
                        </div>
                      )}
                      {pharmaText && (
                        <div className="text-[9px] font-medium text-neutral-700 print:text-black">
                          {pharmaText}
                        </div>
                      )}
                      {item.kitchenNote && (
                        <div className="text-[9px] italic text-neutral-700 print:text-black">
                          Note: {item.kitchenNote}
                        </div>
                      )}
                      <div className="text-[9px] text-neutral-600 print:text-neutral-800 font-mono">
                        {item.sku || 'N/A'}{item.unitType && item.unitType !== 'piece' ? ` (${item.unitType})` : ''}
                      </div>
                    </div>
                    <div className="w-2/12 text-center font-medium text-black">{item.quantity}</div>
                    <div className="w-2/12 text-right font-medium text-black">
                      {formatCurrency(item.price || item.unitPrice)}
                    </div>
                    <div className="w-3/12 text-right font-bold text-black">
                      {formatCurrency(item.subtotal || ((item.price || item.unitPrice) * item.quantity))}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex justify-between items-start text-[11px]">
                <div className="w-5/12 pr-1">
                  <div className="font-bold break-words text-black">Retail Store Order</div>
                  <div className="text-[9px] text-neutral-600 font-mono">{order.orderNumber}</div>
                </div>
                <div className="w-2/12 text-center font-medium">{order.itemsCount || 1}</div>
                <div className="w-2/12 text-right font-medium">{formatCurrency(order.grandTotal)}</div>
                <div className="w-3/12 text-right font-bold">{formatCurrency(order.grandTotal)}</div>
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="border-t border-dashed border-black my-1" />

          {/* Totals Section */}
          <div className="py-1 space-y-0.5 text-[11px]">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="font-semibold">{formatCurrency(order.subtotal || order.grandTotal)}</span>
            </div>

            {Number(order.discountAmount) > 0 && (
              <div className="flex justify-between text-neutral-800 print:text-black">
                <span>Discount:</span>
                <span className="font-semibold">-{formatCurrency(order.discountAmount)}</span>
              </div>
            )}

            <div className="flex justify-between font-black text-sm pt-1 border-t border-dashed border-black">
              <span>Grand Total:</span>
              <span>{formatCurrency(order.grandTotal || order.total)}</span>
            </div>

            <div className="flex justify-between font-bold pt-1">
              <span>Payment Mode:</span>
              <span className="uppercase">{paymentModeText}</span>
            </div>

            {order.paymentDetails?.transactionRef && (
              <div className="flex justify-between text-[10px]">
                <span>Ref / TID:</span>
                <span className="font-mono font-bold">{order.paymentDetails.transactionRef}</span>
              </div>
            )}

            {/* Cash Tendered & Change */}
            {rawMethod === 'CASH' && order.paymentDetails?.cashTendered > 0 && (
              <>
                <div className="flex justify-between text-[10px]">
                  <span>Cash Tendered:</span>
                  <span>{formatCurrency(order.paymentDetails.cashTendered)}</span>
                </div>
                <div className="flex justify-between text-[10px] font-bold">
                  <span>Change Given:</span>
                  <span>{formatCurrency(order.paymentDetails.changeGiven || 0)}</span>
                </div>
              </>
            )}

            {/* Khata & B2B Party Running Balance Equation */}
            {(isKhata || isSplitKhata || order.paymentDetails?.previousDebt !== undefined || order.paymentDetails?.balanceAfter !== undefined || order.shopName) && (
              <div className="mt-1 pt-1 border-t border-dashed border-black text-[10px] space-y-0.5">
                <div className="font-bold text-center border-b border-dotted border-black/40 pb-0.5 mb-0.5">
                  --- PARTY RUNNING BALANCE STATEMENT ---
                </div>
                {order.paymentDetails?.previousDebt !== undefined && (
                  <div className="flex justify-between">
                    <span>Previous Balance (سابقہ بقایا):</span>
                    <span className="font-semibold">{formatCurrency(order.paymentDetails.previousDebt)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold">
                  <span>Current Bill (+ بل کی رقم):</span>
                  <span>{formatCurrency(order.grandTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Paid Today (- آج وصولی):</span>
                  <span>{formatCurrency(paidTodayAmount)}</span>
                </div>
                {khataAddedAmount > 0 && isSplitKhata && (
                  <div className="flex justify-between font-bold">
                    <span>Added to Khata (کھاتہ میں شامل):</span>
                    <span>{formatCurrency(khataAddedAmount)}</span>
                  </div>
                )}
                {order.paymentDetails?.balanceAfter !== undefined && (
                  <div className="flex justify-between font-black text-[11px] border-t border-dotted border-black pt-0.5">
                    <span>Net Balance (کل باقی رقم):</span>
                    <span>{formatCurrency(order.paymentDetails.balanceAfter)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="border-t border-dashed border-black my-1" />

          {/* Footer */}
          <div className="text-center pt-1 space-y-0.5 text-[10px]">
            <p className="font-bold uppercase break-words">Thank you for shopping at {storeName}!</p>
            <p className="text-[9px] text-neutral-700 print:text-black">Goods once sold can be exchanged within 3 days with receipt.</p>
            <p className="text-[9px] text-neutral-500 print:text-neutral-700 font-mono">Software Powered by NaveedPOS</p>
          </div>
            </>
          )}
        </div>

        {/* WhatsApp Digital Receipt & Direct Picture Share (Hidden during print) */}
        {!allowWhatsApp ? (
          <div className="no-print bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-400">
              <Lock className="w-4 h-4 text-slate-400" />
              <span>WhatsApp Digital Receipts</span>
            </div>
            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
              Standard, Premium &amp; 14-Day Trial
            </span>
          </div>
        ) : (
          <div className="no-print bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-3.5 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center space-x-2 text-xs font-extrabold text-emerald-900 dark:text-emerald-300">
                <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>WhatsApp Digital Receipt</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                Direct Customer Link
              </span>
            </div>

            {/* Always-visible Customer WhatsApp Number Input */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Smartphone className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-600 dark:text-emerald-400" />
                <input
                  type="tel"
                  value={customPhone}
                  onChange={(e) => setCustomPhone(e.target.value)}
                  placeholder="Customer WhatsApp # (e.g. 0300 1234567)"
                  className="w-full pl-8 pr-3 py-2 text-sm sm:text-xs bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500/30 font-mono text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleCopyWhatsAppLink}
                title="Copy Direct WhatsApp Link"
                className="px-2.5 py-2 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 text-xs font-bold flex items-center gap-1 flex-shrink-0"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Link'}</span>
              </button>
            </div>

            {normalizedPhone && (
              <div className="flex items-center justify-between text-[10px] font-mono text-emerald-800 dark:text-emerald-300 bg-white/80 dark:bg-slate-900/60 px-2.5 py-1 rounded-md border border-emerald-200/70 dark:border-emerald-800/40">
                <span className="truncate">Direct Link: https://wa.me/{normalizedPhone}</span>
                <ExternalLink className="w-3 h-3 flex-shrink-0 ml-1" />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition text-center"
              >
                <Send className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate">
                  {normalizedPhone ? `Send to +${normalizedPhone}` : 'Send via WhatsApp'}
                </span>
              </a>

              <button
                type="button"
                onClick={handleShareReceiptPicture}
                disabled={isExportingImage}
                className="min-h-[42px] py-2 px-3 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition disabled:opacity-60"
              >
                <ImageDown className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{isExportingImage ? 'Creating Picture...' : 'Send Receipt Picture'}</span>
              </button>
            </div>

            {waNotice && (
              <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/40 px-2.5 py-1.5 rounded-lg">
                {waNotice}
              </p>
            )}
          </div>
        )}

        {/* Modal Action Buttons (Hidden when printing) */}
        <div className="no-print pt-1 flex flex-col sm:flex-row items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={() => handlePrint()}
            className={`w-full sm:flex-1 min-h-[44px] py-3 px-4 text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center space-x-2 active:scale-[0.98] transition ${
              showKot ? 'bg-orange-600 hover:bg-orange-700' : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>{showKot ? 'Print 80mm KOT Ticket' : 'Print 80mm Receipt'}</span>
          </button>

          <button
            type="button"
            onClick={() => onClose && onClose()}
            className="w-full sm:w-auto min-h-[44px] py-3 px-5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center space-x-2 active:scale-[0.98] transition"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{order.isKotPreview ? 'Back to Counter' : 'New Sale'}</span>
          </button>
        </div>

        {/* 80mm Thermal Receipt Print Rules */}
        <style>{`
          @media print {
            @page {
              margin: 0;
              size: 80mm auto;
            }

            html, body {
              width: 100% !important;
              min-height: 100% !important;
              height: auto !important;
              max-height: none !important;
              overflow: visible !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              color: #000000 !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }

            /* Unclip all containers and modal wrappers */
            #root,
            [role="dialog"],
            [role="dialog"] > div,
            [role="dialog"] > div > div {
              position: static !important;
              overflow: visible !important;
              max-height: none !important;
              height: auto !important;
              min-height: auto !important;
              transform: none !important;
              margin: 0 !important;
              padding: 0 !important;
              border: none !important;
              box-shadow: none !important;
              background: transparent !important;
              filter: none !important;
              backdrop-filter: none !important;
            }

            body * {
              visibility: hidden !important;
            }

            #thermal-receipt-print,
            #thermal-receipt-print * {
              visibility: visible !important;
            }

            #thermal-receipt-print {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              right: 0 !important;
              width: 100% !important;
              max-width: 80mm !important;
              margin: 0 auto !important;
              padding: 6mm 4mm !important;
              box-sizing: border-box !important;
              background-color: #ffffff !important;
              color: #000000 !important;
              font-family: 'Courier New', Courier, monospace, monospace !important;
              font-size: 11px !important;
              line-height: 1.3 !important;
              overflow: visible !important;
              max-height: none !important;
              height: auto !important;
              border: none !important;
              box-shadow: none !important;
              page-break-after: avoid !important;
              break-inside: avoid !important;
            }

            /* Force light colors and pure black text on thermal output */
            .no-print {
              display: none !important;
            }
          }
        `}</style>
      </div>
    </Modal>
  );
};

export default ReceiptModal;