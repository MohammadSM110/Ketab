/**
 * KetabGap - BookDetailsPage Component
 * Dedicated Literary Book Details View with metadata, topics, related rooms, and creation actions.
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Calendar,
  Layers,
  Sparkles,
  Share2,
  Bookmark,
  Radio,
  Plus,
  Hash,
  Award,
} from 'lucide-react';
import { BookService, VERIFIED_BOOK_CATALOG } from '../services/book.service';
import { RoomService } from '../services/room.service';
import { FeedRoomData } from '../services/mock/mockFeedData';
import { RoomDiscoveryCard } from '../components/explore/RoomDiscoveryCard';
import { CreateRoomModal } from '../components/modals/CreateRoomModal';
import { RoomDetailsModal } from '../components/modals/RoomDetailsModal';
import { useCurrentUser } from '../core/user/UserContext';
import { useWebRoute } from '../utils/webRoute';
import { getTopicLocalizedLabel } from '../utils/topics';
import { handleCoverImgError } from '../types';
import { copyTextSafely } from '../utils/clipboard';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeBook } from '../core/i18n/localizedCatalog';

export const BookDetailsPage: React.FC = () => {
  const { bookId } = useParams<{ bookId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;
  const comma = locale === 'en' ? ', ' : '، ';

  const [book, setBook] = useState<(typeof VERIFIED_BOOK_CATALOG)[0] | null>(null);
  const [relatedRooms, setRelatedRooms] = useState<FeedRoomData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false);
  const [activeRoomDetails, setActiveRoomDetails] = useState<FeedRoomData | null>(null);

  const copy = {
    fa: {
      bookmarked: 'کتاب به فهرست نشان‌شده‌ها افزوده شد',
      unbookmarked: 'از نشان‌شده‌ها حذف شد',
      sharePrefix: 'کتاب',
      shareBy: 'اثر',
      shareIn: 'در لایبروم',
      linkCopied: 'پیوند کتاب کپی شد!',
      copyFailed: 'امکان کپی خودکار پیوند وجود نداشت.',
      roomFollowed: 'به روم‌های دنبال‌شده افزوده شد',
      roomUnfollowed: 'دنبال کردن هم‌نشینی لغو شد',
      roomBookmarked: 'اتاق به نشان‌شده‌ها افزوده شد',
      roomUnbookmarked: 'از نشان‌شده‌ها حذف شد',
      loading: 'در حال فراخوانی اطلاعات کتاب...',
      notFoundTitle: 'کتاب مورد نظر یافت نشد',
      notFoundDesc: 'ممکن است این اثر جابه‌جا شده یا شناسه آن تغییر کرده باشد.',
      backExplore: 'بازگشت به بخش کاوش',
      back: 'بازگشت',
      shareAria: 'اشتراک‌گذاری اثر',
      bookmarkAria: 'نشان کردن کتاب',
      authorLabel: 'نویسنده:',
      translatorLabel: 'مترجم:',
      publisherLabel: 'ناشر:',
      pagesUnit: 'صفحه',
      yearPrefix: 'سال',
      isbnPrefix: 'شابک:',
      hostCta: 'برگزاری هم‌نشینی پیرامون این کتاب',
      synopsisTitle: 'درباره و چکیدهٔ این اثر',
      relatedTopics: 'قلمروها و موضوعات مرتبط:',
      relatedRoomsTitle: 'هم‌نشینی‌های مرتبط با این کتاب',
      relatedRoomsSub: 'اتاق‌های زنده، برنامه‌ریزی‌شده و آرشیو روم‌های برگزارشده',
      roomUnit: 'اتاق',
      noRoomsTitle: 'هنوز هم‌نشینی فعالی برای این کتاب ثبت نشده است',
      noRoomsDescPrefix: 'شما می‌توانید نخستین میزبانی باشید که پیرامون',
      noRoomsDescSuffix: 'گفت‌وگوی صوتی برپا می‌کند!',
      createFirstRoom: 'ایجاد اولین اتاق برای این کتاب',
      roomCreated: 'اتاق هم‌نشینی شما با موفقیت ایجاد گردید',
    },
    en: {
      bookmarked: 'Book saved to your library',
      unbookmarked: 'Removed from saved books',
      sharePrefix: 'Book:',
      shareBy: 'by',
      shareIn: 'on LibRoom',
      linkCopied: 'Book link copied!',
      copyFailed: 'Could not copy the link automatically.',
      roomFollowed: 'Added to your followed gatherings',
      roomUnfollowed: 'Unfollowed gathering',
      roomBookmarked: 'Salon bookmarked',
      roomUnbookmarked: 'Removed from bookmarks',
      loading: 'Loading book details...',
      notFoundTitle: 'Book not found',
      notFoundDesc: 'This title may have been moved or its identifier has changed.',
      backExplore: 'Back to Explore',
      back: 'Back',
      shareAria: 'Share book',
      bookmarkAria: 'Bookmark book',
      authorLabel: 'Author:',
      translatorLabel: 'Translator:',
      publisherLabel: 'Publisher:',
      pagesUnit: 'pages',
      yearPrefix: 'Published',
      isbnPrefix: 'ISBN:',
      hostCta: 'Host a Salon for This Book',
      synopsisTitle: 'About & Synopsis',
      relatedTopics: 'Related Literary Topics:',
      relatedRoomsTitle: 'Gatherings for This Book',
      relatedRoomsSub: 'Live salons, upcoming schedules, and recorded discussions',
      roomUnit: 'salons',
      noRoomsTitle: 'No active salons for this book yet',
      noRoomsDescPrefix: 'Be the first host to start an audio book talk on',
      noRoomsDescSuffix: '!',
      createFirstRoom: 'Host the First Salon',
      roomCreated: 'Your gathering was created and scheduled',
    },
    ar: {
      bookmarked: 'تمت إضافة الكتاب إلى المحفوظات',
      unbookmarked: 'تمت الإزالة من المحفوظات',
      sharePrefix: 'كتاب',
      shareBy: 'تأليف',
      shareIn: 'على لايبروم',
      linkCopied: 'تم نسخ رابط الكتاب!',
      copyFailed: 'تعذّر نسخ الرابط تلقائياً.',
      roomFollowed: 'تمت الإضافة إلى المجالس المتابَعة',
      roomUnfollowed: 'تم إلغاء متابعة المجلس',
      roomBookmarked: 'تم حفظ المجلس',
      roomUnbookmarked: 'تمت الإزالة من المحفوظات',
      loading: 'جارٍ تحميل بيانات الكتاب...',
      notFoundTitle: 'لم يتم العثور على الكتاب',
      notFoundDesc: 'قد يكون هذا العمل قد نُقل أو تغيّر معرّفه.',
      backExplore: 'العودة إلى الاستكشاف',
      back: 'رجوع',
      shareAria: 'مشاركة الكتاب',
      bookmarkAria: 'حفظ الكتاب',
      authorLabel: 'المؤلف:',
      translatorLabel: 'المترجم:',
      publisherLabel: 'الناشر:',
      pagesUnit: 'صفحة',
      yearPrefix: 'سنة النشر',
      isbnPrefix: 'ردمك:',
      hostCta: 'استضافة مجلس حول هذا الكتاب',
      synopsisTitle: 'نبذة عن الكتاب',
      relatedTopics: 'الموضوعات والمجالات المرتبطة:',
      relatedRoomsTitle: 'المجالس المرتبطة بهذا الكتاب',
      relatedRoomsSub: 'المجالس المباشرة والمجدولة وأرشيف الجلسات السابقة',
      roomUnit: 'مجلس',
      noRoomsTitle: 'لا توجد مجالس نشطة لهذا الكتاب بعد',
      noRoomsDescPrefix: 'يمكنك أن تكون أول مضيف يفتتح نقاشاً صوتياً حول',
      noRoomsDescSuffix: '!',
      createFirstRoom: 'إنشاء أول مجلس لهذا الكتاب',
      roomCreated: 'تم إنشاء المجلس بنجاح',
    },
  }[locale];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 2800);
  };

  useEffect(() => {
    if (!bookId) return;
    setIsLoading(true);

    BookService.getBookById(bookId)
      .then((foundBook) => {
        if (foundBook) {
          setBook(foundBook);
          setIsBookmarked(BookService.isBookBookmarked(foundBook.id));
          RoomService.getRoomsByBookId(foundBook.id).then(setRelatedRooms);
        }
        setIsLoading(false);
      })
      .catch(() => {
        setIsLoading(false);
      });
  }, [bookId]);

  const displayBook = book ? localizeBook(book, locale) : null;

  const handleToggleBookmark = () => {
    if (!displayBook) return;
    const nowBookmarked = BookService.toggleBookmarkBook(displayBook.id);
    setIsBookmarked(nowBookmarked);
    showToast(nowBookmarked ? copy.bookmarked : copy.unbookmarked);
  };

  const handleShare = async () => {
    if (navigator.share && displayBook) {
      navigator
        .share({
          title: displayBook.title,
          text: `${copy.sharePrefix} «${displayBook.title}» ${copy.shareBy} ${displayBook.authors.join(comma)} ${copy.shareIn}`,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      const ok = await copyTextSafely(window.location.href);
      showToast(ok ? copy.linkCopied : copy.copyFailed);
    }
  };

  const handleToggleFollowRoom = async (roomId: string) => {
    const isNowFollowed = await RoomService.toggleFollowRoom(roomId, currentUser.id);
    setRelatedRooms((prev) =>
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
    setRelatedRooms((prev) =>
      prev.map((r) => (r.id === roomId ? { ...r, isBookmarked: isNowBookmarked } : r))
    );
    setActiveRoomDetails((prev) =>
      prev && prev.id === roomId ? { ...prev, isBookmarked: isNowBookmarked } : prev
    );
    showToast(isNowBookmarked ? copy.roomBookmarked : copy.roomUnbookmarked);
  };

  const handleToggleLikeRoom = (roomId: string) => {
    const isNowLiked = RoomService.toggleLikeRoom(roomId);
    setRelatedRooms((prev) =>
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

  const handleEnterLiveRoom = (roomId: string) => {
    navigate(webPath(`/room/${roomId}`));
  };

  if (isLoading) {
    return (
      <div
        className="min-h-screen bg-transparent flex flex-col items-center justify-center p-6 text-center select-none"
        dir={direction}
      >
        <div className="w-12 h-12 rounded-2xl border flex items-center justify-center animate-bounce mb-3 shadow-md bg-[#FAF8F5] dark:bg-[#1B2735] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
          <BookOpen className="w-6 h-6 stroke-[2]" />
        </div>
        <p className="text-sm font-bold text-[#26364A] dark:text-[#F5F0E6]">
          {copy.loading}
        </p>
      </div>
    );
  }

  if (!displayBook) {
    return (
      <div
        className="min-h-screen bg-transparent flex flex-col items-center justify-center p-6 text-center select-none"
        dir={direction}
      >
        <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4 border bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border-[#E5DFD3] dark:border-[#2F435C]">
          <BookOpen className="w-8 h-8 stroke-[1.8]" />
        </div>
        <h2 className="text-lg font-black text-[#26364A] dark:text-[#F5F0E6]">
          {copy.notFoundTitle}
        </h2>
        <p className="text-xs mt-1 max-w-xs text-[#4B627F] dark:text-[#9FAFC2]">
          {copy.notFoundDesc}
        </p>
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

  const liveRooms = relatedRooms.filter((r) => r.status === 'live');
  const scheduledRooms = relatedRooms.filter((r) => r.status === 'scheduled');
  const completedRooms = relatedRooms.filter((r) => r.status === 'ended' || r.status === 'completed');

  const showPublisher =
    displayBook.publisher &&
    (locale !== 'en' || !/[\u0600-\u06FF]/.test(displayBook.publisher));

  return (
    <div
      className={`min-h-screen bg-transparent select-none ${
        isWebMode
          ? 'pb-24 lg:pb-12 pt-5 px-4 sm:px-6 lg:px-8 max-w-[1280px] mx-auto'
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

      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between mb-5">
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="w-10 h-10 rounded-full shadow-xs border flex items-center justify-center transition active:scale-95 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9FAFC2] hover:border-[#C1A46B]"
            aria-label={copy.shareAria}
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleBookmark}
            className={`w-10 h-10 rounded-full shadow-xs border flex items-center justify-center transition active:scale-95 ${
              isBookmarked
                ? 'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]'
                : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]'
            }`}
            aria-label={copy.bookmarkAria}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Editorial Grid Wrapper on Desktop Web */}
      <div className={isWebMode ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mb-8' : ''}>
        {/* Book Hero Presentation */}
        <div
          className={`relative rounded-[32px] border shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] overflow-hidden bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] ${
            isWebMode ? 'lg:col-span-5 p-6 lg:p-7' : 'p-5 sm:p-6 mb-6'
          }`}
        >
          {/* Soft Ambient Background Glow */}
          <div className="absolute top-0 start-0 w-48 h-48 rounded-full blur-3xl pointer-events-none bg-[#C1A46B]/15 dark:bg-[#C1A46B]/10" />

          <div
            className={`relative z-10 flex flex-col gap-5 items-center text-center ${
              isWebMode ? '' : 'sm:flex-row sm:items-start sm:text-start'
            }`}
          >
            {/* Authentic Book Cover with 3D Spine */}
            <div
              className={`relative rounded-[16px] overflow-hidden shadow-2xl border-2 border-[#E5DFD3] dark:border-[#2F435C] shrink-0 bg-[#141B24] ${
                isWebMode ? 'w-44 h-64 lg:w-48 lg:h-72' : 'w-36 sm:w-44 h-52 sm:h-64'
              }`}
            >
              <img
                src={displayBook.coverImageUrl || '/covers/white-nights.jpg'}
                alt={displayBook.title}
                referrerPolicy="no-referrer"
                onError={handleCoverImgError}
                className="w-full h-full object-cover"
              />
              {/* 3D Spine highlight */}
              <div className="absolute inset-y-0 start-0 w-2.5 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/45 via-white/10 to-transparent pointer-events-none" />
            </div>

            {/* Book Metadata & Title */}
            <div className="flex-1 min-w-0 space-y-2.5 w-full">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold border bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/35">
                {getTopicLocalizedLabel(displayBook.categoryName, locale)}
              </span>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight leading-snug text-[#26364A] dark:text-[#F5F0E6]">
                {displayBook.title}
              </h1>

              {displayBook.originalTitle && displayBook.originalTitle !== displayBook.title && (
                <p className="text-xs font-medium text-[#758496] dark:text-[#9FAFC2]" dir="ltr">
                  {displayBook.originalTitle}
                </p>
              )}

              <div className="space-y-1.5 pt-1 text-xs text-[#26364A] dark:text-[#F5F0E6]">
                <p>
                  <span className="text-[#758496] dark:text-[#9FAFC2] font-medium">
                    {copy.authorLabel}{' '}
                  </span>
                  <span className="font-bold">{displayBook.authors.join(comma)}</span>
                </p>
                {displayBook.translator && (
                  <p>
                    <span className="text-[#758496] dark:text-[#9FAFC2] font-medium">
                      {copy.translatorLabel}{' '}
                    </span>
                    <span className="font-bold">{displayBook.translator}</span>
                  </p>
                )}
                {showPublisher && (
                  <p>
                    <span className="text-[#758496] dark:text-[#9FAFC2] font-medium">
                      {copy.publisherLabel}{' '}
                    </span>
                    <span className="font-bold">{displayBook.publisher}</span>
                  </p>
                )}
              </div>

              {/* Quick Metrics Bar */}
              <div
                className={`pt-3 flex flex-wrap justify-center gap-2.5 text-[11px] font-bold ${
                  isWebMode ? '' : 'sm:justify-start'
                }`}
              >
                {displayBook.pageCount && (
                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F2EEE5] dark:bg-[#26364A] text-[#4B627F] dark:text-[#D4BC84]">
                    <Layers className="w-3.5 h-3.5 text-[#C1A46B]" />
                    <span className="tabular-nums">
                      {formatNumber(displayBook.pageCount)} {copy.pagesUnit}
                    </span>
                  </div>
                )}
                {displayBook.publicationYear && (
                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F2EEE5] dark:bg-[#26364A] text-[#4B627F] dark:text-[#D4BC84]">
                    <Calendar className="w-3.5 h-3.5 text-[#C1A46B]" />
                    <span className="tabular-nums">
                      {copy.yearPrefix}{' '}
                      {formatNumber(displayBook.publicationYear, { useGrouping: false })}
                    </span>
                  </div>
                )}
                {displayBook.isbn13 && (
                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F2EEE5] dark:bg-[#26364A] text-[#4B627F] dark:text-[#D4BC84]">
                    <Award className="w-3.5 h-3.5 text-[#C1A46B]" />
                    <span className="tabular-nums">
                      {copy.isbnPrefix} {displayBook.isbn13}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Primary Action Button: Start Gathering for this Book */}
          <div className="mt-5 pt-4 border-t flex flex-col sm:flex-row gap-2.5 border-[#E5DFD3] dark:border-[#2F435C]">
            <button
              type="button"
              onClick={() => setIsCreateRoomOpen(true)}
              className="flex-1 py-3 px-4 rounded-[18px] text-xs sm:text-sm font-black shadow-md active:scale-98 transition flex items-center justify-center gap-2 bg-[#26364A] hover:bg-[#1C2A3B] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
            >
              <Plus className="w-4 h-4 stroke-[3] text-[#D4BC84] dark:text-[#141B24]" />
              <span>{copy.hostCta}</span>
            </button>
          </div>
        </div>

        {/* Secondary Column on Desktop: Synopsis & Related Topics */}
        <div className={isWebMode ? 'lg:col-span-7 space-y-6' : ''}>
          {/* Synopsis / Description Section */}
          <section
            className={`p-5 sm:p-6 rounded-[28px] border shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] space-y-3.5 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] ${
              isWebMode ? '' : 'mb-6'
            }`}
          >
            <h2 className="text-sm sm:text-base font-black flex items-center gap-2 text-[#26364A] dark:text-[#F5F0E6]">
              <BookOpen className="w-4 h-4 text-[#C1A46B]" />
              {copy.synopsisTitle}
            </h2>
            <p className="text-xs sm:text-sm leading-loose text-justify font-normal text-[#3A4B5F] dark:text-[#E5DFD3]">
              {displayBook.description}
            </p>

            {/* Associated Topics */}
            {displayBook.topicIds && displayBook.topicIds.length > 0 && (
              <div className="pt-4 border-t space-y-2.5 border-[#E5DFD3] dark:border-[#2F435C]">
                <span className="text-[11px] font-bold block text-[#758496] dark:text-[#9FAFC2]">
                  {copy.relatedTopics}
                </span>
                <div className="flex flex-wrap gap-2">
                  {displayBook.topicIds.map((tId) => (
                    <Link
                      key={tId}
                      to={webPath(`/topic/${tId}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[14px] text-xs font-bold border transition shadow-2xs bg-[#F2EEE5] dark:bg-[#26364A] text-[#26364A] dark:text-[#D4BC84] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]"
                    >
                      <Hash className="w-3.5 h-3.5 text-[#C1A46B]" />
                      <span>{getTopicLocalizedLabel(tId, locale)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>

          {isWebMode && (
            <section className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-[#26364A] dark:text-[#F5F0E6] tracking-tight flex items-center gap-2">
                    <Radio className="w-4 h-4 text-[#C1A46B]" />
                    {copy.relatedRoomsTitle}
                  </h2>
                  <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2] mt-0.5">
                    {copy.relatedRoomsSub}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                  {formatNumber(relatedRooms.length)} {copy.roomUnit}
                </span>
              </div>

              {relatedRooms.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[...liveRooms, ...scheduledRooms, ...completedRooms].map((room) => (
                    <RoomDiscoveryCard
                      key={room.id}
                      room={room}
                      onEnterRoom={handleEnterLiveRoom}
                      onOpenDetails={(r) => setActiveRoomDetails(r)}
                      onToggleFollow={handleToggleFollowRoom}
                    />
                  ))}
                </div>
              ) : (
                <div className="p-7 rounded-[28px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-dashed border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] flex items-center justify-center mx-auto">
                    <Radio className="w-6 h-6 stroke-[1.8]" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.noRoomsTitle}
                    </h3>
                    <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2] max-w-sm mx-auto">
                      {copy.noRoomsDescPrefix} «{displayBook.title}» {copy.noRoomsDescSuffix}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCreateRoomOpen(true)}
                    className="px-4 py-2 rounded-[16px] bg-[#26364A] dark:bg-[#C1A46B] text-white dark:text-[#141B24] font-black text-xs shadow-md active:scale-95 transition inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 stroke-[3]" />
                    <span>{copy.createFirstRoom}</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Mobile Related Book Gatherings (Rooms) Section */}
      {!isWebMode && (
        <section className="space-y-3.5 mb-6">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-base font-black text-[#26364A] dark:text-[#F5F0E6] tracking-tight flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#C1A46B] animate-pulse" />
                {copy.relatedRoomsTitle}
              </h2>
              <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2] mt-0.5">
                {copy.relatedRoomsSub}
              </p>
            </div>
            <span className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] tabular-nums">
              {formatNumber(relatedRooms.length)} {copy.roomUnit}
            </span>
          </div>

          {liveRooms.length > 0 && (
            <div className="space-y-3">
              {liveRooms.map((room) => (
                <RoomDiscoveryCard
                  key={room.id}
                  room={room}
                  onEnterRoom={handleEnterLiveRoom}
                  onOpenDetails={(r) => setActiveRoomDetails(r)}
                  onToggleFollow={handleToggleFollowRoom}
                />
              ))}
            </div>
          )}

          {scheduledRooms.length > 0 && (
            <div className="space-y-3">
              {scheduledRooms.map((room) => (
                <RoomDiscoveryCard
                  key={room.id}
                  room={room}
                  onEnterRoom={handleEnterLiveRoom}
                  onOpenDetails={(r) => setActiveRoomDetails(r)}
                  onToggleFollow={handleToggleFollowRoom}
                />
              ))}
            </div>
          )}

          {completedRooms.length > 0 && (
            <div className="space-y-3">
              {completedRooms.map((room) => (
                <RoomDiscoveryCard
                  key={room.id}
                  room={room}
                  onEnterRoom={handleEnterLiveRoom}
                  onOpenDetails={(r) => setActiveRoomDetails(r)}
                  onToggleFollow={handleToggleFollowRoom}
                />
              ))}
            </div>
          )}

          {relatedRooms.length === 0 && (
            <div className="p-6 rounded-[28px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-dashed border-[#E5DFD3] dark:border-[#2F435C] text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] flex items-center justify-center mx-auto">
                <Radio className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[#26364A] dark:text-[#F5F0E6]">
                  {copy.noRoomsTitle}
                </h3>
                <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2] max-w-xs mx-auto">
                  {copy.noRoomsDescPrefix} «{displayBook.title}» {copy.noRoomsDescSuffix}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateRoomOpen(true)}
                className="px-4 py-2 rounded-[16px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] font-black text-xs shadow-md active:scale-95 transition inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>{copy.createFirstRoom}</span>
              </button>
            </div>
          )}
        </section>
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
          setIsCreateRoomOpen(false);
          if (created.status === 'live') {
            navigate(webPath(`/room/${created.id}`));
          } else {
            showToast(copy.roomCreated);
            RoomService.getRoomsByBookId(displayBook.id).then(setRelatedRooms);
          }
        }}
        prefilledBook={{
          id: displayBook.id,
          title: displayBook.title,
          author: displayBook.authors[0] || '',
          coverImageUrl: displayBook.coverImageUrl || '',
        }}
      />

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
    </div>
  );
};
