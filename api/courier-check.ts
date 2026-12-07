import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';

export interface CourierProviderStat {
  name: string;
  totalParcel: number;
  successParcel: number;
  cancelParcel: number;
  successRatio: number;
}

interface NormalizedPhone {
  raw: string;
  digitsOnly: string;
  e164: string;
  localKey: string;
  isBangladesh: boolean;
  countryCode: string;
  countryName: string;
  carrier: string;
  displayFormatted: string;
}

interface PhoneRealnessReport {
  normalized: NormalizedPhone;
  isValidFormat: boolean;
  isLikelyReal: boolean;
  verdict: 'Real / Verified Pattern' | 'Suspicious Pattern' | 'Likely Fake / Invalid';
  trustScore: number;
  carrier: string;
  countryLabel: string;
  lineType: string;
  flags: string[];
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;

const BD_OPERATOR_MAP: Record<string, string> = {
  '013': 'Grameenphone (Skitto)',
  '014': 'Banglalink',
  '015': 'Teletalk',
  '016': 'Airtel (Robi)',
  '017': 'Grameenphone',
  '018': 'Robi',
  '019': 'Banglalink',
};

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function toAsciiDigits(input: string): string {
  return input
    .replace(/[০-৯]/g, (ch) => String(ch.charCodeAt(0) - 0x09e6))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

function normalizePhoneServer(rawInput: string): NormalizedPhone {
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
      isBangladesh: false,
      countryCode: '',
      countryName: 'Unknown',
      carrier: 'Unknown',
      displayFormatted: raw,
    };
  }

  const stripped = digitsOnly.startsWith('00') ? digitsOnly.slice(2) : digitsOnly;
  let bdLocal = '';
  let looksBangladesh = false;

  if (stripped.startsWith('880') && stripped.length >= 4) {
    looksBangladesh = true;
    const after880 = stripped.slice(3);
    bdLocal = after880.startsWith('0') ? after880 : `0${after880}`;
  } else if (stripped.startsWith('8801') || stripped.startsWith('88001')) {
    looksBangladesh = true;
    bdLocal = stripped.startsWith('88001') ? stripped.slice(4) : stripped.slice(2);
  } else if (!hasPlus && /^01\d{6,11}$/.test(stripped)) {
    looksBangladesh = true;
    bdLocal = stripped;
  } else if (!hasPlus && /^1[3-9]\d{8}$/.test(stripped)) {
    looksBangladesh = true;
    bdLocal = `0${stripped}`;
  }

  if (looksBangladesh) {
    const prefix3 = bdLocal.slice(0, 3);
    const carrier =
      BD_OPERATOR_MAP[prefix3] || (bdLocal.startsWith('01') ? 'Invalid BD Operator' : 'Unknown');
    const e164 = bdLocal.startsWith('0') ? `+880${bdLocal.slice(1)}` : `+880${bdLocal}`;
    const displayFormatted =
      bdLocal.length === 11 ? `${bdLocal.slice(0, 5)}-${bdLocal.slice(5)}` : bdLocal;
    return {
      raw,
      digitsOnly,
      e164,
      localKey: bdLocal,
      isBangladesh: true,
      countryCode: '880',
      countryName: 'Bangladesh',
      carrier,
      displayFormatted,
    };
  }

  return {
    raw,
    digitsOnly,
    e164: `+${stripped}`,
    localKey: stripped,
    isBangladesh: false,
    countryCode: stripped.length >= 10 ? stripped.slice(0, 2) : '',
    countryName: 'International',
    carrier: 'International Carrier',
    displayFormatted: hasPlus || stripped.length >= 10 ? `+${stripped}` : raw,
  };
}

