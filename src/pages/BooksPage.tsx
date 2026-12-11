import React, { useState, useEffect, useMemo } from 'react';
import { Book as BookIcon, Search, BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BookService, VERIFIED_BOOK_CATALOG } from '../services/book.service';
import { BookCard } from '../components/explore/BookCard';
import { useWebRoute } from '../utils/webRoute';
import { getTopicLocalizedLabel } from '../utils/topics';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeBook } from '../core/i18n/localizedCatalog';

type CatalogBookItem = (typeof VERIFIED_BOOK_CATALOG)[number];

const ALL_CATEGORIES_KEY = '__all__';

export const BooksPage: React.FC = () => {
  const navigate = useNavigate();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, formatNumber } = useI18n();
  const [books, setBooks] = useState<CatalogBookItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_CATEGORIES_KEY);

  const copy = {
    fa: {
      title: 'کاتالوگ کتاب‌ها',
      subtitle: 'مجموعهٔ شاهکارهای خوانده‌شده و در حال بحث در لایبروم',
      badge: 'کتاب معتبر',
      placeholder: 'جست‌وجوی عنوان کتاب، نویسنده یا مضمون...',
      all: 'همه',
      emptyTitle: 'کتابی با این مشخصات یافت نشد',
      emptyHint: 'عنوان یا دسته‌بندی دیگری را امتحان کنید.',
    },
    en: {
      title: 'Book Catalog',
      subtitle: 'Verified literary works read and discussed across LibRoom salons',
      badge: 'verified books',
      placeholder: 'Search book title, author, or theme...',
      all: 'All',
      emptyTitle: 'No matching books found',
      emptyHint: 'Try a different title, author, or category filter.',
    },
    ar: {
      title: 'فهرس الكتب',
      subtitle: 'مجموعة الروائع المقروءة والمناقشة في مجالس لايبروم',
      badge: 'كتاب موثّق',
      placeholder: 'ابحث عن عنوان الكتاب أو المؤلف أو الموضوع...',
      all: 'الكل',
      emptyTitle: 'لم يتم العثور على كتب مطابقة',
      emptyHint: 'جرّب عنواناً أو تصنيفاً آخر.',
    },
  }[locale];

  useEffect(() => {
    BookService.getBooks().then(setBooks);
  }, []);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    books.forEach((b) => {
      if (b.categoryName) cats.add(getTopicLocalizedLabel(b.categoryName, locale));
    });
    return [ALL_CATEGORIES_KEY, ...Array.from(cats)];
  }, [books, locale]);

  const filteredBooks = useMemo(() => {
    return books.filter((book) => {
      const locBook = localizeBook(book, locale);
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        q === '' ||
        locBook.title.toLowerCase().includes(q) ||
        book.title.toLowerCase().includes(q) ||
        locBook.authors.some((a) => a.toLowerCase().includes(q)) ||
        book.authors.some((a) => a.toLowerCase().includes(q)) ||
        (locBook.description && locBook.description.toLowerCase().includes(q));

      const matchesCat =
        selectedCategory === ALL_CATEGORIES_KEY ||
        getTopicLocalizedLabel(book.categoryName, locale) === selectedCategory;

      return matchesSearch && matchesCat;
    });
  }, [books, searchQuery, selectedCategory, locale]);

  return (
    <div
      className={`min-h-screen bg-transparent select-none ${
        isWebMode
          ? 'pb-24 lg:pb-12 pt-5 px-4 sm:px-6 lg:px-8 max-w-[1380px] mx-auto'
          : 'pb-32 pt-4 px-4 sm:px-6 max-w-4xl mx-auto'
      }`}
      dir={direction}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div>
            <h1
              className={`font-black tracking-tight text-[#26364A] dark:text-[#F5F0E6] ${
                isWebMode ? 'text-2xl lg:text-[26px]' : 'text-xl sm:text-2xl'
              }`}
            >
              {copy.title}
            </h1>
            <p className="text-xs font-medium mt-0.5 text-[#4B627F] dark:text-[#9FAFC2]">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[18px] text-xs font-bold border bg-[#FAF8F5] dark:bg-[#1B2735] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
          <BookOpen className="w-3.5 h-3.5" />
          <span className="tabular-nums">
            {formatNumber(books.length)} {copy.badge}
          </span>
        </div>
      </div>

      {/* Search Input */}
      <div className={`relative mb-4 ${isWebMode ? 'max-w-xl' : ''}`}>
        <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#758496] dark:text-[#9EAAB8]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={copy.placeholder}
          className="w-full ps-10 pe-4 py-3 rounded-[18px] border text-sm focus:outline-none shadow-xs bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] placeholder:text-[#758496] dark:placeholder:text-[#9EAAB8] focus:border-[#C1A46B] focus:ring-2 focus:ring-[#C1A46B]/20"
        />
      </div>

      {/* Categories Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-5">
        {categories.map((cat) => {
          const label = cat === ALL_CATEGORIES_KEY ? copy.all : cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-[18px] text-xs font-bold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
                  : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] hover:border-[#C1A46B] border border-[#E5DFD3] dark:border-[#2F435C]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Books Grid */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 gap-4 ${
          isWebMode ? 'md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6' : 'md:grid-cols-4'
        }`}
      >
        {filteredBooks.map((book) => (
          <BookCard
            key={book.id}
            book={book}
            onClick={(id) => navigate(webPath(`/book/${id}`))}
            variant="grid"
          />
        ))}
      </div>

      {filteredBooks.length === 0 && (
        <div className="text-center py-16 rounded-[28px] border p-8 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
          <BookIcon className="w-10 h-10 mx-auto mb-3 text-[#C1A46B]" />
          <p className="text-sm font-bold text-[#26364A] dark:text-[#F5F0E6]">
            {copy.emptyTitle}
          </p>
          <p className="text-xs mt-1 text-[#4B627F] dark:text-[#9FAFC2]">
            {copy.emptyHint}
          </p>
        </div>
      )}
    </div>
  );
};
