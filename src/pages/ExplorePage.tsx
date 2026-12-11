/**
 * KetabGap - ExplorePage Component
 * Comprehensive Discovery & Search Hub for Books, Topics, Gatherings, and Authors.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Compass,
  Radio,
  BookOpen,
  Hash,
  Users,
  Sparkles,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { SearchBar } from '../components/explore/SearchBar';
import { BookCard } from '../components/explore/BookCard';
import { TopicCard } from '../components/explore/TopicCard';
import { RoomDiscoveryCard } from '../components/explore/RoomDiscoveryCard';
import { PublicUserCard } from '../components/explore/PublicUserCard';
import { CuratedShelf } from '../components/explore/CuratedShelf';
import { RoomDetailsModal } from '../components/modals/RoomDetailsModal';
import { CreateRoomModal } from '../components/modals/CreateRoomModal';

import { BookService, VERIFIED_BOOK_CATALOG } from '../services/book.service';
import { TopicService } from '../services/topic.service';
import { RoomService } from '../services/room.service';
import { SearchService, UnifiedSearchResults } from '../services/search.service';
import { PublicProfileService } from '../services/publicProfile.service';
import { FeedRoomData } from '../services/mock/mockFeedData';
import { Topic } from '../types';
import { PublicUserSummary } from '../types/user';
import { useCurrentUser } from '../core/user/UserContext';
import { usePublicProfile } from '../core/user/PublicProfileContext';
import { useWebRoute } from '../utils/webRoute';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeBook } from '../core/i18n/localizedCatalog';

type ExploreCategory = 'all' | 'people' | 'books' | 'rooms' | 'topics' | 'authors';
type RoomSubFilter = 'completed' | 'live' | 'scheduled' | 'popular' | 'recent';

export const ExplorePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser } = useCurrentUser();
  const { openPublicProfile } = usePublicProfile();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, isRtl, formatNumber, t } = useI18n();
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  const copy = {
    fa: {
      loadError: 'خطا در فراخوانی داده‌های کاوش',
      topicFollowed: 'موضوع به علاقه‌مندی‌ها اضافه شد',
      topicUnfollowed: 'دنبال کردن موضوع لغو شد',
      roomFollowed: 'به روم‌های دنبال‌شده افزوده شد',
      roomUnfollowed: 'دنبال کردن هم‌نشینی لغو شد',
      roomBookmarked: 'به نشان‌شده‌ها افزوده شد',
      roomUnbookmarked: 'از نشان‌شده‌ها حذف شد',
      roomCreated: 'اتاق هم‌نشینی شما با موفقیت ایجاد گردید',
      title: 'کاوش و کشف',
      subtitle: 'کتاب‌ها، قلمروها و هم‌نشینی‌های زنده',
      allResults: 'همه نتایج',
      people: 'افراد',
      books: 'کتاب‌ها',
      rooms: 'هم‌نشینی‌ها',
      topics: 'موضوعات',
      authors: 'نویسندگان',
      searching: 'در حال جستجو میان کتاب‌ها و هم‌نشینی‌ها...',
      noResultsTitle: `نتیجه‌ای برای «${searchQueryPlaceholder()}» یافت نشد`,
      noResultsHint: 'لطفاً املای واژه را بررسی کنید، یا عبارتی کلی‌تر مانند نام نویسنده یا موضوع را جستجو نمایید.',
      clearSearch: 'پاک‌کردن جستجو',
      peopleAndHosts: 'افراد و میزبان‌ها',
      literaryRooms: 'هم‌نشینی‌های گفت‌وگو',
      topicsHeading: 'قلمروها و موضوعات',
      all: 'همه',
      peopleTitle: 'افراد و میزبان‌های لایبروم',
      topicsTitle: 'قلمروها و موضوعات گفت‌وگو',
      topicsSub: 'دنبال‌کردن حوزه‌های مورد علاقه و دریافت روم‌ها',
      allTopicsBtn: 'همه موضوعات',
      roomsTitle: 'هم‌نشینی‌های لایبروم',
      roomsSub: 'اتاق‌های صوتی فعال و زمان‌بندی‌شده',
      filterCompleted: 'برگزارشده',
      filterPopular: 'محبوب‌ترین‌ها',
      filterRecent: 'تازه‌ها',
      filterLive: 'زنده',
      filterScheduled: 'آینده',
      booksTreasury: 'گنجینه کتاب‌های لایبروم',
      workUnit: 'اثر',
      workInKetabGap: 'اثر در لایبروم',
      workInCatalog: 'اثر در کاتالوگ',
      authorsTitle: 'نویسندگان برجسته',
      authorsSub: 'خالقان شاهکارهای ادبی و فکری',
      viewWorks: 'مشاهده آثار',
    },
    en: {
      loadError: 'Could not load discovery data',
      topicFollowed: 'Topic added to your interests',
      topicUnfollowed: 'Unfollowed topic',
      roomFollowed: 'Added to your followed gatherings',
      roomUnfollowed: 'Unfollowed gathering',
      roomBookmarked: 'Added to bookmarks',
      roomUnbookmarked: 'Removed from bookmarks',
      roomCreated: 'Your audio gathering was created',
      title: 'Explore & Discover',
      subtitle: 'Books, literary topics, hosts, and live salons',
      allResults: 'All Results',
      people: 'Readers',
      books: 'Books',
      rooms: 'Salons',
      topics: 'Topics',
      authors: 'Authors',
      searching: 'Searching across books and literary salons...',
      noResultsTitle: `No results found for “${searchQueryPlaceholder()}”`,
      noResultsHint: 'Check your spelling or try a broader term like an author name or topic.',
      clearSearch: 'Clear search',
      peopleAndHosts: 'Readers & Hosts',
      literaryRooms: 'Literary Salons',
      topicsHeading: 'Topics & Genres',
      all: 'All',
      peopleTitle: 'Readers & Hosts on LibRoom',
      topicsTitle: 'Topics & Literary Genres',
      topicsSub: 'Follow subjects you love to never miss a salon',
      allTopicsBtn: 'All Topics',
      roomsTitle: 'LibRoom Salons',
      roomsSub: 'Live voice rooms, upcoming schedules, and archives',
      filterCompleted: 'Recorded',
      filterPopular: 'Popular',
      filterRecent: 'Recent',
      filterLive: 'Live',
      filterScheduled: 'Upcoming',
      booksTreasury: 'LibRoom Book Library',
      workUnit: 'titles',
      workInKetabGap: 'titles on LibRoom',
      workInCatalog: 'titles in catalog',
      authorsTitle: 'Featured Authors',
      authorsSub: 'Creators of enduring literary and philosophical works',
      viewWorks: 'View Works',
    },
    ar: {
      loadError: 'تعذّر تحميل بيانات الاستكشاف',
      topicFollowed: 'تمت إضافة الموضوع إلى اهتماماتك',
      topicUnfollowed: 'تم إلغاء متابعة الموضوع',
      roomFollowed: 'تمت الإضافة إلى المجالس المتابَعة',
      roomUnfollowed: 'تم إلغاء متابعة المجلس',
      roomBookmarked: 'تمت الإضافة إلى المحفوظات',
      roomUnbookmarked: 'تمت الإزالة من المحفوظات',
      roomCreated: 'تم إنشاء مجلسك الأدبي بنجاح',
      title: 'استكشاف واكتشاف',
      subtitle: 'الكتب والمجالات الأدبية والمجالس الصوتية',
      allResults: 'كل النتائج',
      people: 'القرّاء',
      books: 'الكتب',
      rooms: 'المجالس',
      topics: 'الموضوعات',
      authors: 'المؤلفون',
      searching: 'جارٍ البحث بين الكتب والمجالس...',
      noResultsTitle: `لم يتم العثور على نتائج لـ «${searchQueryPlaceholder()}»`,
      noResultsHint: 'تحقق من الإملاء أو جرّب كلمة أعمّ مثل اسم المؤلف أو الموضوع.',
      clearSearch: 'مسح البحث',
      peopleAndHosts: 'القرّاء والمضيفون',
      literaryRooms: 'مجالس النقاش',
      topicsHeading: 'المجالات والموضوعات',
      all: 'الكل',
      peopleTitle: 'قرّاء ومضيفو لايبروم',
      topicsTitle: 'الموضوعات والمجالات الأدبية',
      topicsSub: 'تابع مجالاتك المفضلة لتصلك أحدث المجالس',
      allTopicsBtn: 'كل الموضوعات',
      roomsTitle: 'مجالس لايبروم',
      roomsSub: 'الغرف الصوتية المباشرة والمجدولة والأرشيف',
      filterCompleted: 'مسجّل',
      filterPopular: 'الأكثر شعبية',
      filterRecent: 'الأحدث',
      filterLive: 'مباشر',
      filterScheduled: 'القادمة',
      booksTreasury: 'مكتبة كتب لايبروم',
      workUnit: 'عمل',
      workInKetabGap: 'عمل في لايبروم',
      workInCatalog: 'عمل في الفهرس',
      authorsTitle: 'أبرز المؤلفين',
      authorsSub: 'مبدعو الروائع الأدبية والفكرية',
      viewWorks: 'عرض الأعمال',
    },
  }[locale];

  function searchQueryPlaceholder() {
    return '{query}';
  }

  // Search state
  const initialQuery = searchParams.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searchResults, setSearchResults] = useState<UnifiedSearchResults | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [activeSearchFilter, setActiveSearchFilter] = useState<ExploreCategory>('all');

  // Discovery browse states
  const [browseCategory, setBrowseCategory] = useState<ExploreCategory>('all');
  const [roomFilter, setRoomFilter] = useState<RoomSubFilter>('completed');

  // Data states
  const [topics, setTopics] = useState<(Topic & { iconKey: string; isFollowed: boolean })[]>([]);
  const [allBooks, setAllBooks] = useState<typeof VERIFIED_BOOK_CATALOG>([]);
  const [liveRooms, setLiveRooms] = useState<FeedRoomData[]>([]);
  const [scheduledRooms, setScheduledRooms] = useState<FeedRoomData[]>([]);
  const [completedRooms, setCompletedRooms] = useState<FeedRoomData[]>([]);
  const [popularRooms, setPopularRooms] = useState<FeedRoomData[]>([]);
  const [publicUsers, setPublicUsers] = useState<PublicUserSummary[]>([]);

  // Modals & Notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeRoomDetails, setActiveRoomDetails] = useState<FeedRoomData | null>(null);
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 2800);
  }, []);

  // Load Initial Discovery Data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [
          fetchedTopics,
          fetchedBooks,
          fetchedLive,
          fetchedScheduled,
          fetchedCompleted,
          fetchedPopular,
          fetchedPeople,
        ] = await Promise.all([
          TopicService.getTopics(),
          BookService.getBooks(),
          RoomService.getLiveRooms(),
          RoomService.getScheduledRooms(),
          RoomService.getCompletedRooms(),
          RoomService.getPopularRooms(),
          PublicProfileService.getPublicUsers('', 40),
        ]);

        setTopics(fetchedTopics);
        setAllBooks(fetchedBooks);
        setLiveRooms(fetchedLive);
        setScheduledRooms(fetchedScheduled);
        setCompletedRooms(fetchedCompleted);
        setPopularRooms(fetchedPopular);
        setPublicUsers(fetchedPeople);
        if (fetchedLive.length > 0) {
          setRoomFilter('live');
        }
      } catch {
        showToast(copy.loadError);
      }
    };
    loadData();
  }, [showToast, copy.loadError]);

  // Execute Search Debounced
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const results = await SearchService.search(searchQuery, activeSearchFilter, locale);
        setSearchResults(results);
      } finally {
        setIsSearching(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [searchQuery, activeSearchFilter, locale]);

  // Curated book shelves localized
  const curatedShelves = useMemo(
    () => BookService.getCuratedShelves(allBooks, locale),
    [allBooks, locale]
  );

  // Localized authors derived from catalog
  const localizedAuthors = useMemo(() => {
    const authorMap = new Map<string, typeof VERIFIED_BOOK_CATALOG>();
    allBooks.forEach((book) => {
      const locBook = localizeBook(book, locale);
      locBook.authors.forEach((authorName) => {
        if (!authorMap.has(authorName)) {
          authorMap.set(authorName, []);
        }
        authorMap.get(authorName)!.push(book);
      });
    });
    return Array.from(authorMap.entries()).map(([name, books]) => ({
      name,
      bookCount: books.length,
      books,
    }));
  }, [allBooks, locale]);

  // Toggle Topic Follow
  const handleToggleFollowTopic = (topicId: string) => {
    const isNowFollowed = TopicService.toggleFollowTopic(topicId, currentUser.id);
    setTopics((prev) =>
      prev.map((tp) =>
        tp.id === topicId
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
    showToast(isNowFollowed ? copy.topicFollowed : copy.topicUnfollowed);
  };

  // Toggle Room Follow
  const handleToggleFollowRoom = async (roomId: string) => {
    const isNowFollowed = await RoomService.toggleFollowRoom(roomId, currentUser.id);
    const updater = (prev: FeedRoomData[]) =>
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
      );

    setLiveRooms(updater);
    setScheduledRooms(updater);
    setPopularRooms(updater);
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
    const updater = (prev: FeedRoomData[]) =>
      prev.map((r) => (r.id === roomId ? { ...r, isBookmarked: isNowBookmarked } : r));

    setLiveRooms(updater);
    setScheduledRooms(updater);
    setPopularRooms(updater);
    setActiveRoomDetails((prev) =>
      prev && prev.id === roomId ? { ...prev, isBookmarked: isNowBookmarked } : prev
    );
    showToast(isNowBookmarked ? copy.roomBookmarked : copy.roomUnbookmarked);
  };

  const handleToggleLikeRoom = (roomId: string) => {
    const isNowLiked = RoomService.toggleLikeRoom(roomId);
    const updater = (prev: FeedRoomData[]) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              isLiked: isNowLiked,
              likesCount: isNowLiked ? r.likesCount + 1 : Math.max(0, r.likesCount - 1),
            }
          : r
      );

    setLiveRooms(updater);
    setScheduledRooms(updater);
    setPopularRooms(updater);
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

  const handleEnterLiveRoom = (roomId: string) => {
    navigate(webPath(`/room/${roomId}`));
  };

  const searchTabs: { id: ExploreCategory; label: string }[] = [
    { id: 'all', label: copy.allResults },
    { id: 'people', label: `${copy.people} (${formatNumber(searchResults?.users.length || 0)})` },
    { id: 'books', label: `${copy.books} (${formatNumber(searchResults?.books.length || 0)})` },
    { id: 'rooms', label: `${copy.rooms} (${formatNumber(searchResults?.rooms.length || 0)})` },
    { id: 'topics', label: `${copy.topics} (${formatNumber(searchResults?.topics.length || 0)})` },
    { id: 'authors', label: `${copy.authors} (${formatNumber(searchResults?.authors.length || 0)})` },
  ];

  const browseCategories: { id: ExploreCategory; label: string }[] = [
    { id: 'all', label: copy.all },
    { id: 'people', label: copy.people },
    { id: 'rooms', label: copy.rooms },
    { id: 'books', label: copy.books },
    { id: 'topics', label: copy.topics },
    { id: 'authors', label: copy.authors },
  ];

  const roomSubFilters: { id: RoomSubFilter; label: string }[] = [
    { id: 'completed', label: `${copy.filterCompleted} (${formatNumber(completedRooms.length)})` },
    { id: 'popular', label: copy.filterPopular },
    { id: 'recent', label: copy.filterRecent },
    { id: 'live', label: `${copy.filterLive} (${formatNumber(liveRooms.length)})` },
    { id: 'scheduled', label: `${copy.filterScheduled} (${formatNumber(scheduledRooms.length)})` },
  ];

  return (
    <div
      className={`min-h-screen bg-transparent select-none ${
        isWebMode
          ? 'pb-24 lg:pb-12 pt-5 px-4 sm:px-6 lg:px-8 max-w-[1380px] mx-auto'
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
      <div
        className={`flex ${
          isWebMode
            ? 'flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6'
            : 'items-center justify-between mb-4'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-[16px] bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] border border-[#C1A46B]/40 flex items-center justify-center shadow-xs shrink-0">
            <Compass className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h1
              className={`font-black tracking-tight text-[#26364A] dark:text-[#F5F0E6] ${
                isWebMode ? 'text-2xl lg:text-[26px]' : 'text-xl'
              }`}
            >
              {copy.title}
            </h1>
            <p className="text-xs mt-0.5 text-[#4B627F] dark:text-[#9FAFC2]">
              {copy.subtitle}
            </p>
          </div>
        </div>

        {isWebMode && (
          <div className="w-full lg:w-[440px]">
            <SearchBar
              query={searchQuery}
              onQueryChange={setSearchQuery}
              onSelectSuggestion={(q) => setSearchQuery(q)}
            />
          </div>
        )}
      </div>

      {/* Search Input with History & Suggestions (Mobile / Legacy View) */}
      {!isWebMode && (
        <div className="mb-4">
          <SearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onSelectSuggestion={(q) => setSearchQuery(q)}
          />
        </div>
      )}

      {/* SEARCH RESULTS VIEW */}
      {searchQuery.trim().length > 0 ? (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Search Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {searchTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSearchFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-[14px] text-xs font-bold transition-all shrink-0 active:scale-95 ${
                  activeSearchFilter === tab.id
                    ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
                    : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Loading Indicator */}
          {isSearching && (
            <div className="py-12 text-center text-xs font-bold animate-pulse text-[#4B627F] dark:text-[#9FAFC2]">
              {copy.searching}
            </div>
          )}

          {/* Results Summary & Empty State */}
          {!isSearching && searchResults && searchResults.totalCount === 0 && (
            <div className="p-8 text-center rounded-[28px] border border-dashed space-y-3 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
              <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]">
                <Search className="w-6 h-6 stroke-[1.8]" />
              </div>
              <h3 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.noResultsTitle.replace('{query}', searchQuery)}
              </h3>
              <p className="text-xs max-w-xs mx-auto leading-relaxed text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.noResultsHint}
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-[16px] text-xs font-bold border bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40"
              >
                {copy.clearSearch}
              </button>
            </div>
          )}

          {/* Matched People */}
          {!isSearching &&
            searchResults &&
            (activeSearchFilter === 'all' || activeSearchFilter === 'people') &&
            searchResults.users.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-black px-1 flex items-center gap-1.5 text-[#4B627F] dark:text-[#9FAFC2]">
                  <Users className="w-3.5 h-3.5 text-[#C1A46B]" />
                  {copy.peopleAndHosts} ({formatNumber(searchResults.users.length)})
                </h3>
                <div
                  className={
                    isWebMode ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3' : 'space-y-2.5'
                  }
                >
                  {searchResults.users.map((person) => (
                    <PublicUserCard
                      key={person.id}
                      user={person}
                      onClick={(u) => openPublicProfile(u, { mode: 'preview' })}
                    />
                  ))}
                </div>
              </div>
            )}

          {/* Matched Books */}
          {!isSearching &&
            searchResults &&
            (activeSearchFilter === 'all' || activeSearchFilter === 'books') &&
            searchResults.books.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-black px-1 flex items-center gap-1.5 text-[#4B627F] dark:text-[#9FAFC2]">
                  <BookOpen className="w-3.5 h-3.5 text-[#C1A46B]" />
                  {copy.books} ({formatNumber(searchResults.books.length)})
                </h3>
                <div
                  className={
                    isWebMode ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5' : 'space-y-2.5'
                  }
                >
                  {searchResults.books.map((book) => (
                    <BookCard
                      key={book.id}
                      book={book}
                      onClick={(id) => navigate(webPath(`/book/${id}`))}
                      variant="horizontal"
                    />
                  ))}
                </div>
              </div>
            )}

          {/* Matched Rooms */}
          {!isSearching &&
            searchResults &&
            (activeSearchFilter === 'all' || activeSearchFilter === 'rooms') &&
            searchResults.rooms.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-black px-1 flex items-center gap-1.5 text-[#4B627F] dark:text-[#9FAFC2]">
                  <Radio className="w-3.5 h-3.5 text-[#C1A46B]" />
                  {copy.literaryRooms} ({formatNumber(searchResults.rooms.length)})
                </h3>
                <div
                  className={
                    isWebMode ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-2.5'
                  }
                >
                  {searchResults.rooms.map((room) => (
                    <RoomDiscoveryCard
                      key={room.id}
                      room={room}
                      onEnterRoom={handleEnterLiveRoom}
                      onOpenDetails={(r) => setActiveRoomDetails(r)}
                      onToggleFollow={handleToggleFollowRoom}
                    />
                  ))}
                </div>
              </div>
            )}

          {/* Matched Topics */}
          {!isSearching &&
            searchResults &&
            (activeSearchFilter === 'all' || activeSearchFilter === 'topics') &&
            searchResults.topics.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-black px-1 flex items-center gap-1.5 text-[#4B627F] dark:text-[#9FAFC2]">
                  <Hash className="w-3.5 h-3.5 text-[#C1A46B]" />
                  {copy.topicsHeading} ({formatNumber(searchResults.topics.length)})
                </h3>
                <div
                  className={
                    isWebMode ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3' : 'space-y-2'
                  }
                >
                  {searchResults.topics.map((topicItem) => (
                    <TopicCard
                      key={topicItem.id}
                      topic={topicItem}
                      onClick={(id) => navigate(webPath(`/topic/${id}`))}
                      onToggleFollow={handleToggleFollowTopic}
                      compact
                    />
                  ))}
                </div>
              </div>
            )}

          {/* Matched Authors */}
          {!isSearching &&
            searchResults &&
            (activeSearchFilter === 'all' || activeSearchFilter === 'authors') &&
            searchResults.authors.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-black px-1 flex items-center gap-1.5 text-[#4B627F] dark:text-[#9FAFC2]">
                  <Users className="w-3.5 h-3.5 text-[#C1A46B]" />
                  {copy.authors} ({formatNumber(searchResults.authors.length)})
                </h3>
                <div
                  className={`grid gap-3 ${
                    isWebMode ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2'
                  }`}
                >
                  {searchResults.authors.map((author) => (
                    <div
                      key={author.name}
                      onClick={() => {
                        if (author.books[0]) navigate(webPath(`/book/${author.books[0].id}`));
                      }}
                      className="p-3.5 rounded-[20px] border shadow-2xs hover:shadow-md transition-all cursor-pointer space-y-1.5 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]"
                    >
                      <h4 className="text-xs sm:text-sm font-black truncate text-[#26364A] dark:text-[#F5F0E6]">
                        {author.name}
                      </h4>
                      <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                        {formatNumber(author.bookCount)} {copy.workInKetabGap}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      ) : (
        /* DISCOVERY BROWSE VIEW */
        <div className="space-y-8">
          {/* Quick Segment Filter Bar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {browseCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setBrowseCategory(cat.id)}
                className={`px-4 py-2 rounded-[16px] text-xs font-black transition-all shrink-0 active:scale-95 ${
                  browseCategory === cat.id
                    ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
                    : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/60'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* PEOPLE DISCOVERY SECTION */}
          {(browseCategory === 'all' || browseCategory === 'people') && publicUsers.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.peopleTitle}
                  </h3>
                </div>
                {browseCategory !== 'people' && publicUsers.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setBrowseCategory('people')}
                    className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>{t('app.seeAll')}</span>
                    <Chevron className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                className={
                  isWebMode ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5' : 'space-y-2.5'
                }
              >
                {(browseCategory === 'people'
                  ? publicUsers
                  : publicUsers.slice(0, isWebMode ? 6 : 3)
                ).map((person) => (
                  <PublicUserCard
                    key={person.id}
                    user={person}
                    onClick={(u) => openPublicProfile(u, { mode: 'preview' })}
                  />
                ))}
              </div>
            </section>
          )}

          {/* TOPIC DISCOVERY SECTION */}
          {(browseCategory === 'all' || browseCategory === 'topics') && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.topicsTitle}
                  </h3>
                  <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
                    {copy.topicsSub}
                  </p>
                </div>
                {isWebMode && (
                  <button
                    type="button"
                    onClick={() => navigate(webPath('/topics'))}
                    className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>{copy.allTopicsBtn}</span>
                    <Chevron className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-3.5 ${
                  isWebMode ? 'lg:grid-cols-4' : ''
                }`}
              >
                {(browseCategory === 'topics' ? topics : topics.slice(0, isWebMode ? 8 : 4)).map(
                  (topicItem) => (
                    <TopicCard
                      key={topicItem.id}
                      topic={topicItem}
                      onClick={(id) => navigate(webPath(`/topic/${id}`))}
                      onToggleFollow={handleToggleFollowTopic}
                    />
                  )
                )}
              </div>
            </section>
          )}

          {/* ROOM DISCOVERY SECTION */}
          {(browseCategory === 'all' || browseCategory === 'rooms') && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.roomsTitle}
                  </h3>
                  <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
                    {copy.roomsSub}
                  </p>
                </div>
              </div>

              {/* Sub-Filter for Rooms */}
              <div
                className={`flex p-1 rounded-[18px] border overflow-x-auto no-scrollbar bg-[#F2EEE5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] ${
                  isWebMode ? 'lg:max-w-2xl' : ''
                }`}
              >
                {roomSubFilters.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRoomFilter(f.id)}
                    className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-[14px] transition-all text-center shrink-0 ${
                      roomFilter === f.id
                        ? 'bg-white dark:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6] shadow-xs'
                        : 'text-[#4B627F] dark:text-[#9FAFC2]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Room Cards List */}
              <div
                className={
                  isWebMode ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'space-y-3'
                }
              >
                {roomFilter === 'completed' &&
                  (browseCategory === 'rooms' ? completedRooms : completedRooms.slice(0, 6)).map(
                    (room) => (
                      <RoomDiscoveryCard
                        key={room.id}
                        room={room}
                        onEnterRoom={handleEnterLiveRoom}
                        onOpenDetails={(r) => setActiveRoomDetails(r)}
                        onToggleFollow={handleToggleFollowRoom}
                      />
                    )
                  )}

                {roomFilter === 'live' &&
                  liveRooms.map((room) => (
                    <RoomDiscoveryCard
                      key={room.id}
                      room={room}
                      onEnterRoom={handleEnterLiveRoom}
                      onOpenDetails={(r) => setActiveRoomDetails(r)}
                      onToggleFollow={handleToggleFollowRoom}
                    />
                  ))}

                {roomFilter === 'scheduled' &&
                  scheduledRooms.map((room) => (
                    <RoomDiscoveryCard
                      key={room.id}
                      room={room}
                      onEnterRoom={handleEnterLiveRoom}
                      onOpenDetails={(r) => setActiveRoomDetails(r)}
                      onToggleFollow={handleToggleFollowRoom}
                    />
                  ))}

                {roomFilter === 'popular' &&
                  popularRooms.slice(0, 6).map((room) => (
                    <RoomDiscoveryCard
                      key={room.id}
                      room={room}
                      onEnterRoom={handleEnterLiveRoom}
                      onOpenDetails={(r) => setActiveRoomDetails(r)}
                      onToggleFollow={handleToggleFollowRoom}
                    />
                  ))}

                {roomFilter === 'recent' &&
                  [...popularRooms]
                    .reverse()
                    .slice(0, 6)
                    .map((room) => (
                      <RoomDiscoveryCard
                        key={room.id}
                        room={room}
                        onEnterRoom={handleEnterLiveRoom}
                        onOpenDetails={(r) => setActiveRoomDetails(r)}
                        onToggleFollow={handleToggleFollowRoom}
                      />
                    ))}
              </div>
            </section>
          )}

          {/* BOOK DISCOVERY SECTION */}
          {(browseCategory === 'all' || browseCategory === 'books') && (
            <section className="space-y-6">
              {browseCategory === 'books' ? (
                /* All Books Grid */
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-base sm:text-lg font-black text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.booksTreasury} ({formatNumber(allBooks.length)} {copy.workUnit})
                    </h3>
                  </div>
                  <div
                    className={`grid gap-3.5 ${
                      isWebMode
                        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
                        : 'grid-cols-2 sm:grid-cols-3'
                    }`}
                  >
                    {allBooks.map((book) => (
                      <BookCard
                        key={book.id}
                        book={book}
                        onClick={(id) => navigate(webPath(`/book/${id}`))}
                        variant="grid"
                      />
                    ))}
                  </div>
                </div>
              ) : (
                /* Curated Shelves */
                curatedShelves.map((shelf) => (
                  <CuratedShelf
                    key={shelf.id}
                    title={shelf.title}
                    subtitle={shelf.subtitle}
                    books={shelf.books}
                    onBookClick={(id) => navigate(webPath(`/book/${id}`))}
                    onViewAll={() => setBrowseCategory('books')}
                  />
                ))
              )}
            </section>
          )}

          {/* AUTHORS SECTION */}
          {(browseCategory === 'all' || browseCategory === 'authors') && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-[#26364A] dark:text-[#F5F0E6]">
                    {copy.authorsTitle}
                  </h3>
                  <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
                    {copy.authorsSub}
                  </p>
                </div>
              </div>

              <div
                className={`grid gap-3 ${
                  isWebMode ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2'
                }`}
              >
                {(browseCategory === 'authors'
                  ? localizedAuthors
                  : localizedAuthors.slice(0, isWebMode ? 8 : 6)
                ).map((author) => (
                  <div
                    key={author.name}
                    onClick={() => {
                      if (author.books[0]) navigate(webPath(`/book/${author.books[0].id}`));
                    }}
                    className="p-4 rounded-[22px] border shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]"
                  >
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
                        {author.name}
                      </h4>
                      <p className="text-[11px] mt-1 text-[#4B627F] dark:text-[#9FAFC2]">
                        {formatNumber(author.bookCount)} {copy.workInCatalog}
                      </p>
                    </div>
                    <span className="text-[10px] font-extrabold mt-2.5 text-[#87672B] dark:text-[#D4BC84] inline-flex items-center gap-0.5">
                      <span>{copy.viewWorks}</span>
                      <Chevron className="w-3 h-3" />
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Room Details Modal */}
      {activeRoomDetails && (
        <RoomDetailsModal
          room={activeRoomDetails}
          isOpen={!!activeRoomDetails}
          onClose={() => setActiveRoomDetails(null)}
          onJoinRoom={(roomId: string) => handleEnterLiveRoom(roomId)}
          onEnterLiveAudioRoom={() => handleEnterLiveRoom(activeRoomDetails.id)}
          onToggleFollow={handleToggleFollowRoom}
          onToggleBookmark={handleToggleBookmarkRoom}
          onToggleLike={handleToggleLikeRoom}
        />
      )}

      {/* Create Room Modal */}
      <CreateRoomModal
        isOpen={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
        onCreateRoom={(newRoom) => {
          const created = RoomService.createRoom({
            ...newRoom,
            creatorId: currentUser.id,
            hostUser: {
              id: currentUser.id,
              displayName: currentUser.displayName,
              username: currentUser.username,
              photoURL: currentUser.photoURL,
            },
          });
          if (created.status === 'live') {
            setLiveRooms((prev) => [created, ...prev]);
            setIsCreateRoomOpen(false);
            navigate(webPath(`/room/${created.id}`));
          } else {
            setScheduledRooms((prev) => [created, ...prev]);
            showToast(copy.roomCreated);
            setIsCreateRoomOpen(false);
          }
        }}
      />
    </div>
  );
};
