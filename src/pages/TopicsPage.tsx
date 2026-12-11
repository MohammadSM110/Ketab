import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  Brain,
  Feather,
  Landmark,
  Users,
  Check,
  Plus,
  Radio,
  Compass,
  Heart,
  Layers,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TopicService } from '../services/topic.service';
import { Topic } from '../types';
import { useCurrentUser } from '../core/user/UserContext';
import { useWebRoute } from '../utils/webRoute';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeTopic } from '../core/i18n/localizedCatalog';

type TopicItem = Topic & { iconKey: string; isFollowed: boolean };

const getTopicIcon = (iconKey?: string) => {
  switch (iconKey) {
    case 'psychology':
      return <Brain className="w-6 h-6" />;
    case 'philosophy':
      return <Sparkles className="w-6 h-6" />;
    case 'literature':
      return <BookOpen className="w-6 h-6" />;
    case 'poetry':
      return <Feather className="w-6 h-6" />;
    case 'history':
      return <Landmark className="w-6 h-6" />;
    case 'sociology':
      return <Users className="w-6 h-6" />;
    case 'science':
      return <Compass className="w-6 h-6" />;
    case 'art':
      return <Heart className="w-6 h-6" />;
    default:
      return <Layers className="w-6 h-6" />;
  }
};

export const TopicsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  const copy = {
    fa: {
      title: 'موضوعات و ژانرها',
      subtitle: 'موضوعات مورد علاقه خود را دنبال کنید تا اتاق‌های مرتبط را از دست ندهید',
      followers: 'دنبال‌کننده',
      followed: 'دنبال‌شده',
      follow: 'دنبال کردن',
      activeRooms: 'اتاق فعال',
      viewRooms: 'مشاهده اتاق‌ها',
    },
    en: {
      title: 'Topics & Genres',
      subtitle: 'Follow your favorite literary domains so you never miss related salons',
      followers: 'followers',
      followed: 'Following',
      follow: 'Follow',
      activeRooms: 'active salons',
      viewRooms: 'Explore salons',
    },
    ar: {
      title: 'الموضوعات والتصنيفات',
      subtitle: 'تابع مجالاتك الأدبية المفضلة حتى لا تفوّت المجالس المرتبطة بها',
      followers: 'متابع',
      followed: 'متابَع',
      follow: 'متابعة',
      activeRooms: 'مجلس نشط',
      viewRooms: 'عرض المجالس',
    },
  }[locale];

  useEffect(() => {
    TopicService.getTopics().then(setTopics);
  }, []);

  const handleToggleFollow = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const isNowFollowed = TopicService.toggleFollowTopic(id, currentUser.id);
    setTopics((prev) =>
      prev.map((tp) =>
        tp.id === id
          ? {
              ...tp,
              isFollowed: isNowFollowed,
              followerCount: isNowFollowed
                ? tp.followerCount + 1
                : Math.max(0, tp.followerCount - 1),
            }
          : tp
      )
    );
  };

  return (
    <div
      className={`min-h-screen bg-transparent select-none ${
        isWebMode
          ? 'pb-24 lg:pb-12 pt-5 px-4 sm:px-6 lg:px-8 max-w-[1380px] mx-auto'
          : 'pb-32 pt-4 px-4 sm:px-6 max-w-4xl mx-auto'
      }`}
      dir={direction}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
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
      </div>

      {/* Topics Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${isWebMode ? 'lg:grid-cols-3' : ''}`}>
        {topics.map((rawTopic) => {
          const topic = localizeTopic(rawTopic, locale);
          return (
            <div
              key={topic.id}
              onClick={() => navigate(webPath(`/topic/${topic.id}`))}
              className="rounded-[28px] p-5 border shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl border flex items-center justify-center shadow-2xs bg-[#F2EEE5] dark:bg-[#26364A] border-[#C1A46B]/40 text-[#87672B] dark:text-[#D4BC84]">
                      {getTopicIcon(topic.iconKey)}
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-[#26364A] dark:text-[#F5F0E6]">
                        {topic.name}
                      </h2>
                      <span className="text-[11px] font-semibold tabular-nums text-[#758496] dark:text-[#9FAFC2]">
                        {formatNumber(topic.followerCount)} {copy.followers}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleToggleFollow(e, topic.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-[18px] text-xs font-bold transition active:scale-95 ${
                      topic.isFollowed
                        ? 'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/60'
                        : 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] hover:opacity-95 shadow-2xs'
                    }`}
                  >
                    {topic.isFollowed ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{copy.followed}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 stroke-[2.5] text-[#D4BC84] dark:text-[#141B24]" />
                        <span>{copy.follow}</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs leading-relaxed mb-4 text-[#4B627F] dark:text-[#9FAFC2]">
                  {topic.description}
                </p>
              </div>

              <div className="pt-3 border-t flex items-center justify-between text-xs border-[#E5DFD3] dark:border-[#2F435C]">
                <div className="flex items-center gap-4 font-semibold text-[#4B627F] dark:text-[#9FAFC2]">
                  <span className="flex items-center gap-1 text-[#26364A] dark:text-[#F5F0E6] tabular-nums">
                    <Radio className="w-3.5 h-3.5 text-[#10B981]" />
                    {formatNumber(topic.roomCount)} {copy.activeRooms}
                  </span>
                </div>

                <span className="text-[11px] font-bold hover:underline text-[#87672B] dark:text-[#D4BC84] inline-flex items-center gap-0.5">
                  <span>{copy.viewRooms}</span>
                  <Chevron className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
