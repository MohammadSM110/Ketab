/**
 * KetabGap - Dedicated Sign-In Route Page
 * Supports Google Sign-In and Phone Number OTP Sign-In (backed by a pluggable,
 * admin-configurable SMS provider architecture), plus guest continuation to Home.
 * Preserves returnTo redirects back to Monetization or Live Book Rooms after Sign-In.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useAuth } from '../core/auth/AuthContext';
import { useWebRoute } from '../utils/webRoute';
import { SignInFormCard } from '../components/auth/SignInFormCard';
import abstractVoiceBookSigninImg from '../assets/images/abstract_single_male_signin_1795875086537.jpg';
import { useI18n } from '../core/i18n/I18nContext';

const resolveSafeReturnTo = (raw: string | null): string | null => {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }
  if (
    trimmed.startsWith('/login') ||
    trimmed.startsWith('/auth') ||
    trimmed.startsWith('/register') ||
    trimmed.startsWith('/web/login') ||
    trimmed.startsWith('/web/auth') ||
    trimmed.startsWith('/web/register')
  ) {
    return null;
  }
  return trimmed;
};

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction } = useI18n();

  const copy =
    locale === 'en'
      ? {
          noticeMonetization: 'Please sign in first to access Creator Studio and monetization tools.',
          noticeRoom: 'Please sign in first to join the live book salon.',
          noticeGeneric: 'Please sign in to continue to the requested page.',
          imgAlt: 'Illustration of reading and recording book commentary on a phone',
          badge: 'Online Literary Salon',
          headline: 'Join listeners and book hosts on LibRoom',
          desc: 'Sign in to join live audio discussions, follow favorite books and topics, and earn from original literary commentary.',
          p1: 'Live Audio Rooms',
          p2: 'Commentary & Earnings',
          p3: 'Personal Shelf',
          guestLabel: 'Continue as guest and browse home',
        }
      : locale === 'ar'
        ? {
            noticeMonetization: 'للوصول إلى استوديو المبدعين والأرباح، يُرجى تسجيل الدخول أولاً.',
            noticeRoom: 'للانضمام إلى جلسة الكتاب الصوتية، يُرجى تسجيل الدخول أولاً.',
            noticeGeneric: 'يُرجى تسجيل الدخول للمتابعة إلى الصفحة المطلوبة.',
            imgAlt: 'رسم تعبيري للقراءة وتسجيل التعليقات الصوتية عبر الهاتف',
            badge: 'مجلس القرّاء المباشر',
            headline: 'انضم إلى مستمعي ومضيفي لايبروم',
            desc: 'سجّل الدخول للمشاركة في جلسات الكتب الصوتية المباشرة، ومتابعة المواضيع المفضلة، والربح من تحليلاتك الصوتية.',
            p1: 'غرف صوتية مباشرة',
            p2: 'تحليل وعوائد',
            p3: 'مكتبتك الشخصية',
            guestLabel: 'المتابعة كضيف وتصفح الرئيسية',
          }
        : {
            noticeMonetization: 'برای دسترسی به بخش درآمدزایی، لطفاً ابتدا وارد حساب کاربری خود شوید.',
            noticeRoom: 'برای پیوستن به روم و گفت‌وگوی کتاب، لطفاً ابتدا وارد حساب کاربری خود شوید.',
            noticeGeneric: 'برای ادامه به صفحه درخواستی، لطفاً وارد حساب خود شوید.',
            imgAlt: 'تصویر انتزاعی از کتاب‌خوانی و ضبط صدای کتاب با گوشی',
            badge: 'محفل آنلاین کتاب‌خوان‌ها',
            headline: 'به جمع شنوندگان و میزبانان لایبروم بپیوندید',
            desc: 'با ورود به حساب خود می‌توانید در روم‌های صوتی زنده شرکت کنید، کتاب‌های محبوب را دنبال کنید و از تحلیل‌های صوتی درآمد کسب کنید.',
            p1: 'اتاق‌های صوتی زنده',
            p2: 'تحلیل و درآمدزایی',
            p3: 'کتابخانه شخصی',
            guestLabel: 'ادامه به عنوان مهمان و مشاهده صفحه اصلی',
          };

  const returnTo = useMemo(() => resolveSafeReturnTo(searchParams.get('returnTo')), [searchParams]);

  const redirectNotice = useMemo(() => {
    if (!returnTo) return null;
    if (returnTo.includes('/monetization')) {
      return copy.noticeMonetization;
    }
    if (returnTo.includes('/room')) {
      return copy.noticeRoom;
    }
    return copy.noticeGeneric;
  }, [returnTo, copy.noticeMonetization, copy.noticeRoom, copy.noticeGeneric]);

  const [headerImgFailed, setHeaderImgFailed] = useState(false);

  // Redirect automatically when authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(returnTo || webPath('/'), { replace: true });
    }
  }, [isAuthenticated, user, navigate, returnTo, webPath]);

  const handleAuthSuccess = () => {
    setTimeout(() => {
      navigate(returnTo || webPath('/'), { replace: true });
    }, 300);
  };

  const handleContinueAsGuest = () => {
    navigate(webPath('/'), { replace: true });
  };

  return (
    <div
      dir={direction}
      className="min-h-screen bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] select-none transition-colors duration-300"
    >
      {/* Mobile / Portrait Header Visual fading smoothly into background */}
      {!isWebMode && (
        <div className="relative w-full h-56 sm:h-64 overflow-hidden bg-[#FAF8F5] dark:bg-[#1B2735]">
          {!headerImgFailed ? (
            <img
              src={abstractVoiceBookSigninImg}
              alt={copy.imgAlt}
              referrerPolicy="no-referrer"
              onError={() => setHeaderImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FAF8F5] to-[#E5DFD3] dark:from-[#1B2735] dark:to-[#141B24]">
              <BookOpen className="w-12 h-12 text-[#C1A46B]" />
            </div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#F2EEE5] via-[#F2EEE5]/80 to-transparent dark:from-[#141B24] dark:via-[#141B24]/80"
          />
        </div>
      )}

      {/* Main Content Container */}
      <div
        className={`mx-auto ${
          isWebMode
            ? 'max-w-5xl px-4 sm:px-6 lg:px-8 pt-6 lg:pt-12 pb-24 lg:pb-14'
            : 'max-w-md px-4 sm:px-5 -mt-8 relative z-10 pb-28'
        }`}
      >
        <div
          className={
            isWebMode
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'
              : 'space-y-5'
          }
        >
          {/* Desktop Web Editorial Visual Column with Smooth Gradient Fade */}
          {isWebMode && (
            <div className="lg:col-span-6 rounded-[32px] overflow-hidden border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5] dark:bg-[#1B2735] shadow-[0_14px_40px_-10px_rgba(38,54,74,0.12)] flex flex-col">
              <div className="relative h-64 sm:h-72 lg:h-80 w-full overflow-hidden">
                {!headerImgFailed ? (
                  <img
                    src={abstractVoiceBookSigninImg}
                    alt={copy.imgAlt}
                    referrerPolicy="no-referrer"
                    onError={() => setHeaderImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#F2EEE5] dark:bg-[#141B24]">
                    <BookOpen className="w-14 h-14 text-[#C1A46B]" />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#FAF8F5] via-[#FAF8F5]/75 to-transparent dark:from-[#1B2735] dark:via-[#1B2735]/75"
                />
              </div>

              <div className="p-6 sm:p-8 pt-2 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#87672B] dark:text-[#D4BC84]">
                    <BookOpen className="w-4 h-4" />
                    <span>{copy.badge}</span>
                  </div>
                  <h2
                    className="text-2xl font-black leading-snug text-[#26364A] dark:text-[#F5F0E6]"
                    style={{ textWrap: 'balance' }}
                  >
                    {copy.headline}
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#4B627F] dark:text-[#9EAAB8]">
                    {copy.desc}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E5DFD3] dark:border-[#2F435C] flex items-center gap-4 text-xs font-bold text-[#4B627F] dark:text-[#9EAAB8]">
                  <span>{copy.p1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{copy.p2}</span>
                  <span aria-hidden="true">·</span>
                  <span>{copy.p3}</span>
                </div>
              </div>
            </div>
          )}

          {/* Sign-In Form Card */}
          <SignInFormCard
            redirectNotice={redirectNotice}
            guestActionLabel={copy.guestLabel}
            onGuestAction={handleContinueAsGuest}
            onAuthSuccess={handleAuthSuccess}
            className={isWebMode ? 'lg:col-span-6' : ''}
          />
        </div>
      </div>
    </div>
  );
};
