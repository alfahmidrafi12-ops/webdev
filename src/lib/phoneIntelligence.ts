import { CurrencyCode, OrderData, OrderStatus } from '../types/commerce';

export interface NormalizedPhone {
  raw: string;
  digitsOnly: string;
  e164: string;
  localKey: string;
  matchKeys: string[];
  isBangladesh: boolean;
  countryCode: string;
  countryName: string;
  carrier: string;
  displayFormatted: string;
}

export type PhoneVerdict =
  | 'Real / Verified Pattern'
  | 'Suspicious Pattern'
  | 'Likely Fake / Invalid';

export interface PhoneRuleCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface PhoneRealnessReport {
  normalized: NormalizedPhone;
  isValidFormat: boolean;
  isLikelyReal: boolean;
  verdict: PhoneVerdict;
  trustScore: number;
  carrier: string;
  countryLabel: string;
  lineType: string;
  flags: string[];
  checks: PhoneRuleCheck[];
}

export interface PhoneOrderMatchItem {
  id: string;
  orderNumber: string;
  storeId: string;
  storeName: string;
  customerName: string;
  status: OrderStatus;
  paymentMethod: string;
  total: number;
  currency: CurrencyCode;
  createdAtMs: number;
}

export interface StorePhoneBreakdown {
  storeId: string;
  storeName: string;
  total: number;
  delivered: number;
  cancelled: number;
  inTransit: number;
  successRatePct: number | null;
}

export type CustomerRiskTier =
  | 'Trusted'
  | 'Moderate'
  | 'High Risk'
  | 'New / In Progress'
  | 'No History';

export interface OrderPhoneSuccessStats {
  targetLocalKey: string;
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  inTransitOrders: number;
  decidedOrders: number;
  successRatePct: number | null;
  completionRatePct: number | null;
  codOrders: number;
  codDelivered: number;
  codCancelled: number;
  codSuccessRatePct: number | null;
  totalSpent: number;
  lastOrderAtMs: number;
  riskTier: CustomerRiskTier;
  storeBreakdown: StorePhoneBreakdown[];
  recentMatches: PhoneOrderMatchItem[];
}

const BD_OPERATOR_MAP: Record<string, string> = {
  '013': 'Grameenphone (Skitto)',
  '014': 'Banglalink',
  '015': 'Teletalk',
  '016': 'Airtel (Robi)',
  '017': 'Grameenphone',
  '018': 'Robi',
  '019': 'Banglalink',
};

const COUNTRY_CALLING_CODES: Array<{ code: string; name: string; carrierLabel: string }> = [
  { code: '880', name: 'Bangladesh', carrierLabel: 'Bangladesh Mobile' },
  { code: '971', name: 'United Arab Emirates', carrierLabel: 'UAE Telecom (Etisalat / du)' },
  { code: '966', name: 'Saudi Arabia', carrierLabel: 'Saudi Carrier (STC / Mobily / Zain)' },
  { code: '886', name: 'Taiwan', carrierLabel: 'Taiwan Mobile' },
  { code: '852', name: 'Hong Kong', carrierLabel: 'Hong Kong Carrier' },
  { code: '65', name: 'Singapore', carrierLabel: 'Singapore Mobile (Singtel / StarHub / M1)' },
  { code: '60', name: 'Malaysia', carrierLabel: 'Malaysia Mobile (Maxis / CelcomDigi)' },
  { code: '91', name: 'India', carrierLabel: 'India Mobile Carrier' },
  { code: '92', name: 'Pakistan', carrierLabel: 'Pakistan Mobile Carrier' },
  { code: '61', name: 'Australia', carrierLabel: 'Australia Carrier (Telstra / Optus)' },
  { code: '44', name: 'United Kingdom', carrierLabel: 'UK Mobile Carrier' },
  { code: '49', name: 'Germany', carrierLabel: 'Germany Mobile Carrier' },
  { code: '33', name: 'France', carrierLabel: 'France Mobile Carrier' },
  { code: '81', name: 'Japan', carrierLabel: 'Japan Mobile Carrier' },
  { code: '1', name: 'US / Canada', carrierLabel: 'North America NANP' },
];

function extractOrderTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    return ts;
  }
  return 0;
}

/**
 * Converts Unicode Bengali/Arabic numerals to ASCII digits before cleaning.
 */
