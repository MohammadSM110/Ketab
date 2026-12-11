/**
 * KetabGap - Public User Profile Content View
 * Renders strictly real database/session statistics, approved voice recordings,
 * completed hosted gatherings history, and private "Notify Me" alert toggle.
 * Zero follower counts, zero messaging, zero social clutter, zero mock numbers.
 */

import React from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Calendar,
  Clock,
  Headphones,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  X,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import {
  DEFAULT_AVATAR,
  handleAvatarImgError,
  handleCoverImgError,
} from '../../types';
import {
  PublicUserProfile,
  PublicVoiceRecordingItem,
} from '../../types/user';
import { PublicProfileSeedTarget, PublicProfileViewMode } from '../../core/user/PublicProfileContext';
import { resolvePredefinedAvatar } from '../../core/config/avatars';
import { useI18n, SupportedLocale } from '../../core/i18n/I18nContext';
import { localizeHostName } from '../../core/i18n/localizedCatalog';

interface PublicProfileContentProps {
  mode: PublicProfileViewMode;
  targetUser: PublicProfileSeedTarget | null;
  profile: PublicUserProfile | null;
  isLoading: boolean;
  error: string | null;
  isOwnProfile: boolean;
  isTogglingNotifyMe: boolean;
  notifyHint: string | null;
  playingRecordingId: string | null;
  isAudioPlaying: boolean;
  isStandalonePage?: boolean;
  onExpand?: () => void;
  onCollapse?: () => void;
  onClose: () => void;
  onToggleNotifyMe: () => void;
  onToggleRecording: (rec: PublicVoiceRecordingItem) => void;
  onNavigateToBook?: (bookId: string) => void;
}

function translateCommentaryType(
  type: PublicVoiceRecordingItem['commentaryType'],
  locale: SupportedLocale
): string {
  if (locale === 'en') {
    switch (type) {
      case 'analysis':
        return 'Analysis & Critique';
      case 'interpretation':
        return 'Reading & Interpretation';
      case 'criticism':
        return 'Literary Criticism';
      case 'personal_commentary':
        return 'Personal Commentary';
      default:
        return 'Audio Note';
    }
  }
  if (locale === 'ar') {
    switch (type) {
      case 'analysis':
        return 'تحليل ونقد';
      case 'interpretation':
        return 'تفسير وقراءة';
      case 'criticism':
        return 'نقد تخصصي';
      case 'personal_commentary':
        return 'تعليق شخصي';
      default:
        return 'ملاحظة صوتية';
    }
  }
  switch (type) {
    case 'analysis':
      return 'تحلیل و نقد';
    case 'interpretation':
      return 'تفسیر و خوانش';
    case 'criticism':
      return 'نقد تخصصی';
    case 'personal_commentary':
      return 'تفسیر شخصی';
    default:
      return 'یادداشت صوتی';
  }
}

