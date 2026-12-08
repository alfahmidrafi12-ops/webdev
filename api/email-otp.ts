import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

interface RateWindow {
  count: number;
  resetAt: number;
  lastSentAt?: number;
}

interface ChallengePayload {
  jti: string;
  emailHash: string;
  salt: string;
  otpHash: string;
  purpose: 'signup' | 'verify_email';
  exp: number;
}

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const SEND_WINDOW_MS = 15 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 6;
const VERIFY_WINDOW_MS = 10 * 60 * 1000;
const MAX_VERIFY_FAILURES_PER_IP = 12;
const MAX_FAILURES_PER_CHALLENGE = 5;

const ephemeralHmacSecret = crypto.randomBytes(32);
const sendRateMap = new Map<string, RateWindow>();
const verifyIpRateMap = new Map<string, RateWindow>();
const challengeFailuresMap = new Map<string, number>();
const usedChallengesMap = new Map<string, number>();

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

function getOtpHmacSecret(): Buffer {
  const configured = (
    process.env.EMAIL_OTP_SECRET ||
    process.env.OWNER_SESSION_SECRET ||
    ''
  ).trim();
  if (configured) {
    return crypto.createHash('sha256').update(`crecker-email-otp:${configured}`).digest();
  }
  return ephemeralHmacSecret;
}

function getClientIp(req: IncomingMessage): string {
  const xff = req.headers['x-forwarded-for'];
  const first = Array.isArray(xff) ? xff[0] : xff;
  return (first?.split(',')[0] || req.socket?.remoteAddress || 'unknown').trim();
}

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 160) : '';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashEmail(email: string): string {
  return crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(`email:${email}`)
    .digest('hex');
}

function hashOtp(salt: string, email: string, otp: string): string {
  return crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(`otp:${salt}:${email}:${otp}`)
    .digest('hex');
}

function signToken(payload: object): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyToken<T>(token: string): T | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getOtpHmacSecret())
      .update(payloadB64)
      .digest('base64url');
    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    return JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

function pruneExpiredMaps() {
  const now = Date.now();
  for (const [jti, exp] of usedChallengesMap.entries()) {
    if (now > exp) {
      usedChallengesMap.delete(jti);
      challengeFailuresMap.delete(jti);
    }
  }
  for (const [k, win] of sendRateMap.entries()) {
    if (now > win.resetAt) sendRateMap.delete(k);
  }
  for (const [k, win] of verifyIpRateMap.entries()) {
    if (now > win.resetAt) verifyIpRateMap.delete(k);
  }
}

function checkSendRate(key: string): { allowed: boolean; waitSec: number; reason?: string } {
  const now = Date.now();
  const win = sendRateMap.get(key);
  if (!win || now > win.resetAt) {
    return { allowed: true, waitSec: 0 };
  }
  if (win.lastSentAt && now - win.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - win.lastSentAt)) / 1000);
    return {
      allowed: false,
      waitSec,
      reason: `Please wait ${waitSec}s before requesting another OTP code.`,
    };
  }
  if (win.count >= MAX_SENDS_PER_WINDOW) {
    const waitSec = Math.ceil((win.resetAt - now) / 1000);
    return {
      allowed: false,
      waitSec,
      reason: 'Too many OTP requests. Please wait a few minutes and try again.',
    };
  }
  return { allowed: true, waitSec: 0 };
}

function recordSend(key: string) {
  const now = Date.now();
  const win = sendRateMap.get(key);
  if (!win || now > win.resetAt) {
    sendRateMap.set(key, { count: 1, resetAt: now + SEND_WINDOW_MS, lastSentAt: now });
  } else {
    win.count += 1;
    win.lastSentAt = now;
  }
}

function getEmailProvider(): 'resend' | 'brevo' | 'preview' {
  if ((process.env.RESEND_API_KEY || '').trim()) return 'resend';
  if ((process.env.BREVO_API_KEY || '').trim()) return 'brevo';
  return 'preview';
}

