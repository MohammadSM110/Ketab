/**
 * KetabGap - SearchBar Component
 * Literary unified search input with live debouncing, suggestions, and recent searches.
 */

import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Clock, Sparkles, Trash2, ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { getLocalizedSearchSuggestions, SearchService } from '../../services/search.service';
import { useI18n } from '../../core/i18n/I18nContext';

interface SearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  onSelectSuggestion?: (query: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  query,
  onQueryChange,
  onSelectSuggestion,
  placeholder,
  autoFocus = false,
}) => {
  const { locale, direction, isRtl } = useI18n();
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const copy = {
    fa: {
      placeholder: 'جستجوی کتاب، نویسنده، موضوع یا هم‌نشینی...',
      clearAria: 'پاک‌کردن متن جستجو',
      recent: 'جستجوهای اخیر',
      clearAll: 'پاک‌کردن همه',
      popular: 'پیشنهادهای پرطرفدار',
    },
    en: {
      placeholder: 'Search books, authors, topics, or rooms...',
      clearAria: 'Clear search text',
      recent: 'Recent Searches',
      clearAll: 'Clear all',
      popular: 'Popular Suggestions',
    },
    ar: {
      placeholder: 'ابحث عن كتاب أو مؤلف أو موضوع أو مجلس...',
      clearAria: 'مسح نص البحث',
      recent: 'عمليات البحث الأخيرة',
      clearAll: 'مسح الكل',
      popular: 'اقتراحات شائعة',
    },
  }[locale];

  const suggestions = getLocalizedSearchSuggestions(locale);
  const SuggestionArrow = isRtl ? ArrowUpLeft : ArrowUpRight;

  useEffect(() => {
    setRecentSearches(SearchService.getRecentSearches());
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleClear = () => {
    onQueryChange('');
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleSelectQuery = (selectedText: string) => {
    onQueryChange(selectedText);
    SearchService.saveRecentSearch(selectedText);
    setRecentSearches(SearchService.getRecentSearches());
    setIsFocused(false);
    onSelectSuggestion?.(selectedText);
  };

  const handleRemoveRecent = (e: React.MouseEvent, item: string) => {
    e.stopPropagation();
    const updated = SearchService.removeRecentSearch(item);
    setRecentSearches(updated);
  };

  const handleClearAllRecent = (e: React.MouseEvent) => {
    e.stopPropagation();
    SearchService.clearRecentSearches();
    setRecentSearches([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && query.trim()) {
      SearchService.saveRecentSearch(query.trim());
      setRecentSearches(SearchService.getRecentSearches());
      setIsFocused(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full select-none" dir={direction}>
      {/* Search Input Box */}
      <div
        className={`relative flex items-center w-full h-12 px-4 rounded-[22px] border transition-all duration-200 shadow-xs ${
          isFocused
            ? 'bg-[#FFFFFF] dark:bg-[#1B2735] border-[#C1A46B] ring-2 ring-[#C1A46B]/20 shadow-md'
            : 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/70'
        }`}
      >
        <Search
          className={`w-5 h-5 shrink-0 transition-colors ${
            isFocused
              ? 'text-[#87672B] dark:text-[#D4BC84]'
              : 'text-[#758496] dark:text-[#9EAAB8]'
          }`}
        />

        <input
          ref={inputRef}
          type="text"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || copy.placeholder}
          className="flex-1 bg-transparent px-3 text-sm focus:outline-none font-medium text-[#26364A] dark:text-[#F5F0E6] placeholder-[#758496]"
        />

        {query && (
          <button
            type="button"
            onClick={handleClear}
            className="w-6 h-6 rounded-full flex items-center justify-center transition bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]"
            aria-label={copy.clearAria}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Dropdown Suggestions & History */}
      {isFocused && (
        <div className="absolute top-14 inset-x-0 z-30 border rounded-[24px] shadow-2xl p-4 space-y-4 animate-in fade-in slide-in-from-top-2 duration-150 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
          {/* Recent Searches */}
          {recentSearches.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs font-bold mb-2 px-1 text-[#758496] dark:text-[#9EAAB8]">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
                  {copy.recent}
                </span>
                <button
                  type="button"
                  onClick={handleClearAllRecent}
                  className="text-[11px] hover:text-rose-500 transition flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  {copy.clearAll}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {recentSearches.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleSelectQuery(item)}
                    className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[14px] border text-xs font-medium transition shadow-2xs bg-[#FFFFFF] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B]"
                  >
                    <span>{item}</span>
                    <span
                      onClick={(e) => handleRemoveRecent(e, item)}
                      className="text-[#758496] hover:text-rose-500 transition rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Suggested Literary Keywords */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold mb-2 px-1 text-[#758496] dark:text-[#9EAAB8]">
              <Sparkles className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
              {copy.popular}
            </div>

            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => handleSelectQuery(suggestion)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[14px] border text-xs font-bold hover:scale-102 active:scale-98 transition shadow-2xs bg-[#FAF6EE] dark:bg-[#26364A] border-[#C1A46B]/40 hover:border-[#C1A46B] text-[#87672B] dark:text-[#D4BC84]"
                >
                  <span>{suggestion}</span>
                  <SuggestionArrow className="w-3 h-3 text-[#87672B] dark:text-[#D4BC84]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
