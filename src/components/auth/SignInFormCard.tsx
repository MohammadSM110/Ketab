/**
 * KetabGap - Reusable Sign-In Form Card
 * Supports Google Sign-In and 2-step Phone Number OTP Sign-In
 * (backed by the admin-configurable SMS provider architecture),
 * plus a configurable guest/skip action.
 */

import React, { useState, useEffect } from 'react';
import {
  Phone,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  FlaskConical,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import { AuthService } from '../../services/auth.service';
import { useI18n } from '../../core/i18n/I18nContext';
import { BrandLogo } from '../ui/BrandLogo';
import { appConfig } from '../../core/config/app.config';

export interface SignInFormCardProps {
  redirectNotice?: string | null;
  guestActionLabel?: string;
  onGuestAction?: () => void | Promise<void>;
  onAuthSuccess?: () => void | Promise<void>;
  className?: string;
  compact?: boolean;
}

export const SignInFormCard: React.FC<SignInFormCardProps> = ({
  redirectNotice = null,
  guestActionLabel,
  onGuestAction,
  onAuthSuccess,
  className = '',
  compact = false,
}) => {
  const { loginWithGoogle, loginAsTestUser, requestPhoneOtp, verifyPhoneOtp } = useAuth();
  const { locale, direction, isRtl, t, formatNumber } = useI18n();
  const showTestAuthOption = !import.meta.env.PROD || appConfig.features.enableTestParticipantSwitcher;

  const copy =
    locale === 'en'
      ? {
          otpSent: (p: string) => `Verification code sent to ${p}.`,
          otpSendFail: 'Failed to send verification code.',
          otpVerified: 'Verified successfully. Redirecting...',
          otpInvalid: 'Verification code is invalid.',
          googleOk: 'Signed in with Google. Redirecting...',
          googleFail: 'Google sign-in failed.',
          testOk: 'Signed in with test account. Redirecting...',
          testFail: 'Test sign-in failed.',
          enterSubtitle: 'Sign in with your phone number or Google account.',
          verifySubtitle: (p: string) => `Enter the verification code sent to ${p}.`,
          phoneLabel: 'Phone Number',
          phonePlaceholder: '+1 555 234 5678',
          sendingCode: 'Sending code...',
          sendCode: 'Get Verification Code',
          otpLabel: (n: string) => `Verification Code (${n} digits)`,
          editPhone: 'Edit number',
          smsPreview: 'SMS preview mode (awaiting gateway setup in Admin Panel):',
          verifyingCode: 'Verifying...',
          verifyAndSignIn: 'Verify & Sign In',
          resendCountdown: (time: string) => `Resend code in ${time}`,
          resendBtn: 'Resend verification code',
          orQuick: 'or quick sign-in with',
          googleBtn: 'Continue with Google',
          testBtn: 'Quick Test Account Sign-In',
          defaultGuest: 'Continue as guest and browse home',
        }
      : locale === 'ar'
        ? {
            otpSent: (p: string) => `تم إرسال رمز التحقق إلى ${p}.`,
            otpSendFail: 'تعذر إرسال رمز التحقق.',
            otpVerified: 'تم التحقق بنجاح. جارٍ الانتقال...',
            otpInvalid: 'رمز التحقق غير صالح.',
            googleOk: 'تم تسجيل الدخول بحساب Google. جارٍ الانتقال...',
            googleFail: 'تعذر تسجيل الدخول عبر Google.',
            testOk: 'تم الدخول بالحساب التجريبي. جارٍ الانتقال...',
            testFail: 'تعذر الدخول بالحساب التجريبي.',
            enterSubtitle: 'سجّل الدخول برقم الهاتف أو حساب Google.',
            verifySubtitle: (p: string) => `أدخل رمز التحقق المرسل إلى ${p}.`,
            phoneLabel: 'رقم الهاتف',
            phonePlaceholder: '+966 50 123 4567',
            sendingCode: 'جارٍ إرسال الرمز...',
            sendCode: 'إرسال رمز التحقق',
            otpLabel: (n: string) => `رمز التحقق (${n} أرقام)`,
            editPhone: 'تعديل الرقم',
            smsPreview: 'وضع معاينة الرسائل (بانتظار ربط البوابة من لوحة الإدارة):',
            verifyingCode: 'جارٍ التحقق...',
            verifyAndSignIn: 'تأكيد والدخول',
            resendCountdown: (time: string) => `إعادة الإرسال خلال ${time}`,
            resendBtn: 'إعادة إرسال رمز التحقق',
            orQuick: 'أو الدخول السريع عبر',
            googleBtn: 'المتابعة عبر Google',
            testBtn: 'دخول سريع بحساب تجريبي',
            defaultGuest: 'المتابعة كضيف وتصفح الرئيسية',
          }
        : {
            otpSent: (p: string) => `کد تایید به شماره ${p} ارسال شد.`,
            otpSendFail: 'ارسال کد تایید ناموفق بود.',
            otpVerified: 'احراز هویت با موفقیت انجام شد. در حال انتقال...',
            otpInvalid: 'کد تایید نامعتبر است.',
            googleOk: 'ورود با حساب گوگل با موفقیت انجام شد. در حال انتقال...',
            googleFail: 'ورود با حساب گوگل ناموفق بود.',
            testOk: 'ورود با حساب آزمایشی انجام شد. در حال انتقال...',
            testFail: 'ورود با حساب تست ناموفق بود.',
            enterSubtitle: 'با شماره موبایل یا حساب گوگل وارد شوید.',
            verifySubtitle: (p: string) => `کد تایید ارسال‌شده به ${p} را وارد کنید.`,
            phoneLabel: 'شماره موبایل',
            phonePlaceholder: '۰۹۱۲۳۴۵۶۷۸۹',
            sendingCode: 'در حال ارسال کد...',
            sendCode: 'دریافت کد تایید',
            otpLabel: (n: string) => `کد تایید (${n} رقم)`,
            editPhone: 'ویرایش شماره',
            smsPreview: 'حالت پیش‌نمایش پیامک (در انتظار اتصال درگاه در پنل مدیریت):',
            verifyingCode: 'در حال تایید کد...',
            verifyAndSignIn: 'تایید و ورود',
            resendCountdown: (time: string) => `ارسال مجدد کد تا ${time}`,
            resendBtn: 'ارسال مجدد کد تایید',
            orQuick: 'یا ورود سریع با',
            googleBtn: 'ورود با حساب گوگل (Google)',
            testBtn: 'ورود سریع با حساب تست (آزمایشی)',
            defaultGuest: 'ادامه به عنوان مهمان و مشاهده صفحه اصلی',
          };

  const resolvedGuestLabel = guestActionLabel ?? copy.defaultGuest;

  // Phone OTP 2-step state
  const [phoneStep, setPhoneStep] = useState<'enter_phone' | 'verify_otp'>('enter_phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [displayPhone, setDisplayPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpLength, setOtpLength] = useState(5);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [sandboxPreviewCode, setSandboxPreviewCode] = useState<string | null>(null);

  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isTestLoading, setIsTestLoading] = useState(false);
  const [isGuestLoading, setIsGuestLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isBusy = isPhoneLoading || isGoogleLoading || isTestLoading || isGuestLoading;

  useEffect(() => {
    let active = true;
    AuthService.getSmsProviderStatus()
      .then((status) => {
        if (!active) return;
        if (status.otpLength) {
          setOtpLength(status.otpLength);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPhoneLoading(true);

    try {
      const res = await requestPhoneOtp(phoneNumber);
      setDisplayPhone(res.displayPhone);
      setPhoneStep('verify_otp');
      setResendSeconds(res.cooldownSeconds || 45);
      setSandboxPreviewCode(res.previewCode || null);
      setSuccessMsg(copy.otpSent(res.displayPhone));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : copy.otpSendFail;
      setErrorMsg(message);
    } finally {
      setIsPhoneLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPhoneLoading(true);

    try {
      await verifyPhoneOtp(phoneNumber, otpCode);
      setSuccessMsg(copy.otpVerified);
      if (onAuthSuccess) {
        await onAuthSuccess();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : copy.otpInvalid;
      setErrorMsg(message);
    } finally {
      setIsPhoneLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGoogleLoading(true);

    try {
      await loginWithGoogle();
      setSuccessMsg(copy.googleOk);
      if (onAuthSuccess) {
        await onAuthSuccess();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : copy.googleFail;
      setErrorMsg(message);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleTestSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsTestLoading(true);

    try {
      await loginAsTestUser();
      setSuccessMsg(copy.testOk);
      if (onAuthSuccess) {
        await onAuthSuccess();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : copy.testFail;
      setErrorMsg(message);
    } finally {
      setIsTestLoading(false);
    }
  };

  const handleGuest = async () => {
    if (!onGuestAction || isBusy) return;
    setIsGuestLoading(true);
    try {
      await onGuestAction();
    } finally {
      setIsGuestLoading(false);
    }
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    const minStr = formatNumber(mins);
    const secStr = `${rem < 10 ? formatNumber(0) : ''}${formatNumber(rem)}`;
    return `${minStr}:${secStr}`;
  };

  return (
    <div
      dir={direction}
      className={`rounded-[32px] ${
        compact ? 'p-5 sm:p-6 space-y-4' : 'p-6 sm:p-8 space-y-5'
      } shadow-[0_8px_30px_-6px_rgba(38,54,74,0.08)] dark:shadow-[0_12px_36px_-8px_rgba(0,0,0,0.45)] border bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] flex flex-col justify-center ${className}`}
    >
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center gap-2 mb-0.5">
          <BrandLogo size="sm" alt={t('app.name')} className="shadow-xs" />
          <span className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
            {t('app.name')}
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-[#26364A] dark:text-[#F5F0E6]">
          {t('auth.loginTitle')}
        </h1>
        <p className="text-xs sm:text-[13px] text-[#4B627F] dark:text-[#9EAAB8]">
          {phoneStep === 'enter_phone' ? copy.enterSubtitle : copy.verifySubtitle(displayPhone)}
        </p>
      </div>

      {/* Guest Redirect Explanation Banner */}
      {redirectNotice && !errorMsg && !successMsg && (
        <div className="p-3.5 rounded-2xl bg-[#FAF6EE] dark:bg-[#26364A]/70 border border-[#C1A46B]/45 text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[#87672B] dark:text-[#D4BC84]" />
          <span className="leading-relaxed">{redirectNotice}</span>
        </div>
      )}

      {/* Status Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Step 1: Enter Phone Number */}
      {phoneStep === 'enter_phone' ? (
        <form onSubmit={handleRequestOtp} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="ketabgap-phone-input"
              className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block"
            >
              {copy.phoneLabel}
            </label>
            <div className="relative">
              <input
                id="ketabgap-phone-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder={copy.phonePlaceholder}
                dir="ltr"
                className="w-full h-12 px-3.5 ps-11 rounded-[18px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] placeholder:text-[#758496] text-sm font-bold tracking-wide focus:outline-none focus:border-[#C1A46B] transition tabular-nums"
                required
              />
              <Phone className="w-4 h-4 text-[#758496] dark:text-[#9EAAB8] absolute top-4 start-3.5" />
            </div>
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="w-full min-h-[48px] rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {isPhoneLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#D4BC84] dark:text-[#141B24]" />
                <span>{copy.sendingCode}</span>
              </>
            ) : (
              <span>{copy.sendCode}</span>
            )}
          </button>
        </form>
      ) : (
        /* Step 2: Verify OTP */
        <form onSubmit={handleVerifyOtp} className="space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="ketabgap-otp-input"
                className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]"
              >
                {copy.otpLabel(formatNumber(otpLength))}
              </label>
              <button
                type="button"
                onClick={() => {
                  setPhoneStep('enter_phone');
                  setOtpCode('');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setSandboxPreviewCode(null);
                }}
                className="text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {isRtl ? <ArrowRight className="w-3 h-3" /> : <ArrowLeft className="w-3 h-3" />}
                <span>{copy.editPhone}</span>
              </button>
            </div>

            <input
              id="ketabgap-otp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="•••••"
              dir="ltr"
              className="w-full h-12 px-4 rounded-[18px] bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] placeholder:text-[#758496] text-center text-lg font-black tracking-[0.45em] focus:outline-none focus:border-[#C1A46B] transition tabular-nums"
              required
            />
          </div>

          {sandboxPreviewCode && (
            <div className="p-3 rounded-2xl bg-[#FAF6EE] dark:bg-[#141B24] border border-[#C1A46B]/40 text-[11px] font-bold text-[#4B627F] dark:text-[#9EAAB8] flex items-center justify-between gap-2">
              <span>{copy.smsPreview}</span>
              <button
                type="button"
                onClick={() => setOtpCode(sandboxPreviewCode)}
                className="font-black text-[#26364A] dark:text-[#D4BC84] tracking-widest tabular-nums underline cursor-pointer"
              >
                {sandboxPreviewCode}
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="w-full min-h-[48px] rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {isPhoneLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#D4BC84] dark:text-[#141B24]" />
                <span>{copy.verifyingCode}</span>
              </>
            ) : (
              <span>{copy.verifyAndSignIn}</span>
            )}
          </button>

          <div className="flex items-center justify-center">
            {resendSeconds > 0 ? (
              <span className="text-xs font-bold text-[#758496] dark:text-[#9EAAB8] tabular-nums">
                {copy.resendCountdown(formatTimer(resendSeconds))}
              </span>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleRequestOtp()}
                className="min-h-[40px] px-3 text-xs font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{copy.resendBtn}</span>
              </button>
            )}
          </div>
        </form>
      )}

      {/* Divider & Google Sign-In */}
      <div className="space-y-3 pt-0.5">
        <div className="relative flex items-center justify-center">
          <div className="border-t w-full border-[#E5DFD3] dark:border-[#2F435C]" />
          <span className="px-3 text-[11px] font-bold shrink-0 bg-[#FAF8F5] dark:bg-[#1B2735] text-[#758496] dark:text-[#9EAAB8]">
            {copy.orQuick}
          </span>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isBusy}
          className="w-full min-h-[48px] rounded-[18px] border text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 shadow-2xs transition active:scale-[0.98] bg-white dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6] cursor-pointer disabled:opacity-50"
        >
          {isGoogleLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#C1A46B]" />
          ) : (
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          )}
          <span>{copy.googleBtn}</span>
        </button>

        {showTestAuthOption && (
          <button
            type="button"
            onClick={handleTestSignIn}
            disabled={isBusy}
            className="w-full min-h-[46px] rounded-[18px] border border-dashed text-xs sm:text-[13px] font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] bg-[#FAF6EE] dark:bg-[#141B24]/80 border-[#C1A46B]/60 hover:border-[#C1A46B] hover:bg-[#F2EEE5] dark:hover:bg-[#141B24] text-[#87672B] dark:text-[#D4BC84] cursor-pointer disabled:opacity-50"
          >
            {isTestLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#C1A46B]" />
            ) : (
              <FlaskConical className="w-4 h-4 shrink-0" />
            )}
            <span>{copy.testBtn}</span>
          </button>
        )}
      </div>

      {/* Guest / Skip Action */}
      {onGuestAction && (
        <div className="pt-2 border-t border-[#E5DFD3]/70 dark:border-[#2F435C]/70 text-center">
          <button
            type="button"
            onClick={handleGuest}
            disabled={isBusy}
            className="min-h-[44px] px-4 rounded-xl text-xs font-bold text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] hover:underline transition cursor-pointer disabled:opacity-50"
          >
            {resolvedGuestLabel}
          </button>
        </div>
      )}
    </div>
  );
};
