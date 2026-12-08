import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { SendEmailOtpResponse } from '../lib/emailOtpClient';

interface EmailOtpPanelProps {
  email: string;
  challenge: SendEmailOtpResponse;
  verifying: boolean;
  resending: boolean;
  error: string;
  submitLabel?: string;
  backLabel?: string;
  onVerify: (otp: string) => Promise<void>;
  onResend: () => Promise<void>;
  onBack: () => void;
  onClearError?: () => void;
}

export function EmailOtpPanel({
  email,
  challenge,
  verifying,
  resending,
  error,
  submitLabel = 'Verify OTP & Continue',
  backLabel = 'Change email',
  onVerify,
  onResend,
  onBack,
  onClearError,
}: EmailOtpPanelProps) {
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState<number>(challenge.cooldownSec || 30);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    setDigits(['', '', '', '', '', '']);
    setCooldown(challenge.cooldownSec || 30);
    const timer = window.setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [challenge.challengeToken, challenge.cooldownSec]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const interval = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [cooldown]);

  const otpValue = digits.join('');

  const handleDigitChange = (index: number, raw: string) => {
    onClearError?.();
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // Handle multi-digit paste / SMS-or-Mail autofill directly into any cell
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i += 1) {
          if (i >= index && chars[i - index]) {
            next[i] = chars[i - index];
          }
        }
        return next;
      });
      const focusIdx = Math.min(5, index + chars.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        onClearError?.();
        setDigits((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleFillPreviewOtp = () => {
    if (!challenge.previewOtp) return;
    onClearError?.();
    const chars = challenge.previewOtp.replace(/\D/g, '').slice(0, 6).split('');
    if (chars.length === 6) {
      setDigits(chars);
      inputRefs.current[5]?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpValue.length !== 6) return;
    await onVerify(otpValue);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E2DFD7] flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#0A0D12] text-amber-300 flex items-center justify-center shrink-0">
          <Mail className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#121417]">
            Enter 6-digit Email Verification OTP
          </p>
          <p className="text-[11px] text-[#52565C] mt-0.5 leading-relaxed break-words">
            Sent to <strong className="text-[#121417]">{challenge.maskedEmail || email}</strong> · Expires in 10 min
          </p>
        </div>
      </div>

      {challenge.delivery === 'preview' && challenge.previewOtp && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-amber-900 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                Preview OTP Code:{' '}
                <span className="font-mono-tabular tracking-[0.18em] text-[#0A0D12]">
                  {challenge.previewOtp}
                </span>
              </span>
            </p>
            <p className="text-[10px] text-amber-800/90 mt-0.5">
              Configure <span className="font-mono-tabular">RESEND_API_KEY</span> or <span className="font-mono-tabular">BREVO_API_KEY</span> in Secrets for live inbox emails.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFillPreviewOtp}
            className="shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg bg-[#0A0D12] text-white text-[11px] font-semibold hover:bg-[#1C222E] cursor-pointer whitespace-nowrap"
          >
            Fill Code
          </button>
        </div>
      )}

      {/* 6-Digit Segmented OTP Input */}
      <div>
        <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
          Verification Code
        </label>
        <div className="grid grid-cols-6 gap-2">
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              value={digit}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              aria-label={`OTP digit ${idx + 1}`}
              className="w-full h-12 sm:h-[52px] text-center text-lg font-mono-tabular font-bold border border-[#DFDCD4] rounded-xl bg-[#FAF9F6] focus:bg-white focus:border-[#0A0D12] focus:outline-none transition-colors"
            />
          ))}
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 leading-relaxed">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={verifying || otpValue.length !== 6}
        className="group w-full min-h-[44px] sm:min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0A0D12] rounded-xl hover:bg-[#1C222E] active:scale-[0.99] disabled:opacity-55 transition-all cursor-pointer shadow-xs"
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        <span>{verifying ? 'Verifying OTP...' : submitLabel}</span>
        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
      </button>

      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
        <button
          type="button"
          onClick={onBack}
          disabled={verifying || resending}
          className="inline-flex items-center gap-1 text-[#52565C] hover:text-[#121417] font-medium cursor-pointer disabled:opacity-50"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{backLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => void onResend()}
          disabled={cooldown > 0 || resending || verifying}
          className="inline-flex items-center gap-1.5 font-semibold text-[#121417] hover:underline disabled:text-[#7B7F86] disabled:no-underline cursor-pointer disabled:cursor-not-allowed font-mono-tabular"
        >
          <RefreshCw className={`w-3 h-3 ${resending ? 'animate-spin' : ''}`} />
          <span>
            {resending
              ? 'Sending...'
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : 'Resend OTP'}
          </span>
        </button>
      </div>
    </form>
  );
}
