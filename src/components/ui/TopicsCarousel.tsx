import React from 'react';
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

interface TopicsCarouselProps {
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

export const TopicsCarousel: React.FC<TopicsCarouselProps> = ({
  topics,
  selectedTopicId,
  onSelectTopic,
  onOpenExploreAll,
}) => {
  const { locale, isRtl, t } = useI18n();
  const ForwardChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <section className="w-full space-y-3 pt-2">
      {/* Header Row */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-[#26364A] dark:text-[#F5F0E6]">
            {locale === 'en' ? 'Your literary worlds' : locale === 'ar' ? 'عوالمك الأدبية المفضلة' : 'دنیای مورد علاقهٔ تو'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenExploreAll}
          className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] hover:opacity-85 transition flex items-center gap-0.5 active:scale-95"
        >
          <span>{t('home.allTopics')}</span>
          <ForwardChevron className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
      </div>

      {/* Horizontally scrollable topics (in RTL scrolls smoothly to the left) */}
      <div className="relative w-full">
        <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar scroll-smooth py-1.5 px-0.5 w-full touch-pan-x">
          {/* First Item: "همه" representing default/normal state */}
          {(() => {
            const isAllSelected = selectedTopicId === null;
            return (
              <button
                type="button"
                onClick={() => onSelectTopic(null)}
                className="flex flex-col items-center gap-2 group shrink-0 transition-transform active:scale-95 focus:outline-none"
                aria-pressed={isAllSelected}
              >
                {/* Circular Topic Card */}
                <div
                  className={`w-[60px] h-[60px] rounded-full flex items-center justify-center transition-all duration-200 ${
                    isAllSelected
                      ? 'border-2 border-[#C1A46B] bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] ring-3 ring-[#C1A46B]/20 shadow-md scale-105'
                      : 'border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9EAAB8] shadow-2xs hover:border-[#C1A46B]/70 hover:bg-[#FAF6EE] dark:hover:bg-[#26364A]'
                  }`}
                >
                  <LayoutGrid
                    className={`w-6 h-6 stroke-[1.8] transition-colors ${
                      isAllSelected
                        ? 'text-[#87672B] dark:text-[#D4BC84]'
                        : 'text-[#4B627F] dark:text-[#9EAAB8] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]'
                    }`}
                  />
                </div>

                {/* Topic Label */}
                <span
                  className={`text-xs transition-colors duration-150 whitespace-nowrap ${
                    isAllSelected
                      ? 'font-extrabold text-[#26364A] dark:text-[#D4BC84]'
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
                className="flex flex-col items-center gap-2 group shrink-0 transition-transform active:scale-95 focus:outline-none"
                aria-pressed={isSelected}
              >
                {/* Circular Topic Card */}
                <div
                  className={`w-[60px] h-[60px] rounded-full flex items-center justify-center transition-all duration-200 ${
                    isSelected
                      ? 'border-2 border-[#C1A46B] bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] ring-3 ring-[#C1A46B]/20 shadow-md scale-105'
                      : 'border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9EAAB8] shadow-2xs hover:border-[#C1A46B]/70 hover:bg-[#FAF6EE] dark:hover:bg-[#26364A]'
                  }`}
                >
                  <Icon
                    className={`w-6 h-6 stroke-[1.8] transition-colors ${
                      isSelected
                        ? 'text-[#87672B] dark:text-[#D4BC84]'
                        : 'text-[#4B627F] dark:text-[#9EAAB8] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]'
                    }`}
                  />
                </div>

                {/* Topic Label */}
                <span
                  className={`text-xs transition-colors duration-150 whitespace-nowrap ${
                    isSelected
                      ? 'font-extrabold text-[#26364A] dark:text-[#D4BC84]'
                      : 'font-medium text-[#4B627F] dark:text-[#9EAAB8] group-hover:text-[#26364A] dark:group-hover:text-[#F5F0E6]'
                  }`}
                >
                  {topic.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
