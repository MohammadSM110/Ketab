import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Heart,
  Bookmark,
  Share2,
  AudioLines,
  Calendar,
  Clock,
  Volume2,
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Lock,
  Wallet,
} from 'lucide-react';
import { FeedRoomData } from '../../services/mock/mockFeedData';
import { WhiteNightsCover } from '../ui/WhiteNightsCover';
import { DEFAULT_AVATAR, handleAvatarImgError, handleCoverImgError } from '../../types';
import { useWebRoute } from '../../utils/webRoute';
import { usePublicProfile } from '../../core/user/PublicProfileContext';
import { useCurrentUser } from '../../core/user/UserContext';
import { BottomSheet } from '../common/BottomSheet';
import { getTopicLocalizedLabel } from '../../utils/topics';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeRoom } from '../../core/i18n/localizedCatalog';
import { copyTextSafely } from '../../utils/clipboard';

interface RoomDetailsModalProps {
  room: FeedRoomData | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenHostProfile?: (hostUser: FeedRoomData['hostUser']) => void;
  onEnterLiveAudioRoom?: () => void;
  onJoinRoom?: (roomId: string) => void;
  onToggleFollow: (roomId: string) => void;
  onToggleBookmark?: (roomId: string) => void;
  onToggleLike?: (roomId: string) => void;
  isFollowed?: boolean;
  isBookmarked?: boolean;
  isLiked?: boolean;
  likesCount?: number;
}

