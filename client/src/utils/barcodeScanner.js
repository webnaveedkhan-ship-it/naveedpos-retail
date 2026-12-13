import { useEffect, useRef, useCallback } from 'react';

// ============================================================================
// 1. DUAL AUDIO SYNTHESIZERS (SCAN SUCCESS BEEP vs EXPIRED/ERROR ALERT)
// ============================================================================

let audioCtx = null;
let lastBeepTime = 0;
let lastErrorBeepTime = 0;

const getAudioContext = () => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx || audioCtx.state === 'closed') {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
};

// Warm up AudioContext on initial user gesture so it is primed to beep with zero latency
if (typeof window !== 'undefined') {
  const warmUpAudio = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume();
      }
    } catch {}
    window.removeEventListener('click', warmUpAudio);
    window.removeEventListener('keydown', warmUpAudio);
    window.removeEventListener('touchstart', warmUpAudio);
  };
  window.addEventListener('click', warmUpAudio, { passive: true });
  window.addEventListener('keydown', warmUpAudio, { passive: true });
  window.addEventListener('touchstart', warmUpAudio, { passive: true });
}

/**
 * High-pitched crisp cash register scanner beep (880 Hz sine/triangle wave for 120ms) using Web Audio API.
 * Includes a brief 100ms throttle guard to prevent overlapping/clipping audio.
 */
export const playScanBeep = (freq = 880, duration = 0.12) => {
  const now = Date.now();
  if (now - lastBeepTime < 100) return;
  lastBeepTime = now;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle'; // Crisp 880Hz sine/triangle wave
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.24, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Graceful fallback if audio autoplay permissions are blocked
  }
};

/**
 * Low descending error / expired warning alert tone (320 Hz -> 160 Hz sawtooth).
 * Includes a 200ms throttle guard.
 */
export const playErrorBeep = () => {
  const now = Date.now();
  if (now - lastErrorBeepTime < 200) return;
  lastErrorBeepTime = now;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch {
    // Ignore audio permission restrictions
  }
};

// ============================================================================
// 2. GS1 & HEALTHCARE / FMCG APPLICATION IDENTIFIER (AI) PARSER
// ============================================================================
/**
 * Parses raw barcode/QR payloads into structured components:
 * - (01) GTIN / Barcode (14 digits)
 * - (10) Batch / Lot Number
 * - (17) Expiry Date (YYMMDD -> YYYY-MM-DD)
 * - Standard EAN-13, UPC-A, Code-128 fallback
 */
export const parseBarcodePayload = (rawInput) => {
  if (!rawInput || typeof rawInput !== 'string') {
    return {
      rawCode: '',
      barcode: '',
      sku: '',
      batchNumber: '',
      expiryDate: '',
      isGs1: false,
    };
  }

  const trimmed = rawInput.trim();
  let barcode = trimmed;
  let batchNumber = '';
  let expiryDate = '';
  let isGs1 = false;

  // 1. Check for standard bracketed GS1 format: e.g. (01)08901148253101(17)261129(10)B7821
  const bracketGtIn = trimmed.match(/\(01\)(\d{8,14})/);
  const bracketExpiry = trimmed.match(/\(17\)(\d{6})/);
  const bracketBatch = trimmed.match(/\(10\)([a-zA-Z0-9_\-]+)/);

  if (bracketGtIn) {
    isGs1 = true;
    barcode = bracketGtIn[1];
  }
  if (bracketExpiry) {
    isGs1 = true;
    const yymmdd = bracketExpiry[1];
    const yy = parseInt(yymmdd.substring(0, 2), 10);
    const mm = yymmdd.substring(2, 4);
    const dd = yymmdd.substring(4, 6);
    const fullYear = yy < 50 ? 2000 + yy : 1900 + yy;
    expiryDate = `${fullYear}-${mm}-${dd}`;
  }
  if (bracketBatch) {
    isGs1 = true;
    batchNumber = bracketBatch[1];
  }

  // 2. Check for plain FNC1 / GS1 without brackets: e.g. 01089011482531011726112910B7821
  if (!isGs1 && trimmed.startsWith('01') && trimmed.length >= 16) {
    const possibleGtin = trimmed.substring(2, 16);
    if (/^\d{14}$/.test(possibleGtin)) {
      isGs1 = true;
      barcode = possibleGtin;
      const rest = trimmed.substring(16);

      // Check for (17) Expiry Date
      const expiryIdx = rest.indexOf('17');
      if (expiryIdx !== -1 && rest.length >= expiryIdx + 8) {
        const yymmdd = rest.substring(expiryIdx + 2, expiryIdx + 8);
        if (/^\d{6}$/.test(yymmdd)) {
          const yy = parseInt(yymmdd.substring(0, 2), 10);
          const mm = yymmdd.substring(2, 4);
          const dd = yymmdd.substring(4, 6);
          const fullYear = yy < 50 ? 2000 + yy : 1900 + yy;
          expiryDate = `${fullYear}-${mm}-${dd}`;
        }
      }

      // Check for (10) Batch Number
      const batchIdx = rest.indexOf('10');
      if (batchIdx !== -1) {
        batchNumber = rest.substring(batchIdx + 2).split(/[\x1D\s]/)[0];
      }
    }
  }

  // Clean leading zeros from GTIN-14 if it represents an EAN-13 or UPC
  let cleanBarcode = barcode;
  if (/^0\d{12,13}$/.test(cleanBarcode)) {
    // If it has leading 0 and is length 14, standard EAN-13 is 13 digits
    cleanBarcode = cleanBarcode.replace(/^0+/, '');
  }

  return {
    rawCode: trimmed,
    barcode: cleanBarcode || barcode,
    sku: cleanBarcode || barcode,
    batchNumber: batchNumber || '',
    expiryDate: expiryDate || '',
    isGs1,
  };
};

