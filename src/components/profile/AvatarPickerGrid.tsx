/**
 * KetabGap - Predefined 16-Avatar Selection Grid
 * Renders all 16 circular 512x512 PNG illustrations in a clean 4x4 grid.
 * Users can only choose from these 16 predefined avatars (no uploads or external libraries).
 */

import React, { useEffect } from 'react';
import { Check } from 'lucide-react';
import {
  PREDEFINED_AVATARS,
  prefetchPredefinedAvatars,
  resolvePredefinedAvatar,
} from '../../core/config/avatars';
import { handleAvatarImgError } from '../../types';
import { useI18n } from '../../core/i18n/I18nContext';

export interface AvatarPickerGridProps {
  selectedUrl: string | null | undefined;
  onSelect: (avatarUrl: string) => void;
  title?: string;
  subtitle?: string;
  seedId?: string | null;
}

export const AvatarPickerGrid: React.FC<AvatarPickerGridProps> = ({
  selectedUrl,
  onSelect,
  title,
  subtitle,
  seedId,
}) => {
  const { locale, direction, formatNumber } = useI18n();

  useEffect(() => {
    prefetchPredefinedAvatars();
  }, []);

  const resolvedTitle =
    title ??
    (locale === 'en'
      ? 'Choose Profile Avatar'
      : locale === 'ar'
        ? 'اختر صورة الملف الشخصي'
        : 'انتخاب تصویر پروفایل');
  const resolvedSubtitle =
    subtitle ??
    (locale === 'en'
      ? 'Select one of 16 illustrated LibRoom avatars'
      : locale === 'ar'
        ? 'اختر إحدى الصور الست عشرة المخصصة للايبروم'
        : 'یکی از ۱۶ تصویر اختصاصی لایبروم را انتخاب کنید');

  const activeUrl = resolvePredefinedAvatar(selectedUrl, seedId);
  const activePreset =
    PREDEFINED_AVATARS.find((item) => item.url === activeUrl) || PREDEFINED_AVATARS[0];

  return (
    <div className="space-y-3" dir={direction}>
      {/* Selected Avatar Preview */}
      <div className="flex flex-col items-center gap-2">
        <div className="relative">
          <picture>
            <source srcSet={activePreset.webpUrl} type="image/webp" />
            <img
              src={activePreset.url}
              alt={activePreset.label}
              width={80}
              height={80}
              decoding="async"
              className="w-20 h-20 rounded-full object-contain shadow-md ring-3 ring-[#C1A46B] ring-offset-2 ring-offset-[#FAF8F5] dark:ring-offset-[#1B2735] bg-[#E5DFD3]/45 dark:bg-[#223042]/60"
              onError={handleAvatarImgError}
            />
          </picture>
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -start-0.5 w-6 h-6 rounded-full bg-[#C1A46B] text-[#141B24] flex items-center justify-center shadow-sm border-2 border-[#FAF8F5] dark:border-[#1B2735]"
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </div>
        <div className="text-center">
          <p className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
            {resolvedTitle}
          </p>
          <p className="text-[11px] text-[#758496] dark:text-[#9EAAB8] mt-0.5">
            {resolvedSubtitle}
          </p>
        </div>
      </div>

      {/* 4x4 Selection Grid of All 16 Avatars */}
      <div
        role="radiogroup"
        aria-label={resolvedTitle}
        className="grid grid-cols-4 gap-2.5 sm:gap-3 p-3 rounded-2xl bg-[#F2EEE5]/80 dark:bg-[#141B24]/80 border border-[#E5DFD3] dark:border-[#2F435C]"
      >
        {PREDEFINED_AVATARS.map((preset, index) => {
          const isSelected = activeUrl === preset.url;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${preset.label} (${formatNumber(index + 1)})`}
              title={preset.label}
              onClick={() => onSelect(preset.url)}
              className={`group relative aspect-square w-full max-w-[72px] mx-auto rounded-full flex items-center justify-center transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C1A46B] active:scale-95 bg-[#E5DFD3]/45 dark:bg-[#223042]/60 ${
                isSelected
                  ? 'ring-3 ring-[#C1A46B] ring-offset-2 ring-offset-[#F2EEE5] dark:ring-offset-[#141B24] scale-[1.04] shadow-md'
                  : 'opacity-85 hover:opacity-100 hover:scale-[1.04]'
              }`}
            >
              <picture className="w-full h-full">
                <source srcSet={preset.webpUrl} type="image/webp" />
                <img
                  src={preset.url}
                  alt={preset.label}
                  width={72}
                  height={72}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full rounded-full object-contain select-none pointer-events-none"
                  onError={handleAvatarImgError}
                />
              </picture>
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -start-0.5 w-5 h-5 rounded-full bg-[#C1A46B] text-[#141B24] flex items-center justify-center shadow-xs border border-[#FAF8F5] dark:border-[#141B24]"
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