function toAsciiDigits(input: string): string {
  return input
    .replace(/[০-৯]/g, (ch) => String(ch.charCodeAt(0) - 0x09e6))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

export function normalizePhoneNumber(rawInput: string): NormalizedPhone {
  const raw = String(rawInput || '').trim();
  const ascii = toAsciiDigits(raw);
  const digitsOnly = ascii.replace(/\D/g, '');
  const hasPlus = ascii.startsWith('+');

  if (!digitsOnly) {
    return {
      raw,
      digitsOnly: '',
      e164: '',
      localKey: '',
      matchKeys: [],
      isBangladesh: false,
      countryCode: '',
      countryName: 'Unknown',
      carrier: 'Unknown',
      displayFormatted: raw,
    };
  }

  // Strip international 00 prefix if present
  const stripped = digitsOnly.startsWith('00') ? digitsOnly.slice(2) : digitsOnly;

  // Detect Bangladesh mobile candidates (with +880, 880, 88, or local 01...)
  let bdLocal = '';
  let looksBangladesh = false;

  if (stripped.startsWith('880') && stripped.length >= 4) {
    looksBangladesh = true;
    const after880 = stripped.slice(3);
    bdLocal = after880.startsWith('0') ? after880 : `0${after880}`;
  } else if (stripped.startsWith('8801') || stripped.startsWith('88001')) {
    looksBangladesh = true;
    bdLocal = stripped.startsWith('88001') ? stripped.slice(4) : stripped.slice(2);
  } else if (stripped.startsWith('881') && stripped.length === 12) {
    looksBangladesh = true;
    bdLocal = `0${stripped.slice(2)}`;
  } else if (!hasPlus && /^01\d{6,11}$/.test(stripped)) {
    looksBangladesh = true;
    bdLocal = stripped;
  } else if (!hasPlus && /^1[3-9]\d{8}$/.test(stripped)) {
    looksBangladesh = true;
    bdLocal = `0${stripped}`;
  }

  if (looksBangladesh) {
    const prefix3 = bdLocal.slice(0, 3);
    const carrier = BD_OPERATOR_MAP[prefix3] || (bdLocal.startsWith('01') ? 'Invalid BD Operator' : 'Unknown');
    const e164 = bdLocal.startsWith('0') ? `+880${bdLocal.slice(1)}` : `+880${bdLocal}`;
    const displayFormatted =
      bdLocal.length === 11 ? `${bdLocal.slice(0, 5)}-${bdLocal.slice(5)}` : bdLocal;
    const matchKeys = Array.from(
      new Set([
        bdLocal,
        e164,
        e164.slice(1),
        bdLocal.startsWith('0') ? bdLocal.slice(1) : bdLocal,
      ].filter(Boolean))
    );

    return {
      raw,
      digitsOnly,
      e164,
      localKey: bdLocal,
      matchKeys,
      isBangladesh: true,
      countryCode: '880',
      countryName: 'Bangladesh',
      carrier,
      displayFormatted,
    };
  }

  // International phone fallback
  const matchedCountry = COUNTRY_CALLING_CODES.find((c) => stripped.startsWith(c.code));
  const countryCode = matchedCountry?.code || (stripped.length >= 10 ? stripped.slice(0, 2) : '');
  const e164 = `+${stripped}`;
  const matchKeys = Array.from(new Set([stripped, e164, digitsOnly].filter(Boolean)));

  return {
    raw,
    digitsOnly,
    e164,
    localKey: stripped,
    matchKeys,
    isBangladesh: false,
    countryCode,
    countryName: matchedCountry?.name || 'International',
    carrier: matchedCountry?.carrierLabel || 'International Carrier',
    displayFormatted: hasPlus || stripped.length >= 10 ? e164 : raw,
  };
}

function findConsecutiveSameDigitRun(digits: string): { digit: string; length: number } | null {
  let maxLen = 1;
  let maxDigit = digits[0] || '';
  let curLen = 1;
  for (let i = 1; i < digits.length; i++) {
    if (digits[i] === digits[i - 1]) {
      curLen += 1;
      if (curLen > maxLen) {
        maxLen = curLen;
        maxDigit = digits[i];
      }
    } else {
      curLen = 1;
    }
  }
  return maxLen >= 5 ? { digit: maxDigit, length: maxLen } : null;
}

function findSequentialRun(digits: string, minLen = 5): string | null {
  if (digits.length < minLen) return null;
  let asc = 1;
  let desc = 1;
  for (let i = 1; i < digits.length; i++) {
    const prev = Number(digits[i - 1]);
    const curr = Number(digits[i]);
    if (curr === prev + 1) {
      asc += 1;
      if (asc >= minLen) return digits.slice(i - asc + 1, i + 1);
    } else {
      asc = 1;
    }
    if (curr === prev - 1) {
      desc += 1;
      if (desc >= minLen) return digits.slice(i - desc + 1, i + 1);
    } else {
      desc = 1;
    }
  }
  return null;
}

function findPeriodicPattern(digits: string): string | null {
  if (digits.length < 6) return null;
  // Detect ABABAB, ABCABC, ABCDABCD, AABBCC
  if (/(\d{2})\1{2,}/.test(digits)) {
    const m = digits.match(/(\d{2})\1{2,}/);
    return m ? m[0] : 'ABABAB';
  }
  if (/(\d{3})\1{1,}/.test(digits)) {
    const m = digits.match(/(\d{3})\1{1,}/);
    if (m && m[0].length >= 6) return m[0];
  }
  if (/(\d{4})\1/.test(digits)) {
    const m = digits.match(/(\d{4})\1/);
    return m ? m[0] : 'ABCDABCD';
  }
  if (/(\d)\1(\d)\2(\d)\3/.test(digits)) {
    const m = digits.match(/(\d)\1(\d)\2(\d)\3/);
    return m ? m[0] : 'AABBCC';
  }
  return null;
}

const KNOWN_DUMMY_SUBSCRIBERS = new Set([
  '12345678',
  '87654321',
  '00000000',
  '11111111',
  '22222222',
  '33333333',
  '44444444',
  '55555555',
  '66666666',
  '77777777',
  '88888888',
  '99999999',
  '12341234',
  '01234567',
  '98765432',
  '11223344',
  '44332211',
  '55667788',
]);

/**
 * Performs telecom structure validation plus anti-fake pattern, entropy, and sequence scoring
 * to identify fake/synthetic phone numbers even when their digit count appears valid.
 */
export function analyzePhoneRealness(rawInput: string): PhoneRealnessReport {
  const normalized = normalizePhoneNumber(rawInput);
  const flags: string[] = [];
  const checks: PhoneRuleCheck[] = [];

  if (!normalized.digitsOnly) {
    return {
      normalized,
      isValidFormat: false,
      isLikelyReal: false,
      verdict: 'Likely Fake / Invalid',
      trustScore: 0,
      carrier: 'Unknown',
      countryLabel: 'Unknown',
      lineType: 'Missing',
      flags: ['No phone digits provided'],
      checks: [
        {
          id: 'length',
          label: 'Number Length & Format',
          passed: false,
          detail: 'Enter a valid mobile number.',
        },
      ],
    };
  }

  let formatValid = false;
  let score = 100;
  let subscriberBody = normalized.localKey;
  let lineType = 'International Mobile';

  if (normalized.isBangladesh) {
    const local = normalized.localKey;
    const validPrefix = /^01[3-9]/.test(local);
    const validLength = local.length === 11;
    subscriberBody = local.slice(3);
    lineType = 'Bangladesh Mobile (01X)';

    checks.push({
      id: 'prefix',
      label: 'BD Telecom Operator Prefix',
      passed: validPrefix,
      detail: validPrefix
        ? `Valid prefix (${local.slice(0, 3)} · ${normalized.carrier})`
        : `Invalid Bangladesh operator prefix "${local.slice(0, 3)}" (must be 013–019)`,
    });
    if (!validPrefix) {
      flags.push(`Invalid Bangladesh operator prefix (${local.slice(0, 3)})`);
      score -= 55;
    }

    checks.push({
      id: 'length',
      label: 'Exact 11-Digit Format',
      passed: validLength,
      detail: validLength
        ? 'Valid 11-digit BD number'
        : `Has ${local.length} digits (Bangladesh numbers require 11 digits)`,
    });
    if (!validLength) {
      flags.push(`Invalid BD length (${local.length} digits instead of 11)`);
      score -= 50;
    }

    formatValid = validPrefix && validLength;
  } else {
    const len = normalized.digitsOnly.length;
    const validIntlLen = len >= 8 && len <= 15;
    // Check US/Canada 555-01xx fictional range or 000 area code
    const isNanp =
      normalized.digitsOnly.length === 11 && normalized.digitsOnly.startsWith('1');
    const nanpFictional =
      isNanp &&
      (normalized.digitsOnly.slice(1, 4) === '000' ||
        /^55501\d{2}$/.test(normalized.digitsOnly.slice(4, 11)) ||
        normalized.digitsOnly.slice(4, 7) === '000');

    // Reject obvious local fake starts without country code like 010/011/012 with 11 digits
    const invalidZeroPrefix =
      /^00/.test(normalized.digitsOnly) && !normalized.raw.startsWith('00');

    formatValid = validIntlLen && !nanpFictional && !invalidZeroPrefix;
    subscriberBody =
      normalized.digitsOnly.length > 4
        ? normalized.digitsOnly.slice(-8)
        : normalized.digitsOnly;

    checks.push({
      id: 'length',
      label: 'International ITU-T Length',
      passed: validIntlLen,
      detail: validIntlLen
        ? `Valid E.164 length (${len} digits)`
        : `Length ${len} digits is outside valid range (8–15)`,
    });
    if (!validIntlLen) {
      flags.push(`Invalid phone length (${len} digits)`);
      score -= 55;
    }

    if (nanpFictional) {
      flags.push('Known fictional US/Canada test range (555-01xx or 000)');
      checks.push({
        id: 'fictional',
        label: 'Non-Dummy Telecom Range',
        passed: false,
        detail: 'Matches reserved North America fictional 555/000 test range',
      });
      score -= 60;
    }
  }

  // Anti-Fake Check 1: Repeated identical consecutive digits
  const repeatRun = findConsecutiveSameDigitRun(subscriberBody);
  const fullRepeatRun = findConsecutiveSameDigitRun(normalized.localKey);
  const hitRepeat =
    (repeatRun && repeatRun.length >= 5) || (fullRepeatRun && fullRepeatRun.length >= 6);
  checks.push({
    id: 'repeat',
    label: 'No Repeated Digit Flooding',
    passed: !hitRepeat,
    detail: hitRepeat
      ? `Repeated digit run detected (${(repeatRun || fullRepeatRun)?.digit.repeat((repeatRun || fullRepeatRun)?.length || 5)})`
      : 'Passed repeating digit scan',
  });
  if (hitRepeat) {
    const r = repeatRun || fullRepeatRun!;
    flags.push(`Repeated digit pattern (${r.digit.repeat(r.length)})`);
    score -= 55;
  }

  // Anti-Fake Check 2: Sequential ascending or descending digits (e.g., 12345678, 87654321)
  const seqRun =
    findSequentialRun(subscriberBody, 5) || findSequentialRun(normalized.localKey, 6);
  checks.push({
    id: 'sequence',
    label: 'No Sequential Pattern (12345 / 98765)',
    passed: !seqRun,
    detail: seqRun
      ? `Sequential digits detected (${seqRun})`
      : 'Passed ascending/descending sequence scan',
  });
  if (seqRun) {
    flags.push(`Sequential digit pattern detected (${seqRun})`);
    score -= 50;
  }

  // Anti-Fake Check 3: Periodic repeating blocks (121212, 123123, 112233)
  const periodic = findPeriodicPattern(subscriberBody);
  checks.push({
    id: 'periodic',
    label: 'No Periodic / Synthetic Pattern',
    passed: !periodic,
    detail: periodic
      ? `Synthetic repeating block detected (${periodic})`
      : 'Passed periodic block scan',
  });
  if (periodic) {
    flags.push(`Synthetic repeating block (${periodic})`);
    score -= 40;
  }

  // Anti-Fake Check 4: Digit entropy / variety across subscriber digits
  const uniqueDigits = new Set(subscriberBody.split('')).size;
  const lowVariety = subscriberBody.length >= 7 && uniqueDigits <= 2;
  const borderlineVariety = subscriberBody.length >= 8 && uniqueDigits === 3;
  checks.push({
    id: 'entropy',
    label: 'Subscriber Digit Variety',
    passed: !lowVariety,
    detail: lowVariety
      ? `Only ${uniqueDigits} unique digit(s) in subscriber body`
      : `${uniqueDigits} unique digits in subscriber body`,
  });
  if (lowVariety) {
    flags.push(`Extremely low digit diversity (${uniqueDigits} unique digits)`);
    score -= 50;
  } else if (borderlineVariety && normalized.isBangladesh) {
    flags.push('Unusually low digit variety across subscriber digits');
    score -= 18;
  }

  // Anti-Fake Check 5: Known dummy block check
  if (KNOWN_DUMMY_SUBSCRIBERS.has(subscriberBody)) {
    if (!flags.some((f) => f.toLowerCase().includes('dummy'))) {
      flags.push('Matches known dummy/placeholder subscriber pattern');
    }
    score -= 40;
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  const hasCriticalFakeFlag = Boolean(hitRepeat || seqRun || lowVariety || periodic);
  const isLikelyReal = formatValid && !hasCriticalFakeFlag && clampedScore >= 60;

  let verdict: PhoneVerdict = 'Real / Verified Pattern';
  if (!formatValid || clampedScore < 45 || (hitRepeat && lowVariety)) {
    verdict = 'Likely Fake / Invalid';
  } else if (!isLikelyReal || clampedScore < 75) {
    verdict = 'Suspicious Pattern';
  }

  return {
    normalized,
    isValidFormat: formatValid,
    isLikelyReal,
    verdict,
    trustScore: clampedScore,
    carrier: normalized.carrier,
    countryLabel: normalized.countryCode
      ? `${normalized.countryName} (+${normalized.countryCode})`
      : normalized.countryName,
    lineType,
    flags,
    checks,
  };
}

export function doPhonesMatch(phoneA: string, phoneB: string): boolean {
  const a = normalizePhoneNumber(phoneA);
  const b = normalizePhoneNumber(phoneB);
  if (!a.digitsOnly || !b.digitsOnly) return false;
  if (a.localKey && b.localKey && a.localKey === b.localKey) return true;
  return a.matchKeys.some((k) => b.matchKeys.includes(k));
}

export function computeOrderPhoneSuccessStats(
  orders: OrderData[],
  targetPhone: string,
  storeNameMap: Record<string, string> = {}
): OrderPhoneSuccessStats {
  const targetNorm = normalizePhoneNumber(targetPhone);
  const matched = orders.filter((ord) => doPhonesMatch(ord.customerPhone, targetPhone));

  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let inTransitOrders = 0;
  let codOrders = 0;
  let codDelivered = 0;
  let codCancelled = 0;
  let totalSpent = 0;
  let lastOrderAtMs = 0;

  const storeMap = new Map<string, StorePhoneBreakdown>();

  const recentMatches: PhoneOrderMatchItem[] = [];

  for (const ord of matched) {
    const createdAtMs = extractOrderTimestampMs(ord.createdAt);
    if (createdAtMs > lastOrderAtMs) lastOrderAtMs = createdAtMs;
    const storeName = storeNameMap[ord.storeId] || ord.storeId;

    const bucket = storeMap.get(ord.storeId) || {
      storeId: ord.storeId,
      storeName,
      total: 0,
      delivered: 0,
      cancelled: 0,
      inTransit: 0,
      successRatePct: null,
    };

    bucket.total += 1;

    const isCod = ord.paymentMethod === 'Cash on Delivery';
    if (isCod) codOrders += 1;

    if (ord.status === 'Delivered') {
      deliveredOrders += 1;
      bucket.delivered += 1;
      totalSpent += Number(ord.total) || 0;
      if (isCod) codDelivered += 1;
    } else if (ord.status === 'Cancelled') {
      cancelledOrders += 1;
      bucket.cancelled += 1;
      if (isCod) codCancelled += 1;
    } else {
      inTransitOrders += 1;
      bucket.inTransit += 1;
    }

    storeMap.set(ord.storeId, bucket);
    recentMatches.push({
      id: ord.id,
      orderNumber: ord.orderNumber,
      storeId: ord.storeId,
      storeName,
      customerName: ord.customerName,
      status: ord.status,
      paymentMethod: ord.paymentMethod,
      total: ord.total,
      currency: ord.currency,
      createdAtMs,
    });
  }

  recentMatches.sort((a, b) => b.createdAtMs - a.createdAtMs);

  const storeBreakdown = Array.from(storeMap.values()).map((s) => {
    const decided = s.delivered + s.cancelled;
    return {
      ...s,
      successRatePct: decided > 0 ? Math.round((s.delivered / decided) * 100) : null,
    };
  });
  storeBreakdown.sort((a, b) => b.total - a.total);

  const decidedOrders = deliveredOrders + cancelledOrders;
  const successRatePct =
    decidedOrders > 0 ? Math.round((deliveredOrders / decidedOrders) * 100) : null;
  const completionRatePct =
    matched.length > 0 ? Math.round((deliveredOrders / matched.length) * 100) : null;

  const codDecided = codDelivered + codCancelled;
  const codSuccessRatePct =
    codDecided > 0 ? Math.round((codDelivered / codDecided) * 100) : null;

  let riskTier: CustomerRiskTier = 'No History';
  if (matched.length > 0 && decidedOrders === 0) {
    riskTier = 'New / In Progress';
  } else if (successRatePct !== null) {
    if (successRatePct >= 80) riskTier = 'Trusted';
    else if (successRatePct >= 50) riskTier = 'Moderate';
    else riskTier = 'High Risk';
  }

  return {
    targetLocalKey: targetNorm.localKey || targetNorm.digitsOnly,
    totalOrders: matched.length,
    deliveredOrders,
    cancelledOrders,
    inTransitOrders,
    decidedOrders,
    successRatePct,
    completionRatePct,
    codOrders,
    codDelivered,
    codCancelled,
    codSuccessRatePct,
    totalSpent,
    lastOrderAtMs,
    riskTier,
    storeBreakdown,
    recentMatches: recentMatches.slice(0, 12),
  };
}