// ============================================================================
// 3. EXPIRY VALIDATOR (BLOCKS EXPIRED PHARMACY & SUPERMARKET ITEMS)
// ============================================================================
/**
 * Checks if a product or variant is expired relative to today's date
 */
export const isProductExpired = (product) => {
  if (!product) return false;
  const expiry = product.expiryDate || product.expiry;
  if (!expiry) return false;

  const expDate = new Date(expiry);
  if (isNaN(expDate.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return expDate < today;
};

// ============================================================================
// 4. GLOBAL HARDWARE USB / BLUETOOTH KEYBOARD-WEDGE SCANNER HOOK
// ============================================================================
/**
 * Custom React hook that detects rapid input from physical USB & Bluetooth
 * handheld barcode and 2D QR scanners without requiring the user to click the search box.
 *
 * @param {Function} onScan - Callback function receiving (scannedCode, parsedPayload)
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether scanning listener is currently active
 * @param {number} options.maxInterKeyTime - Max milliseconds between characters from scanner (default: 50ms)
 * @param {number} options.minBarcodeLength - Minimum characters required for a valid barcode (default: 3)
 */
export const useBarcodeScanner = (onScan, options = {}) => {
  const {
    enabled = true,
    maxInterKeyTime = 60,
    minBarcodeLength = 3,
    ignoreInputs = false,
  } = options;

  const bufferRef = useRef([]);
  const lastKeyTimeRef = useRef(0);
  const lastScannedRef = useRef({ code: '', time: 0 });
  const onScanRef = useRef(onScan);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  const handleKeyDown = useCallback(
    (e) => {
      if (!enabled) return;

      if (ignoreInputs) {
        const activeEl = document.activeElement;
        const tag = activeEl?.tagName?.toUpperCase();
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          activeEl?.isContentEditable
        ) {
          bufferRef.current = [];
          return;
        }
      }

      const currentTime = Date.now();
      const timeDiff = currentTime - lastKeyTimeRef.current;
      lastKeyTimeRef.current = currentTime;

      // Handle Enter (Terminator key for almost all USB / BT scanners)
      if (e.key === 'Enter') {
        const buffer = bufferRef.current;
        if (buffer.length >= minBarcodeLength) {
          const barcodeString = buffer.join('').trim();
          bufferRef.current = [];

          if (barcodeString) {
            // Scanner detected! Prevent default form submission or newline
            e.preventDefault();
            e.stopPropagation();

            // 1.2s duplicate-scan debounce guard on identical barcode
            if (
              barcodeString.toUpperCase() === lastScannedRef.current.code.toUpperCase() &&
              currentTime - lastScannedRef.current.time < 1200
            ) {
              return;
            }
            lastScannedRef.current = { code: barcodeString, time: currentTime };

            // Instant scanner confirmation beep
            playScanBeep();

            const parsed = parseBarcodePayload(barcodeString);
            if (onScanRef.current) {
              onScanRef.current(parsed.barcode || barcodeString, parsed);
            }
          }
          return;
        }
        bufferRef.current = [];
        return;
      }

      // Reset buffer if time between keystrokes was too long (human typing)
      if (timeDiff > maxInterKeyTime) {
        bufferRef.current = [];
      }

      // Only buffer printable single characters (ignore Shift, Control, Alt, etc.)
      if (e.key.length === 1) {
        bufferRef.current.push(e.key);
      }
    },
    [enabled, maxInterKeyTime, minBarcodeLength, ignoreInputs]
  );

  useEffect(() => {
    if (!enabled) return;

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [enabled, handleKeyDown]);
};