function buildEmailHtml(otp: string, brandName: string, purpose: 'signup' | 'verify_email'): string {
  const safeBrand = escapeHtml(brandName || 'Crecker Studio');
  const title =
    purpose === 'verify_email' ? 'Verify your email address' : 'Confirm your new account';
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:480px;margin:0 auto;padding:28px 24px;background:#ffffff;color:#121417;border:1px solid #e4e2dc;border-radius:16px;">
      <p style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64686e;margin:0 0 8px;">${safeBrand}</p>
      <h1 style="font-size:20px;font-weight:600;margin:0 0 10px;color:#0a0d12;">${title}</h1>
      <p style="font-size:14px;line-height:1.55;color:#52565c;margin:0 0 20px;">
        Enter the 6-digit verification code below to confirm your email address. This code expires in 10 minutes.
      </p>
      <div style="background:#f4f3ef;border:1px solid #dfdcd4;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px;">
        <span style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#0a0d12;">${otp}</span>
      </div>
      <p style="font-size:12px;line-height:1.5;color:#7b7f86;margin:0;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  `.trim();
}

async function deliverOtpEmail(params: {
  to: string;
  otp: string;
  brandName: string;
  purpose: 'signup' | 'verify_email';
}): Promise<'resend' | 'brevo' | 'preview'> {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  const subject = `${params.otp} is your ${params.brandName} verification code`;
  const html = buildEmailHtml(params.otp, params.brandName, params.purpose);
  const text = `Your ${params.brandName} verification code is: ${params.otp}. It expires in 10 minutes.`;

  if (resendKey) {
    const from = (process.env.RESEND_FROM_EMAIL || '').trim() || 'Crecker Studio <onboarding@resend.dev>';
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject,
        html,
        text,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Email delivery failed (${resp.status}): ${errText || 'Resend error'}`);
    }
    return 'resend';
  }

  if (brevoKey) {
    const senderEmail = (process.env.EMAIL_FROM || '').trim() || 'no-reply@creckerstudio.com';
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: params.brandName || 'Crecker Studio', email: senderEmail },
        to: [{ email: params.to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Email delivery failed (${resp.status}): ${errText || 'Brevo error'}`);
    }
    return 'brevo';
  }

  return 'preview';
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

  pruneExpiredMaps();
  const provider = getEmailProvider();

  if (req.method === 'GET') {
    sendJson(res, 200, {
      configured: provider !== 'preview',
      provider,
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const clientIp = getClientIp(req);

  try {
    const body = await readJsonBody(req);
    const action = typeof body.action === 'string' ? body.action.trim() : 'send';
    const email = normalizeEmail(body.email);

    if (!isValidEmail(email)) {
      sendJson(res, 400, { error: 'Please enter a valid email address.' });
      return;
    }

    if (action === 'send') {
      const emailLimit = checkSendRate(`email:${email}`);
      if (!emailLimit.allowed) {
        sendJson(res, 429, {
          error: emailLimit.reason || 'Please wait before requesting a new OTP.',
          waitSec: emailLimit.waitSec,
        });
        return;
      }

      const ipLimit = checkSendRate(`ip:${clientIp}`);
      if (!ipLimit.allowed) {
        sendJson(res, 429, {
          error: ipLimit.reason || 'Too many requests from this network.',
          waitSec: ipLimit.waitSec,
        });
        return;
      }

      const purpose = body.purpose === 'verify_email' ? 'verify_email' : 'signup';
      const brandName =
        typeof body.brandName === 'string' && body.brandName.trim()
          ? body.brandName.trim().slice(0, 60)
          : 'Crecker Studio';

      const otp = String(crypto.randomInt(100000, 1000000));
      const salt = crypto.randomBytes(16).toString('hex');
      const jti = crypto.randomBytes(12).toString('hex');
      const exp = Date.now() + OTP_TTL_MS;

      const challenge: ChallengePayload = {
        jti,
        emailHash: hashEmail(email),
        salt,
        otpHash: hashOtp(salt, email, otp),
        purpose,
        exp,
      };
      const challengeToken = signToken(challenge);

      const delivery = await deliverOtpEmail({
        to: email,
        otp,
        brandName,
        purpose,
      });

      recordSend(`email:${email}`);
      recordSend(`ip:${clientIp}`);

      sendJson(res, 200, {
        ok: true,
        delivery,
        maskedEmail: maskEmail(email),
        expiresInSec: Math.floor(OTP_TTL_MS / 1000),
        cooldownSec: Math.floor(RESEND_COOLDOWN_MS / 1000),
        challengeToken,
        ...(delivery === 'preview' ? { previewOtp: otp } : {}),
      });
      return;
    }

    if (action === 'verify') {
      const now = Date.now();
      const ipWin = verifyIpRateMap.get(clientIp);
      if (ipWin && now <= ipWin.resetAt && ipWin.count >= MAX_VERIFY_FAILURES_PER_IP) {
        sendJson(res, 429, {
          error: 'Too many verification attempts. Please wait a few minutes and try again.',
        });
        return;
      }

      const otp = typeof body.otp === 'string' ? body.otp.replace(/\D/g, '').slice(0, 6) : '';
      const challengeToken =
        typeof body.challengeToken === 'string' ? body.challengeToken.trim() : '';

      if (!/^\d{6}$/.test(otp)) {
        sendJson(res, 400, { error: 'Enter the full 6-digit OTP verification code.' });
        return;
      }

      if (!challengeToken) {
        sendJson(res, 400, { error: 'OTP session missing. Please request a new code.' });
        return;
      }

      const decoded = verifyToken<ChallengePayload>(challengeToken);
      if (!decoded || typeof decoded.exp !== 'number' || !decoded.jti) {
        sendJson(res, 400, { error: 'Invalid OTP session. Please request a new code.' });
        return;
      }

      if (now > decoded.exp) {
        sendJson(res, 400, { error: 'This OTP code has expired. Click Resend OTP to get a new one.' });
        return;
      }

      if (usedChallengesMap.has(decoded.jti)) {
        sendJson(res, 400, { error: 'This OTP code was already used. Request a new code.' });
        return;
      }

      const expectedEmailHash = hashEmail(email);
      const emailBufA = Buffer.from(decoded.emailHash, 'hex');
      const emailBufB = Buffer.from(expectedEmailHash, 'hex');
      if (emailBufA.length !== emailBufB.length || !crypto.timingSafeEqual(emailBufA, emailBufB)) {
        sendJson(res, 400, { error: 'Email does not match this OTP request.' });
        return;
      }

      const prevFails = challengeFailuresMap.get(decoded.jti) || 0;
      if (prevFails >= MAX_FAILURES_PER_CHALLENGE) {
        usedChallengesMap.set(decoded.jti, decoded.exp);
        sendJson(res, 400, {
          error: 'Maximum OTP attempts exceeded. Please request a new verification code.',
        });
        return;
      }

      const expectedOtpHash = hashOtp(decoded.salt, email, otp);
      const otpBufA = Buffer.from(decoded.otpHash, 'hex');
      const otpBufB = Buffer.from(expectedOtpHash, 'hex');
      const isMatch = otpBufA.length === otpBufB.length && crypto.timingSafeEqual(otpBufA, otpBufB);

      if (!isMatch) {
        const nextFails = prevFails + 1;
        challengeFailuresMap.set(decoded.jti, nextFails);
        const curIpWin = verifyIpRateMap.get(clientIp);
        if (!curIpWin || now > curIpWin.resetAt) {
          verifyIpRateMap.set(clientIp, { count: 1, resetAt: now + VERIFY_WINDOW_MS });
        } else {
          curIpWin.count += 1;
        }
        const remaining = MAX_FAILURES_PER_CHALLENGE - nextFails;
        sendJson(res, 401, {
          error:
            remaining > 0
              ? `Incorrect OTP code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} left.`
              : 'Incorrect OTP code. Please request a new verification code.',
        });
        return;
      }

      usedChallengesMap.set(decoded.jti, decoded.exp);
      challengeFailuresMap.delete(decoded.jti);

      const verifiedProofToken = signToken({
        scope: 'email_otp_verified',
        email,
        verifiedAt: now,
        exp: now + 5 * 60 * 1000,
      });

      sendJson(res, 200, {
        ok: true,
        verified: true,
        email,
        verifiedProofToken,
      });
      return;
    }

    sendJson(res, 400, { error: 'Unsupported OTP action.' });
  } catch (err) {
    console.error('Email OTP handler error:', err instanceof Error ? err.message : err);
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Unable to process email OTP verification.',
    });
  }
}
