import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Radio,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Bookmark,
  Bell,
  Check,
} from 'lucide-react';
import { CreateRoomModal } from '../components/modals/CreateRoomModal';
import { RoomDetailsModal } from '../components/modals/RoomDetailsModal';
import { RoomService } from '../services/room.service';
import { BookService } from '../services/book.service';
import { FeedRoomData } from '../services/mock/mockFeedData';
import { Book, DEFAULT_AVATAR, handleAvatarImgError, handleCoverImgError } from '../types';
import { BookCard } from '../components/explore/BookCard';
import { useCurrentUser } from '../core/user/UserContext';
import { usePublicProfile } from '../core/user/PublicProfileContext';
import { useWebRoute } from '../utils/webRoute';
import { getTopicLocalizedLabel } from '../utils/topics';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeRoom } from '../core/i18n/localizedCatalog';

export const RoomsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  const { openPublicProfile } = usePublicProfile();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  const [rooms, setRooms] = useState<FeedRoomData[]>([]);
  const [bookmarkedBooks, setBookmarkedBooks] = useState<Book[]>([]);
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'completed' | 'live' | 'scheduled' | 'followed' | 'bookmarked'
  >('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [activeRoomDetails, setActiveRoomDetails] = useState<FeedRoomData | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const copy = {
    fa: {
      title: 'هم‌نشینی‌ها و ذخیره‌شده‌ها',
      subtitle: 'روم‌های برگزارشده، گفت‌وگوهای زنده و نشان‌شده‌های شما',
      createRoom: 'ساخت اتاق',
      searchPlaceholder: 'جست‌وجوی عنوان روم، کتاب، یا موضوع...',
      tabAll: 'همه هم‌نشینی‌ها',
      tabCompleted: 'برگزارشده (آرشیو)',
      tabLive: 'هم‌اکنون زنده',
      tabScheduled: 'زمان‌بندی‌شده',
      tabFollowed: 'دنبال‌شده‌های من',
      tabBookmarked: 'نشان‌شده‌ها',
      featuredLive: 'اتاق زنده برگزیده',
      liveNowBadge: 'هم‌اکنون زنده',
      inDialogue: 'نفر در حال گفت‌وگو',
      defaultTopic: 'روان‌شناسی',
      hostPrefix: 'میزبان:',
      enterRoom: 'ورود به اتاق',
      listLive: 'اتاق‌های زنده صوتی',
      listCompleted: 'روم‌های برگزارشده و آرشیو هم‌نشینی‌ها',
      listScheduled: 'هم‌نشینی‌های زمان‌بندی‌شده',
      listFollowed: 'هم‌نشینی‌های دنبال‌شده شما',
      listBookmarked: 'هم‌نشینی‌های نشان‌شده شما',
      listAll: 'هم‌نشینی‌های لایبروم',
      endedBadge: 'روم برگزارشده',
      scheduledBadge: 'زمان‌بندی‌شده',
      defaultCategory: 'ادبیات',
      sampleArchive: 'آرشیو نمونه',
      bookPrefix: 'کتاب:',
      summaryPrefix: 'چکیده:',
      participantsWord: 'شرکت‌کننده',
      followersWord: 'دنبال‌کننده',
      bookmarkAria: 'نشان کردن اتاق',
      reminderActive: 'یادآوری فعال',
      reminder: 'یادآوری',
      enterSession: 'ورود به هم‌نشینی',
      summaryBtn: 'خلاصه روم',
      detailsBtn: 'مشاهده جزئیات',
      emptyTitle: 'هیچ هم‌نشینی در این بخش یافت نشد',
      emptyHint: 'شما می‌توانید نخستین کسی باشید که برای کتاب مورد علاقه خود هم‌نشینی صوتی تشکیل می‌دهد.',
      hostNew: 'میزبانی هم‌نشینی جدید',
      savedBooksTitle: 'کتاب‌های نشان‌شده شما',
    },
    en: {
      title: 'Gatherings & Saved',
      subtitle: 'Recorded salons, live conversations, and your bookmarked library',
      createRoom: 'Create Room',
      searchPlaceholder: 'Search room title, book, or topic...',
      tabAll: 'All Salons',
      tabCompleted: 'Recorded Archive',
      tabLive: 'Live Now',
      tabScheduled: 'Scheduled',
      tabFollowed: 'Following',
      tabBookmarked: 'Bookmarked',
      featuredLive: 'Featured Live Salon',
      liveNowBadge: 'Live Now',
      inDialogue: 'participants live',
      defaultTopic: 'Psychology',
      hostPrefix: 'Host:',
      enterRoom: 'Enter Room',
      listLive: 'Live Audio Rooms',
      listCompleted: 'Recorded Gatherings & Archive',
      listScheduled: 'Scheduled Gatherings',
      listFollowed: 'Your Followed Salons',
      listBookmarked: 'Your Bookmarked Salons',
      listAll: 'LibRoom Salons',
      endedBadge: 'Recorded',
      scheduledBadge: 'Scheduled',
      defaultCategory: 'Literature',
      sampleArchive: 'Sample Archive',
      bookPrefix: 'Book:',
      summaryPrefix: 'Summary:',
      participantsWord: 'participants',
      followersWord: 'followers',
      bookmarkAria: 'Bookmark room',
      reminderActive: 'Reminder On',
      reminder: 'Remind Me',
      enterSession: 'Enter Salon',
      summaryBtn: 'Summary',
      detailsBtn: 'Details',
      emptyTitle: 'No gatherings found here',
      emptyHint: 'Be the first host to start a live literary salon for your favorite book.',
      hostNew: 'Host a New Salon',
      savedBooksTitle: 'Your Bookmarked Books',
    },
    ar: {
      title: 'المجالس والمحفوظات',
      subtitle: 'الجلسات المسجّلة والحوارات المباشرة ومكتبتك المحفوظة',
      createRoom: 'إنشاء مجلس',
      searchPlaceholder: 'ابحث عن عنوان المجلس أو الكتاب أو الموضوع...',
      tabAll: 'كل المجالس',
      tabCompleted: 'الجلسات المسجّلة',
      tabLive: 'مباشر الآن',
      tabScheduled: 'مجدول',
      tabFollowed: 'التي أتابعها',
      tabBookmarked: 'المحفوظة',
      featuredLive: 'مجلس مباشر مميّز',
      liveNowBadge: 'مباشر الآن',
      inDialogue: 'مشاركاً في الحوار',
      defaultTopic: 'علم النفس',
      hostPrefix: 'المضيف:',
      enterRoom: 'دخول المجلس',
      listLive: 'المجالس الصوتية المباشرة',
      listCompleted: 'الجلسات المسجّلة والأرشيف',
      listScheduled: 'المجالس المجدولة',
      listFollowed: 'المجالس التي تتابعها',
      listBookmarked: 'المجالس المحفوظة',
      listAll: 'مجالس لايبروم',
      endedBadge: 'جلسة مسجّلة',
      scheduledBadge: 'مجدول',
      defaultCategory: 'الأدب',
      sampleArchive: 'أرشيف نموذجي',
      bookPrefix: 'الكتاب:',
      summaryPrefix: 'الملخص:',
      participantsWord: 'مشارك',
      followersWord: 'متابع',
      bookmarkAria: 'حفظ المجلس',
      reminderActive: 'التذكير مفعّل',
      reminder: 'تذكير',
      enterSession: 'دخول المجلس',
      summaryBtn: 'ملخص المجلس',
      detailsBtn: 'عرض التفاصيل',
      emptyTitle: 'لا توجد مجالس في هذا القسم',
      emptyHint: 'يمكنك أن تكون أول من يستضيف مجلساً صوتياً حول كتابك المفضل.',
      hostNew: 'استضافة مجلس جديد',
      savedBooksTitle: 'كتبك المحفوظة',
    },
  }[locale];

  const loadData = async () => {
    const [list, savedBooks] = await Promise.all([
      RoomService.getFeedRooms(),
      BookService.getBookmarkedBooks(),
    ]);
    setRooms(list);
    setBookmarkedBooks(savedBooks);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateRoom = (data: Omit<FeedRoomData, 'id' | 'createdAt'>) => {
    const created = RoomService.createRoom(data, currentUser.id);
    loadData();
    if (created.status === 'live') {
      navigate(webPath(`/room/${created.id}`));
    }
  };

  const handleToggleFollowRoom = (roomId: string) => {
    const isNowFollowed = RoomService.toggleFollowRoom(roomId, currentUser.id);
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
  };

  const handleToggleBookmarkRoom = (roomId: string) => {
    const isNowBookmarked = RoomService.toggleBookmarkRoom(roomId, currentUser.id);
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? { ...r, isBookmarked: isNowBookmarked } : r))
    );
    setActiveRoomDetails((prev) =>
      prev && prev.id === roomId ? { ...prev, isBookmarked: isNowBookmarked } : prev
    );
  };

  const handleToggleLikeRoom = (roomId: string) => {
    const isNowLiked = RoomService.toggleLikeRoom(roomId, currentUser.id);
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

  const filteredRooms = rooms.filter((r) => {
    if (r.status === 'cancelled') return false;
    if (activeFilter === 'completed' && r.status !== 'ended' && r.status !== 'completed')
      return false;
    if (activeFilter === 'live' && r.status !== 'live') return false;
    if (activeFilter === 'scheduled' && r.status !== 'scheduled') return false;
    if (activeFilter === 'followed' && !r.isFollowed) return false;
    if (activeFilter === 'bookmarked' && !r.isBookmarked) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const loc = localizeRoom(r, locale);
      return (
        loc.title.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        (loc.subtitle && loc.subtitle.toLowerCase().includes(q)) ||
        (loc.bookSnapshot?.title && loc.bookSnapshot.title.toLowerCase().includes(q)) ||
        (loc.categoryName &&
          (loc.categoryName.toLowerCase().includes(q) ||
            getTopicLocalizedLabel(loc.categoryName, locale).toLowerCase().includes(q)))
      );
    }
    return true;
  });

  const rawFeaturedLiveRoom = rooms.find((r) => r.status === 'live');
  const featuredLiveRoom = rawFeaturedLiveRoom ? localizeRoom(rawFeaturedLiveRoom, locale) : null;

  const filterTabs: { id: typeof activeFilter; label: string }[] = [
    { id: 'all', label: copy.tabAll },
    { id: 'completed', label: copy.tabCompleted },
    { id: 'live', label: copy.tabLive },
    { id: 'scheduled', label: copy.tabScheduled },
    { id: 'followed', label: copy.tabFollowed },
    { id: 'bookmarked', label: copy.tabBookmarked },
  ];

  return (
    <div
      className={`min-h-screen bg-transparent select-none ${
        isWebMode
          ? 'pb-24 lg:pb-12 pt-5 px-4 sm:px-6 lg:px-8 max-w-[1380px] mx-auto'
          : 'pb-28 px-4 pt-4 max-w-lg md:max-w-2xl lg:max-w-4xl mx-auto'
      }`}
      dir={direction}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <div>
            <h1
              className={`font-black tracking-tight flex items-center gap-2 text-[#26364A] dark:text-[#F5F0E6] ${
                isWebMode ? 'text-2xl lg:text-[26px]' : 'text-xl'
              }`}
            >
              <Radio className="w-5 h-5 text-[#C1A46B]" />
              {copy.title}
            </h1>
            <p className="text-xs mt-0.5 text-[#4B627F] dark:text-[#9FAFC2]">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="px-4 py-2 rounded-[18px] text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition bg-[#26364A] hover:bg-[#1C2A3B] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
        >
          <Plus className="w-4 h-4 text-[#D4BC84] dark:text-[#141B24]" />
          <span>{copy.createRoom}</span>
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div
        className={
          isWebMode ? 'flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-6' : ''
        }
      >
        <div className={`relative ${isWebMode ? 'lg:w-96' : 'mb-4'}`}>
          <input
            type="text"
            placeholder={copy.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full ps-4 pe-10 py-2.5 rounded-[18px] border text-xs outline-none shadow-2xs bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] placeholder:text-[#758496] dark:placeholder:text-[#9EAAB8] focus:border-[#C1A46B]"
          />
          <Search className="w-4 h-4 absolute end-3.5 top-2.5 text-[#758496] dark:text-[#9EAAB8]" />
        </div>

        {/* Filter Tabs */}
        <div
          className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 ${
            isWebMode ? '' : 'mb-5'
          }`}
        >
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-[18px] text-xs font-bold shrink-0 transition ${
                activeFilter === tab.id
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
                  : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Featured Live Room */}
      {featuredLiveRoom && (activeFilter === 'all' || activeFilter === 'live') && !searchQuery && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-bold text-[#4B627F] dark:text-[#9FAFC2]">
              {copy.featuredLive}
            </span>
            <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg border text-[#87672B] dark:text-[#D4BC84] bg-[#FAF8F5] dark:bg-[#26364A] border-[#C1A46B]/40">
              <span className="w-1.5 h-1.5 rounded-full animate-ping bg-[#C1A46B]" />
              {copy.liveNowBadge}
            </span>
          </div>

          <div
            onClick={() => navigate(webPath(`/room/${featuredLiveRoom.id}`))}
            className="relative overflow-hidden rounded-[28px] p-5 sm:p-6 text-white shadow-xl cursor-pointer group active:scale-[0.99] transition-all hover:shadow-2xl border bg-gradient-to-br from-[#1C2A3B] via-[#26364A] to-[#324963] border-[#C1A46B]/40"
          >
            <div className="absolute top-0 end-0 w-48 h-48 rounded-full blur-2xl pointer-events-none bg-[#C1A46B]/20" />
            <div className="absolute bottom-0 start-0 w-48 h-48 rounded-full blur-2xl pointer-events-none bg-[#4B627F]/30" />

            <div className="flex items-center justify-between mb-3 relative z-10">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-md shadow-sm bg-[#C1A46B] text-[#141B24]">
                  LIVE
                </span>
                <span className="text-xs font-bold tabular-nums text-[#E5DFD3]">
                  {formatNumber(featuredLiveRoom.memberCount || 1)} {copy.inDialogue}
                </span>
              </div>
              <span className="text-xs font-bold flex items-center gap-1 text-[#D4BC84]">
                <Sparkles className="w-3.5 h-3.5" />
                {getTopicLocalizedLabel(featuredLiveRoom.categoryName, locale) || copy.defaultTopic}
              </span>
            </div>

            <div className="flex gap-4 items-center my-3 relative z-10">
              <img
                src={featuredLiveRoom.coverImageUrl || '/covers/white-nights.jpg'}
                alt={featuredLiveRoom.title}
                referrerPolicy="no-referrer"
                onError={handleCoverImgError}
                className="w-16 h-22 sm:w-20 sm:h-28 rounded-xl object-cover shadow-lg border border-white/20 shrink-0"
              />

              <div className="flex-1">
                <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug transition-colors group-hover:text-[#D4BC84]">
                  {featuredLiveRoom.title}
                </h2>
                <p className="text-xs sm:text-sm text-white/80 line-clamp-2 mt-1 leading-relaxed">
                  {featuredLiveRoom.description || featuredLiveRoom.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-white/10 mt-3 relative z-10">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (featuredLiveRoom.hostUser?.id) {
                    openPublicProfile(featuredLiveRoom.hostUser, { mode: 'preview' });
                  }
                }}
                className="flex items-center gap-2 hover:opacity-90 transition cursor-pointer"
              >
                <img
                  src={featuredLiveRoom.hostUser.photoURL || DEFAULT_AVATAR}
                  alt={featuredLiveRoom.hostUser.displayName}
                  referrerPolicy="no-referrer"
                  onError={handleAvatarImgError}
                  className="w-7 h-7 rounded-full border border-white object-cover"
                />
                <span className="text-xs text-white hover:underline">
                  {copy.hostPrefix} {featuredLiveRoom.hostUser.displayName}
                </span>
              </button>

              <span className="flex items-center gap-1 px-4 py-1.5 rounded-[18px] font-black text-xs shadow-md transition-all bg-[#C1A46B] text-[#141B24]">
                <span>{copy.enterRoom}</span>
                <Chevron className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Rooms List */}
      <div className="space-y-3">
        <span className="text-xs font-bold block mb-1 text-[#4B627F] dark:text-[#9FAFC2]">
          {activeFilter === 'live'
            ? copy.listLive
            : activeFilter === 'completed'
            ? copy.listCompleted
            : activeFilter === 'scheduled'
            ? copy.listScheduled
            : activeFilter === 'followed'
            ? copy.listFollowed
            : activeFilter === 'bookmarked'
            ? copy.listBookmarked
            : `${copy.listAll} (${formatNumber(filteredRooms.length)})`}
        </span>

        <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${isWebMode ? 'lg:grid-cols-3' : ''}`}>
          {filteredRooms.map((rawRoom) => {
            const room = localizeRoom(rawRoom, locale);
            const isLive = room.status === 'live';
            const isCompleted = room.status === 'ended' || room.status === 'completed';

            return (
              <div
                key={room.id}
                onClick={() => setActiveRoomDetails(rawRoom)}
                className="p-4.5 rounded-[28px] border shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] cursor-pointer active:scale-[0.99] transition-all flex flex-col justify-between bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      {isLive ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 text-[#87672B] dark:text-[#D4BC84] bg-[#F2EEE5] dark:bg-[#26364A] border-[#C1A46B]/40">
                          <span className="w-1.5 h-1.5 rounded-full animate-ping bg-[#C1A46B]" />
                          {copy.liveNowBadge}
                        </span>
                      ) : isCompleted ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 text-[#26364A] dark:text-[#F5F0E6] bg-[#F2EEE5] dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C]">
                          <Check className="w-3 h-3 text-[#C1A46B]" />
                          {copy.endedBadge}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 text-[#4B627F] dark:text-[#D4BC84] bg-[#F2EEE5] dark:bg-[#26364A] border-[#C1A46B]/25">
                          <Clock className="w-3 h-3 text-[#C1A46B]" />
                          {copy.scheduledBadge}
                        </span>
                      )}
                      <span className="text-xs text-[#758496] dark:text-[#9FAFC2]">
                        {getTopicLocalizedLabel(room.categoryName, locale) || copy.defaultCategory}
                      </span>
                      {room.isSeed && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
                          {copy.sampleArchive}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-black leading-snug text-[#26364A] dark:text-[#F5F0E6]">
                      {room.title}
                    </h3>

                    <div className="text-xs line-clamp-1 text-[#4B627F] dark:text-[#9FAFC2] flex items-center gap-1">
                      <span className="truncate">
                        {copy.bookPrefix} {room.bookSnapshot?.title || 'LibRoom'}
                      </span>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (room.hostUser?.id) {
                            openPublicProfile(room.hostUser, { mode: 'preview' });
                          }
                        }}
                        className="font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline truncate cursor-pointer"
                      >
                        {copy.hostPrefix} {room.hostUser?.displayName}
                      </button>
                    </div>

                    {isCompleted && room.sessionSummary && (
                      <p className="text-[11px] line-clamp-2 pt-1 leading-relaxed text-[#4B627F] dark:text-[#9FAFC2]">
                        {copy.summaryPrefix} {room.sessionSummary}
                      </p>
                    )}
                  </div>

                  <img
                    src={room.coverImageUrl || '/covers/white-nights.jpg'}
                    alt={room.title}
                    referrerPolicy="no-referrer"
                    onError={handleCoverImgError}
                    className="w-14 h-20 rounded-xl object-cover border shrink-0 shadow-2xs border-[#E5DFD3] dark:border-[#2F435C]"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 mt-3 border-t text-[11px] border-[#E5DFD3] dark:border-[#2F435C] text-[#758496] dark:text-[#9FAFC2]">
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums">
                      {isLive
                        ? `${formatNumber(room.memberCount || 1)} ${copy.participantsWord}`
                        : isCompleted
                        ? `${formatNumber(room.memberCount || 30)} ${copy.participantsWord}${
                            room.activityText ? ` • ${room.activityText}` : ''
                          }`
                        : `${formatNumber(room.followerCount || 0)} ${copy.followersWord}`}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleBookmarkRoom(room.id);
                      }}
                      className={`p-1.5 rounded-lg border transition ${
                        room.isBookmarked
                          ? 'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/50'
                          : 'bg-white dark:bg-[#141B24] text-[#758496] dark:text-[#9EAAB8] border-[#E5DFD3] dark:border-[#2F435C]'
                      }`}
                      aria-label={copy.bookmarkAria}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${room.isBookmarked ? 'fill-current' : ''}`} />
                    </button>

                    {!isLive && !isCompleted && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFollowRoom(room.id);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition ${
                          room.isFollowed
                            ? 'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40'
                            : 'bg-white dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] border-[#E5DFD3] dark:border-[#2F435C]'
                        }`}
                      >
                        {room.isFollowed ? (
                          <Check className="w-3 h-3 text-[#87672B] dark:text-[#D4BC84]" />
                        ) : (
                          <Bell className="w-3 h-3 text-[#C1A46B]" />
                        )}
                        <span>{room.isFollowed ? copy.reminderActive : copy.reminder}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isLive) {
                        navigate(webPath(`/room/${room.id}`));
                      } else {
                        setActiveRoomDetails(rawRoom);
                      }
                    }}
                    className="text-xs font-black hover:underline flex items-center gap-1 shrink-0 text-[#87672B] dark:text-[#D4BC84]"
                  >
                    <span>
                      {isLive ? copy.enterSession : isCompleted ? copy.summaryBtn : copy.detailsBtn}
                    </span>
                    <Chevron className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {filteredRooms.length === 0 && (
          <div className="p-10 rounded-[28px] border text-center space-y-3 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
            <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]">
              <Radio className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
              {copy.emptyTitle}
            </h4>
            <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
              {copy.emptyHint}
            </p>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="px-4 py-2 rounded-[18px] text-xs font-bold shadow-xs bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] transition"
            >
              {copy.hostNew}
            </button>
          </div>
        )}
      </div>

      {/* Bookmarked Books Section */}
      {activeFilter === 'bookmarked' && bookmarkedBooks.length > 0 && (
        <div className="mt-8 space-y-3">
          <span className="text-xs font-bold block mb-1 text-[#4B627F] dark:text-[#9FAFC2]">
            {copy.savedBooksTitle} ({formatNumber(bookmarkedBooks.length)})
          </span>
          <div
            className={`grid grid-cols-2 sm:grid-cols-3 gap-4 ${
              isWebMode ? 'md:grid-cols-4 lg:grid-cols-5' : 'md:grid-cols-4'
            }`}
          >
            {bookmarkedBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onClick={(id) => navigate(webPath(`/book/${id}`))}
                variant="grid"
              />
            ))}
          </div>
        </div>
      )}

      {/* Create Room Modal */}
      {isCreateModalOpen && (
        <CreateRoomModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onCreateRoom={handleCreateRoom}
        />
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