function analyzePhoneServer(rawInput: string): PhoneRealnessReport {
  const normalized = normalizePhoneServer(rawInput);
  const flags: string[] = [];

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
    };
  }

  let formatValid = false;
  let score = 100;
  let body = normalized.localKey;
  let lineType = 'International Mobile';

  if (normalized.isBangladesh) {
    const local = normalized.localKey;
    const validPrefix = /^01[3-9]/.test(local);
    const validLength = local.length === 11;
    body = local.slice(3);
    lineType = 'Bangladesh Mobile (01X)';
    if (!validPrefix) {
      flags.push(`Invalid Bangladesh operator prefix (${local.slice(0, 3)})`);
      score -= 55;
    }
    if (!validLength) {
      flags.push(`Invalid BD length (${local.length} digits instead of 11)`);
      score -= 50;
    }
    formatValid = validPrefix && validLength;
  } else {
    const len = normalized.digitsOnly.length;
    formatValid = len >= 8 && len <= 15;
    body = normalized.digitsOnly.slice(-8);
    if (!formatValid) {
      flags.push(`Invalid phone length (${len} digits)`);
      score -= 55;
    }
  }

  if (/(\d)\1{4,}/.test(body) || /(\d)\1{5,}/.test(normalized.localKey)) {
    flags.push('Repeated digit pattern detected');
    score -= 55;
  }

  let asc = 1;
  let desc = 1;
  let seqFound = false;
  for (let i = 1; i < body.length; i++) {
    const prev = Number(body[i - 1]);
    const curr = Number(body[i]);
    asc = curr === prev + 1 ? asc + 1 : 1;
    desc = curr === prev - 1 ? desc + 1 : 1;
    if (asc >= 5 || desc >= 5) {
      seqFound = true;
      break;
    }
  }
  if (seqFound) {
    flags.push('Sequential digit pattern detected');
    score -= 50;
  }

  if (/(\d{2})\1{2,}/.test(body) || /(\d{3})\1{1,}/.test(body) || /(\d{4})\1/.test(body)) {
    flags.push('Synthetic repeating block pattern detected');
    score -= 40;
  }

  const uniqueDigits = new Set(body.split('')).size;
  if (body.length >= 7 && uniqueDigits <= 2) {
    flags.push(`Extremely low digit diversity (${uniqueDigits} unique digits)`);
    score -= 50;
  }

  const trustScore = Math.max(0, Math.min(100, score));
  const isLikelyReal = formatValid && flags.length === 0 && trustScore >= 60;
  const verdict = !formatValid || trustScore < 45
    ? 'Likely Fake / Invalid'
    : !isLikelyReal || trustScore < 75
      ? 'Suspicious Pattern'
      : 'Real / Verified Pattern';

  return {
    normalized,
    isValidFormat: formatValid,
    isLikelyReal,
    verdict,
    trustScore,
    carrier: normalized.carrier,
    countryLabel: normalized.countryCode
      ? `${normalized.countryName} (+${normalized.countryCode})`
      : normalized.countryName,
    lineType,
    flags,
  };
}

function getFirebaseProjectId(): string {
  const fromEnv = (process.env.FIREBASE_PROJECT_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (typeof cfg.projectId === 'string' && cfg.projectId.trim()) {
        return cfg.projectId.trim();
      }
    }
  } catch {
    // fallback below
  }
  return 'gen-lang-client-0150731776';
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedGoogleCerts && now < cachedGoogleCerts.expiresAt) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Google public certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlSec = maxAgeMatch ? Math.min(Math.max(Number(maxAgeMatch[1]), 60), 21600) : 3600;
  cachedGoogleCerts = {
    certs,
    expiresAt: now + ttlSec * 1000,
  };
  return certs;
}

async function verifyFirebaseUserToken(authHeader: string | undefined): Promise<{ uid: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
    };

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    let certs = await fetchGooglePublicCerts(false);
    let certPem = certs[header.kid];
    if (!certPem) {
      certs = await fetchGooglePublicCerts(true);
      certPem = certs[header.kid];
    }
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
    if (!signatureValid) return null;

    const projectId = getFirebaseProjectId();
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

    return { uid: payload.sub };
  } catch {
    return null;
  }
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(
  req: IncomingMessage & { body?: unknown }
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS_PER_WINDOW;
}

const KNOWN_COURIER_LABELS: Record<string, string> = {
  steadfast: 'Steadfast',
  pathao: 'Pathao',
  redx: 'RedX',
  paperfly: 'Paperfly',
  parceldex: 'Parceldex',
  dex: 'Dex',
  ecourier: 'eCourier',
  carrybee: 'Carrybee',
};

