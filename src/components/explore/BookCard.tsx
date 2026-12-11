/**
 * KetabGap - BookCard Component
 * Displays verified authentic book cover, author, description, topics, and room availability.
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Book, handleCoverImgError } from '../../types';
import { getTopicLocalizedLabel } from '../../utils/topics';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeBook } from '../../core/i18n/localizedCatalog';

interface BookCardProps {
  book: Book & {
    coverImageUrl?: string;
    originalTitle?: string;
    categoryName?: string;
    roomsCount?: number;
    hasLiveRoom?: boolean;
  };
  onClick: (bookId: string) => void;
  variant?: 'grid' | 'horizontal' | 'compact';
}

export const BookCard: React.FC<BookCardProps> = ({
  book,
  onClick,
  variant = 'grid',
}) => {
  const { locale, direction, isRtl } = useI18n();
  const displayBook = localizeBook(book, locale);
  const coverUrl = displayBook.coverImage || displayBook.coverImageUrl || '/covers/white-nights.jpg';
  const Chevron = isRtl ? ChevronLeft : ChevronRight;
  const comma = locale === 'en' ? ', ' : '، ';

  const copy = {
    fa: {
      defaultCategory: 'ادبیات و اندیشه',
      liveRoom: 'اتاق زنده',
      liveShort: 'زنده',
      publisherPrefix: 'ناشر:',
      trustedPublisher: 'نشر معتبر',
      viewSalons: 'مشاهده و روم‌ها',
      salonsShort: 'روم‌ها',
    },
    en: {
      defaultCategory: 'Literature & Thought',
      liveRoom: 'Live Room',
      liveShort: 'Live',
      publisherPrefix: 'Publisher:',
      trustedPublisher: 'Verified Edition',
      viewSalons: 'Explore Salons',
      salonsShort: 'Salons',
    },
    ar: {
      defaultCategory: 'الأدب والفكر',
      liveRoom: 'مجلس مباشر',
      liveShort: 'مباشر',
      publisherPrefix: 'الناشر:',
      trustedPublisher: 'طبعة موثّقة',
      viewSalons: 'عرض المجالس',
      salonsShort: 'المجالس',
    },
  }[locale];

  const publisherDisplay =
    locale === 'en'
      ? displayBook.publisher && !/[\u0600-\u06FF]/.test(displayBook.publisher)
        ? displayBook.publisher
        : copy.trustedPublisher
      : displayBook.publisher || copy.trustedPublisher;

  if (variant === 'compact') {
    return (
      <div
        onClick={() => onClick(displayBook.id)}
        className="group flex items-center gap-3 p-2.5 rounded-[20px] border shadow-2xs hover:shadow-md transition-all cursor-pointer bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]"
        dir={direction}
      >
        <div className="relative w-12 h-16 rounded-[10px] overflow-hidden shadow-xs border shrink-0 border-[#E5DFD3] dark:border-[#2F435C] bg-[#26364A]">
          <img
            src={coverUrl}
            alt={displayBook.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            onError={handleCoverImgError}
          />
          <div className="absolute inset-y-0 start-0 w-1 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/20 to-transparent pointer-events-none" />
        </div>

        <div className="flex-1 min-w-0">
          <h4 className="text-xs font-black truncate transition-colors text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]">
            {displayBook.title}
          </h4>
          <p className="text-[11px] truncate mt-0.5 text-[#4B627F] dark:text-[#9EAAB8]">
            {displayBook.authors.join(comma)}
          </p>
          {displayBook.categoryName && (
            <span className="text-[10px] font-bold mt-1 block truncate text-[#87672B] dark:text-[#D4BC84]">
              {getTopicLocalizedLabel(displayBook.categoryName, locale)}
            </span>
          )}
        </div>

        <Chevron className="w-4 h-4 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 transition-all shrink-0 text-[#758496] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]" />
      </div>
    );
  }

  if (variant === 'horizontal') {
    return (
      <div
        onClick={() => onClick(displayBook.id)}
        className="group relative flex gap-4 p-4 rounded-[26px] border transition-all duration-300 cursor-pointer overflow-hidden bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] shadow-[0_4px_20px_-4px_rgba(38,54,74,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(38,54,74,0.12)]"
        dir={direction}
      >
        {/* Book Cover with Spine and Shadow */}
        <div className="relative w-22 sm:w-26 h-32 sm:h-38 rounded-[14px] overflow-hidden shadow-md border shrink-0 border-[#E5DFD3] dark:border-[#2F435C] bg-[#26364A]">
          <img
            src={coverUrl}
            alt={displayBook.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            onError={handleCoverImgError}
          />
          <div className="absolute inset-y-0 start-0 w-1.5 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/40 via-white/10 to-transparent pointer-events-none" />
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col justify-between py-0.5 min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84] truncate">
                {getTopicLocalizedLabel(displayBook.categoryName, locale) || copy.defaultCategory}
              </span>
              {displayBook.hasLiveRoom && (
                <span className="flex items-center gap-1 text-[10px] font-extrabold text-[#26364A] dark:text-[#F5F0E6] bg-[#FAF6EE] dark:bg-[#26364A] px-2 py-0.5 rounded-lg border border-[#C1A46B]/50 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  {copy.liveRoom}
                </span>
              )}
            </div>

            <h3 className="text-sm sm:text-base font-black transition-colors leading-snug line-clamp-1 text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]">
              {displayBook.title}
            </h3>
            <p className="text-xs font-medium mt-0.5 truncate text-[#4B627F] dark:text-[#9EAAB8]">
              {displayBook.authors.join(comma)}
            </p>

            {displayBook.description && (
              <p className="text-xs mt-2 line-clamp-2 leading-relaxed text-[#3A4B5F] dark:text-[#CBD5E1]">
                {displayBook.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 mt-2 border-t text-[11px] font-bold border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9EAAB8]">
            <span className="truncate">
              {copy.publisherPrefix} {publisherDisplay}
            </span>
            <div className="flex items-center gap-1 font-black shrink-0 text-[#87672B] dark:text-[#D4BC84]">
              <span>{copy.viewSalons}</span>
              <Chevron className="w-3.5 h-3.5 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default Grid Card
  return (
    <div
      onClick={() => onClick(displayBook.id)}
      className="group relative flex flex-col justify-between p-3.5 sm:p-4 rounded-[26px] border transition-all duration-300 cursor-pointer overflow-hidden bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] shadow-[0_4px_20px_-4px_rgba(38,54,74,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(38,54,74,0.12)] hover:-translate-y-0.5"
      dir={direction}
    >
      <div>
        <div className="relative aspect-[3/4] w-full rounded-[16px] overflow-hidden shadow-md border mb-3 border-[#E5DFD3] dark:border-[#2F435C] bg-[#26364A]">
          <img
            src={coverUrl}
            alt={displayBook.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            onError={handleCoverImgError}
          />
          <div className="absolute inset-y-0 start-0 w-2 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/40 via-white/10 to-transparent pointer-events-none" />

          {displayBook.hasLiveRoom && (
            <div className="absolute top-2 end-2 z-10 flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-lg shadow-md bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 text-[#26364A] dark:text-[#F5F0E6] border border-[#C1A46B]/60">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              {copy.liveShort}
            </div>
          )}
        </div>

        <h4 className="text-xs sm:text-sm font-black transition-colors leading-tight line-clamp-1 text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]">
          {displayBook.title}
        </h4>
        <p className="text-[11px] font-medium truncate mt-0.5 text-[#4B627F] dark:text-[#9EAAB8]">
          {displayBook.authors.join(comma)}
        </p>
      </div>

      <div className="pt-2 mt-2 border-t flex items-center justify-between text-[10px] font-bold border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9EAAB8]">
        <span className="truncate">{publisherDisplay.split('/')[0]}</span>
        <span className="shrink-0 font-black text-[#87672B] dark:text-[#D4BC84] inline-flex items-center gap-0.5">
          <span>{copy.salonsShort}</span>
          <Chevron className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
};
