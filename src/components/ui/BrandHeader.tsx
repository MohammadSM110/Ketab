import React from 'react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../../hooks/useNotifications';
import { useI18n } from '../../core/i18n/I18nContext';
import { BrandLogo } from './BrandLogo';

export interface BrandHeaderProps {
  hideTitle?: boolean;
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({
  hideTitle = false,
}) => {
  const { unreadCount } = useNotifications();
  const { direction, t, formatNumber } = useI18n();

  return (
    <header
      dir={direction}
      className="w-full flex items-center justify-between pt-3 pb-2 px-1"
    >
      {/* Brand Logo & Title (Start Side: Right in RTL, Left in LTR) */}
      <Link
        to="/"
        className="flex items-center gap-2.5 group focus:outline-none"
        aria-label={t('nav.homeAria')}
      >
        <BrandLogo
          size="sm"
          alt={t('app.name')}
          className="shadow-sm shadow-[#26364A]/20 transition-transform group-active:scale-95"
        />
        {!hideTitle && (
          <h1 className="text-lg sm:text-xl font-black text-[#26364A] dark:text-[#F5F0E6] tracking-tight whitespace-nowrap">
            {t('app.name')}
          </h1>
        )}
      </Link>

      {/* Notification Bell with Dynamic Unread Badge (End Side) */}
      <div className="flex items-center gap-2">
        <Link
          to="/notifications"
          className="relative w-11 h-11 rounded-full bg-[#FAF8F5] dark:bg-[#1B2735] shadow-2xs border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#D4BC84] hover:border-[#C1A46B]/70 hover:shadow-md transition active:scale-95"
          aria-label={t('nav.notifications')}
        >
          <Bell className="w-5 h-5 stroke-[1.8]" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -start-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] font-black text-[10px] flex items-center justify-center ring-2 ring-[#FAF8F5] dark:ring-[#1B2735] shadow-xs tabular-nums">
              {formatNumber(unreadCount)}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
};
