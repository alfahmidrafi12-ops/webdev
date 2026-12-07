import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';

interface StoredPasscodeRecord {
  salt: string;
  hash: string;
  createdAt: number;
  overrideEnv?: boolean;
}

interface FailureWindow {
  count: number;
  resetAt: number;
}

const PASSCODE_FILE = path.join(os.tmpdir(), 'crecker_owner_pass.json');
const HMAC_KEY_FILE = path.join(os.tmpdir(), 'crecker_owner_hmac.key');
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const MAX_FAILURES_PER_WINDOW = 8;

let cachedPassRecord: StoredPasscodeRecord | null = null;
let cachedHmacKey: Buffer | null = null;
let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
const failureMap = new Map<string, FailureWindow>();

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

function getPlatformAdminEmail(): string {
  return (process.env.PLATFORM_ADMIN_EMAIL || 'alfahmidrafi2@gmail.com').trim().toLowerCase();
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

async function verifyPlatformOwnerFirebaseToken(idToken: string): Promise<boolean> {
  if (!idToken || typeof idToken !== 'string') return false;
  const parts = idToken.trim().split('.');
  if (parts.length !== 3) return false;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return false;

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
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return false;
    }

    let certs = await fetchGooglePublicCerts(false);
    let certPem = certs[header.kid];
    if (!certPem) {
      certs = await fetchGooglePublicCerts(true);
      certPem = certs[header.kid];
    }
    if (!certPem) return false;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
    if (!signatureValid) return false;

    const projectId = getFirebaseProjectId();
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return false;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return false;
    if (typeof payload.sub !== 'string' || !payload.sub) return false;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return false;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return false;

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    return email === getPlatformAdminEmail() && payload.email_verified === true;
  } catch {
    return false;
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

function getClientKey(req: IncomingMessage): string {
  const xff = req.headers['x-forwarded-for'];
  const first = Array.isArray(xff) ? xff[0] : xff;
  return (first?.split(',')[0] || req.socket?.remoteAddress || 'unknown').trim();
}

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const entry = failureMap.get(clientKey);
  if (!entry) return false;
  if (now > entry.resetAt) {
    failureMap.delete(clientKey);
    return false;
  }
  return entry.count >= MAX_FAILURES_PER_WINDOW;
}

function recordFailure(clientKey: string): void {
  const now = Date.now();
  const entry = failureMap.get(clientKey);
  if (!entry || now > entry.resetAt) {
    failureMap.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailures(clientKey: string): void {
  failureMap.delete(clientKey);
}

function getClaimedRecord(): StoredPasscodeRecord | null {
  if (cachedPassRecord) return cachedPassRecord;
  try {
    if (fs.existsSync(PASSCODE_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(PASSCODE_FILE, 'utf8')
      ) as Partial<StoredPasscodeRecord>;
      if (
        typeof parsed.salt === 'string' &&
        typeof parsed.hash === 'string' &&
        parsed.salt.length >= 16 &&
        parsed.hash.length >= 64
      ) {
        cachedPassRecord = {
          salt: parsed.salt,
          hash: parsed.hash,
          createdAt: Number(parsed.createdAt) || Date.now(),
          overrideEnv: Boolean(parsed.overrideEnv),
        };
        return cachedPassRecord;
      }
    }
  } catch {
    // ignore read error
  }
  return null;
}

function saveClaimedRecord(
  passcode: string,
  options?: { overrideEnv?: boolean }
): StoredPasscodeRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  const record: StoredPasscodeRecord = {
    salt,
    hash,
    createdAt: Date.now(),
    overrideEnv: Boolean(options?.overrideEnv),
  };
  cachedPassRecord = record;
  try {
    fs.writeFileSync(PASSCODE_FILE, JSON.stringify(record), { mode: 0o600 });
  } catch {
    // ignore read-only fs fallback (memory cache remains active)
  }
  return record;
}

function getHmacSecret(): Buffer {
  const explicit = (process.env.OWNER_SESSION_SECRET || '').trim();
  if (explicit) {
    return crypto.createHash('sha256').update(`crecker-session:${explicit}`).digest();
  }
  const envPass = (process.env.OWNER_ADMIN_PASSCODE || '').trim();
  if (envPass) {
    return crypto.createHash('sha256').update(`crecker-pass-hmac:${envPass}`).digest();
  }
  if (cachedHmacKey) return cachedHmacKey;
  try {
    if (fs.existsSync(HMAC_KEY_FILE)) {
      const hex = fs.readFileSync(HMAC_KEY_FILE, 'utf8').trim();
      if (hex.length >= 64) {
        cachedHmacKey = Buffer.from(hex, 'hex');
        return cachedHmacKey;
      }
    }
  } catch {
    // ignore
  }
  cachedHmacKey = crypto.randomBytes(32);
  try {
    fs.writeFileSync(HMAC_KEY_FILE, cachedHmacKey.toString('hex'), { mode: 0o600 });
  } catch {
    // ignore
  }
  return cachedHmacKey;
}

function signSessionToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payloadObj = {
    scope: 'platform_owner',
    exp: expiresAt,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getHmacSecret())
    .update(payloadB64)
    .digest('base64url');
  return {
    token: `${payloadB64}.${sig}`,
    expiresAt,
  };
}

function verifySessionToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return false;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getHmacSecret())
      .update(payloadB64)
      .digest('base64url');
    const providedBuf = Buffer.from(sigB64, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return false;
    }
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { scope?: string; exp?: number };
    return decoded.scope === 'platform_owner' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function getAccessMode(): 'env' | 'claimed' | 'unconfigured' {
  const claimed = getClaimedRecord();
  if (claimed?.overrideEnv) {
    return 'claimed';
  }
  if ((process.env.OWNER_ADMIN_PASSCODE || '').trim()) {
    return 'env';
  }
  if (claimed) {
    return 'claimed';
  }
  return 'unconfigured';
}

function verifyPasscodeConstantTime(input: string, envSecret: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(input, 'utf8').digest();
  const envDigest = crypto.createHash('sha256').update(envSecret, 'utf8').digest();
  return crypto.timingSafeEqual(inputDigest, envDigest);
}

function verifyClaimedPasscode(input: string, record: StoredPasscodeRecord): boolean {
  const derived = crypto.scryptSync(input, record.salt, 64);
  const stored = Buffer.from(record.hash, 'hex');
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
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

  const mode = getAccessMode();

  if (req.method === 'GET') {
    const verified = verifySessionToken(req.headers.authorization);
    sendJson(res, 200, {
      configured: mode !== 'unconfigured',
      mode,
      verified,
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const clientKey = getClientKey(req);
  if (isRateLimited(clientKey)) {
    sendJson(res, 429, {
      error: 'Too many passcode attempts. Please wait 60 seconds and try again.',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const action = typeof body.action === 'string' ? body.action.trim() : 'verify';
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const newPasscode = typeof body.newPasscode === 'string' ? body.newPasscode.trim() : '';

    if (action === 'reset') {
      if (newPasscode.length < 6 || newPasscode.length > 128) {
        sendJson(res, 400, { error: 'New passcode must be between 6 and 128 characters.' });
        return;
      }
      const firebaseIdToken =
        typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';
      const verifiedOwner = await verifyPlatformOwnerFirebaseToken(firebaseIdToken);
      if (!verifiedOwner) {
        recordFailure(clientKey);
        sendJson(res, 401, {
          error: 'Sign in with your verified Owner Google Account to set a new passcode.',
        });
        return;
      }
      saveClaimedRecord(newPasscode, { overrideEnv: true });
      clearFailures(clientKey);
      const { token, expiresAt } = signSessionToken();
      sendJson(res, 200, { ok: true, token, expiresAt, mode: 'claimed' });
      return;
    }

    if (passcode.length < 6 || passcode.length > 128) {
      sendJson(res, 400, { error: 'Passcode must be between 6 and 128 characters.' });
      return;
    }

    if (mode === 'env') {
      const envPass = (process.env.OWNER_ADMIN_PASSCODE || '').trim();
      if (!verifyPasscodeConstantTime(passcode, envPass)) {
        recordFailure(clientKey);
        sendJson(res, 401, { error: 'Incorrect owner passcode.' });
        return;
      }
      clearFailures(clientKey);
      const { token, expiresAt } = signSessionToken();
      sendJson(res, 200, { ok: true, token, expiresAt, mode: 'env' });
      return;
    }

    if (mode === 'unconfigured') {
      if (action !== 'claim') {
        sendJson(res, 400, {
          error: 'Owner passcode is not configured yet. Complete first-time passcode setup.',
        });
        return;
      }
      saveClaimedRecord(passcode);
      clearFailures(clientKey);
      const { token, expiresAt } = signSessionToken();
      sendJson(res, 200, { ok: true, token, expiresAt, mode: 'claimed' });
      return;
    }

    // mode === 'claimed'
    const record = getClaimedRecord();
    if (!record || !verifyClaimedPasscode(passcode, record)) {
      recordFailure(clientKey);
      sendJson(res, 401, { error: 'Incorrect owner passcode.' });
      return;
    }

    if (action === 'rotate') {
      if (newPasscode.length < 6 || newPasscode.length > 128) {
        sendJson(res, 400, { error: 'New passcode must be between 6 and 128 characters.' });
        return;
      }
      saveClaimedRecord(newPasscode, { overrideEnv: record.overrideEnv });
    }

    clearFailures(clientKey);
    const { token, expiresAt } = signSessionToken();
    sendJson(res, 200, { ok: true, token, expiresAt, mode: 'claimed' });
  } catch (err) {
    console.error('Owner access handler error:', err instanceof Error ? err.message : err);
    sendJson(res, 400, { error: 'Invalid request payload.' });
  }
}
