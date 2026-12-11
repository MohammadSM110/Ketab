/**
 * KetabGap - RoomDiscoveryCard Component
 * Modern, literary room card for exploring live, scheduled, and popular rooms.
 */

import React from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Bell,
  BellOff,
  Volume2,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { FeedRoomData } from '../../services/mock/mockFeedData';
import { useWebRoute } from '../../utils/webRoute';
import { usePublicProfile } from '../../core/user/PublicProfileContext';
import { handleAvatarImgError, handleCoverImgError } from '../../types';
import { resolvePredefinedAvatar } from '../../core/config/avatars';
import { getTopicLocalizedLabel } from '../../utils/topics';
import { useI18n } from '../../core/i18n/I18nContext';
import { localizeRoom } from '../../core/i18n/localizedCatalog';

interface RoomDiscoveryCardProps {
  room: FeedRoomData;
  onEnterRoom: (roomId: string) => void;
  onOpenDetails: (room: FeedRoomData) => void;
  onToggleFollow: (roomId: string) => void;
}

export const RoomDiscoveryCard: React.FC<RoomDiscoveryCardProps> = ({
  room,
  onEnterRoom,
  onOpenDetails,
  onToggleFollow,
}) => {
  const { isWebMode } = useWebRoute();
  const { openPublicProfile } = usePublicProfile();
  const { locale, direction, isRtl, formatNumber } = useI18n();
  const displayRoom = localizeRoom(room, locale);

  const isLive = displayRoom.status === 'live';
  const isCompleted = displayRoom.status === 'ended' || displayRoom.status === 'completed';
  const coverUrl =
    displayRoom.coverImageUrl || displayRoom.bookSnapshot?.coverImage || '/covers/white-nights.jpg';
  const Chevron = isRtl ? ChevronLeft : ChevronRight;

  const copy = {
    fa: {
      liveNow: 'هم‌اکنون زنده',
      endedFallback: 'روم برگزارشده',
      upcomingFallback: 'به‌زودی',
      privateCurrency: 'تومان',
      privateShort: 'پولی',
      privatePrefix: 'خصوصی •',
      sampleArchive: 'آرشیو نمونه',
      following: 'دنبال می‌کنید',
      remindMe: 'یادآوری',
      bookLabel: 'کتاب:',
      authorFallback: 'نویسنده',
      summaryLabel: 'چکیده روم:',
      hostFallback: 'میزبان',
      onlineSuffix: 'نفر آنلاین',
      attendeesSuffix: 'شرکت‌کننده',
      waitingSuffix: 'منتظر',
      enterRoom: 'ورود به روم',
      summaryBtn: 'خلاصه روم',
      detailsBtn: 'جزئیات روم',
    },
    en: {
      liveNow: 'Live Now',
      endedFallback: 'Recorded Salon',
      upcomingFallback: 'Coming Soon',
      privateCurrency: 'Toman',
      privateShort: 'Paid',
      privatePrefix: 'Private •',
      sampleArchive: 'Sample Archive',
      following: 'Following',
      remindMe: 'Remind Me',
      bookLabel: 'Book:',
      authorFallback: 'Author',
      summaryLabel: 'Summary:',
      hostFallback: 'Host',
      onlineSuffix: 'online',
      attendeesSuffix: 'participants',
      waitingSuffix: 'interested',
      enterRoom: 'Enter Room',
      summaryBtn: 'Summary',
      detailsBtn: 'Details',
    },
    ar: {
      liveNow: 'مباشر الآن',
      endedFallback: 'جلسة مسجّلة',
      upcomingFallback: 'قريباً',
      privateCurrency: 'تومان',
      privateShort: 'مدفوع',
      privatePrefix: 'خاص •',
      sampleArchive: 'أرشيف نموذجي',
      following: 'تتابعه',
      remindMe: 'تذكير',
      bookLabel: 'الكتاب:',
      authorFallback: 'المؤلف',
      summaryLabel: 'ملخص المجلس:',
      hostFallback: 'المضيف',
      onlineSuffix: 'متصل الآن',
      attendeesSuffix: 'مشارك',
      waitingSuffix: 'مهتم',
      enterRoom: 'دخول المجلس',
      summaryBtn: 'ملخص المجلس',
      detailsBtn: 'تفاصيل المجلس',
    },
  }[locale];

  return (
    <div
      onClick={() => onOpenDetails(room)}
      className={`group relative p-4 sm:p-5 rounded-[28px] border transition-all duration-300 cursor-pointer overflow-hidden ${
        isLive
          ? 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]/80 hover:border-[#C1A46B] shadow-[0_4px_20px_-4px_rgba(38,54,74,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(38,54,74,0.12)]'
          : 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] shadow-[0_4px_20px_-4px_rgba(38,54,74,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(38,54,74,0.12)]'
      }`}
      dir={direction}
    >
      {/* Top Status & Category Bar */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          {isLive ? (
            <span className="flex items-center gap-1.5 text-[11px] font-black text-[#26364A] dark:text-[#F5F0E6] bg-[#FAF6EE] dark:bg-[#26364A] px-2.5 py-1 rounded-lg border border-[#C1A46B]/50 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
              {copy.liveNow}
            </span>
          ) : isCompleted ? (
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#4B627F] dark:text-[#9EAAB8]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
              {displayRoom.activityText || copy.endedFallback}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#26364A] dark:text-[#F5F0E6]">
              <Calendar className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84]" />
              {displayRoom.activityText || copy.upcomingFallback}
            </span>
          )}

          <span className="text-[11px] font-bold text-[#87672B] dark:text-[#D4BC84]">
            · {getTopicLocalizedLabel(displayRoom.categoryName, locale)}
          </span>

          {displayRoom.isPrivatePaid && (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-[#EFF6FF] dark:bg-[#1E3A8A]/60 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#2563EB]/40">
              <Lock className="w-3 h-3" />
              <span>
                {copy.privatePrefix}{' '}
                {displayRoom.entryFee
                  ? `${formatNumber(displayRoom.entryFee)} ${copy.privateCurrency}`
                  : copy.privateShort}
              </span>
            </span>
          )}

          {displayRoom.isSeed && !isWebMode && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/30">
              {copy.sampleArchive}
            </span>
          )}
        </div>

        {/* Follow / Notification for scheduled rooms */}
        {!isLive && !isCompleted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFollow(displayRoom.id);
            }}
            className={`px-2.5 py-1 rounded-[14px] text-[11px] font-bold transition-all flex items-center gap-1 active:scale-95 cursor-pointer ${
              displayRoom.isFollowed
                ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B] dark:bg-[#26364A] dark:text-[#D4BC84]'
                : 'bg-[#FFFFFF] hover:bg-[#FAF6EE] text-[#26364A] dark:bg-[#141B24] dark:text-[#F5F0E6] border border-[#E5DFD3] dark:border-[#2F435C]'
            }`}
          >
            {displayRoom.isFollowed ? (
              <>
                <BellOff className="w-3 h-3 text-[#87672B] dark:text-[#D4BC84]" />
                <span>{copy.following}</span>
              </>
            ) : (
              <>
                <Bell className="w-3 h-3 text-[#758496]" />
                <span>{copy.remindMe}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Main Body: Book Thumbnail + Room Title & Description */}
      <div className="flex gap-3.5 items-start my-2">
        <div className="relative w-16 sm:w-18 h-22 sm:h-24 rounded-[12px] overflow-hidden shadow-md border shrink-0 border-[#E5DFD3] dark:border-[#2F435C] bg-[#26364A]">
          <img
            src={coverUrl}
            alt={displayRoom.bookSnapshot?.title || displayRoom.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            onError={handleCoverImgError}
          />
          <div className="absolute inset-y-0 start-0 w-1 rtl:bg-gradient-to-r ltr:bg-gradient-to-l from-black/30 to-transparent pointer-events-none" />
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-sm sm:text-base font-black transition-colors leading-snug line-clamp-2 text-[#26364A] dark:text-[#F5F0E6] group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84]">
            {displayRoom.title}
          </h3>

          {displayRoom.bookSnapshot?.title && (
            <p className="text-xs font-bold mt-1 truncate text-[#87672B] dark:text-[#D4BC84]">
              {copy.bookLabel} {displayRoom.bookSnapshot.title} •{' '}
              {displayRoom.bookSnapshot.authors?.[0] || copy.authorFallback}
            </p>
          )}

          {(displayRoom.sessionSummary || displayRoom.description) && (
            <p className="text-xs line-clamp-2 mt-1.5 leading-relaxed text-[#4B627F] dark:text-[#9EAAB8]">
              {isCompleted && displayRoom.sessionSummary
                ? `${copy.summaryLabel} ${displayRoom.sessionSummary}`
                : displayRoom.description}
            </p>
          )}
        </div>
      </div>

      {/* Footer Info & Actions */}
      <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#E5DFD3] dark:border-[#2F435C]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (displayRoom.hostUser?.id) {
                openPublicProfile(displayRoom.hostUser, { mode: 'preview' });
              }
            }}
            className="flex items-center gap-2 text-start group/host hover:opacity-90 transition cursor-pointer"
          >
            <img
              src={resolvePredefinedAvatar(
                displayRoom.hostUser?.photoURL,
                displayRoom.hostUser?.id || displayRoom.creatorId
              )}
              alt={displayRoom.hostUser?.displayName || copy.hostFallback}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full border object-cover border-[#E5DFD3] dark:border-[#2F435C] group-hover/host:ring-2 group-hover/host:ring-[#C1A46B]"
              onError={handleAvatarImgError}
            />
            <span className="text-[11px] font-black text-[#26364A] dark:text-[#F5F0E6] group-hover/host:text-[#87672B] dark:group-hover/host:text-[#D4BC84] truncate">
              {displayRoom.hostUser?.displayName}
            </span>
          </button>

          <div className="text-[11px] font-bold tabular-nums text-[#758496] dark:text-[#9EAAB8] shrink-0">
            <span className="mx-0.5">·</span>
            <span>
              {isLive
                ? `${formatNumber(displayRoom.memberCount || 24)} ${copy.onlineSuffix}`
                : isCompleted
                ? `${formatNumber(displayRoom.memberCount || 30)} ${copy.attendeesSuffix}`
                : `${formatNumber(displayRoom.followerCount || 40)} ${copy.waitingSuffix}`}
            </span>
          </div>
        </div>

        {isLive ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnterRoom(displayRoom.id);
            }}
            className="px-3.5 py-1.5 rounded-[14px] font-black text-xs shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#D4BC84] dark:text-[#141B24]" />
            <span>{copy.enterRoom}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetails(room);
            }}
            className="px-3 py-1.5 rounded-[14px] font-bold text-xs border active:scale-95 transition-all flex items-center gap-0.5 cursor-pointer bg-[#FFFFFF] dark:bg-[#141B24] text-[#26364A] dark:text-[#F5F0E6] hover:border-[#C1A46B] border-[#E5DFD3] dark:border-[#2F435C]"
          >
            <span>{isCompleted ? copy.summaryBtn : copy.detailsBtn}</span>
            <Chevron className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
