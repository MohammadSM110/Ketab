/**
 * KetabGap - TopicCard Component
 * Displays topic identity, metrics, description, and interactive follow toggle.
 */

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
  Check,
  Plus,
  Radio,
} from 'lucide-react';
import { Topic } from '../../types';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeTopic } from '../../core/i18n/localizedCatalog';

interface TopicCardProps {
  topic: Topic & { iconKey?: string; isFollowed: boolean };
  onToggleFollow: (topicId: string) => void;
  onClick: (topicId: string) => void;
  compact?: boolean;
}

const TOPIC_ICON_MAP: Record<string, React.ElementType> = {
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

export const TopicCard: React.FC<TopicCardProps> = ({
  topic,
  onToggleFollow,
  onClick,
  compact = false,
}) => {
  const { locale, direction, formatNumber } = useI18n();
  const displayTopic = localizeTopic(topic, locale);
  const IconComponent = TOPIC_ICON_MAP[displayTopic.iconKey || 'BookOpen'] || BookOpen;

  const copy = {
    fa: {
      followers: 'دنبال‌کننده',
      members: 'همراه',
      gatherings: 'هم‌نشینی',
      followedShort: 'دنبال شده',
      following: 'دنبال می‌کنید',
      follow: 'دنبال کردن',
    },
    en: {
      followers: 'followers',
      members: 'members',
      gatherings: 'salons',
      followedShort: 'Following',
      following: 'Following',
      follow: 'Follow',
    },
    ar: {
      followers: 'متابع',
      members: 'مشارك',
      gatherings: 'مجلس',
      followedShort: 'متابَع',
      following: 'تتابعه',
      follow: 'متابعة',
    },
  }[locale];

  if (compact) {
    return (
      <div
        onClick={() => onClick(displayTopic.id)}
        className="group relative flex items-center justify-between p-3.5 rounded-[22px] border shadow-xs hover:shadow-md transition-all cursor-pointer bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]"
        dir={direction}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[16px] border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
            <IconComponent className="w-5 h-5 stroke-[2]" />
          </div>
          <div className="truncate">
            <h4 className="text-xs sm:text-sm font-black truncate transition-colors text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]">
              {displayTopic.name}
            </h4>
            <div className="flex items-center gap-2 text-[10px] mt-0.5 text-[#758496] dark:text-[#9EAAB8]">
              <span className="tabular-nums">
                {formatNumber(displayTopic.followerCount)} {copy.followers}
              </span>
              <span>·</span>
              <span className="tabular-nums">
                {formatNumber(displayTopic.roomCount)} {copy.gatherings}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFollow(displayTopic.id);
          }}
          className={`shrink-0 px-3 py-1.5 rounded-[14px] text-xs font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer ${
            displayTopic.isFollowed
              ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/60'
              : 'bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
          }`}
        >
          {displayTopic.isFollowed ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
              <span>{copy.followedShort}</span>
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
  }

  return (
    <div
      onClick={() => onClick(displayTopic.id)}
      className="group relative flex flex-col justify-between p-4 sm:p-5 rounded-[28px] border transition-all duration-300 cursor-pointer overflow-hidden bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] shadow-[0_4px_20px_-4px_rgba(38,54,74,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(38,54,74,0.12)] hover:-translate-y-0.5"
      dir={direction}
    >
      {/* Header with Icon and Follow Button */}
      <div className="flex items-start justify-between gap-3 relative z-10">
        <div className="w-13 h-13 rounded-[20px] border flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
          <IconComponent className="w-6 h-6 stroke-[2]" />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFollow(displayTopic.id);
          }}
          className={`px-3.5 py-1.5 rounded-[16px] text-xs font-black transition-all flex items-center gap-1 active:scale-95 shadow-xs cursor-pointer ${
            displayTopic.isFollowed
              ? 'bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/60'
              : 'bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]'
          }`}
        >
          {displayTopic.isFollowed ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
              <span>{copy.following}</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 text-[#D4BC84] dark:text-[#141B24]" />
              <span>{copy.follow}</span>
            </>
          )}
        </button>
      </div>

      {/* Title & Description */}
      <div className="my-3.5 space-y-1.5 relative z-10">
        <h3 className="text-base font-black transition-colors leading-tight text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]">
          {displayTopic.name}
        </h3>
        {displayTopic.description && (
          <p className="text-xs leading-relaxed line-clamp-2 text-[#4B627F] dark:text-[#9EAAB8]">
            {displayTopic.description}
          </p>
        )}
      </div>

      {/* Metrics Footer */}
      <div className="pt-3 border-t flex items-center justify-between text-[11px] font-bold relative z-10 tabular-nums border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9EAAB8]">
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
          <span>
            {formatNumber(displayTopic.followerCount)} {copy.members}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
          <span>
            {formatNumber(displayTopic.roomCount)} {copy.gatherings}
          </span>
        </div>
      </div>
    </div>
  );
};
