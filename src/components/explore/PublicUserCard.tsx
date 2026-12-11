/**
 * KetabGap - Compact Public User Card for Explore People Discovery & Search
 * Displays strictly real public identity and activity counts without social clutter or follow buttons.
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DEFAULT_AVATAR, handleAvatarImgError } from '../../types';
import { resolvePredefinedAvatar } from '../../core/config/avatars';
import { PublicUserSummary } from '../../types/user';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeHostName } from '../../core/i18n/localizedCatalog';

interface PublicUserCardProps {
  user: PublicUserSummary;
  onClick: (user: PublicUserSummary) => void;
}

export const PublicUserCard: React.FC<PublicUserCardProps> = ({ user, onClick }) => {
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const displayName = localizeHostName(user.id, user.displayName, locale);
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  const copy = {
    fa: {
      hosted: 'روم برگزارشده',
      audio: 'فایل صوتی',
      minutes: 'دقیقه میزبانی',
    },
    en: {
      hosted: 'hosted salons',
      audio: 'audio notes',
      minutes: 'min hosted',
    },
    ar: {
      hosted: 'مجلس مُستضاف',
      audio: 'ملف صوتي',
      minutes: 'دقيقة استضافة',
    },
  }[locale];

  return (
    <button
      type="button"
      onClick={() => onClick(user)}
      className="w-full text-start p-3.5 sm:p-4 rounded-[24px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5] dark:bg-[#1B2735] hover:border-[#C1A46B] shadow-2xs hover:shadow-md transition-all flex items-center gap-3.5 group active:scale-[0.99] cursor-pointer"
      dir={direction}
    >
      <img
        src={resolvePredefinedAvatar(user.photoURL, user.id) || DEFAULT_AVATAR}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={handleAvatarImgError}
        className="w-12 h-12 rounded-full object-cover border-2 border-[#E5DFD3] dark:border-[#2F435C] group-hover:border-[#C1A46B] transition shrink-0"
      />

      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <h4 className="text-xs sm:text-sm font-black truncate text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84] transition-colors">
            {displayName}
          </h4>
          <span className="text-[11px] font-mono text-[#758496] dark:text-[#9EAAB8] truncate" dir="ltr">
            @{user.username}
          </span>
        </div>

        {user.bio && (
          <p className="text-[11px] truncate text-[#4B627F] dark:text-[#9FAFC2]">
            {user.bio}
          </p>
        )}

        <p className="text-[10px] sm:text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84] tabular-nums">
          {formatNumber(user.completedGatheringsCount)} {copy.hosted} ·{' '}
          {formatNumber(user.publishedRecordingsCount)} {copy.audio}
          {user.totalHostingMinutes > 0
            ? ` · ${formatNumber(user.totalHostingMinutes)} ${copy.minutes}`
            : ''}
        </p>
      </div>

      <Chevron className="w-4 h-4 text-[#758496] dark:text-[#9FAFC2] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84] transition shrink-0" />
    </button>
  );
};
