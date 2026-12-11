/**
 * KetabGap - First-Launch Splash & 3-Screen + Sign-In Onboarding Experience
 * Displayed on Android first launch and mobile/phone-sized Web viewports.
 * Flow:
 * 1. Duolingo-style centered brand splash with expanding circle reveal
 * 2. Three modern flat-editorial illustrated slides in KetabGap's exact palette
 * 3. Final stage: Sign-In screen (Google & Phone OTP) with a clear Skip ('رد کردن')
 *    action allowing guests to enter the Home feed directly.
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BookOpen, ArrowLeft, ArrowRight } from 'lucide-react';
import { SignInFormCard } from '../auth/SignInFormCard';
import { useI18n } from '../../core/i18n/I18nContext';
import { BrandLogo } from '../ui/BrandLogo';
import onboardingClubImg from '../../assets/images/modern_onboarding_club_1795872240559.jpg';
import onboardingMicImg from '../../assets/images/modern_onboarding_mic_1795872242294.jpg';
import onboardingDiscoverImg from '../../assets/images/modern_onboarding_discover_1795872243362.jpg';
import abstractVoiceBookSigninImg from '../../assets/images/abstract_single_male_signin_1795875086537.jpg';

export interface IntroOnboardingProps {
  onCompleteAuth: () => void | Promise<void>;
  onSkipSignIn: () => void | Promise<void>;
}

interface OnboardingSlide {
  id: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
}

const SIGNIN_STAGE_INDEX = 3; // Index 3 = final Sign-In stage
const TOTAL_STAGES = 4;

export const IntroOnboarding: React.FC<IntroOnboardingProps> = ({
  onCompleteAuth,
  onSkipSignIn,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { locale, direction: textDir, isRtl, t, formatNumber } = useI18n();
  const [splashPhase, setSplashPhase] = useState<'logo' | 'expand' | 'done'>(() =>
    prefersReducedMotion ? 'done' : 'logo'
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const slides: OnboardingSlide[] = useMemo(
    () => [
      {
        id: 'book-discussions',
        title: t('onboarding.slides.s1Title'),
        description: t('onboarding.slides.s1Desc'),
        imageSrc: onboardingClubImg,
        imageAlt:
          locale === 'en'
            ? 'Modern editorial illustration of readers discussing a book together'
            : locale === 'ar'
              ? 'رسم توضيحي حديث لمجموعة قرّاء يتحاورون حول كتاب'
              : 'تصویرسازی مدرن از جمع کتاب‌خوان‌ها در حال گفت‌وگو درباره کتاب',
      },
      {
        id: 'audio-monetization',
        title: t('onboarding.slides.s2Title'),
        description: t('onboarding.slides.s2Desc'),
        imageSrc: onboardingMicImg,
        imageAlt:
          locale === 'en'
            ? 'Modern illustration of recording an audio book review with a microphone'
            : locale === 'ar'
              ? 'رسم توضيحي لتسجيل تحليل صوتي للكتاب عبر الميكروفون'
              : 'تصویرسازی مدرن از ضبط تحلیل صوتی کتاب با میکروفون',
      },
      {
        id: 'discover-books-topics',
        title: t('onboarding.slides.s3Title'),
        description: t('onboarding.slides.s3Desc'),
        imageSrc: onboardingDiscoverImg,
        imageAlt:
          locale === 'en'
            ? 'Modern illustration of exploring curated books and literary topics'
            : locale === 'ar'
              ? 'رسم توضيحي لاستكشاف الكتب والموضوعات الأدبية'
              : 'تصویرسازی مدرن از کاوش کتاب‌ها و موضوعات مطالعه',
      },
    ],
    [locale, t]
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      setSplashPhase('done');
      return;
    }
    const expandTimer = window.setTimeout(() => {
      setSplashPhase('expand');
    }, 750);
    const doneTimer = window.setTimeout(() => {
      setSplashPhase('done');
    }, 1350);
    return () => {
      window.clearTimeout(expandTimer);
      window.clearTimeout(doneTimer);
    };
  }, [prefersReducedMotion]);

  const isSignInStage = currentIndex === SIGNIN_STAGE_INDEX;
  const activeSlide = !isSignInStage ? slides[currentIndex] : null;
  const isFirst = currentIndex === 0;
  const isLastSlide = currentIndex === slides.length - 1;

  const goToIndex = (targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= TOTAL_STAGES || targetIndex === currentIndex) {
      return;
    }
    setDirection(targetIndex > currentIndex ? 1 : -1);
    setCurrentIndex(targetIndex);
  };

  const handleNext = () => {
    if (isSubmitting || isSignInStage) return;
    goToIndex(currentIndex + 1);
  };

  const handleSkipToSignIn = () => {
    if (isSubmitting || isSignInStage) return;
    goToIndex(SIGNIN_STAGE_INDEX);
  };

  const handleSkipSignIn = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSkipSignIn();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAuthComplete = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onCompleteAuth();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isSignInStage) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isSignInStage || touchStartX.current === null || touchStartY.current === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX.current;
    const dy = touch.clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy)) return;
    const swipingForward = isRtl ? dx > 0 : dx < 0;
    if (swipingForward && currentIndex < TOTAL_STAGES - 1) {
      goToIndex(currentIndex + 1);
    } else if (!swipingForward && !isFirst) {
      goToIndex(currentIndex - 1);
    }
  };

  const slideVariants = {
    enter: (dir: number) =>
      prefersReducedMotion
        ? { opacity: 0 }
        : {
            x: isRtl ? (dir > 0 ? -48 : 48) : dir > 0 ? 48 : -48,
            opacity: 0,
          },
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: number) =>
      prefersReducedMotion
        ? { opacity: 0 }
        : {
            x: isRtl ? (dir > 0 ? 48 : -48) : dir > 0 ? -48 : 48,
            opacity: 0,
          },
  };

  const signinHeaderAlt =
    locale === 'en'
      ? 'Abstract illustration of reading and recording book audio on a smartphone'
      : locale === 'ar'
        ? 'رسم تجريدي للقراءة وتسجيل الصوت حول الكتب بالهاتف'
        : 'تصویر انتزاعی از کتاب‌خوانی و ضبط صدای کتاب با گوشی';

  return (
    <div
      dir={textDir}
      lang={locale}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-50 flex flex-col bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] overflow-y-auto no-scrollbar select-none transition-colors duration-300"
    >
      {/* Duolingo-Style Centered Brand Splash with Full-Screen Expanding Circle Reveal */}
      {splashPhase !== 'done' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#26364A] overflow-hidden pointer-events-auto"
        >
          <motion.div
            initial={{ scale: 0, opacity: 1 }}
            animate={
              splashPhase === 'expand'
                ? { scale: 36, opacity: 1 }
                : { scale: 0, opacity: 1 }
            }
            transition={{
              duration: 0.58,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="w-16 h-16 rounded-full bg-[#F2EEE5] dark:bg-[#141B24] will-change-transform"
          />

          <motion.div
            initial={{ scale: 0.72, opacity: 0 }}
            animate={
              splashPhase === 'expand'
                ? { scale: 1.12, opacity: 0 }
                : { scale: 1, opacity: 1 }
            }
            transition={
              splashPhase === 'expand'
                ? { duration: 0.22, ease: 'easeOut' }
                : { type: 'spring', stiffness: 320, damping: 22 }
            }
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
          >
            <BrandLogo
              size="2xl"
              alt={t('app.name')}
              className="shadow-[0_20px_50px_rgba(0,0,0,0.35)]"
            />
          </motion.div>
        </div>
      )}

      {/* Main Content Canvas (Zero Top Navbar) */}
      <main className="flex-1 w-full max-w-xl mx-auto flex flex-col justify-between pb-6 sm:pb-8">
        <AnimatePresence mode="wait" custom={direction}>
          {!isSignInStage && activeSlide ? (
            <motion.div
              key={activeSlide.id}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: prefersReducedMotion ? 0.01 : 0.28,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="flex-1 flex flex-col justify-between"
            >
              <div>
                {/* Modern Illustrated Visual Container */}
                <div className="relative w-full h-[50vh] min-h-[280px] max-h-[480px] overflow-hidden bg-[#F2EEE5] dark:bg-[#1B2735]">
                  {!imgFailed[activeSlide.id] ? (
                    <img
                      src={activeSlide.imageSrc}
                      alt={activeSlide.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgFailed((prev) => ({ ...prev, [activeSlide.id]: true }))
                      }
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#FAF8F5] via-[#F2EEE5] to-[#E5DFD3] dark:from-[#1B2735] dark:to-[#141B24] p-8 text-center">
                      <BookOpen className="w-12 h-12 text-[#C1A46B]" />
                      <span className="text-sm font-bold text-[#4B627F] dark:text-[#9EAAB8]">
                        {activeSlide.title}
                      </span>
                    </div>
                  )}

                  {/* Smooth Downward Gradient Fade into Page Background */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 bg-gradient-to-t from-[#F2EEE5] via-[#F2EEE5]/80 to-transparent dark:from-[#141B24] dark:via-[#141B24]/80"
                  />
                </div>

                {/* Clean Typography Column */}
                <div className="relative z-10 -mt-5 px-7 sm:px-10 flex flex-col justify-center space-y-3 text-center">
                  <h1
                    className="text-[24px] sm:text-3xl font-black leading-[1.35] text-[#26364A] dark:text-[#F5F0E6]"
                    style={{ textWrap: 'balance' }}
                  >
                    {activeSlide.title}
                  </h1>

                  <p className="text-sm sm:text-base leading-[1.85] text-[#4B627F] dark:text-[#9EAAB8] max-w-md mx-auto">
                    {activeSlide.description}
                  </p>
                </div>
              </div>

              {/* Streamlined Modern Bottom Dock */}
              <footer className="relative z-20 w-full px-6 sm:px-10 pt-5 space-y-5">
                {/* Interactive Progress Dots */}
                <div
                  role="tablist"
                  aria-label={t('onboarding.progressAria')}
                  className="flex items-center justify-center gap-2"
                >
                  {Array.from({ length: TOTAL_STAGES }).map((_, idx) => {
                    const isActive = idx === currentIndex;
                    return (
                      <button
                        key={`stage-dot-${idx}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={t('onboarding.stepAria', { step: formatNumber(idx + 1) })}
                        onClick={() => goToIndex(idx)}
                        className="py-2 px-0.5 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C1A46B] rounded-full"
                      >
                        <span
                          className={`block h-1.5 rounded-full transition-all duration-300 ${
                            isActive
                              ? 'w-7 bg-[#26364A] dark:bg-[#D4BC84]'
                              : 'w-1.5 bg-[#26364A]/20 dark:bg-[#F5F0E6]/25 hover:bg-[#C1A46B]/70'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Single Unified Primary Action + Quiet Skip to Sign-In */}
                <div className="flex flex-col items-center gap-2 max-w-sm mx-auto">
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={isSubmitting}
                    className="w-full min-h-[52px] px-7 rounded-[20px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm sm:text-[15px] font-black shadow-[0_12px_30px_-8px_rgba(38,54,74,0.38)] dark:shadow-[0_12px_30px_-8px_rgba(193,164,107,0.34)] inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <span>{isLastSlide ? t('onboarding.start') : t('onboarding.next')}</span>
                    {!isLastSlide &&
                      (isRtl ? (
                        <ArrowLeft className="w-4 h-4 stroke-[2.3]" />
                      ) : (
                        <ArrowRight className="w-4 h-4 stroke-[2.3]" />
                      ))}
                  </button>

                  <div className="min-h-[40px] flex items-center justify-center">
                    <button
                      type="button"
                      onClick={handleSkipToSignIn}
                      disabled={isSubmitting}
                      className="px-4 py-2 text-xs font-bold text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition cursor-pointer disabled:opacity-50"
                    >
                      {t('onboarding.skip')}
                    </button>
                  </div>
                </div>
              </footer>
            </motion.div>
          ) : (
            /* Final Stage: Sign-In Screen (Google + Phone OTP + Skip to Home as Guest) */
            <motion.div
              key="signin-final-stage"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: prefersReducedMotion ? 0.01 : 0.28,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="flex-1 flex flex-col justify-between"
            >
              <div>
                {/* Top Literary Visual with Smooth Downward Gradient Fade */}
                <div className="relative w-full h-48 sm:h-56 overflow-hidden bg-[#FAF8F5] dark:bg-[#1B2735]">
                  {!imgFailed['signin-header'] ? (
                    <img
                      src={abstractVoiceBookSigninImg}
                      alt={signinHeaderAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgFailed((prev) => ({ ...prev, 'signin-header': true }))
                      }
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

                {/* Sign-In Card with Clear Skip Action */}
                <div className="relative z-10 -mt-10 px-4 sm:px-6 max-w-md mx-auto">
                  <SignInFormCard
                    compact
                    guestActionLabel={t('onboarding.skip')}
                    onGuestAction={handleSkipSignIn}
                    onAuthSuccess={handleAuthComplete}
                  />
                </div>
              </div>

              {/* Subtle Final Stage Indicator Dots */}
              <div
                role="tablist"
                aria-label={t('onboarding.progressAria')}
                className="flex items-center justify-center gap-2 pt-4 pb-1"
              >
                {Array.from({ length: TOTAL_STAGES }).map((_, idx) => {
                  const isActive = idx === currentIndex;
                  return (
                    <button
                      key={`final-stage-dot-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={t('onboarding.stepAria', { step: formatNumber(idx + 1) })}
                      onClick={() => goToIndex(idx)}
                      className="py-2 px-0.5 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C1A46B] rounded-full"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition-all duration-300 ${
                          isActive
                            ? 'w-7 bg-[#26364A] dark:bg-[#D4BC84]'
                            : 'w-1.5 bg-[#26364A]/20 dark:bg-[#F5F0E6]/25 hover:bg-[#C1A46B]/70'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};
