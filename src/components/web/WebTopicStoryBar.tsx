import React, { useRef } from 'react';
import {
  Brain,
  Sparkles,
  Feather,
  Landmark,
  Palette,
  Users,
  ScrollText,
  BookOpen,
  Compass,
  Film,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
} from 'lucide-react';
import { Topic } from '../../types';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeTopic } from '../../core/i18n/localizedCatalog';

export interface WebTopicStoryBarProps {
  topics: (Topic & { iconKey: string; isFollowed: boolean })[];
  selectedTopicId: string | null;
  onSelectTopic: (topicId: string | null) => void;
  onOpenExploreAll: () => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Brain,
  Sparkles,
  Feather,
  Landmark,
  Palette,
  Users,
  ScrollText,
  BookOpen,
  Compass,
  Film,
};

export const WebTopicStoryBar: React.FC<WebTopicStoryBarProps> = ({
  topics,
  selectedTopicId,
  onSelectTopic,
  onOpenExploreAll,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { locale, isRtl, t } = useI18n();
  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;

  const scrollTopics = (direction: 'next' | 'prev') => {
    const el = scrollRef.current;
    if (!el) return;
    const sign = isRtl ? -1 : 1;
    const amount = (direction === 'next' ? 260 : -260) * sign;
    el.scrollBy({ left: amount, behavior: 'smooth' });
  };

  return (
    <section
      aria-label={t('home.topicsCarouselTitle')}
      className="h-full bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#E5DFD3] dark:border-[#2F435C] rounded-[24px] p-4 sm:p-5 flex flex-col justify-between shadow-[0_4px_20px_-4px_rgba(38,54,74,0.05)]"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-sm sm:text-base font-black text-[#26364A] dark:text-[#F5F0E6] whitespace-nowrap">
            {locale === 'en' ? 'Your literary worlds' : locale === 'ar' ? 'عوالمك الأدبية المفضلة' : 'دنیای مورد علاقهٔ تو'}
          </h2>
          {selectedTopicId && (
            <button
              type="button"
              onClick={() => onSelectTopic(null)}
              className="text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('home.resetFilters')}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop Scroll Controls */}
          <div className="hidden md:flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollTopics('prev')}
              aria-label={locale === 'en' ? 'Previous topics' : locale === 'ar' ? 'الموضوعات السابقة' : 'موضوعات قبلی'}
              className="w-7 h-7 rounded-full bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] hover:border-[#C1A46B] transition cursor-pointer"
            >
              <PrevChevron className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
            <button
              type="button"
              onClick={() => scrollTopics('next')}
              aria-label={locale === 'en' ? 'Next topics' : locale === 'ar' ? 'الموضوعات التالية' : 'موضوعات بعدی'}
              className="w-7 h-7 rounded-full bg-[#FFFFFF] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#26364A] dark:hover:text-[#F5F0E6] hover:border-[#C1A46B] transition cursor-pointer"
            >
              <NextChevron className="w-3.5 h-3.5 stroke-[2.2]" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenExploreAll}
            className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition flex items-center gap-0.5 whitespace-nowrap cursor-pointer"
          >
            <span>{t('home.exploreTopics')}</span>
            <NextChevron className="w-3.5 h-3.5 stroke-[2.3]" />
          </button>
        </div>
      </div>

      {/* Horizontal Story-Like Topics */}
      <div
        ref={scrollRef}
        className="flex items-start gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar scroll-smooth py-1 touch-pan-x"
      >
        {/* "All" Story Circle */}
        {(() => {
          const isAllSelected = selectedTopicId === null;
          return (
            <button
              type="button"
              onClick={() => onSelectTopic(null)}
              aria-pressed={isAllSelected}
              className="flex flex-col items-center gap-2 group shrink-0 transition-transform duration-150 active:scale-95 focus:outline-none cursor-pointer"
            >
              <div
                className={`w-[60px] h-[60px] sm:w-[66px] sm:h-[66px] rounded-full p-[3px] transition-all duration-200 ${
                  isAllSelected
                    ? 'bg-gradient-to-tr from-[#C1A46B] via-[#D4BC84] to-[#87672B] shadow-sm scale-[1.03]'
                    : 'bg-[#E5DFD3] dark:bg-[#2F435C] group-hover:bg-[#C1A46B]/60'
                }`}
              >
                <div
                  className={`w-full h-full rounded-full flex items-center justify-center transition-colors ${
                    isAllSelected
                      ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#26364A] dark:text-[#D4BC84]'
                      : 'bg-[#FFFFFF] dark:bg-[#141B24] text-[#4B627F] dark:text-[#9EAAB8] group-hover:text-[#26364A] dark:group-hover:text-[#F5F0E6]'
                  }`}
                >
                  <LayoutGrid className="w-6 h-6 stroke-[1.8]" />
                </div>
              </div>
              <span
                className={`text-xs whitespace-nowrap transition-colors ${
                  isAllSelected
                    ? 'font-black text-[#26364A] dark:text-[#F5F0E6]'
                    : 'font-medium text-[#4B627F] dark:text-[#9EAAB8] group-hover:text-[#26364A] dark:group-hover:text-[#F5F0E6]'
                }`}
              >
                {t('home.allTopics')}
              </span>
            </button>
          );
        })()}

        {topics.map((rawTopic) => {
          const topic = localizeTopic(rawTopic, locale);
          const Icon = ICON_MAP[topic.iconKey] || BookOpen;
          const isSelected = selectedTopicId === topic.id;

          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectTopic(topic.id)}
              aria-pressed={isSelected}
              className="flex flex-col items-center gap-2 group shrink-0 transition-transform duration-150 active:scale-95 focus:outline-none cursor-pointer"
            >
              <div
                className={`w-[60px] h-[60px] sm:w-[66px] sm:h-[66px] rounded-full p-[3px] transition-all duration-200 ${
                  isSelected
                    ? 'bg-gradient-to-tr from-[#C1A46B] via-[#D4BC84] to-[#87672B] shadow-sm scale-[1.03]'
                    : topic.isFollowed
                      ? 'bg-[#C1A46B]/55 dark:bg-[#C1A46B]/45 group-hover:bg-[#C1A46B]'
                      : 'bg-[#E5DFD3] dark:bg-[#2F435C] group-hover:bg-[#C1A46B]/60'
                }`}
              >
                <div
                  className={`w-full h-full rounded-full flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#26364A] dark:text-[#D4BC84]'
                      : 'bg-[#FFFFFF] dark:bg-[#141B24] text-[#4B627F] dark:text-[#9EAAB8] group-hover:text-[#26364A] dark:group-hover:text-[#F5F0E6]'
                  }`}
                >
                  <Icon className="w-6 h-6 stroke-[1.8]" />
                </div>
              </div>
              <span
                className={`text-xs whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'font-black text-[#26364A] dark:text-[#F5F0E6]'
                    : 'font-medium text-[#4B627F] dark:text-[#9EAAB8] group-hover:text-[#26364A] dark:group-hover:text-[#F5F0E6]'
                }`}
              >
                {topic.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
