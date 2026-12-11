/**
 * KetabGap - Reusable Language Switcher
 * - 'compact': Single-row segmented switcher for LandingTopBar & compact headers
 * - 'card': Editorial radio card list for ProfilePage matching Appearance Selector
 */

import React from 'react';
import { Check, Globe } from 'lucide-react';
import { SupportedLocale, useI18n } from '../../core/i18n/I18nContext';

interface SwitcherItem {
  code: SupportedLocale;
  shortLabel: string;
  nativeLabel: string;
  subtitle: string;
}

const ITEMS: SwitcherItem[] = [
  {
    code: 'fa',
    shortLabel: 'فا',
    nativeLabel: 'فارسی',
    subtitle: 'Persian · راست‌به‌چپ (RTL)',
  },
  {
    code: 'en',
    shortLabel: 'EN',
    nativeLabel: 'English',
    subtitle: 'English · Left-to-Right (LTR)',
  },
  {
    code: 'ar',
    shortLabel: 'عر',
    nativeLabel: 'العربية',
    subtitle: 'Arabic · من اليمين إلى اليسار (RTL)',
  },
];

export interface LanguageSwitcherProps {
  variant?: 'compact' | 'card';
  onChanged?: (locale: SupportedLocale) => void;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'compact',
  onChanged,
}) => {
  const { locale, setLocale, t } = useI18n();

  const handleSelect = async (next: SupportedLocale) => {
    if (next === locale) return;
    await setLocale(next);
    onChanged?.(next);
  };

  if (variant === 'compact') {
    return (
      <div
        role="group"
        aria-label={t('languageGate.switcherLabel')}
        className="inline-flex items-center p-0.5 rounded-full bg-[#FFFFFF] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] shrink-0"
      >
        <span className="ps-2 pe-1 text-[#758496] dark:text-[#9EAAB8] hidden sm:inline-flex items-center">
          <Globe className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        {ITEMS.map((item) => {
          const isActive = locale === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => handleSelect(item.code)}
              aria-pressed={isActive}
              title={item.nativeLabel}
              className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                  : 'text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
              }`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden border border-[#E5DFD3] dark:border-[#2F435C] divide-y divide-[#E5DFD3]/75 dark:divide-[#2F435C]/75 bg-[#FAF8F5] dark:bg-[#1B2735]">
      {ITEMS.map((item) => {
        const isSelected = locale === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => handleSelect(item.code)}
            className={`w-full text-start px-4 py-3.5 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
              isSelected
                ? 'bg-[#FAF6EE] dark:bg-[#223042]'
                : 'bg-[#FAF8F5] dark:bg-[#1B2735] hover:bg-[#F2EEE5]/70 dark:hover:bg-[#141B24]/50'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-black shrink-0 ${
                  isSelected
                    ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] border-[#26364A] dark:border-[#C1A46B]'
                    : 'bg-[#F2EEE5] dark:bg-[#141B24] text-[#4B627F] dark:text-[#9EAAB8] border-[#E5DFD3] dark:border-[#2F435C]'
                }`}
              >
                {item.shortLabel}
              </span>
              <div className="min-w-0">
                <span className="text-xs sm:text-[13px] font-bold block text-[#26364A] dark:text-[#F5F0E6]">
                  {item.nativeLabel}
                </span>
                <span className="text-[11px] text-[#758496] dark:text-[#8E9CAD] block truncate">
                  {item.subtitle}
                </span>
              </div>
            </div>

            <span
              aria-hidden="true"
              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                isSelected
                  ? 'border-[#C1A46B] bg-[#C1A46B] text-[#141B24]'
                  : 'border-[#D8D0C0] dark:border-[#2F435C] bg-transparent'
              }`}
            >
              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
            </span>
          </button>
        );
      })}
    </div>
  );
};
