/**
 * KetabGap - Creative Pre-Splash Language Selection Gate
 * Displayed before the existing splash screens when no language has been saved yet.
 * Features the KetabGap brand emblem and three literary language options (FA, EN, AR),
 * previewing each language's typography and direction live before entering the splash flow.
 */

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, ArrowRight, ArrowLeft, Globe } from 'lucide-react';
import { SupportedLocale, useI18n } from '../../core/i18n/I18nContext';
import { BrandLogo } from '../ui/BrandLogo';

interface LanguageOption {
  code: SupportedLocale;
  nativeTitle: string;
  directionBadge: string;
  sampleLine: string;
  ctaLabel: string;
  dir: 'rtl' | 'ltr';
  titleFontStyle: React.CSSProperties;
  bodyFontStyle: React.CSSProperties;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'fa',
    nativeTitle: 'فارسی',
    directionBadge: 'RTL · فارسی',
    sampleLine: 'هم‌نشینی زنده کتاب، نقد ادبی و تریبون صوتی',
    ctaLabel: 'ورود با زبان فارسی',
    dir: 'rtl',
    titleFontStyle: { fontFamily: "'Digi Hamishe', system-ui, sans-serif" },
    bodyFontStyle: { fontFamily: "'Digi Hamishe', system-ui, sans-serif" },
  },
  {
    code: 'en',
    nativeTitle: 'English',
    directionBadge: 'LTR · English',
    sampleLine: 'Live book salons, literary dialogue & audio critiques',
    ctaLabel: 'Continue in English',
    dir: 'ltr',
    titleFontStyle: { fontFamily: "'Fraunces', Georgia, serif" },
    bodyFontStyle: { fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" },
  },
  {
    code: 'ar',
    nativeTitle: 'العربية',
    directionBadge: 'RTL · العربية',
    sampleLine: 'مجالس الكتاب الصوتية والحوار الأدبي الحي',
    ctaLabel: 'المتابعة بالعربية',
    dir: 'rtl',
    titleFontStyle: { fontFamily: "'Amiri', 'IBM Plex Sans Arabic', serif" },
    bodyFontStyle: { fontFamily: "'IBM Plex Sans Arabic', system-ui, sans-serif" },
  },
];

export interface LanguageSelectionGateProps {
  onComplete: (locale: SupportedLocale) => void | Promise<void>;
}

