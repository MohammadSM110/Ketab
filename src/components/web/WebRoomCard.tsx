import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Heart,
  Plus,
  Lock,
} from 'lucide-react';
import { DEFAULT_AVATAR, handleAvatarImgError, handleCoverImgError } from '../../types';
import { WhiteNightsCover } from '../ui/WhiteNightsCover';
import { useI18n } from '../../core/i18n/I18nContext';

export interface WebRoomCardProps {
  id: string;
  type: 'live' | 'upcoming' | 'completed';
  category: string;
  title: string;
  subtitle?: string;
  hostName: string;
  hostAvatarUrl: string;
  coverType?: string;
  coverImageUrl?: string;
  synopsis?: string;
  description?: string;
  isPrivatePaid?: boolean;
  entryFee?: number;
  activityText: string;
  friendsText: string;
  friendsAvatars: string[];
  likesCount: number;
  isLiked?: boolean;
  isBookmarked?: boolean;
  isFollowed?: boolean;
  onClickCard?: () => void;
  onOpenHostProfile?: () => void;
  onToggleFollow?: () => void;
  onToggleBookmark?: () => void;
  onToggleLike?: () => void;
}

export const WebRoomCard: React.FC<WebRoomCardProps> = ({
  type,
  category,
  title,
  subtitle,
  hostName,
  hostAvatarUrl,
  coverType,
  coverImageUrl,
  synopsis,
  description,
  isPrivatePaid,
  entryFee,
  activityText,
  friendsText,
  friendsAvatars,
  likesCount,
  isLiked = false,
  isBookmarked = false,
  isFollowed = false,
  onClickCard,
  onOpenHostProfile,
  onToggleFollow,
  onToggleBookmark,
  onToggleLike,
}) => {
  const { locale, isRtl, t, formatNumber } = useI18n();
  const EnterArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <article
      onClick={onClickCard}
      className="group bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[24px] border border-[#E5DFD3] dark:border-[#2F435C] overflow-hidden flex flex-col shadow-[0_4px_20px_-4px_rgba(38,54,74,0.06)] hover:shadow-[0_14px_32px_-8px_rgba(38,54,74,0.12)] hover:border-[#C1A46B]/80 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer select-none"
    >
      {/* Prominent Book Cover Showcase Frame */}
      <div className="relative h-[222px] bg-[#EAE4D8]/65 dark:bg-[#141B24]/85 border-b border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center px-5 pt-7 pb-5 overflow-hidden">
        {/* Subtle Warm Editorial Backdrop Vignette */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(193,164,107,0.14),transparent_70%)] dark:bg-[radial-gradient(circle_at_50%_40%,rgba(212,188,132,0.09),transparent_70%)] pointer-events-none"
        />

        {/* Top-Start Status Marker */}
        <div className="absolute top-3 start-3 z-10 flex flex-col items-start gap-1.5">
          {type === 'live' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 border border-[#C1A46B]/50 text-[#26364A] dark:text-[#F5F0E6] text-[11px] font-extrabold shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              <span>{t('home.liveNow')}</span>
            </span>
          ) : type === 'completed' ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8F5]/92 dark:bg-[#1B2735]/92 border border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9EAAB8] text-[11px] font-bold">
              <Check className="w-3 h-3 stroke-[2.2] text-[#87672B] dark:text-[#D4BC84]" />
              <span>{t('home.completed')}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8F5]/92 dark:bg-[#1B2735]/92 border border-[#E5DFD3] dark:border-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] text-[11px] font-bold">
              <Clock className="w-3 h-3 stroke-[2.2] text-[#87672B] dark:text-[#D4BC84]" />
              <span>{t('home.upcoming')}</span>
            </span>
          )}

          {isPrivatePaid && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#EFF6FF]/95 dark:bg-[#1E3A8A]/90 border border-[#BFDBFE] dark:border-[#3B82F6]/40 text-[#1D4ED8] dark:text-[#DBEAFE] text-[10px] font-extrabold shadow-2xs">
              <Lock className="w-3 h-3" />
              <span>
                {entryFee ? t('home.privatePaid', { fee: formatNumber(entryFee) }) : t('home.privatePaidShort')}
              </span>
            </span>
          )}
        </div>

        {/* Top-End Bookmark Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleBookmark?.();
          }}
          aria-label={t('home.bookmark')}
          className="absolute top-2.5 end-2.5 z-10 w-9 h-9 rounded-full bg-[#FAF8F5]/90 dark:bg-[#1B2735]/90 border border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-center text-[#4B627F] dark:text-[#9EAAB8] hover:text-[#87672B] dark:hover:text-[#D4BC84] hover:border-[#C1A46B] transition cursor-pointer"
        >
          <Bookmark
            className={`w-4 h-4 transition ${
              isBookmarked
                ? 'fill-[#C1A46B] text-[#87672B] dark:fill-[#D4BC84] dark:text-[#D4BC84]'
                : ''
            }`}
          />
        </button>

        {/* Hardcover Book Visual */}
        <div className="relative z-0 transition-transform duration-300 group-hover:scale-[1.03]">
          {coverImageUrl ? (
            <div className="relative w-[124px] h-[174px] rounded-[12px] overflow-hidden shadow-[0_12px_26px_-6px_rgba(38,54,74,0.34)] border border-[#26364A]/15 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#141B24]">
              <img
                src={coverImageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover"
                onError={handleCoverImgError}
              />
              {/* Subtle Book Spine Shading */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 start-0 w-2 rtl:bg-gradient-to-l ltr:bg-gradient-to-r from-transparent to-black/25 pointer-events-none"
              />
            </div>
          ) : coverType === 'white-nights' ? (
            <div className="scale-[1.12] origin-center">
              <WhiteNightsCover />
            </div>
          ) : (
            <div className="relative w-[124px] h-[174px] rounded-[12px] overflow-hidden shadow-[0_12px_26px_-6px_rgba(38,54,74,0.34)] border border-[#26364A]/15 bg-[#FFFFFF] dark:bg-[#141B24]">
              <img
                src="/covers/white-nights.jpg"
                alt={title}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      </div>

      {/* Editorial Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          {/* Unboxed Metadata Line */}
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#758496] dark:text-[#9EAAB8] truncate">
            <span className="text-[#87672B] dark:text-[#D4BC84] font-bold shrink-0">{category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate flex items-center gap-1">
              {type === 'live' ? (
                <AudioLines className="w-3 h-3 text-[#87672B] dark:text-[#D4BC84] shrink-0" />
              ) : (
                <Calendar className="w-3 h-3 text-[#758496] dark:text-[#9EAAB8] shrink-0" />
              )}
              <span className="truncate">{activityText}</span>
            </span>
          </div>

          {/* Title & Subtitle */}
          <div className="space-y-1">
            <h3 className="text-[16px] font-black text-[#26364A] dark:text-[#F5F0E6] leading-snug line-clamp-2 group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84] transition-colors">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs font-medium text-[#4B627F] dark:text-[#9EAAB8] line-clamp-1">
                {subtitle}
              </p>
            )}
          </div>

          {/* Synopsis */}
          <p className="text-xs text-[#3A4B5F] dark:text-[#CBD5E1] leading-relaxed line-clamp-2">
            {synopsis || description}
          </p>
        </div>

        <div className="space-y-3.5">
          {/* Host & Community Row */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenHostProfile?.();
              }}
              className="flex items-center gap-2 min-w-0 hover:opacity-80 transition text-start cursor-pointer"
            >
              <img
                src={hostAvatarUrl || DEFAULT_AVATAR}
                alt={hostName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-[#E5DFD3] dark:border-[#2F435C] shrink-0"
                onError={handleAvatarImgError}
              />
              <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6] truncate">
                {locale === 'en' ? `Host: ${hostName}` : locale === 'ar' ? `مع ${hostName}` : `با ${hostName}`}
              </span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center -space-x-1.5 rtl:space-x-reverse">
                {friendsAvatars.slice(0, 3).map((avatar, idx) => (
                  <img
                    key={`${avatar || 'friend'}-${idx}`}
                    src={avatar || DEFAULT_AVATAR}
                    alt={locale === 'en' ? 'Listener' : locale === 'ar' ? 'مشارك' : 'هم‌نشین'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover border border-[#FAF8F5] dark:border-[#1B2735]"
                    onError={handleAvatarImgError}
                  />
                ))}
              </div>
              <span className="text-[10px] font-medium text-[#758496] dark:text-[#9EAAB8] max-w-[90px] truncate">
                {friendsText}
              </span>
            </div>
          </div>

          {/* Card Footer Actions */}
          <div className="pt-3 border-t border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-between gap-2">
            {type === 'live' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClickCard?.();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-extrabold transition active:scale-95 whitespace-nowrap cursor-pointer"
              >
                <span>{t('home.enterRoom')}</span>
                <EnterArrow className="w-3.5 h-3.5 stroke-[2.4] text-[#D4BC84] dark:text-[#141B24]" />
              </button>
            ) : type === 'completed' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClickCard?.();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[#FFFFFF] hover:bg-[#FAF6EE] dark:bg-[#141B24] dark:hover:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6] border border-[#E5DFD3] dark:border-[#2F435C] text-xs font-bold transition active:scale-95 whitespace-nowrap cursor-pointer"
              >
                <span>{locale === 'en' ? 'Review salon' : locale === 'ar' ? 'مراجعة الجلسة' : 'مرور روم'}</span>
                <EnterArrow className="w-3.5 h-3.5 stroke-[2.2] text-[#87672B] dark:text-[#D4BC84]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFollow?.();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] text-xs font-bold transition active:scale-95 whitespace-nowrap cursor-pointer ${
                  isFollowed
                    ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B] dark:bg-[#26364A] dark:text-[#D4BC84] dark:border-[#C1A46B]/60'
                    : 'bg-[#FFFFFF] hover:bg-[#FAF6EE] text-[#26364A] border border-[#E5DFD3] hover:border-[#C1A46B] dark:bg-[#141B24] dark:hover:bg-[#26364A] dark:text-[#F5F0E6] dark:border-[#2F435C]'
                }`}
              >
                {isFollowed ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{t('home.followingEvent')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5 stroke-[2.5] text-[#87672B] dark:text-[#D4BC84]" />
                    <span>{t('home.followEvent')}</span>
                  </>
                )}
              </button>
            )}

            {/* Like Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike?.();
              }}
              aria-label={t('home.like')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#758496] dark:text-[#9EAAB8] hover:text-rose-600 dark:hover:text-rose-400 transition p-1.5 rounded-lg tabular-nums cursor-pointer"
            >
              <span className={isLiked ? 'text-rose-600 dark:text-rose-400' : ''}>
                {formatNumber(likesCount)}
              </span>
              <Heart
                className={`w-4 h-4 transition ${
                  isLiked ? 'fill-rose-600 text-rose-600 dark:fill-rose-400 dark:text-rose-400' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
