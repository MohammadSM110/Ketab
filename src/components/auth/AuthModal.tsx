/**
 * KetabGap - Comprehensive Authentication Modal
 * Supports Email/Password Registration, Login, Google Sign-In, and Password Recovery.
 * Designed for native Android ergonomics and modern Web experience.
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import { BottomSheet } from '../common/BottomSheet';
import { useI18n } from '../../core/i18n/I18nContext';

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register' | 'forgot_password';
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  onSuccess,
}) => {
  const { loginWithEmail, registerWithEmail, loginWithGoogle, resetPassword } = useAuth();
  const { locale, direction, isRtl } = useI18n();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const copy =
    locale === 'en'
      ? {
          loginOk: 'Signed in successfully!',
          loginFail: 'Sign-in failed.',
          registerOk: 'Your account has been created!',
          registerFail: 'Registration failed.',
          resetOk: 'Password reset link sent to your email.',
          resetFail: 'Could not send reset email.',
          googleOk: 'Signed in with Google!',
          googleFail: 'Google sign-in failed.',
          loginTitle: 'Sign In to LibRoom',
          registerTitle: 'Join LibRoom',
          forgotTitle: 'Reset Password',
          loginSubtitle: 'Welcome back! Sign in to join live literary salons.',
          registerSubtitle: 'Live book salons and reader discussions await you.',
          forgotSubtitle: 'Enter your email address to receive a password reset link.',
          closeAria: 'Close',
          tabLogin: 'Sign In',
          tabRegister: 'Sign Up',
          emailLabel: 'Email Address',
          passwordLabel: 'Password',
          forgotLink: 'Forgot password?',
          passwordMinPlaceholder: 'At least 8 characters',
          checking: 'Signing in...',
          loginSubmit: 'Sign In',
          fullNameLabel: 'Full Name',
          fullNamePlaceholder: 'e.g. Sara Ahmadi',
          usernameLabel: 'Preferred Username (Latin)',
          passwordStrongPlaceholder: 'At least 8 chars with a number',
          confirmPasswordLabel: 'Confirm Password',
          confirmPasswordPlaceholder: 'Repeat your password',
          creating: 'Creating account...',
          registerSubmit: 'Create Account & Join LibRoom',
          registeredEmailLabel: 'Registered Email Address',
          sendingReset: 'Sending reset link...',
          sendResetBtn: 'Send Reset Link',
          backToLogin: 'Back to Sign In',
          orQuick: 'or continue with',
          googleLabel: 'Continue with Google',
        }
      : locale === 'ar'
        ? {
            loginOk: 'تم تسجيل الدخول بنجاح!',
            loginFail: 'تعذر تسجيل الدخول.',
            registerOk: 'تم إنشاء حسابك بنجاح!',
            registerFail: 'تعذر إنشاء الحساب.',
            resetOk: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك.',
            resetFail: 'تعذر إرسال رابط الاستعادة.',
            googleOk: 'تم تسجيل الدخول عبر Google بنجاح!',
            googleFail: 'تعذر تسجيل الدخول عبر Google.',
            loginTitle: 'تسجيل الدخول إلى لايبروم',
            registerTitle: 'التسجيل في لايبروم',
            forgotTitle: 'استعادة كلمة المرور',
            loginSubtitle: 'أهلاً بعودتك! سجّل الدخول للانضمام إلى مجالس الكتب.',
            registerSubtitle: 'جلسات القراءة الصوتية المباشرة بانتظارك.',
            forgotSubtitle: 'أدخل بريدك الإلكتروني لاستلام رابط تغيير كلمة المرور.',
            closeAria: 'إغلاق',
            tabLogin: 'دخول',
            tabRegister: 'حساب جديد',
            emailLabel: 'البريد الإلكتروني',
            passwordLabel: 'كلمة المرور',
            forgotLink: 'نسيت كلمة المرور؟',
            passwordMinPlaceholder: '٨ أحرف على الأقل',
            checking: 'جارٍ التحقق...',
            loginSubmit: 'دخول إلى الحساب',
            fullNameLabel: 'الاسم الكامل',
            fullNamePlaceholder: 'مثال: سارة أحمدي',
            usernameLabel: 'اسم المستخدم (أحرف لاتينية)',
            passwordStrongPlaceholder: '٨ أحرف على الأقل مع رقم',
            confirmPasswordLabel: 'تأكيد كلمة المرور',
            confirmPasswordPlaceholder: 'أعد كتابة كلمة المرور',
            creating: 'جارٍ إنشاء الحساب...',
            registerSubmit: 'إنشاء حساب والانضمام للايبروم',
            registeredEmailLabel: 'البريد الإلكتروني المسجّل',
            sendingReset: 'جارٍ إرسال الرابط...',
            sendResetBtn: 'إرسال رابط الاستعادة',
            backToLogin: 'العودة إلى تسجيل الدخول',
            orQuick: 'أو الدخول السريع عبر',
            googleLabel: 'المتابعة عبر Google',
          }
        : {
            loginOk: 'با موفقیت وارد شدید!',
            loginFail: 'ورود با خطا مواجه شد.',
            registerOk: 'حساب کاربری شما با موفقیت ساخته شد!',
            registerFail: 'ثبت‌نام با خطا مواجه شد.',
            resetOk: 'لینک بازیابی رمز عبور به ایمیل شما ارسال شد.',
            resetFail: 'ارسال ایمیل بازیابی با خطا مواجه شد.',
            googleOk: 'ورود با حساب گوگل با موفقیت انجام شد!',
            googleFail: 'ورود با گوگل ناموفق بود.',
            loginTitle: 'ورود به لایبروم',
            registerTitle: 'ثبت‌نام در لایبروم',
            forgotTitle: 'بازیابی رمز عبور',
            loginSubtitle: 'خوش آمدید! برای پیوستن به گفت‌وگوها وارد شوید.',
            registerSubtitle: 'هم‌نشینی صوتی پیرامون کتاب‌ها منتظر شماست.',
            forgotSubtitle: 'ایمیل خود را جهت دریافت لینک تغییر رمز وارد نمایید.',
            closeAria: 'بستن',
            tabLogin: 'ورود',
            tabRegister: 'ثبت‌نام',
            emailLabel: 'آدرس ایمیل',
            passwordLabel: 'رمز عبور',
            forgotLink: 'فراموشی رمز عبور؟',
            passwordMinPlaceholder: 'حداقل ۸ کاراکتر',
            checking: 'در حال بررسی اطلاعات...',
            loginSubmit: 'ورود به حساب کاربری',
            fullNameLabel: 'نام و نام خانوادگی',
            fullNamePlaceholder: 'مثال: سارا احمدی',
            usernameLabel: 'نام کاربری دلخواه (لاتین)',
            passwordStrongPlaceholder: 'حداقل ۸ کاراکتر و همراه با عدد',
            confirmPasswordLabel: 'تکرار رمز عبور',
            confirmPasswordPlaceholder: 'تکرار همان رمز عبور',
            creating: 'در حال ایجاد حساب...',
            registerSubmit: 'ایجاد حساب و عضویت در لایبروم',
            registeredEmailLabel: 'آدرس ایمیل ثبت‌شده',
            sendingReset: 'در حال ارسال لینک بازیابی...',
            sendResetBtn: 'ارسال ایمیل بازیابی رمز',
            backToLogin: 'بازگشت به صفحه ورود',
            orQuick: 'یا ورود سریع با',
            googleLabel: 'حساب گوگل (Google)',
          };

  const [mode, setMode] = useState<'login' | 'register' | 'forgot_password'>(initialMode);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, initialMode]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const resetForm = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSwitchMode = (newMode: 'login' | 'register' | 'forgot_password') => {
    resetForm();
    setMode(newMode);
  };

  // Submit Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      await loginWithEmail({ email, password });
      setSuccessMsg(copy.loginOk);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 600);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.loginFail);
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Register
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      await registerWithEmail({
        email,
        password,
        confirmPassword,
        displayName,
        username,
      });
      setSuccessMsg(copy.registerOk);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 600);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.registerFail);
    } finally {
      setIsLoading(false);
    }
  };

  // Submit Forgot Password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      await resetPassword(email);
      setSuccessMsg(copy.resetOk);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.resetFail);
    } finally {
      setIsLoading(false);
    }
  };

  // Google OAuth Flow
  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsLoading(true);

    try {
      await loginWithGoogle();
      setSuccessMsg(copy.googleOk);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 600);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : copy.googleFail);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#141B24]/60 backdrop-blur-md"
      sheetClassName="w-full max-w-md bg-[#FAF8F5] dark:bg-[#1B2735] rounded-t-[32px] sm:rounded-[32px] px-6 pb-6 pt-0 shadow-2xl border border-[#E5DFD3] dark:border-[#2F435C] max-h-[92vh] overflow-y-auto"
      dir={direction}
      role="dialog"
      ariaModal={true}
    >
      <div className="space-y-5 pt-2">
        {/* Header Bar */}
        <div className="flex items-center justify-between pb-1 border-b border-[#E5DFD3] dark:border-[#2F435C]">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#26364A] dark:bg-[#C1A46B] text-[#D4BC84] dark:text-[#141B24] border border-[#C1A46B]/40 flex items-center justify-center font-black shadow-xs">
              <KeyRound className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#26364A] dark:text-[#F5F0E6]">
                {mode === 'login'
                  ? copy.loginTitle
                  : mode === 'register'
                  ? copy.registerTitle
                  : copy.forgotTitle}
              </h2>
              <p className="text-xs text-[#758496] dark:text-[#9EAAB8] font-medium">
                {mode === 'login'
                  ? copy.loginSubtitle
                  : mode === 'register'
                  ? copy.registerSubtitle
                  : copy.forgotSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#F2EEE5] dark:bg-[#141B24] text-[#758496] dark:text-[#9EAAB8] flex items-center justify-center hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition active:scale-95"
            aria-label={copy.closeAria}
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>
        </div>

        {/* Mode Selector Tabs (Login / Register) */}
        {mode !== 'forgot_password' && (
          <div className="grid grid-cols-2 p-1 bg-[#F2EEE5] dark:bg-[#141B24] rounded-2xl border border-[#E5DFD3] dark:border-[#2F435C]">
            <button
              type="button"
              onClick={() => handleSwitchMode('login')}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                mode === 'login'
                  ? 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F5F0E6] shadow-xs border border-[#C1A46B]/30'
                  : 'text-[#758496] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
              }`}
            >
              {copy.tabLogin}
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('register')}
              className={`py-2 text-xs font-bold rounded-xl transition-all ${
                mode === 'register'
                  ? 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F5F0E6] shadow-xs border border-[#C1A46B]/30'
                  : 'text-[#758496] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
              }`}
            >
              {copy.tabRegister}
            </button>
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

        {/* 1. LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.emailLabel}
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  className="w-full h-11 px-3 ps-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  required
                />
                <Mail className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                  {copy.passwordLabel}
                </label>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('forgot_password')}
                  className="text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline"
                >
                  {copy.forgotLink}
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={copy.passwordMinPlaceholder}
                  dir="ltr"
                  className="w-full h-11 px-3 ps-10 pe-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  required
                />
                <Lock className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute top-3 end-3 text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 rounded-2xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4BC84] dark:text-[#141B24]" />
                  <span>{copy.checking}</span>
                </>
              ) : (
                <span>{copy.loginSubmit}</span>
              )}
            </button>
          </form>
        )}

        {/* 2. REGISTER FORM */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.fullNameLabel}
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={copy.fullNamePlaceholder}
                  className="w-full h-11 px-3 ps-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  required
                />
                <UserIcon className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.usernameLabel}
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="sara_ahmadi"
                  dir="ltr"
                  className="w-full h-11 px-3 ps-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                />
                <span className="text-[#758496] font-bold text-xs absolute top-3 start-3">@</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.emailLabel}
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  className="w-full h-11 px-3 ps-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  required
                />
                <Mail className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.passwordLabel}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={copy.passwordStrongPlaceholder}
                  dir="ltr"
                  className="w-full h-11 px-3 ps-10 pe-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  required
                />
                <Lock className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute top-3 end-3 text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.confirmPasswordLabel}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={copy.confirmPasswordPlaceholder}
                  dir="ltr"
                  className="w-full h-11 px-3 ps-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  required
                />
                <Lock className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 rounded-2xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4BC84] dark:text-[#141B24]" />
                  <span>{copy.creating}</span>
                </>
              ) : (
                <span>{copy.registerSubmit}</span>
              )}
            </button>
          </form>
        )}

        {/* 3. FORGOT PASSWORD FORM */}
        {mode === 'forgot_password' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.registeredEmailLabel}
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  dir="ltr"
                  className="w-full h-11 px-3 ps-10 rounded-2xl bg-white dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-xs font-medium focus:outline-none focus:border-[#C1A46B] transition shadow-2xs"
                  required
                />
                <Mail className="w-4 h-4 text-[#758496] absolute top-3.5 start-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 rounded-2xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-black shadow-md flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4BC84] dark:text-[#141B24]" />
                  <span>{copy.sendingReset}</span>
                </>
              ) : (
                <span>{copy.sendResetBtn}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('login')}
              className="w-full text-center text-xs font-bold text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition flex items-center justify-center gap-1.5"
            >
              <BackArrow className="w-3.5 h-3.5" />
              <span>{copy.backToLogin}</span>
            </button>
          </form>
        )}

        {/* GOOGLE SIGN-IN DIVIDER (Login & Register Modes) */}
        {mode !== 'forgot_password' && (
          <div className="space-y-3 pt-2">
            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#E5DFD3] dark:border-[#2F435C] w-full" />
              <span className="bg-[#FAF8F5] dark:bg-[#1B2735] px-3 text-[11px] font-bold text-[#758496] dark:text-[#9EAAB8] shrink-0">
                {copy.orQuick}
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="w-full h-11 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold flex items-center justify-center gap-2.5 shadow-2xs transition active:scale-[0.98]"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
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
              <span>{copy.googleLabel}</span>
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
