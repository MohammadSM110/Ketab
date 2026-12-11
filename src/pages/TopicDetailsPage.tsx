/**
 * KetabGap - TopicDetailsPage Component
 * Dedicated page for exploring a specific literary topic/domain, its rooms, and associated books.
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeft,
  Hash,
  Users,
  Radio,
  BookOpen,
  Check,
  Plus,
  Sparkles,
  Brain,
  Feather,
  Landmark,
  Palette,
  ScrollText,
  Compass,
  Film,
} from 'lucide-react';
import { TopicService } from '../services/topic.service';
import { RoomService } from '../services/room.service';
import { BookService } from '../services/book.service';
import { Topic, Book } from '../types';
import { FeedRoomData } from '../services/mock/mockFeedData';
import { RoomDiscoveryCard } from '../components/explore/RoomDiscoveryCard';
import { BookCard } from '../components/explore/BookCard';
import { RoomDetailsModal } from '../components/modals/RoomDetailsModal';
import { useCurrentUser } from '../core/user/UserContext';
import { useWebRoute } from '../utils/webRoute';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeTopic } from '../core/i18n/localizedCatalog';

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

export const TopicDetailsPage: React.FC = () => {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const [topic, setTopic] = useState<(Topic & { iconKey?: string; isFollowed: boolean }) | null>(null);
  const [rooms, setRooms] = useState<FeedRoomData[]>([]);
  const [books, setBooks] = useState<(Book & { coverImageUrl: string; categoryName: string })[]>([]);
  const [activeTab, setActiveTab] = useState<'rooms' | 'books'>('rooms');
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeRoomDetails, setActiveRoomDetails] = useState<FeedRoomData | null>(null);

  const copy = {
    fa: {
      loadError: 'خطا در بارگذاری اطلاعات موضوع',
      topicFollowed: 'قلمرو به علاقه‌مندی‌ها اضافه شد',
      topicUnfollowed: 'دنبال کردن قلمرو لغو شد',
      roomFollowed: 'به روم‌های دنبال‌شده افزوده شد',
      roomUnfollowed: 'دنبال کردن هم‌نشینی لغو شد',
      roomBookmarked: 'به نشان‌شده‌ها افزوده شد',
      roomUnbookmarked: 'از نشان‌شده‌ها حذف شد',
      loading: 'در حال فراخوانی اطلاعات موضوع...',
      notFound: 'موضوع مورد نظر یافت نشد',
      backExplore: 'بازگشت به بخش کاوش',
      back: 'بازگشت',
      badgeLabel: 'قلمرو ادبی',
      followers: 'دنبال‌کننده',
      gatherings: 'هم‌نشینی',
      followingTopic: 'این موضوع را دنبال می‌کنید',
      followTopic: 'دنبال کردن این موضوع',
      roomsTab: 'هم‌نشینی‌ها',
      booksTab: 'کتاب‌ها',
      noRooms: 'اتاقی در این موضوع یافت نشد.',
      noBooks: 'کتابی در این موضوع ثبت نشده است.',
    },
    en: {
      loadError: 'Could not load topic details',
      topicFollowed: 'Topic added to your interests',
      topicUnfollowed: 'Unfollowed topic',
      roomFollowed: 'Added to your followed gatherings',
      roomUnfollowed: 'Unfollowed gathering',
      roomBookmarked: 'Added to bookmarks',
      roomUnbookmarked: 'Removed from bookmarks',
      loading: 'Loading topic details...',
      notFound: 'Topic not found',
      backExplore: 'Back to Explore',
      back: 'Back',
      badgeLabel: 'Literary Topic',
      followers: 'followers',
      gatherings: 'salons',
      followingTopic: 'Following this topic',
      followTopic: 'Follow this topic',
      roomsTab: 'Salons',
      booksTab: 'Books',
      noRooms: 'No salons found in this topic yet.',
      noBooks: 'No books listed in this topic yet.',
    },
    ar: {
      loadError: 'تعذّر تحميل بيانات الموضوع',
      topicFollowed: 'تمت إضافة الموضوع إلى اهتماماتك',
      topicUnfollowed: 'تم إلغاء متابعة الموضوع',
      roomFollowed: 'تمت الإضافة إلى المجالس المتابَعة',
      roomUnfollowed: 'تم إلغاء متابعة المجلس',
      roomBookmarked: 'تمت الإضافة إلى المحفوظات',
      roomUnbookmarked: 'تمت الإزالة من المحفوظات',
      loading: 'جارٍ تحميل بيانات الموضوع...',
      notFound: 'الموضوع المطلوب غير موجود',
      backExplore: 'العودة إلى الاستكشاف',
      back: 'رجوع',
      badgeLabel: 'مجال أدبي',
      followers: 'متابع',
      gatherings: 'مجلس',
      followingTopic: 'تتابع هذا الموضوع',
      followTopic: 'متابعة هذا الموضوع',
      roomsTab: 'المجالس',
      booksTab: 'الكتب',
      noRooms: 'لا توجد مجالس في هذا الموضوع حالياً.',
      noBooks: 'لا توجد كتب مسجّلة في هذا الموضوع حالياً.',
    },
  }[locale];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 2800);
  };

  useEffect(() => {
    const loadTopicData = async () => {
      if (!topicId) return;
      setIsLoading(true);
      try {
        const foundTopic = await TopicService.getTopicById(topicId);
        setTopic(foundTopic);

        const [topicRooms, topicBooks] = await Promise.all([
          RoomService.getRoomsByTopicId(topicId),
          BookService.getBooks({ topicId }),
        ]);

        setRooms(topicRooms);
        setBooks(topicBooks);
      } catch {
        showToast(copy.loadError);
      } finally {
        setIsLoading(false);
      }
    };

    loadTopicData();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [topicId, copy.loadError]);

  const handleToggleFollow = () => {
    if (!topic) return;
    const isNowFollowed = TopicService.toggleFollowTopic(topic.id, currentUser.id);
    setTopic((prev) =>
      prev
        ? {
            ...prev,
            isFollowed: isNowFollowed,
            followerCount: isNowFollowed
              ? prev.followerCount + 1
              : Math.max(0, prev.followerCount - 1),
          }
        : null
    );
    showToast(isNowFollowed ? copy.topicFollowed : copy.topicUnfollowed);
  };

  const handleToggleFollowRoom = async (roomId: string) => {
    const isNowFollowed = await RoomService.toggleFollowRoom(roomId, currentUser.id);
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              isFollowed: isNowFollowed,
              followerCount: isNowFollowed
                ? r.followerCount + 1
                : Math.max(0, r.followerCount - 1),
            }
          : r
      )
    );
    setActiveRoomDetails((prev) =>
      prev && prev.id === roomId
        ? {
            ...prev,
            isFollowed: isNowFollowed,
            followerCount: isNowFollowed
              ? prev.followerCount + 1
              : Math.max(0, prev.followerCount - 1),
          }
        : prev
    );
    showToast(isNowFollowed ? copy.roomFollowed : copy.roomUnfollowed);
  };

  const handleToggleBookmarkRoom = (roomId: string) => {
    const isNowBookmarked = RoomService.toggleBookmarkRoom(roomId, currentUser.id);
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? { ...r, isBookmarked: isNowBookmarked } : r))
    );
    setActiveRoomDetails((prev) =>
      prev && prev.id === roomId ? { ...prev, isBookmarked: isNowBookmarked } : prev
    );
    showToast(isNowBookmarked ? copy.roomBookmarked : copy.roomUnbookmarked);
  };

  const handleToggleLikeRoom = (roomId: string) => {
    const isNowLiked = RoomService.toggleLikeRoom(roomId);
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              isLiked: isNowLiked,
              likesCount: isNowLiked ? r.likesCount + 1 : Math.max(0, r.likesCount - 1),
            }
          : r
      )
    );
    setActiveRoomDetails((prev) =>
      prev && prev.id === roomId
        ? {
            ...prev,
            isLiked: isNowLiked,
            likesCount: isNowLiked ? prev.likesCount + 1 : Math.max(0, prev.likesCount - 1),
          }
        : prev
    );
  };

  if (isLoading) {
    return (
      <div
        className="min-h-screen bg-transparent flex flex-col items-center justify-center p-6 text-center select-none"
        dir={direction}
      >
        <div className="w-12 h-12 rounded-2xl border flex items-center justify-center animate-bounce mb-3 shadow-md bg-[#FAF8F5] dark:bg-[#1B2735] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
          <Hash className="w-6 h-6 stroke-[2]" />
        </div>
        <p className="text-sm font-bold text-[#26364A] dark:text-[#F5F0E6]">
          {copy.loading}
        </p>
      </div>
    );
  }

  if (!topic) {
    return (
      <div
        className="min-h-screen bg-transparent flex flex-col items-center justify-center p-6 text-center select-none"
        dir={direction}
      >
        <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4 border bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border-[#E5DFD3] dark:border-[#2F435C]">
          <Hash className="w-8 h-8 stroke-[1.8]" />
        </div>
        <h2 className="text-lg font-black text-[#26364A] dark:text-[#F5F0E6]">
          {copy.notFound}
        </h2>
        <button
          type="button"
          onClick={() => navigate(webPath('/explore'))}
          className="mt-5 px-5 py-2.5 rounded-[18px] text-xs font-bold shadow-md bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] transition"
        >
          {copy.backExplore}
        </button>
      </div>
    );
  }

  const displayTopic = localizeTopic(topic, locale);
  const IconComponent = TOPIC_ICON_MAP[displayTopic.iconKey || 'BookOpen'] || BookOpen;

  return (
    <div
      className={`min-h-screen bg-transparent select-none ${
        isWebMode
          ? 'pb-24 lg:pb-12 pt-5 px-4 sm:px-6 lg:px-8 max-w-[1320px] mx-auto'
          : 'pb-32 pt-3 px-4 sm:px-5 max-w-lg mx-auto'
      }`}
      dir={direction}
    >
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/50">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Top Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(webPath('/explore')))}
          className={`h-10 rounded-full shadow-xs border flex items-center justify-center transition active:scale-95 cursor-pointer bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9FAFC2] hover:text-[#26364A] dark:hover:text-[#F5F0E6] hover:border-[#C1A46B] ${
            isWebMode ? 'px-4 gap-2' : 'w-10'
          }`}
          aria-label={copy.back}
        >
          <BackArrow className="w-5 h-5 stroke-[2]" />
          {isWebMode && <span className="text-xs font-bold">{copy.back}</span>}
        </button>

        <span className="text-xs font-extrabold text-[#758496] dark:text-[#9FAFC2]">
          {copy.badgeLabel}
        </span>
      </div>

      {/* Topic Banner Card */}
      <div className="relative p-5 sm:p-7 rounded-[32px] border shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] overflow-hidden mb-6 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
        <div className="absolute top-0 start-0 w-44 h-44 rounded-full blur-3xl pointer-events-none bg-[#C1A46B]/15 dark:bg-[#C1A46B]/10" />

        <div
          className={`relative z-10 flex ${
            isWebMode
              ? 'flex-col md:flex-row md:items-center md:justify-between gap-5 text-center md:text-start'
              : 'flex-col items-center text-center space-y-3'
          }`}
        >
          <div
            className={`flex ${
              isWebMode ? 'flex-col md:flex-row items-center gap-4' : 'flex-col items-center space-y-3'
            }`}
          >
            <div className="w-18 h-18 rounded-[24px] border-2 flex items-center justify-center shadow-md shrink-0 bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
              <IconComponent className="w-9 h-9 stroke-[2]" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#26364A] dark:text-[#F5F0E6]">
                {displayTopic.name}
              </h1>
              {displayTopic.description && (
                <p
                  className={`text-xs sm:text-sm max-w-xl leading-relaxed text-[#4B627F] dark:text-[#9FAFC2] ${
                    isWebMode ? '' : 'mx-auto'
                  }`}
                >
                  {displayTopic.description}
                </p>
              )}

              {/* Stats Badges */}
              <div
                className={`flex items-center gap-3 text-xs font-bold pt-1 ${
                  isWebMode ? 'justify-center md:justify-start' : 'justify-center'
                }`}
              >
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
                  <Users className="w-3.5 h-3.5 text-[#C1A46B]" />
                  <span className="tabular-nums">
                    {formatNumber(displayTopic.followerCount)} {copy.followers}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border bg-white dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] border-[#E5DFD3] dark:border-[#2F435C]">
                  <Radio className="w-3.5 h-3.5 text-[#C1A46B]" />
                  <span className="tabular-nums">
                    {formatNumber(rooms.length || displayTopic.roomCount)} {copy.gatherings}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Follow Button */}
          <button
            type="button"
            onClick={handleToggleFollow}
            className={`px-6 py-2.5 rounded-[18px] text-xs font-black transition-all flex items-center justify-center gap-2 active:scale-95 shadow-md shrink-0 ${
              displayTopic.isFollowed
                ? 'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]'
                : 'bg-[#26364A] hover:bg-[#1C2A3B] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]'
            }`}
          >
            {displayTopic.isFollowed ? (
              <>
                <Check className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                <span>{copy.followingTopic}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 stroke-[3] text-[#D4BC84] dark:text-[#141B24]" />
                <span>{copy.followTopic}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Segmented Control Tabs */}
      <div
        className={`flex p-1 rounded-[20px] mb-6 border bg-[#F2EEE5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] ${
          isWebMode ? 'max-w-md' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab('rooms')}
          className={`flex-1 py-2 text-xs font-black rounded-[16px] transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'rooms'
              ? 'bg-white dark:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6] shadow-xs'
              : 'text-[#4B627F] dark:text-[#9FAFC2] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <Radio className="w-3.5 h-3.5 text-[#C1A46B]" />
          <span>
            {copy.roomsTab} ({formatNumber(rooms.length)})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('books')}
          className={`flex-1 py-2 text-xs font-black rounded-[16px] transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'books'
              ? 'bg-white dark:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6] shadow-xs'
              : 'text-[#4B627F] dark:text-[#9FAFC2] hover:text-[#26364A] dark:hover:text-[#F5F0E6]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-[#C1A46B]" />
          <span>
            {copy.booksTab} ({formatNumber(books.length)})
          </span>
        </button>
      </div>

      {/* Content Area */}
      {activeTab === 'rooms' ? (
        <div
          className={isWebMode ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-3'}
        >
          {rooms.map((room) => (
            <RoomDiscoveryCard
              key={room.id}
              room={room}
              onEnterRoom={(id) => navigate(webPath(`/room/${id}`))}
              onOpenDetails={(r) => setActiveRoomDetails(r)}
              onToggleFollow={handleToggleFollowRoom}
            />
          ))}

          {rooms.length === 0 && (
            <div
              className={`p-8 text-center rounded-[28px] border border-dashed bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] ${
                isWebMode ? 'col-span-full' : ''
              }`}
            >
              <Radio className="w-8 h-8 mx-auto mb-2 opacity-70 text-[#C1A46B]" />
              <p className="text-xs font-bold text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.noRooms}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div
          className={`grid gap-3.5 sm:gap-4 ${
            isWebMode ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5' : 'grid-cols-2'
          }`}
        >
          {books.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              onClick={(id) => navigate(webPath(`/book/${id}`))}
              variant="grid"
            />
          ))}

          {books.length === 0 && (
            <div className="col-span-full p-8 text-center rounded-[28px] border border-dashed bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
              <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-70 text-[#C1A46B]" />
              <p className="text-xs font-bold text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.noBooks}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Room Details Modal */}
      {activeRoomDetails && (
        <RoomDetailsModal
          room={activeRoomDetails}
          isOpen={!!activeRoomDetails}
          onClose={() => setActiveRoomDetails(null)}
          onJoinRoom={(roomId: string) => navigate(webPath(`/room/${roomId}`))}
          onEnterLiveAudioRoom={() => navigate(webPath(`/room/${activeRoomDetails.id}`))}
          onToggleFollow={handleToggleFollowRoom}
          onToggleBookmark={handleToggleBookmarkRoom}
          onToggleLike={handleToggleLikeRoom}
        />
      )}
    </div>
  );
};