export const RoomDetailsModal: React.FC<RoomDetailsModalProps> = ({
  room,
  isOpen,
  onClose,
  onOpenHostProfile,
  onEnterLiveAudioRoom,
  onJoinRoom,
  onToggleFollow,
  onToggleBookmark,
  onToggleLike,
  isFollowed: isFollowedProp,
  isBookmarked: isBookmarkedProp,
  isLiked: isLikedProp,
  likesCount: likesCountProp,
}) => {
  const navigate = useNavigate();
  const { webPath } = useWebRoute();
  const { openPublicProfile } = usePublicProfile();
  const { currentUser } = useCurrentUser();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const [hasJoined] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const lastRoomRef = useRef<FeedRoomData | null>(room);
  if (room) {
    lastRoomRef.current = room;
  }
  const rawRoom = room || lastRoomRef.current;
  const activeRoom = rawRoom ? localizeRoom(rawRoom, locale) : null;

  const isSheetOpen = Boolean(isOpen && room);
  const isHost = Boolean(
    activeRoom &&
      (activeRoom.creatorId === currentUser.id || activeRoom.hostUser?.id === currentUser.id)
  );
  const isFollowed = activeRoom ? (isFollowedProp ?? Boolean(activeRoom.isFollowed)) : false;
  const isBookmarked = activeRoom ? (isBookmarkedProp ?? Boolean(activeRoom.isBookmarked)) : false;
  const isLiked = activeRoom ? (isLikedProp ?? Boolean(activeRoom.isLiked)) : false;
  const likesCount = activeRoom ? (likesCountProp ?? (activeRoom.likesCount || 0)) : 0;

  const copy =
    locale === 'en'
      ? {
          liveLabel: 'Live Salon',
          completedLabel: 'Completed',
          upcomingLabel: 'Upcoming',
          privatePaid: (fee: string) => `Private · ${fee} Toman`,
          privateShort: 'Private · Paid',
          sampleArchive: 'Featured Archive',
          closeAria: 'Close',
          withHost: (name: string) => `With ${name}`,
          hostRole: 'Salon Host',
          bookCoverTitle: 'View book details & metadata',
          bookInfoCta: 'Book Info',
          aboutTitle: 'About this salon:',
          paidBannerTitle: (fee: string) => `Private salon · ${fee} Toman entry`,
          paidBannerDesc: 'Paid via LibRoom Wallet (auto-refunded if cancelled)',
          liveStageTitle: 'Live Audio Stage',
          attendeesInRoom: (n: string) => `${n} in room`,
          listenerAlt: 'Listener',
          enterLiveStage: 'Enter Live Audio Stage',
          participantsCount: (n: string) => `${n} participants`,
          summaryTitle: 'Session Highlights & Takeaways:',
          speakersLabel: 'Speakers:',
          openArchive: 'View Salon Archive',
          scheduledTime: (time: string) => `Scheduled: ${time}`,
          followHint:
            'Follow this gathering to receive a reminder 10 minutes before it goes live.',
          enterAndManage: 'Enter & Manage Salon',
          followingBtn: 'Following for Start Alerts',
          followBtn: 'Follow This Gathering',
          likesLabel: (n: string) => `${n} likes`,
          saved: 'Saved',
          saveBtn: 'Save Salon',
          linkCopied: 'Link copied!',
          shareBtn: 'Share',
        }
      : locale === 'ar'
      ? {
          liveLabel: 'مجلس مباشر',
          completedLabel: 'جلسة مكتملة',
          upcomingLabel: 'قريباً',
          privatePaid: (fee: string) => `خاص · ${fee} تومان`,
          privateShort: 'خاص · مدفوع',
          sampleArchive: 'أرشيف مختار',
          closeAria: 'إغلاق',
          withHost: (name: string) => `مع ${name}`,
          hostRole: 'مضيف المجلس',
          bookCoverTitle: 'عرض بطاقة ومعلومات الكتاب',
          bookInfoCta: 'بطاقة الكتاب',
          aboutTitle: 'عن هذا المجلس:',
          paidBannerTitle: (fee: string) => `مجلس خاص برسم دخول ${fee} تومان`,
          paidBannerDesc: 'الدفع عبر محفظة لايبروم (استرداد تلقائي عند الإلغاء)',
          liveStageTitle: 'المنصة الصوتية المباشرة',
          attendeesInRoom: (n: string) => `${n} حاضر في الجلسة`,
          listenerAlt: 'مستمع',
          enterLiveStage: 'دخول المنصة الصوتية المباشرة',
          participantsCount: (n: string) => `${n} مشارك`,
          summaryTitle: 'ملخص وأبرز محاور الجلسة:',
          speakersLabel: 'المتحدثون:',
          openArchive: 'عرض أرشيف المجلس',
          scheduledTime: (time: string) => `موعد الانعقاد: ${time}`,
          followHint:
            'بمتابعة هذا المجلس سيصلك إشعار قبل بدئه بـ ١٠ دقائق وعند انطلاقه.',
          enterAndManage: 'دخول الغرفة وإدارة المجلس',
          followingBtn: 'تتابعه لتنبيهات البدء',
          followBtn: 'متابعة هذا المجلس',
          likesLabel: (n: string) => `${n} إعجاب`,
          saved: 'محفوظ',
          saveBtn: 'حفظ المجلس',
          linkCopied: 'تم نسخ الرابط!',
          shareBtn: 'مشاركة',
        }
      : {
          liveLabel: 'گفت‌وگوی زنده',
          completedLabel: 'روم برگزارشده',
          upcomingLabel: 'به‌زودی',
          privatePaid: (fee: string) => `خصوصی • ${fee} تومان`,
          privateShort: 'خصوصی • پولی',
          sampleArchive: 'آرشیو نمونه',
          closeAria: 'بستن',
          withHost: (name: string) => `با ${name}`,
          hostRole: 'میزبان هم‌نشینی',
          bookCoverTitle: 'مشاهده شناسنامه و اطلاعات کتاب',
          bookInfoCta: 'اطلاعات کتاب',
          aboutTitle: 'درباره این روم:',
          paidBannerTitle: (fee: string) => `هم‌نشینی خصوصی با ورودی ${fee} تومان`,
          paidBannerDesc: 'پرداخت از طریق کیف پول لایبروم (بازپرداخت خودکار در صورت لغو)',
          liveStageTitle: 'استیج صوتی زنده',
          attendeesInRoom: (n: string) => `${n} نفر حاضر در گفتگو`,
          listenerAlt: 'شنونده',
          enterLiveStage: 'ورود به استیج صوتی زنده',
          participantsCount: (n: string) => `${n} شرکت‌کننده`,
          summaryTitle: 'چکیده و محورهای مطرح‌شده در روم:',
          speakersLabel: 'سخنرانان روم:',
          openArchive: 'مشاهده تالار و آرشیو روم',
          scheduledTime: (time: string) => `زمان برگزاری: ${time}`,
          followHint:
            'با دنبال کردن این اتاق، ۱۰ دقیقه پیش از آغاز جلسه و در لحظه شروع به شما اعلان ارسال خواهد شد.',
          enterAndManage: 'ورود به اتاق و مدیریت روم',
          followingBtn: 'دنبال‌شده برای شروع جلسات',
          followBtn: 'دنبال کردن این هم‌نشینی',
          likesLabel: (n: string) => `${n} پسند`,
          saved: 'ذخیره‌شده',
          saveBtn: 'ذخیره روم',
          linkCopied: 'لینک کپی شد!',
          shareBtn: 'اشتراک‌گذاری',
        };

  const handleShare = () => {
    void copyTextSafely(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const ActionChevron = isRtl ? ArrowLeft : ArrowRight;

  return (
    <BottomSheet
      isOpen={isSheetOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141B24]/60 backdrop-blur-xs p-0 sm:p-4"
      sheetClassName="w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl border flex flex-col bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6]"
      dir={direction}
    >
      {activeRoom && (
        <>
          {/* Top Header Bar */}
          <div className="sticky top-0 backdrop-blur-md px-5 pb-3.5 pt-2 border-b flex items-center justify-between z-10 bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border-[#E5DFD3] dark:border-[#2F435C]">
            <div className="flex items-center gap-2 flex-wrap">
              {activeRoom.status === 'live' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
                  <span className="w-2 h-2 rounded-full animate-pulse bg-[#C1A46B]" />
                  <span>{copy.liveLabel}</span>
                </span>
              ) : activeRoom.status === 'ended' || activeRoom.status === 'completed' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] border-[#E5DFD3] dark:border-[#2F435C]">
                  <Check className="w-3.5 h-3.5 stroke-[2.2] text-[#C1A46B]" />
                  <span>{copy.completedLabel}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-[#F2EEE5] dark:bg-[#141B24] text-[#26364A] dark:text-[#D4BC84] border-[#E5DFD3] dark:border-[#2F435C]">
                  <Clock className="w-3.5 h-3.5 stroke-[2.2] text-[#C1A46B]" />
                  <span>{copy.upcomingLabel}</span>
                </span>
              )}
              <span className="text-xs font-medium text-[#758496] dark:text-[#9FAFC2]">
                {getTopicLocalizedLabel(activeRoom.categoryName, locale)}
              </span>
              {activeRoom.isPrivatePaid && (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg border bg-[#EFF6FF] dark:bg-[#1E3A8A]/60 text-[#1D4ED8] dark:text-[#93C5FD] border-[#BFDBFE] dark:border-[#2563EB]/40">
                  <Lock className="w-3 h-3" />
                  <span>
                    {activeRoom.entryFee
                      ? copy.privatePaid(formatNumber(activeRoom.entryFee))
                      : copy.privateShort}
                  </span>
                </span>
              )}
              {activeRoom.isSeed && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/30">
                  {copy.sampleArchive}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center transition bg-[#F2EEE5] dark:bg-[#141B24] hover:bg-[#E5DFD3] dark:hover:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6]"
              aria-label={copy.closeAria}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Modal Body Content */}
          <div className="p-5 sm:p-6 space-y-6">
            {/* Main Book & Room Hero */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-2">
                <h2 className="text-xl sm:text-2xl font-black leading-tight text-[#26364A] dark:text-[#F5F0E6]">
                  {activeRoom.title}
                </h2>
                <p className="text-xs sm:text-sm font-medium text-[#4B627F] dark:text-[#9FAFC2]">
                  {activeRoom.subtitle || (activeRoom.bookSnapshot ? activeRoom.bookSnapshot.title : '')}
                </p>

                {/* Host Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenHostProfile) {
                      onOpenHostProfile(activeRoom.hostUser);
                    } else if (activeRoom.hostUser?.id) {
                      openPublicProfile(activeRoom.hostUser, { mode: 'preview' });
                    }
                  }}
                  className="flex items-center gap-2.5 pt-2 group text-start focus:outline-none cursor-pointer"
                >
                  <img
                    src={activeRoom.hostUser.photoURL || DEFAULT_AVATAR}
                    alt={activeRoom.hostUser.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border-2 transition border-[#E5DFD3] dark:border-[#2F435C] group-hover:ring-2 group-hover:ring-[#C1A46B]"
                    onError={handleAvatarImgError}
                  />
                  <div>
                    <span className="text-xs font-bold transition block text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B]">
                      {copy.withHost(activeRoom.hostUser.displayName)}
                    </span>
                    <span className="text-[10px] text-[#758496] dark:text-[#9FAFC2]">
                      {copy.hostRole}
                    </span>
                  </div>
                </button>
              </div>

              {/* Book Cover with link to Book Details */}
              <div
                onClick={() => {
                  const targetBookId = activeRoom.bookId || 'book-white-nights';
                  onClose();
                  navigate(webPath(`/book/${targetBookId}`));
                }}
                className="shrink-0 cursor-pointer group/cover relative"
                title={copy.bookCoverTitle}
              >
                {activeRoom.coverImageUrl ? (
                  <img
                    src={activeRoom.coverImageUrl}
                    alt={activeRoom.title}
                    referrerPolicy="no-referrer"
                    className="w-[96px] h-[134px] sm:w-[108px] sm:h-[152px] rounded-xl object-cover shadow-md border transition border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5] dark:bg-[#141B24] group-hover/cover:ring-2 group-hover/cover:ring-[#C1A46B]"
                    onError={handleCoverImgError}
                  />
                ) : activeRoom.coverType === 'white-nights' ? (
                  <WhiteNightsCover className="scale-105" />
                ) : (
                  <img
                    src="/covers/white-nights.jpg"
                    alt={activeRoom.title}
                    className="w-[96px] h-[134px] sm:w-[108px] sm:h-[152px] rounded-xl object-cover shadow-md border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5] dark:bg-[#141B24]"
                  />
                )}
                <div className="absolute inset-y-0 start-0 w-1.5 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/30 to-transparent pointer-events-none rounded-s-xl" />
                <div className="text-[10px] text-center font-bold mt-1 group-hover/cover:underline text-[#87672B] dark:text-[#D4BC84]">
                  {copy.bookInfoCta}
                </div>
              </div>
            </div>

            {/* Synopsis Box */}
            <div className="p-4 rounded-2xl border space-y-1.5 shadow-2xs bg-[#F2EEE5]/70 dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C]">
              <h4 className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.aboutTitle}
              </h4>
              <p className="text-xs sm:text-[13px] leading-relaxed opacity-90 text-[#26364A] dark:text-[#E5DFD3]">
                {activeRoom.description}
              </p>
            </div>

            {activeRoom.isPrivatePaid && (
              <div className="p-3.5 rounded-2xl border bg-[#EFF6FF]/80 dark:bg-[#1E3A8A]/25 border-[#BFDBFE] dark:border-[#2563EB]/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                      {copy.paidBannerTitle(formatNumber(activeRoom.entryFee || 0))}
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      {copy.paidBannerDesc}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Live Stage, Completed Summary, or Schedule Box */}
            {activeRoom.status === 'live' ? (
              <div className="p-4 rounded-2xl border space-y-3 bg-[#F2EEE5] dark:bg-[#141B24] border-[#C1A46B]/40">
                <div className="flex items-center justify-between text-xs font-black text-[#87672B] dark:text-[#D4BC84]">
                  <div className="flex items-center gap-2">
                    <AudioLines className="w-4 h-4 animate-pulse text-[#C1A46B]" />
                    <span>{copy.liveStageTitle}</span>
                  </div>
                  <span className="tabular-nums">
                    {copy.attendeesInRoom(formatNumber(activeRoom.memberCount + (hasJoined ? 1 : 0)))}
                  </span>
                </div>

                {/* Live Speaker Avatars */}
                <div className="flex items-center gap-3 pt-1">
                  <div className="relative">
                    <img
                      src={activeRoom.hostUser.photoURL || DEFAULT_AVATAR}
                      alt={activeRoom.hostUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover ring-2 ring-[#C1A46B]"
                      onError={handleAvatarImgError}
                    />
                    <span className="absolute -bottom-1 -end-1 p-0.5 text-white rounded-full bg-[#26364A]">
                      <Volume2 className="w-3 h-3" />
                    </span>
                  </div>
                  {activeRoom.friendsAvatars.map((avatar, idx) => (
                    <div key={`${avatar || 'listener'}-${idx}`} className="relative opacity-90">
                      <img
                        src={avatar || DEFAULT_AVATAR}
                        alt={copy.listenerAlt}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border-2 border-[#FAF8F5] dark:border-[#1B2735] shadow-xs"
                        onError={handleAvatarImgError}
                      />
                    </div>
                  ))}
                </div>

                {/* Join Live Audio Gathering Action */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onJoinRoom) {
                        onJoinRoom(activeRoom.id);
                      } else {
                        onEnterLiveAudioRoom?.();
                      }
                    }}
                    className="w-full py-3 rounded-[18px] text-xs font-black flex items-center justify-center gap-2 shadow-md transition active:scale-98 bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-white dark:text-[#141B24]"
                  >
                    <span>{copy.enterLiveStage}</span>
                    <ActionChevron className="w-4 h-4 stroke-[2.5] text-[#C1A46B] dark:text-[#141B24]" />
                  </button>
                </div>
              </div>
            ) : activeRoom.status === 'ended' || activeRoom.status === 'completed' ? (
              <div className="p-4 rounded-2xl border space-y-3 bg-[#F2EEE5]/70 dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C]">
                <div className="flex items-center justify-between text-xs font-black text-[#26364A] dark:text-[#D4BC84]">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#C1A46B]" />
                    <span>{activeRoom.activityText}</span>
                  </div>
                  <span className="tabular-nums">
                    {copy.participantsCount(formatNumber(activeRoom.memberCount || 30))}
                  </span>
                </div>

                {activeRoom.sessionSummary && (
                  <div className="p-3 rounded-xl border space-y-1 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
                    <span className="text-[11px] font-black block text-[#87672B] dark:text-[#D4BC84]">
                      {copy.summaryTitle}
                    </span>
                    <p className="text-xs leading-relaxed text-[#3A4B5F] dark:text-[#E5DFD3]">
                      {activeRoom.sessionSummary}
                    </p>
                  </div>
                )}

                {activeRoom.speakersNames && activeRoom.speakersNames.length > 0 && (
                  <div className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">
                    <span className="font-bold me-1 text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.speakersLabel}
                    </span>
                    {activeRoom.speakersNames.join(locale === 'en' ? ', ' : '، ')}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onJoinRoom) {
                      onJoinRoom(activeRoom.id);
                    } else {
                      onEnterLiveAudioRoom?.();
                    }
                  }}
                  className="w-full py-3 rounded-[18px] text-xs font-black flex items-center justify-center gap-2 shadow-md transition active:scale-98 bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-white dark:text-[#141B24]"
                >
                  <span>{copy.openArchive}</span>
                  <ActionChevron className="w-4 h-4 text-[#C1A46B] dark:text-[#141B24]" />
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-2xl border space-y-3 bg-[#F2EEE5]/70 dark:bg-[#141B24] border-[#E5DFD3] dark:border-[#2F435C]">
                <div className="flex items-center gap-2 text-xs font-black text-[#26364A] dark:text-[#D4BC84]">
                  <Calendar className="w-4 h-4 text-[#C1A46B]" />
                  <span>{copy.scheduledTime(activeRoom.activityText)}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#4B627F] dark:text-[#9FAFC2]">
                  {copy.followHint}
                </p>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (onJoinRoom) {
                        onJoinRoom(activeRoom.id);
                      } else if (onEnterLiveAudioRoom) {
                        onEnterLiveAudioRoom();
                      } else {
                        navigate(webPath(`/room/${activeRoom.id}`));
                      }
                    }}
                    className="w-full py-3 rounded-[18px] text-xs font-black flex items-center justify-center gap-2 shadow-md transition active:scale-98 bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-white dark:text-[#141B24]"
                  >
                    <span>{copy.enterAndManage}</span>
                    <ActionChevron className="w-4 h-4 stroke-[2.5] text-[#C1A46B] dark:text-[#141B24]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleFollow(activeRoom.id)}
                  className={`w-full py-3 rounded-[18px] text-xs font-black flex items-center justify-center gap-2 transition active:scale-98 ${
                    isFollowed
                      ? 'bg-[#FAF8F5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]'
                      : isHost
                      ? 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F5F0E6] border border-[#E5DFD3] dark:border-[#2F435C]'
                      : 'bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-white dark:text-[#141B24] shadow-md'
                  }`}
                >
                  {isFollowed ? (
                    <>
                      <Check className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                      <span>{copy.followingBtn}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-[#C1A46B] dark:text-[#141B24]" />
                      <span>{copy.followBtn}</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Social Interactions Bar */}
            <div className="pt-2 border-t flex items-center justify-between border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9FAFC2]">
              <div className="flex items-center gap-4">
                {/* Like */}
                <button
                  type="button"
                  onClick={() => onToggleLike?.(activeRoom.id)}
                  className="flex items-center gap-1.5 text-xs font-bold hover:text-rose-500 transition"
                >
                  <Heart className={`w-5 h-5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                  <span className="tabular-nums">{copy.likesLabel(formatNumber(likesCount))}</span>
                </button>

                {/* Bookmark */}
                <button
                  type="button"
                  onClick={() => onToggleBookmark?.(activeRoom.id)}
                  className="flex items-center gap-1.5 text-xs font-bold transition hover:text-[#87672B]"
                >
                  <Bookmark
                    className={`w-5 h-5 ${
                      isBookmarked ? 'fill-[#C1A46B] text-[#C1A46B]' : ''
                    }`}
                  />
                  <span>{isBookmarked ? copy.saved : copy.saveBtn}</span>
                </button>
              </div>

              {/* Share */}
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center gap-1 text-xs font-bold transition text-[#4B627F] hover:text-[#26364A] dark:hover:text-[#F5F0E6]"
              >
                <Share2 className="w-4 h-4" />
                <span>{copiedShare ? copy.linkCopied : copy.shareBtn}</span>
              </button>
            </div>
          </div>
        </>
      )}
    </BottomSheet>
  );
};
