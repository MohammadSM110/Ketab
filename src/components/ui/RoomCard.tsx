import React from 'react';
import { MoreHorizontal, ArrowLeft, ArrowRight, Plus, Heart, Bookmark, AudioLines, Calendar, Clock, Check, Lock } from 'lucide-react';
import { WhiteNightsCover } from './WhiteNightsCover';
import { DEFAULT_AVATAR, handleAvatarImgError, handleCoverImgError } from '../../types';
import { useI18n } from '../../core/i18n/I18nContext';

export interface RoomCardProps {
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
  sessionSummary?: string;
  isSeed?: boolean;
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

export const RoomCard: React.FC<RoomCardProps> = ({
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
  sessionSummary,
  isSeed,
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
      className="group w-full bg-[#FAF8F5] dark:bg-[#1B2735] rounded-[28px] p-5 sm:p-6 shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] dark:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.45)] border border-[#E5DFD3] dark:border-[#2F435C] transition-all hover:shadow-[0_12px_32px_-6px_rgba(38,54,74,0.12)] hover:border-[#C1A46B]/80 cursor-pointer select-none"
    >
      {/* Top Header: Badge + Category & Options Menu */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          {type === 'live' ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF6EE] dark:bg-[#26364A] text-[#26364A] dark:text-[#F5F0E6] text-xs font-bold border border-[#C1A46B]/50">
              <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
              <span>{t('home.liveNow')}</span>
            </div>
          ) : type === 'completed' ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAE4D8]/60 dark:bg-[#141B24] text-[#4B627F] dark:text-[#9EAAB8] text-xs font-bold border border-[#E5DFD3] dark:border-[#2F435C]">
              <Check className="w-3.5 h-3.5 stroke-[2.2] text-[#87672B] dark:text-[#D4BC84]" />
              <span>{t('home.completed')}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF6EE] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] text-xs font-bold border border-[#C1A46B]/40">
              <Clock className="w-3.5 h-3.5 stroke-[2.2] text-[#C1A46B] dark:text-[#D4BC84]" />
              <span>{t('home.upcoming')}</span>
            </div>
          )}

