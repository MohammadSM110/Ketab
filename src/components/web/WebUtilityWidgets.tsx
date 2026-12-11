import React from 'react';
import { AudioLines, Calendar, BookmarkCheck, Compass } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../core/i18n/I18nContext';

export type WebFeedMode = 'all' | 'live' | 'upcoming' | 'followed';

export interface WebUtilityWidgetsProps {
  activeMode: WebFeedMode;
  onSelectMode: (mode: WebFeedMode) => void;
  liveCount: number;
  upcomingCount: number;
  followedTopicsCount: number;
  booksCount: number;
}

export const WebUtilityWidgets: React.FC<WebUtilityWidgetsProps> = ({
  activeMode,
  onSelectMode,
  liveCount,
  upcomingCount,
  followedTopicsCount,
  booksCount,
}) => {
  const navigate = useNavigate();
  const { locale, t, formatNumber } = useI18n();

  const toggleMode = (mode: Exclude<WebFeedMode, 'all'>) => {
    onSelectMode(activeMode === mode ? 'all' : mode);
  };

  return (
    <aside
      aria-label={locale === 'en' ? 'Quick access' : locale === 'ar' ? 'وصول سريع' : 'دسترسی سریع'}
      className="h-full grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3"
    >
      {/* 1. Live Rooms */}
      <button
        type="button"
        onClick={() => toggleMode('live')}
        aria-pressed={activeMode === 'live'}
        className={`group text-start rounded-[20px] p-3.5 sm:p-4 border transition-all duration-150 flex flex-col justify-between gap-2 cursor-pointer ${
          activeMode === 'live'
            ? 'bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B] shadow-sm'
            : 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/70 hover:bg-[#FFFFFF] dark:hover:bg-[#223144]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="w-8 h-8 rounded-[10px] bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#87672B] dark:text-[#D4BC84]">
            <AudioLines className="w-4 h-4 stroke-[2]" />
          </div>
          <span className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
            {formatNumber(liveCount)}
          </span>
        </div>
        <div className="space-y-0.5">
          <span className="block text-xs font-extrabold text-[#26364A] dark:text-[#F5F0E6] truncate">
            {t('home.liveWidgetTitle')}
          </span>
          <span className="block text-[11px] text-[#758496] dark:text-[#9EAAB8] truncate">
            {locale === 'en' ? 'Conversations on air now' : locale === 'ar' ? 'جلسات تبث مباشرة الآن' : 'گفت‌وگوهای در حال پخش'}
          </span>
        </div>
      </button>

      {/* 2. Upcoming Gatherings */}
      <button
        type="button"
        onClick={() => toggleMode('upcoming')}
        aria-pressed={activeMode === 'upcoming'}
        className={`group text-start rounded-[20px] p-3.5 sm:p-4 border transition-all duration-150 flex flex-col justify-between gap-2 cursor-pointer ${
          activeMode === 'upcoming'
            ? 'bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B] shadow-sm'
            : 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/70 hover:bg-[#FFFFFF] dark:hover:bg-[#223144]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="w-8 h-8 rounded-[10px] bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#26364A] dark:text-[#D4BC84]">
            <Calendar className="w-4 h-4 stroke-[2]" />
          </div>
          <span className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
            {formatNumber(upcomingCount)}
          </span>
        </div>
        <div className="space-y-0.5">
          <span className="block text-xs font-extrabold text-[#26364A] dark:text-[#F5F0E6] truncate">
            {t('home.upcomingWidgetTitle')}
          </span>
          <span className="block text-[11px] text-[#758496] dark:text-[#9EAAB8] truncate">
            {locale === 'en' ? 'Scheduled salon calendar' : locale === 'ar' ? 'جدول المجالس القادمة' : 'برنامه هم‌نشینی‌های آینده'}
          </span>
        </div>
      </button>

      {/* 3. Followed Topics */}
      <button
        type="button"
        onClick={() => toggleMode('followed')}
        aria-pressed={activeMode === 'followed'}
        className={`group text-start rounded-[20px] p-3.5 sm:p-4 border transition-all duration-150 flex flex-col justify-between gap-2 cursor-pointer ${
          activeMode === 'followed'
            ? 'bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B] shadow-sm'
            : 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/70 hover:bg-[#FFFFFF] dark:hover:bg-[#223144]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="w-8 h-8 rounded-[10px] bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#87672B] dark:text-[#D4BC84]">
            <BookmarkCheck className="w-4 h-4 stroke-[2]" />
          </div>
          <span className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
            {formatNumber(followedTopicsCount)}
          </span>
        </div>
        <div className="space-y-0.5">
          <span className="block text-xs font-extrabold text-[#26364A] dark:text-[#F5F0E6] truncate">
            {t('home.topicsWidgetTitle')}
          </span>
          <span className="block text-[11px] text-[#758496] dark:text-[#9EAAB8] truncate">
            {locale === 'en' ? 'Your curated shelves' : locale === 'ar' ? 'موضوعاتك المختارة' : 'قلمروهای منتخب شما'}
          </span>
        </div>
      </button>

      {/* 4. Discovery & Catalog */}
      <button
        type="button"
        onClick={() => navigate('/web/explore')}
        className="group text-start rounded-[20px] p-3.5 sm:p-4 border bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/70 hover:bg-[#FFFFFF] dark:hover:bg-[#223144] transition-all duration-150 flex flex-col justify-between gap-2 cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2 w-full">
          <div className="w-8 h-8 rounded-[10px] bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#26364A] dark:text-[#D4BC84]">
            <Compass className="w-4 h-4 stroke-[2]" />
          </div>
          <span className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
            {formatNumber(booksCount)}
          </span>
        </div>
        <div className="space-y-0.5">
          <span className="block text-xs font-extrabold text-[#26364A] dark:text-[#F5F0E6] truncate">
            {t('home.booksWidgetTitle')}
          </span>
          <span className="block text-[11px] text-[#758496] dark:text-[#9EAAB8] truncate">
            {locale === 'en' ? 'Search books & authors' : locale === 'ar' ? 'ابحث في الكتب والمؤلفين' : 'جستجو در کتاب‌ها و نویسندگان'}
          </span>
        </div>
      </button>
    </aside>
  );
};