export const LanguageSelectionGate: React.FC<LanguageSelectionGateProps> = ({
  onComplete,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { locale, selectLocale, t } = useI18n();
  const [selected, setSelected] = useState<SupportedLocale>(locale || 'fa');
  const [isSaving, setIsSaving] = useState(false);

  const activeOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === selected) || LANGUAGE_OPTIONS[0];

  const handlePreviewSelect = (code: SupportedLocale) => {
    setSelected(code);
    // Live-preview document language & direction while choosing
    if (typeof document !== 'undefined') {
      document.documentElement.lang = code;
      document.documentElement.dir = code === 'en' ? 'ltr' : 'rtl';
    }
  };

  const handleConfirm = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await selectLocale(selected);
      await onComplete(selected);
    } finally {
      setIsSaving(false);
    }
  };

  const activeDir = activeOption.dir;
  const activeHeadline =
    selected === 'en'
      ? 'Choose your reading language'
      : selected === 'ar'
        ? 'اختر لغة القراءة والحوار'
        : 'زبان گفت‌وگو و مطالعه را انتخاب کنید';
  const activeSubtitle =
    selected === 'en'
      ? 'LibRoom adapts typography, layout direction, and literary shelves to your language.'
      : selected === 'ar'
        ? 'يتكيّف لايبروم مع لغتك من حيث الاتجاه والخطوط الأدبية وتجربة القراءة.'
        : 'لایبروم چیدمان، قلم ادبی و فضای گفتگو را متناسب با زبان انتخابی شما آماده می‌کند.';
  const activeNote =
    selected === 'en'
      ? 'Saved across visits · Change anytime in Profile'
      : selected === 'ar'
        ? 'يُحفظ عبر الزيارات · يمكنك تغييره من الملف الشخصي'
        : 'انتخاب شما ذخیره می‌شود · قابل تغییر در پروفایل';

  return (
    <div
      dir={activeDir}
      lang={selected}
      className="fixed inset-0 z-[60] flex flex-col bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] overflow-y-auto no-scrollbar select-none transition-colors duration-300"
    >
      {/* Subtle Matte Gold Literary Atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_85%_42%_at_50%_0%,rgba(193,164,107,0.22)_0%,rgba(242,238,229,0.25)_55%,transparent_88%)] dark:bg-[radial-gradient(ellipse_80%_42%_at_50%_0%,rgba(193,164,107,0.12)_0%,transparent_80%)]"
      />

      <main className="relative z-10 flex-1 w-full max-w-lg mx-auto px-5 sm:px-7 py-8 sm:py-12 flex flex-col justify-between gap-6">
        {/* Top Brand Emblem & Literary Intro */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="text-center space-y-4 pt-2"
        >
          <div className="inline-flex flex-col items-center gap-3">
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-2 rounded-[30px] bg-[#C1A46B]/20 blur-md"
              />
              <BrandLogo
                size="2xl"
                alt="LibRoom · لایبروم"
                className="relative !w-20 !h-20 !rounded-[24px] shadow-[0_18px_40px_-10px_rgba(38,54,74,0.45)]"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84]">
              <Globe className="w-3.5 h-3.5" />
              <span>LibRoom · لایبروم</span>
            </div>
          </div>

          <div className="space-y-2">
            <h1
              className="text-2xl sm:text-[28px] font-black leading-snug text-[#26364A] dark:text-[#F5F0E6]"
              style={{
                ...activeOption.titleFontStyle,
                textWrap: 'balance',
              }}
            >
              {activeHeadline}
            </h1>
            <p
              className="text-xs sm:text-sm leading-relaxed text-[#4B627F] dark:text-[#9EAAB8] max-w-md mx-auto"
              style={activeOption.bodyFontStyle}
            >
              {activeSubtitle}
            </p>
          </div>
        </motion.div>

        {/* Three Tactile Language Cards */}
        <div
          role="radiogroup"
          aria-label={t('languageGate.switcherLabel')}
          className="space-y-3"
        >
          {LANGUAGE_OPTIONS.map((option, index) => {
            const isSelected = selected === option.code;
            return (
              <motion.button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                dir={option.dir}
                onClick={() => handlePreviewSelect(option.code)}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: prefersReducedMotion ? 0 : 0.06 * index,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`w-full rounded-[24px] p-4 sm:p-5 border text-start transition-all duration-200 cursor-pointer flex items-center justify-between gap-4 active:scale-[0.99] ${
                  isSelected
                    ? 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B] shadow-[0_16px_36px_-12px_rgba(38,54,74,0.22)] ring-2 ring-[#C1A46B]/30'
                    : 'bg-[#FAF8F5]/75 dark:bg-[#1B2735]/70 border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/60 hover:bg-[#FAF8F5] dark:hover:bg-[#1B2735]'
                }`}
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className="text-lg sm:text-xl font-black text-[#26364A] dark:text-[#F5F0E6]"
                      style={option.titleFontStyle}
                    >
                      {option.nativeTitle}
                    </span>
                    <span
                      className="text-[11px] font-semibold text-[#87672B] dark:text-[#D4BC84]"
                      style={option.bodyFontStyle}
                    >
                      · {option.directionBadge}
                    </span>
                  </div>
                  <p
                    className="text-xs text-[#4B627F] dark:text-[#9EAAB8] truncate"
                    style={option.bodyFontStyle}
                  >
                    {option.sampleLine}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-[#26364A] dark:bg-[#C1A46B] border-[#26364A] dark:border-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                      : 'border-[#D8D0C0] dark:border-[#2F435C] bg-transparent'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Confirm CTA + Persistence Note */}
        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSaving}
            style={activeOption.bodyFontStyle}
            className="w-full min-h-[54px] px-6 rounded-[20px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-sm sm:text-[15px] font-black shadow-[0_14px_32px_-8px_rgba(38,54,74,0.4)] dark:shadow-[0_14px_32px_-8px_rgba(193,164,107,0.35)] inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:opacity-60"
          >
            <span>{activeOption.ctaLabel}</span>
            {activeDir === 'ltr' ? (
              <ArrowRight className="w-4 h-4 stroke-[2.3]" />
            ) : (
              <ArrowLeft className="w-4 h-4 stroke-[2.3]" />
            )}
          </button>

          <p
            className="text-[11px] text-center text-[#758496] dark:text-[#9EAAB8]"
            style={activeOption.bodyFontStyle}
          >
            {activeNote}
          </p>
        </div>
      </main>
    </div>
  );
};
