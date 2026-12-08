export interface SendEmailOtpResponse {
  ok: boolean;
  delivery: 'resend' | 'brevo' | 'preview';
  maskedEmail: string;
  expiresInSec: number;
  cooldownSec: number;
  challengeToken: string;
  previewOtp?: string;
}

export interface VerifyEmailOtpResponse {
  ok: boolean;
  verified: boolean;
  email: string;
  verifiedProofToken: string;
}

const STORAGE_PREFIX = 'crecker_email_otp_verified_';

export function markEmailOtpVerified(uid: string, email?: string | null): void {
  if (!uid || !email || typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${uid}`,
      JSON.stringify({ email: email.trim().toLowerCase(), verifiedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function isEmailOtpVerifiedLocally(uid: string, email?: string | null): boolean {
  if (!uid || !email || typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { email?: string };
    return (parsed.email || '').toLowerCase() === email.trim().toLowerCase();
  } catch {
    return false;
  }
}

export async function sendEmailOtp(params: {
  email: string;
  brandName?: string;
  purpose?: 'signup' | 'verify_email';
}): Promise<SendEmailOtpResponse> {
  const resp = await fetch('/api/email-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'send',
      email: params.email.trim(),
      brandName: params.brandName || 'Crecker Studio',
      purpose: params.purpose || 'signup',
    }),
  });

  const text = await resp.text();
  let data: Partial<SendEmailOtpResponse> & { error?: string } = {};
  try {
    data = JSON.parse(text) as Partial<SendEmailOtpResponse> & { error?: string };
  } catch {
    throw new Error(`Unable to send OTP email (HTTP ${resp.status}).`);
  }

  if (!resp.ok || !data.ok || !data.challengeToken) {
    throw new Error(data.error || `Failed to send verification OTP (HTTP ${resp.status}).`);
  }

  return data as SendEmailOtpResponse;
}

export async function verifyEmailOtp(params: {
  email: string;
  otp: string;
  challengeToken: string;
}): Promise<VerifyEmailOtpResponse> {
  const resp = await fetch('/api/email-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'verify',
      email: params.email.trim(),
      otp: params.otp.replace(/\D/g, '').slice(0, 6),
      challengeToken: params.challengeToken,
    }),
  });

  const text = await resp.text();
  let data: Partial<VerifyEmailOtpResponse> & { error?: string } = {};
  try {
    data = JSON.parse(text) as Partial<VerifyEmailOtpResponse> & { error?: string };
  } catch {
    throw new Error(`Unable to verify OTP (HTTP ${resp.status}).`);
  }

  if (!resp.ok || !data.verified) {
    throw new Error(data.error || 'Invalid or expired OTP verification code.');
  }

  return data as VerifyEmailOtpResponse;
}