function parseCourierPayload(rawPayload: unknown): {
  providers: CourierProviderStat[];
  summary: CourierProviderStat | null;
} {
  if (!rawPayload || typeof rawPayload !== 'object') {
    return { providers: [], summary: null };
  }
  const root = rawPayload as Record<string, unknown>;
  const dataNode =
    (root.courierData && typeof root.courierData === 'object' ? root.courierData : null) ||
    (root.data && typeof root.data === 'object' ? root.data : null) ||
    root;

  const providers: CourierProviderStat[] = [];
  let summary: CourierProviderStat | null = null;

  for (const [rawKey, value] of Object.entries(dataNode as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const item = value as Record<string, unknown>;
    const totalParcel = Number(item.total_parcel ?? item.totalParcel ?? item.total ?? 0) || 0;
    const successParcel = Number(item.success_parcel ?? item.successParcel ?? item.success ?? 0) || 0;
    const cancelParcel =
      Number(
        item.cancelled_parcel ?? item.cancel_parcel ?? item.cancelParcel ?? item.cancel ?? 0
      ) || 0;
    const rawRatio = Number(item.success_ratio ?? item.successRatio ?? 0);
    const decided = successParcel + cancelParcel;
    const computedRatio =
      Number.isFinite(rawRatio) && rawRatio > 0
        ? Math.round(rawRatio)
        : decided > 0
          ? Math.round((successParcel / decided) * 100)
          : totalParcel > 0
            ? Math.round((successParcel / totalParcel) * 100)
            : 0;

    const cleanKey = rawKey.trim().toLowerCase();
    const stat: CourierProviderStat = {
      name: KNOWN_COURIER_LABELS[cleanKey] || rawKey.charAt(0).toUpperCase() + rawKey.slice(1),
      totalParcel,
      successParcel,
      cancelParcel,
      successRatio: Math.max(0, Math.min(100, computedRatio)),
    };

    if (cleanKey === 'summary') {
      summary = stat;
    } else if (
      KNOWN_COURIER_LABELS[cleanKey] ||
      totalParcel > 0 ||
      successParcel > 0 ||
      cancelParcel > 0
    ) {
      providers.push(stat);
    }
  }

  if (!summary && providers.length > 0) {
    const totals = providers.reduce(
      (acc, p) => ({
        totalParcel: acc.totalParcel + p.totalParcel,
        successParcel: acc.successParcel + p.successParcel,
        cancelParcel: acc.cancelParcel + p.cancelParcel,
      }),
      { totalParcel: 0, successParcel: 0, cancelParcel: 0 }
    );
    const decided = totals.successParcel + totals.cancelParcel;
    summary = {
      name: 'Overall',
      ...totals,
      successRatio:
        decided > 0
          ? Math.round((totals.successParcel / decided) * 100)
          : totals.totalParcel > 0
            ? Math.round((totals.successParcel / totals.totalParcel) * 100)
            : 0,
    };
  }

  return { providers, summary };
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const verifiedUser = await verifyFirebaseUserToken(req.headers.authorization);
  if (!verifiedUser) {
    sendJson(res, 401, { error: 'Authentication required to inspect courier records.' });
    return;
  }

  if (checkRateLimit(verifiedUser.uid)) {
    sendJson(res, 429, { error: 'Too many courier lookup requests. Please wait a minute.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';

    if (!rawPhone || rawPhone.length > 32) {
      sendJson(res, 400, { error: 'Provide a valid phone number (up to 32 characters).' });
      return;
    }

    const phoneAnalysis = analyzePhoneServer(rawPhone);
    const apiKey = (process.env.BDCOURIER_API_KEY || '').trim();

    if (!apiKey) {
      sendJson(res, 200, {
        ok: true,
        externalConfigured: false,
        providers: [],
        summary: null,
        phoneAnalysis,
      });
      return;
    }

    if (
      !phoneAnalysis.normalized.isBangladesh ||
      !/^01[3-9]\d{8}$/.test(phoneAnalysis.normalized.localKey)
    ) {
      sendJson(res, 200, {
        ok: true,
        externalConfigured: true,
        unsupportedPhone: true,
        message:
          'External BD Courier check requires a valid 11-digit Bangladesh mobile number (013–019).',
        providers: [],
        summary: null,
        phoneAnalysis,
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const upstream = await fetch('https://bdcourier.com/api/courier-check', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ phone: phoneAnalysis.normalized.localKey }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        sendJson(res, 200, {
          ok: true,
          externalConfigured: true,
          externalError: `Courier service returned status ${upstream.status}. Check BDCOURIER_API_KEY or quota.`,
          providers: [],
          summary: null,
          phoneAnalysis,
        });
        return;
      }

      const data = (await upstream.json()) as unknown;
      const parsed = parseCourierPayload(data);

      sendJson(res, 200, {
        ok: true,
        externalConfigured: true,
        providers: parsed.providers,
        summary: parsed.summary,
        phoneAnalysis,
      });
    } catch {
      clearTimeout(timer);
      sendJson(res, 200, {
        ok: true,
        externalConfigured: true,
        externalError: 'External courier lookup timed out or could not be reached.',
        providers: [],
        summary: null,
        phoneAnalysis,
      });
    }
  } catch {
    sendJson(res, 400, { error: 'Invalid request body.' });
  }
}