          <span className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84]">
            {category}
          </span>

          {isPrivatePaid && (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg bg-[#EFF6FF] dark:bg-[#1E3A8A]/60 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#2563EB]/40">
              <Lock className="w-3 h-3" />
              <span>
                {entryFee ? t('home.privatePaid', { fee: formatNumber(entryFee) }) : t('home.privatePaidShort')}
              </span>
            </span>
          )}

          {isSeed && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#EAE4D8]/70 dark:bg-[#26364A] text-[#4B627F] dark:text-[#9EAAB8] border border-[#E5DFD3] dark:border-[#2F435C]">
              {locale === 'en' ? 'Sample Archive' : locale === 'ar' ? 'أرشيف تجريبي' : 'آرشیو نمونه'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClickCard?.();
          }}
          className="text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6] p-1 rounded-lg transition"
          aria-label={locale === 'en' ? 'Options' : locale === 'ar' ? 'خيارات' : 'گزینه‌ها'}
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      {/* Main Body: Book Info & Book Cover */}
      <div className="flex items-start justify-between gap-4">
        {/* Right (RTL): Book & Host Details */}
        <div className="flex-1 space-y-2 pt-0.5">
          <h3 className="text-lg sm:text-xl font-black text-[#26364A] dark:text-[#F5F0E6] leading-tight group-hover:text-[#87672B] dark:group-hover:text-[#D4BC84] transition">
            {title}
          </h3>
          <p className="text-xs font-medium text-[#4B627F] dark:text-[#9EAAB8]">
            {subtitle}
          </p>

          {/* Host Row */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              onOpenHostProfile?.();
            }}
            className="inline-flex items-center gap-2 pt-1.5 hover:opacity-80 transition cursor-pointer"
          >
            <img
              src={hostAvatarUrl || DEFAULT_AVATAR}
              alt={hostName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-[#E5DFD3] dark:border-[#2F435C] ring-1 ring-[#C1A46B]/30"
              onError={handleAvatarImgError}
            />
            <span className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
              {locale === 'en' ? `Host: ${hostName}` : locale === 'ar' ? `مع ${hostName}` : `با ${hostName}`}
            </span>
          </div>
        </div>

        {/* Left (RTL): Book Cover */}
        <div className="shrink-0">
          {coverImageUrl ? (
            <img
              src={coverImageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className="w-[96px] h-[134px] sm:w-[108px] sm:h-[152px] rounded-xl object-cover shadow-md border border-[#E5DFD3] dark:border-[#2F435C] bg-[#EAE4D8] dark:bg-[#141B24] transition-transform duration-200 group-hover:scale-[1.02]"
              loading="lazy"
              onError={handleCoverImgError}
            />
          ) : coverType === 'white-nights' ? (
            <WhiteNightsCover />
          ) : (
            <img
              src="/covers/white-nights.jpg"
              alt={title}
              className="w-[96px] h-[134px] sm:w-[108px] sm:h-[152px] rounded-xl object-cover shadow-md border border-[#E5DFD3] dark:border-[#2F435C] bg-[#EAE4D8] dark:bg-[#141B24]"
              loading="lazy"
            />
          )}
        </div>
      </div>

      {/* Synopsis Paragraph */}
      <p className="text-xs sm:text-[13px] text-[#3A4B5F] dark:text-[#CBD5E1] leading-relaxed mt-3.5 line-clamp-2 sm:line-clamp-none">
        {synopsis || description}
      </p>

      {/* Session Summary for Completed Rooms */}
      {type === 'completed' && sessionSummary && (
        <div className="mt-3 p-3 rounded-2xl bg-[#F2EEE5]/70 dark:bg-[#141B24]/80 border border-[#E5DFD3] dark:border-[#2F435C] text-xs text-[#3A4B5F] dark:text-[#9EAAB8] leading-relaxed">
          <span className="font-black text-[#26364A] dark:text-[#F5F0E6] me-1">
            {locale === 'en' ? 'Session summary:' : locale === 'ar' ? 'ملخص الجلسة:' : 'چکیده گفت‌وگو:'}
          </span>
          {sessionSummary}
        </div>
      )}

      {/* Activity / Timing Row */}
      <div className="mt-3.5 flex items-center gap-1.5 text-xs font-bold">
        {type === 'live' ? (
          <>
            <AudioLines className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84] stroke-[2.2]" />
            <span className="text-[#26364A] dark:text-[#D4BC84]">{activityText}</span>
          </>
        ) : (
          <>
            <Calendar className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84] stroke-[2.2]" />
            <span className="text-[#26364A] dark:text-[#F5F0E6]">{activityText}</span>
          </>
        )}
      </div>

      {/* Friends Row */}
      <div className="mt-2.5 flex items-center gap-2.5">
        <div className="flex items-center -space-x-2 rtl:space-x-reverse">
          {friendsAvatars.map((avatar, idx) => (
            <img
              key={`${avatar || 'friend'}-${idx}`}
              src={avatar || DEFAULT_AVATAR}
              alt={locale === 'en' ? 'Listener' : locale === 'ar' ? 'مشارك' : 'هم‌نشین'}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-full object-cover border-2 border-[#FAF8F5] dark:border-[#1B2735] ring-1 ring-[#E5DFD3] dark:ring-[#2F435C]"
              onError={handleAvatarImgError}
            />
          ))}
        </div>
        <span className="text-[11px] font-medium text-[#758496] dark:text-[#9EAAB8]">
          {friendsText}
        </span>
      </div>

      {/* Bottom Actions Row */}
      <div className="mt-5 pt-3.5 border-t border-[#E5DFD3] dark:border-[#2F435C] flex items-center justify-between">
        {/* Right (RTL): Primary Action Button */}
        <div>
          {type === 'live' ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClickCard?.();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[18px] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-extrabold shadow-md shadow-[#26364A]/15 active:scale-95 transition"
            >
              <span>{locale === 'fa' ? 'ورود به روم' : t('home.enterRoom')}</span>
              <EnterArrow className="w-4 h-4 text-[#D4BC84] dark:text-[#141B24] stroke-[2.5]" />
            </button>
          ) : type === 'completed' ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClickCard?.();
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[18px] bg-[#FFFFFF] hover:bg-[#FAF6EE] text-[#26364A] hover:text-[#87672B] border border-[#E5DFD3] hover:border-[#C1A46B] dark:bg-[#141B24] dark:hover:bg-[#26364A] dark:text-[#F5F0E6] dark:border-[#2F435C] text-xs font-bold transition active:scale-95"
            >
              <span>
                {locale === 'en' ? 'Review summary & details' : locale === 'ar' ? 'مراجعة الملخص والتفاصيل' : 'مرور خلاصه و جزئیات روم'}
              </span>
              <EnterArrow className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84] stroke-[2.2]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFollow?.();
              }}
              className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[18px] text-xs font-bold transition active:scale-95 ${
                isFollowed
                  ? 'bg-[#FAF6EE] text-[#87672B] border border-[#C1A46B] dark:bg-[#26364A] dark:text-[#D4BC84]'
                  : 'bg-[#FFFFFF] hover:bg-[#FAF6EE] text-[#26364A] hover:text-[#87672B] border border-[#E5DFD3] hover:border-[#C1A46B] dark:bg-[#141B24] dark:hover:bg-[#26364A] dark:text-[#F5F0E6] dark:border-[#2F435C]'
              }`}
            >
              {isFollowed ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.5] text-[#87672B] dark:text-[#D4BC84]" />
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
        </div>

        {/* End: Social Interactions */}
        <div className="flex items-center gap-4 text-[#758496] dark:text-[#9EAAB8]">
          {/* Like button with counter */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike?.();
            }}
            className="flex items-center gap-1 text-xs font-bold hover:text-rose-500 transition group/like p-1 tabular-nums"
            aria-label={t('home.like')}
          >
            <span className={isLiked ? 'text-rose-500' : 'text-[#758496] dark:text-[#9EAAB8] group-hover/like:text-rose-500'}>
              {formatNumber(likesCount)}
            </span>
            <Heart
              className={`w-5 h-5 transition ${
                isLiked ? 'fill-rose-500 text-rose-500' : 'text-[#758496] dark:text-[#9EAAB8] group-hover/like:text-rose-500'
              }`}
            />
          </button>

          {/* Bookmark button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark?.();
            }}
            className="hover:text-[#87672B] dark:hover:text-[#D4BC84] transition p-1"
            aria-label={t('home.bookmark')}
          >
            <Bookmark
              className={`w-5 h-5 transition ${
                isBookmarked ? 'fill-[#C1A46B] text-[#C1A46B]' : 'text-[#758496] dark:text-[#9EAAB8] hover:text-[#87672B] dark:hover:text-[#D4BC84]'
              }`}
            />
          </button>
        </div>
      </div>
    </article>
  );
};