export const PublicProfileContent: React.FC<PublicProfileContentProps> = ({
  mode,
  targetUser,
  profile,
  isLoading,
  error,
  isOwnProfile,
  isTogglingNotifyMe,
  notifyHint,
  playingRecordingId,
  isAudioPlaying,
  isStandalonePage = false,
  onExpand,
  onCollapse,
  onClose,
  onToggleNotifyMe,
  onToggleRecording,
  onNavigateToBook,
}) => {
  const { locale, direction, isRtl, formatNumber, formatDate } = useI18n();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const copy =
    locale === 'en'
      ? {
          defaultUser: 'LibRoom Reader',
          backAria: 'Back',
          collapseAria: 'Back to preview',
          collapseTitle: 'Compact view',
          publicProfileLabel: 'LibRoom Public Profile',
          fullscreen: 'Full View',
          closeAria: 'Close',
          notifyOn: 'Room Start Alerts Active (Turn Off)',
          notifyOff: 'Notify Me on New Salons',
          statRecordings: 'Published Audio',
          statCompleted: 'Hosted Salons',
          statMinutes: 'Live Host Minutes',
          lastCompleted: 'Latest Completed Salon',
          minutesUnit: 'min',
          expandCta: 'View full profile, audio notes & salon history',
          recordingsTitle: 'Published Audio Commentary',
          filesUnit: (n: string) => `${n} files`,
          loadingRecordings: 'Loading audio commentary...',
          emptyRecordingsTitle: 'No published audio commentary yet',
          emptyRecordingsSub: 'Only approved and published audio notes appear on public profiles.',
          pauseAria: 'Pause playback',
          playAria: 'Play audio commentary',
          historyTitle: 'Completed Hosted Salons',
          gatheringsUnit: (n: string) => `${n} salons`,
          loadingHistory: 'Loading salon history...',
          emptyHistoryTitle: 'No completed salons recorded yet',
          emptyHistorySub: 'Cancelled or unfinished sessions are excluded from public host history.',
          actualDuration: 'Duration:',
        }
      : locale === 'ar'
        ? {
            defaultUser: 'قارئ لايبروم',
            backAria: 'رجوع',
            collapseAria: 'العودة إلى المعاينة',
            collapseTitle: 'عرض مدمج',
            publicProfileLabel: 'الملف العام في لايبروم',
            fullscreen: 'ملء الشاشة',
            closeAria: 'إغلاق',
            notifyOn: 'تنبيهات بدء الجلسة مفعلة (إلغاء)',
            notifyOff: 'أعلمني عند بدء جلسة',
            statRecordings: 'ملفات صوتية منشورة',
            statCompleted: 'جلسات مستضافة',
            statMinutes: 'دقائق استضافة فعلية',
            lastCompleted: 'آخر جلسة مكتملة',
            minutesUnit: 'دقيقة',
            expandCta: 'عرض الملف الكامل والملفات الصوتية وسجل الجلسات',
            recordingsTitle: 'التعليقات الصوتية المنشورة',
            filesUnit: (n: string) => `${n} ملفات`,
            loadingRecordings: 'جارٍ تحميل الملفات الصوتية...',
            emptyRecordingsTitle: 'لا توجد ملفات صوتية منشورة بعد',
            emptyRecordingsSub: 'تظهر في الملف العام فقط التعليقات الصوتية المعتمدة والمنشورة.',
            pauseAria: 'إيقاف التشغيل',
            playAria: 'تشغيل الملف الصوتي',
            historyTitle: 'سجل الجلسات المستضافة',
            gatheringsUnit: (n: string) => `${n} جلسات`,
            loadingHistory: 'جارٍ تحميل سجل الجلسات...',
            emptyHistoryTitle: 'لم تُسجّل جلسات مكتملة بعد',
            emptyHistorySub: 'لا تُحتسب الجلسات الملغاة أو غير المكتملة ضمن سجل الاستضافة.',
            actualDuration: 'المدة الفعلية:',
          }
        : {
            defaultUser: 'کاربر لایبروم',
            backAria: 'بازگشت',
            collapseAria: 'بازگشت به پیش‌نمایش',
            collapseTitle: 'نمایش فشرده',
            publicProfileLabel: 'پروفایل عمومی در لایبروم',
            fullscreen: 'تمام‌صفحه',
            closeAria: 'بستن',
            notifyOn: 'اعلان شروع روم فعال است (لغو اعلان)',
            notifyOff: 'اطلاع‌رسانی شروع روم',
            statRecordings: 'فایل صوتی منتشرشده',
            statCompleted: 'روم برگزارشده',
            statMinutes: 'دقیقه میزبانی واقعی',
            lastCompleted: 'آخرین روم تکمیل‌شده',
            minutesUnit: 'دقیقه',
            expandCta: 'مشاهده پروفایل کامل، فایل‌های صوتی و تاریخچه روم‌ها',
            recordingsTitle: 'فایل‌های صوتی منتشرشده',
            filesUnit: (n: string) => `${n} فایل`,
            loadingRecordings: 'در حال بارگذاری فایل‌های صوتی...',
            emptyRecordingsTitle: 'هنوز فایل صوتی منتشرشده‌ای ثبت نشده است',
            emptyRecordingsSub: 'تنها فایل‌های صوتی تایید و منتشرشده در پروفایل عمومی نمایش داده می‌شوند.',
            pauseAria: 'توقف پخش',
            playAria: 'پخش فایل صوتی',
            historyTitle: 'تاریخچه روم‌های برگزارشده',
            gatheringsUnit: (n: string) => `${n} روم`,
            loadingHistory: 'در حال بارگذاری تاریخچه روم‌ها...',
            emptyHistoryTitle: 'هنوز روم تکمیل‌شده‌ای در سوابق این کاربر ثبت نشده است',
            emptyHistorySub: 'روم‌های لغوشده و ناتمام در آمار و تاریخچه میزبانی لحاظ نمی‌شوند.',
            actualDuration: 'مدت واقعی:',
          };

  const formatClock = (totalSec: number): string => {
    const safe = Math.max(0, Math.round(totalSec));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    const minStr = `${mins < 10 ? formatNumber(0) : ''}${formatNumber(mins)}`;
    const secStr = `${secs < 10 ? formatNumber(0) : ''}${formatNumber(secs)}`;
    return `${minStr}:${secStr}`;
  };

  const rawDisplayName = profile?.displayName || targetUser?.displayName || copy.defaultUser;
  const displayName = localizeHostName(profile?.id || targetUser?.id, rawDisplayName, locale);
  const username = profile?.username || targetUser?.username || targetUser?.id || 'reader';
  const rawPhotoURL = profile?.photoURL ?? targetUser?.photoURL ?? DEFAULT_AVATAR;
  const photoURL = resolvePredefinedAvatar(rawPhotoURL, profile?.id || targetUser?.id);
  const bio = profile?.bio ?? targetUser?.bio;

  const recordingsCount = profile?.stats.publishedRecordingsCount ?? 0;
  const completedCount = profile?.stats.completedGatheringsCount ?? 0;
  const totalMinutes = profile?.stats.totalHostingMinutes ?? 0;
  const isNotifyEnabled = Boolean(profile?.viewerNotifyMeEnabled);

  return (
    <div className="flex flex-col h-full bg-[#FAF8F5] dark:bg-[#1B2735] text-[#26364A] dark:text-[#F5F0E6]" dir={direction}>
      {/* Sticky Top Bar */}
      <div className="sticky top-0 z-20 px-4 sm:px-6 py-3.5 border-b border-[#E5DFD3] dark:border-[#2F435C] bg-[#FAF8F5]/95 dark:bg-[#1B2735]/95 backdrop-blur-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {isStandalonePage ? (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5] dark:bg-[#141B24] flex items-center justify-center hover:border-[#C1A46B] transition shrink-0"
              aria-label={copy.backAria}
            >
              <BackArrow className="w-4 h-4" />
            </button>
          ) : mode === 'expanded' && onCollapse ? (
            <button
              type="button"
              onClick={onCollapse}
              className="w-9 h-9 rounded-full border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5] dark:bg-[#141B24] flex items-center justify-center hover:border-[#C1A46B] transition shrink-0"
              aria-label={copy.collapseAria}
              title={copy.collapseTitle}
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          ) : null}

          <div className="min-w-0">
            <span className="text-[11px] font-bold text-[#758496] dark:text-[#9FAFC2] block">
              {copy.publicProfileLabel}
            </span>
            {mode === 'expanded' && (
              <h2 className="text-sm font-black truncate text-[#26364A] dark:text-[#F5F0E6]">
                {displayName}
              </h2>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mode === 'preview' && onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="px-3 py-1.5 rounded-[14px] text-[11px] font-bold border border-[#C1A46B]/45 bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] hover:bg-[#C1A46B]/15 flex items-center gap-1.5 transition active:scale-95"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>{copy.fullscreen}</span>
            </button>
          )}
          {!isStandalonePage && (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5] dark:bg-[#141B24] flex items-center justify-center text-[#4B627F] dark:text-[#9FAFC2] hover:text-[#26364A] dark:hover:text-[#F5F0E6] transition"
              aria-label={copy.closeAria}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div
          className={`mx-auto w-full ${
            mode === 'expanded' ? 'max-w-3xl px-4 sm:px-6 py-6 space-y-6' : 'px-5 py-5 space-y-5'
          }`}
        >
          {/* Identity Hero */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="relative">
              <img
                src={photoURL || DEFAULT_AVATAR}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={handleAvatarImgError}
                className={`rounded-full object-cover ring-4 ring-[#C1A46B]/30 shadow-md border border-[#E5DFD3] dark:border-[#2F435C] ${
                  mode === 'expanded' ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-20 h-20'
                }`}
              />
            </div>

            <div className="space-y-1 max-w-md">
              <h1
                className={`font-black text-[#26364A] dark:text-[#F5F0E6] ${
                  mode === 'expanded' ? 'text-xl sm:text-2xl' : 'text-lg'
                }`}
              >
                {displayName}
              </h1>
              <p className="text-xs font-mono text-[#758496] dark:text-[#9FAFC2]" dir="ltr">
                @{username}
              </p>
            </div>

            {bio && bio.trim().length > 0 && (
              <p className="text-xs sm:text-[13px] leading-relaxed max-w-lg text-[#4B627F] dark:text-[#9FAFC2]">
                {bio}
              </p>
            )}

            {/* Optional Notify Me Action (Private, hidden on own profile, zero subscriber count) */}
            {!isOwnProfile && !error && (
              <div className="w-full max-w-sm pt-1 space-y-2">
                <button
                  type="button"
                  disabled={isTogglingNotifyMe || isLoading}
                  onClick={onToggleNotifyMe}
                  className={`w-full py-2.5 px-4 rounded-[18px] text-xs font-black flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-60 ${
                    isNotifyEnabled
                      ? 'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/60'
                      : 'bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] shadow-sm'
                  }`}
                >
                  {isNotifyEnabled ? (
                    <>
                      <BellOff className="w-4 h-4 shrink-0" />
                      <span>{copy.notifyOn}</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4 shrink-0" />
                      <span>{copy.notifyOff}</span>
                    </>
                  )}
                </button>

                {notifyHint && (
                  <p className="text-[11px] leading-relaxed text-[#87672B] dark:text-[#D4BC84] px-2">
                    {notifyHint}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Error Notice */}
          {error && (
            <div className="p-4 rounded-[22px] border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Real Activity Statistics (3 metrics) */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 sm:p-3.5 rounded-[22px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/80 dark:bg-[#141B24] text-center space-y-1">
              <div className="flex items-center justify-center text-[#87672B] dark:text-[#D4BC84]">
                <Headphones className="w-4 h-4" />
              </div>
              <span className="text-base sm:text-lg font-black block tabular-nums text-[#26364A] dark:text-[#F5F0E6]">
                {isLoading && !profile ? '—' : formatNumber(recordingsCount)}
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium block text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.statRecordings}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-[22px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/80 dark:bg-[#141B24] text-center space-y-1">
              <div className="flex items-center justify-center text-[#87672B] dark:text-[#D4BC84]">
                <Radio className="w-4 h-4" />
              </div>
              <span className="text-base sm:text-lg font-black block tabular-nums text-[#26364A] dark:text-[#F5F0E6]">
                {isLoading && !profile ? '—' : formatNumber(completedCount)}
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium block text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.statCompleted}
              </span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-[22px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/80 dark:bg-[#141B24] text-center space-y-1">
              <div className="flex items-center justify-center text-[#87672B] dark:text-[#D4BC84]">
                <Clock className="w-4 h-4" />
              </div>
              <span className="text-base sm:text-lg font-black block tabular-nums text-[#26364A] dark:text-[#F5F0E6]">
                {isLoading && !profile ? '—' : formatNumber(totalMinutes)}
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium block text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.statMinutes}
              </span>
            </div>
          </div>

          {/* Quick Preview Expand CTA */}
          {mode === 'preview' && onExpand && !error && (
            <div className="space-y-3 pt-1">
              {profile && profile.hostedGatherings.length > 0 && (
                <div className="p-3.5 rounded-[22px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/60 dark:bg-[#141B24]/80 space-y-1.5">
                  <span className="text-[10px] font-bold text-[#87672B] dark:text-[#D4BC84] block">
                    {copy.lastCompleted}
                  </span>
                  <p className="text-xs font-black text-[#26364A] dark:text-[#F5F0E6] line-clamp-1">
                    {profile.hostedGatherings[0].title}
                  </p>
                  <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                    {profile.hostedGatherings[0].bookTitle} ·{' '}
                    {formatDate(profile.hostedGatherings[0].date)} ·{' '}
                    {formatNumber(profile.hostedGatherings[0].durationMinutes)} {copy.minutesUnit}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={onExpand}
                className="w-full py-3 rounded-[18px] text-xs font-black border border-[#C1A46B]/50 bg-[#F2EEE5] hover:bg-[#EAE4D8] dark:bg-[#26364A] dark:hover:bg-[#2F435C] text-[#26364A] dark:text-[#F5F0E6] flex items-center justify-center gap-2 transition active:scale-[0.98]"
              >
                <Maximize2 className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                <span>{copy.expandCta}</span>
              </button>
            </div>
          )}

          {/* Full-Screen Sections: Approved Voice Recordings + Completed Hosted Gatherings */}
          {mode === 'expanded' && !error && (
            <div className="space-y-6 pt-2">
              {/* Section 1: Published Voice Recordings */}
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Headphones className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                    <h3 className="text-sm sm:text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.recordingsTitle}
                    </h3>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[#758496] dark:text-[#9FAFC2]">
                    {copy.filesUnit(formatNumber(recordingsCount))}
                  </span>
                </div>

                {isLoading && !profile ? (
                  <div className="p-6 rounded-[24px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/60 dark:bg-[#141B24] text-center text-xs text-[#4B627F] dark:text-[#9FAFC2] animate-pulse">
                    {copy.loadingRecordings}
                  </div>
                ) : !profile || profile.publishedRecordings.length === 0 ? (
                  <div className="p-6 rounded-[24px] border border-dashed border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/50 dark:bg-[#141B24]/60 text-center space-y-1.5">
                    <p className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.emptyRecordingsTitle}
                    </p>
                    <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                      {copy.emptyRecordingsSub}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {profile.publishedRecordings.map((rec) => {
                      const isCurrent = playingRecordingId === rec.id;
                      const isPlayingThis = isCurrent && isAudioPlaying;
                      return (
                        <div
                          key={rec.id}
                          className={`p-3.5 rounded-[24px] border transition flex items-center gap-3.5 ${
                            isCurrent
                              ? 'border-[#C1A46B] bg-[#F2EEE5] dark:bg-[#26364A]/80'
                              : 'border-[#E5DFD3] dark:border-[#2F435C] bg-[#FFFFFF] dark:bg-[#141B24]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleRecording(rec)}
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition active:scale-95 ${
                              isPlayingThis
                                ? 'bg-[#C1A46B] text-[#141B24]'
                                : 'bg-[#26364A] text-[#FAF8F5] dark:bg-[#C1A46B] dark:text-[#141B24]'
                            }`}
                            aria-label={isPlayingThis ? copy.pauseAria : copy.playAria}
                          >
                            {isPlayingThis ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current" />
                            )}
                          </button>

                          {rec.bookCoverUrl && (
                            <img
                              src={rec.bookCoverUrl}
                              alt={rec.bookTitle}
                              onError={handleCoverImgError}
                              className="w-10 h-14 rounded-lg object-cover border border-[#E5DFD3] dark:border-[#2F435C] shrink-0"
                            />
                          )}

                          <div className="flex-1 min-w-0 space-y-1">
                            <h4 className="text-xs sm:text-sm font-black truncate text-[#26364A] dark:text-[#F5F0E6]">
                              {rec.title}
                            </h4>
                            <p className="text-[11px] truncate text-[#4B627F] dark:text-[#9FAFC2]">
                              {rec.bookTitle}
                              {rec.bookAuthor ? ` · ${rec.bookAuthor}` : ''}
                            </p>
                            <div className="text-[10px] font-bold text-[#87672B] dark:text-[#D4BC84] tabular-nums">
                              {translateCommentaryType(rec.commentaryType, locale)} ·{' '}
                              {formatClock(rec.durationSeconds)} ·{' '}
                              {formatDate(rec.publishedAt)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Section 2: Completed Hosted Gatherings History */}
              <section className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                    <h3 className="text-sm sm:text-base font-black text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.historyTitle}
                    </h3>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[#758496] dark:text-[#9FAFC2]">
                    {copy.gatheringsUnit(formatNumber(completedCount))}
                  </span>
                </div>

                {isLoading && !profile ? (
                  <div className="p-6 rounded-[24px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/60 dark:bg-[#141B24] text-center text-xs text-[#4B627F] dark:text-[#9FAFC2] animate-pulse">
                    {copy.loadingHistory}
                  </div>
                ) : !profile || profile.hostedGatherings.length === 0 ? (
                  <div className="p-6 rounded-[24px] border border-dashed border-[#E5DFD3] dark:border-[#2F435C] bg-[#F2EEE5]/50 dark:bg-[#141B24]/60 text-center space-y-1.5">
                    <p className="text-xs font-bold text-[#26364A] dark:text-[#F5F0E6]">
                      {copy.emptyHistoryTitle}
                    </p>
                    <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                      {copy.emptyHistorySub}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {profile.hostedGatherings.map((item) => (
                      <div
                        key={item.roomId}
                        className="p-3.5 sm:p-4 rounded-[24px] border border-[#E5DFD3] dark:border-[#2F435C] bg-[#FFFFFF] dark:bg-[#141B24] flex items-center gap-3.5"
                      >
                        <img
                          src={item.bookCoverUrl || '/covers/white-nights.jpg'}
                          alt={item.bookTitle}
                          onError={handleCoverImgError}
                          className="w-11 h-16 rounded-xl object-cover border border-[#E5DFD3] dark:border-[#2F435C] shrink-0"
                        />

                        <div className="flex-1 min-w-0 space-y-1">
                          <h4 className="text-xs sm:text-sm font-black line-clamp-1 text-[#26364A] dark:text-[#F5F0E6]">
                            {item.title}
                          </h4>

                          <div className="flex items-center gap-1.5 text-[11px] text-[#4B627F] dark:text-[#9FAFC2]">
                            <BookOpen className="w-3.5 h-3.5 text-[#87672B] dark:text-[#D4BC84] shrink-0" />
                            {item.bookId && onNavigateToBook ? (
                              <button
                                type="button"
                                onClick={() => onNavigateToBook(item.bookId!)}
                                className="font-bold truncate hover:underline text-[#87672B] dark:text-[#D4BC84] text-start"
                              >
                                {item.bookTitle}
                              </button>
                            ) : (
                              <span className="font-bold truncate">{item.bookTitle}</span>
                            )}
                          </div>

                          <div className="text-[10px] sm:text-[11px] font-medium text-[#758496] dark:text-[#9EAAB8] tabular-nums">
                            {formatDate(item.date)} · {copy.actualDuration}{' '}
                            <span className="font-bold text-[#26364A] dark:text-[#F5F0E6]">
                              {formatNumber(item.durationMinutes)} {copy.minutesUnit}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
