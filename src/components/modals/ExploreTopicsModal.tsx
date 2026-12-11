import React from 'react';
import { Check, Plus, Hash } from 'lucide-react';
import { Topic } from '../../types';
import { BottomSheet } from '../common/BottomSheet';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeTopic } from '../../core/i18n/localizedCatalog';

interface ExploreTopicsModalProps {
  topics: (Topic & { isFollowed: boolean })[];
  isOpen: boolean;
  onClose: () => void;
  onSelectTopic: (topicId: string) => void;
  onToggleFollowTopic: (topicId: string) => void;
  selectedTopicId: string | null;
}

export const ExploreTopicsModal: React.FC<ExploreTopicsModalProps> = ({
  topics,
  isOpen,
  onClose,
  onSelectTopic,
  onToggleFollowTopic,
  selectedTopicId,
}) => {
  const { locale, direction, formatNumber } = useI18n();

  const copy = {
    fa: {
      title: 'کشف موضوعات و قلمروها',
      subtitle: 'موضوعات مورد علاقه را انتخاب یا فیلتر کنید',
      allTopics: 'همهٔ موضوعات (فید سراسری)',
      roomsWord: 'اتاق',
      followed: 'دنبال‌شده',
      follow: 'دنبال کردن',
    },
    en: {
      title: 'Explore Literary Topics',
      subtitle: 'Select or filter discussions by genre and subject',
      allTopics: 'All Topics (Global Feed)',
      roomsWord: 'salons',
      followed: 'Following',
      follow: 'Follow',
    },
    ar: {
      title: 'استكشاف الموضوعات والمجالات',
      subtitle: 'اختر أو صفِّ المجالس حسب الاهتمامات الأدبية',
      allTopics: 'جميع الموضوعات (الخلاصة العامة)',
      roomsWord: 'مجلس',
      followed: 'متابَع',
      follow: 'متابعة',
    },
  }[locale];

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141B24]/60 backdrop-blur-xs p-0 sm:p-4"
      sheetClassName="w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] max-h-[85vh] overflow-y-auto no-scrollbar shadow-2xl border flex flex-col bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]/30 dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6]"
      dir={direction}
    >
      {/* Header */}
      <div className="sticky top-0 backdrop-blur-md px-4 pb-4 pt-2 border-b flex items-center justify-between z-10 bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border-[#C1A46B]/20 dark:border-[#2F435C]">
        <div>
          <h3 className="text-base font-black text-[#26364A] dark:text-[#F4EFE6]">
            {copy.title}
          </h3>
          <p className="text-xs text-[#758496] dark:text-[#9EAAB8]">
            {copy.subtitle}
          </p>
        </div>
      </div>

      {/* Topics List */}
      <div className="p-4 sm:p-6 space-y-3">
        {/* All Topics Reset Option */}
        <button
          type="button"
          onClick={() => {
            onSelectTopic('');
            onClose();
          }}
          className={`w-full p-3.5 rounded-2xl border text-start flex items-center justify-between transition ${
            selectedTopicId === null
              ? 'bg-[#F2EEE5] dark:bg-[#2F435C]/40 border-[#C1A46B] text-[#87672B] dark:text-[#D4BC84] font-bold shadow-xs'
              : 'bg-white/70 dark:bg-[#141B24]/60 border-[#C1A46B]/20 dark:border-[#2F435C] text-[#26364A] dark:text-[#F4EFE6] hover:bg-[#F2EEE5] dark:hover:bg-[#141B24]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full border flex items-center justify-center bg-[#F2EEE5] dark:bg-[#2F435C]/40 text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/35">
              <Hash className="w-4 h-4" />
            </span>
            <span className="text-xs sm:text-sm font-bold">{copy.allTopics}</span>
          </div>
          {selectedTopicId === null && (
            <Check className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
          )}
        </button>

        {topics.map((rawTopic) => {
          const topic = localizeTopic(rawTopic, locale);
          const isSelected = selectedTopicId === topic.id;

          return (
            <div
              key={topic.id}
              className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                isSelected
                  ? 'bg-[#F2EEE5] dark:bg-[#2F435C]/40 border-[#C1A46B] shadow-xs'
                  : 'bg-white/70 dark:bg-[#141B24]/60 border-[#C1A46B]/20 dark:border-[#2F435C] hover:border-[#C1A46B]/55'
              }`}
            >
              {/* Topic Info */}
              <button
                type="button"
                onClick={() => {
                  onSelectTopic(topic.id);
                  onClose();
                }}
                className="flex-1 text-start space-y-1 focus:outline-none"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-black text-[#26364A] dark:text-[#F4EFE6]">
                    {topic.name}
                  </span>
                  <span className="text-[10px] text-[#758496] dark:text-[#9EAAB8] tabular-nums">
                    ({formatNumber(topic.roomCount)} {copy.roomsWord})
                  </span>
                </div>
                {topic.description && (
                  <p className="text-xs line-clamp-1 leading-normal text-[#758496] dark:text-[#9EAAB8]">
                    {topic.description}
                  </p>
                )}
              </button>

              {/* Follow Topic Toggle Button */}
              <button
                type="button"
                onClick={() => onToggleFollowTopic(topic.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition shrink-0 ${
                  topic.isFollowed
                    ? 'bg-[#F2EEE5] text-[#87672B] border border-[#C1A46B]/45 dark:bg-[#2F435C]/40 dark:text-[#D4BC84]'
                    : 'bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]'
                }`}
              >
                {topic.isFollowed ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
                    <span>{copy.followed}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5 text-[#D4BC84] dark:text-[#141B24]" />
                    <span>{copy.follow}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </BottomSheet>
  );
};
