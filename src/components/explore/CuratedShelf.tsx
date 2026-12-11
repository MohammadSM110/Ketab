/**
 * KetabGap - CuratedShelf Component
 * Beautiful horizontal literary shelf showing books with spine styling.
 */

import React from 'react';
import { BookCard } from './BookCard';
import { Book } from '../../types';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useWebRoute } from '../../utils/webRoute';
import { useI18n } from '../../core/i18n/I18nContext';

interface CuratedShelfProps {
  title: string;
  subtitle?: string;
  books: (Book & { coverImageUrl?: string; categoryName?: string; hasLiveRoom?: boolean })[];
  onBookClick: (bookId: string) => void;
  onViewAll?: () => void;
}

export const CuratedShelf: React.FC<CuratedShelfProps> = ({
  title,
  subtitle,
  books,
  onBookClick,
  onViewAll,
}) => {
  const { isWebMode } = useWebRoute();
  const { direction, isRtl, t } = useI18n();
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-3 py-2" dir={direction}>
      {/* Shelf Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h3 className="text-base sm:text-lg font-black tracking-tight text-[#26364A] dark:text-[#F5F0E6]">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs mt-0.5 text-[#4B627F] dark:text-[#9EAAB8]">
              {subtitle}
            </p>
          )}
        </div>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-bold hover:opacity-85 flex items-center gap-0.5 transition active:scale-95 shrink-0 cursor-pointer text-[#87672B] dark:text-[#D4BC84]"
          >
            <span>{t('app.seeAll')}</span>
            <Chevron className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Desktop Grid on /web/*, Horizontal Carousel on mobile */}
      {isWebMode ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {books.map((book) => (
            <BookCard key={book.id} book={book} onClick={onBookClick} variant="grid" />
          ))}
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 pt-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {books.map((book) => (
            <div key={book.id} className="w-36 sm:w-40 shrink-0">
              <BookCard book={book} onClick={onBookClick} variant="grid" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
