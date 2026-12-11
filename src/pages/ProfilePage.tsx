import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sun,
  Moon,
  Sunset,
  Monitor,
  Check,
  Sparkles,
  Bell,
  Edit3,
  Shield,
  BookOpen,
  Clock,
  LogOut,
  Headphones,
  Radio,
  Bookmark,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Mic,
  X,
  Globe,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTheme, ThemeMode } from '../core/theme/ThemeContext';
import { useNotifications } from '../hooks/useNotifications';
import { useAuth } from '../core/auth/AuthContext';
import { ActivityService } from '../services/activity.service';
import { BookService, VERIFIED_BOOK_CATALOG } from '../services/book.service';
import { RoomService } from '../services/room.service';
import { TopicService } from '../services/topic.service';
import { FeedRoomData, MOCK_TOPICS } from '../services/mock/mockFeedData';
import { UserActivitySummary, UserActivityItem } from '../types/user';
import { EditProfileModal } from '../components/profile/EditProfileModal';
import { AccountSecurityModal } from '../components/profile/AccountSecurityModal';
import { AuthModal } from '../components/auth/AuthModal';
import { OnboardingModal } from '../components/auth/OnboardingModal';
import { LanguageSwitcher } from '../components/common/LanguageSwitcher';
import { useWebRoute } from '../utils/webRoute';
import { getTopicLocalizedLabel } from '../utils/topics';
import { Topic, handleAvatarImgError, handleCoverImgError } from '../types';
import { resolvePredefinedAvatar, prefetchPredefinedAvatars } from '../core/config/avatars';
import { useI18n } from '../core/i18n/I18nContext';
import { localizeBook, localizeRoom, localizeHostName } from '../core/i18n/localizedCatalog';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { isWebMode, webPath } = useWebRoute();
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();
  const { locale, direction, isRtl, t, formatNumber, formatDate } = useI18n();
  const ForwardChevron = isRtl ? ChevronLeft : ChevronRight;
  const {
    preferences,
    updatePreferences,
    pushStatus,
    requestPushPermission,
    unreadCount,
  } = useNotifications();

  const { user, isAuthenticated, logout, loginWithGoogle } = useAuth();

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Dismissible top benefits banner
  const [isBenefitsVisible, setIsBenefitsVisible] = useState(true);

  // Modal dialog states
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'login' | 'register'>('login');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);
  const [isNotificationsExpanded, setIsNotificationsExpanded] = useState(false);

  // Saved Items state
  const [savedSubTab, setSavedSubTab] = useState<'books' | 'rooms'>('rooms');
  const [savedBooks, setSavedBooks] = useState<typeof VERIFIED_BOOK_CATALOG>([]);
  const [savedRooms, setSavedRooms] = useState<FeedRoomData[]>([]);

  // Activity metrics state
  const [summary, setSummary] = useState<UserActivitySummary>({
    createdRoomsCount: 0,
    joinedRoomsCount: 0,
    followedRoomsCount: 0,
    followedTopicsCount: 0,
    speakingHours: 0,
    speakingSessionsCount: 0,
  });
  const [activities, setActivities] = useState<UserActivityItem[]>([]);
  const [availableTopics, setAvailableTopics] = useState<Topic[]>(MOCK_TOPICS);

  const loadSavedItems = useCallback(async () => {
    try {
      const [bBooks, bRooms, fRooms] = await Promise.all([
        BookService.getBookmarkedBooks(),
        RoomService.getBookmarkedRooms(),
        RoomService.getFollowedRooms(),
      ]);
      setSavedBooks(bBooks);
      const roomMap = new Map<string, FeedRoomData>();
      for (const r of bRooms) roomMap.set(r.id, r);
      for (const r of fRooms) roomMap.set(r.id, r);
      setSavedRooms(Array.from(roomMap.values()));
    } catch {}
  }, []);

  useEffect(() => {
    loadSavedItems();
    TopicService.getTopics()
      .then((loaded) => {
        if (loaded.length > 0) setAvailableTopics(loaded);
      })
      .catch(() => {});
  }, [loadSavedItems]);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      const refreshActivities = () => {
        ActivityService.getUserActivitySummary(user.id).then(setSummary);
        ActivityService.getUserActivities(user.id, 30).then(setActivities);
      };
      refreshActivities();
      window.addEventListener('ketabgap:activities-updated', refreshActivities);
      const timer = setTimeout(() => {
        prefetchPredefinedAvatars();
      }, 450);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('ketabgap:activities-updated', refreshActivities);
      };
    }
  }, [isAuthenticated, user?.id]);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleRemoveSavedBook = (bookId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    BookService.toggleBookmarkBook(bookId);
    loadSavedItems();
    triggerToast(t('profile.removedBookToast'));
  };

  const handleRemoveSavedRoom = (room: FeedRoomData, e: React.MouseEvent) => {
    e.stopPropagation();
    if (room.isBookmarked) {
      RoomService.toggleBookmarkRoom(room.id, user?.id);
    }
    if (room.isFollowed) {
      RoomService.toggleFollowRoom(room.id, user?.id);
    }
    loadSavedItems();
    triggerToast(t('profile.removedRoomToast'));
  };

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setAuthModalInitialMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleLogout = async () => {
    try {
      await logout();
      triggerToast(t('auth.logoutSuccess'));
    } catch {
      triggerToast(t('auth.logoutError'));
    }
  };

  const handleQuickGoogle = async () => {
    try {
      await loginWithGoogle();
      triggerToast(t('auth.googleSuccess'));
    } catch (e: any) {
      triggerToast(e?.message || t('auth.googleError'));
    }
  };

  const handleQuickThemeToggle = () => {
    const nextMode: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemeMode(nextMode);
    triggerToast(
      t('profile.themeChangedToast', {
        title: nextMode === 'dark' ? t('profile.themeDark') : t('profile.themeLight'),
      })
    );
  };

  const themeOptions: {
    mode: ThemeMode;
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    recommended?: boolean;
  }[] = [
    {
      mode: 'sunset',
      title: t('profile.themeSunset'),
      icon: Sunset,
      recommended: true,
    },
    {
      mode: 'system',
      title: t('profile.themeSystem'),
      icon: Monitor,
    },
    {
      mode: 'light',
      title: t('profile.themeLight'),
      icon: Sun,
    },
    {
      mode: 'dark',
      title: t('profile.themeDark'),
      icon: Moon,
    },
  ];

  const primaryTextCls = 'text-[#26364A] dark:text-[#F5F0E6]';
  const secondaryTextCls = 'text-[#4B627F] dark:text-[#9EAAB8]';
  const mutedTextCls = 'text-[#758496] dark:text-[#8E9CAD]';
  const accentTextCls = 'text-[#87672B] dark:text-[#D4BC84]';
  const hairlineBorderCls = 'border-[#E5DFD3] dark:border-[#2F435C]';
  const surfaceCls = `bg-[#FAF8F5] dark:bg-[#1B2735] border ${hairlineBorderCls}`;
  const toggleTrack = (enabled: boolean) =>
    enabled ? 'bg-[#C1A46B]' : 'bg-[#D8D0C0] dark:bg-[#2F435C]';

  /* Top Dismissible Benefits Strip */
  const benefitsTopStrip = (
    <AnimatePresence>
      {(!isAuthenticated || !user) && isBenefitsVisible && (
        <motion.section
          key="ketabgap-benefits-strip"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          aria-label={t('profile.benefitsTitle')}
          className={`mb-6 rounded-2xl bg-[#FAF6EE]/95 dark:bg-[#1B2735]/90 border ${hairlineBorderCls} px-4 py-3.5 sm:px-5 sm:py-4`}
        >
          <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[#E5DFD3]/75 dark:border-[#2F435C]/75">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className={`w-4 h-4 shrink-0 ${accentTextCls}`} />
              <h2 className={`text-xs sm:text-[13px] font-extrabold truncate ${primaryTextCls}`}>
                {t('profile.benefitsTitle')}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setIsBenefitsVisible(false)}
              aria-label={t('profile.benefitsCloseAria')}
              title={t('app.close')}
              className={`min-w-[36px] min-h-[36px] -me-1.5 rounded-xl flex items-center justify-center transition-colors hover:bg-[#E5DFD3]/50 dark:hover:bg-[#2F435C]/50 ${mutedTextCls} hover:text-[#26364A] dark:hover:text-[#F5F0E6] cursor-pointer shrink-0`}
            >
              <X className="w-4 h-4 stroke-[2.2]" />
            </button>
          </div>

          <ul
            className={`pt-3 text-xs leading-relaxed ${secondaryTextCls} ${
              isWebMode ? 'grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-5' : 'space-y-2'
            }`}
          >
            <li className="flex items-start gap-2">
              <Mic className={`w-3.5 h-3.5 mt-1 shrink-0 ${accentTextCls}`} />
              <span>{t('profile.benefit1')}</span>
            </li>
            <li className="flex items-start gap-2">
              <Radio className={`w-3.5 h-3.5 mt-1 shrink-0 ${accentTextCls}`} />
              <span>{t('profile.benefit2')}</span>
            </li>
            <li className="flex items-start gap-2">
              <Bookmark className={`w-3.5 h-3.5 mt-1 shrink-0 ${accentTextCls}`} />
              <span>{t('profile.benefit3')}</span>
            </li>
          </ul>
        </motion.section>
      )}
    </AnimatePresence>
  );

  /* Editorial Guest Welcome & Cohesive Auth Flow */
  const guestGatewaySection = (
    <section className="space-y-6">
      <div className="space-y-3 text-start">
        <div className={`inline-flex items-center gap-2 text-xs font-bold ${accentTextCls}`}>
          <span className="w-5 h-[1.5px] bg-[#C1A46B] inline-block" aria-hidden="true" />
          <span>{locale === 'en' ? 'Literary Voice Community' : locale === 'ar' ? 'مجتمع القراء والأدباء' : 'محفل خوانندگان و کتاب‌دوستان'}</span>
        </div>

        <h2 className={`text-2xl sm:text-[26px] font-black leading-[1.4] max-w-md ${primaryTextCls}`}>
          {locale === 'en'
            ? 'Build your personal reading and gathering space'
            : locale === 'ar'
              ? 'اصنع مساحتك الخاصة للقراءة والمجالس الأدبية'
              : 'فضای خواندن و هم‌نشینی خود را بسازید'}
        </h2>

        <p className={`text-xs sm:text-[13px] leading-7 max-w-prose ${secondaryTextCls}`}>
          {locale === 'en'
            ? 'On LibRoom, every book opens a live conversation. Sign in to speak on audio stages, host your own salons, and curate your saved library.'
            : locale === 'ar'
              ? 'في لايبروم، كل كتاب هو بداية لحوار حي. سجّل الدخول للتحدث في المجالس الصوتية واستضافة الجلسات وحفظ كتبك المفضلة.'
              : 'در لایبروم، هر کتاب سرآغاز یک گفت‌وگوی زنده است. وارد حساب خود شوید تا در اتاق‌های صوتی صحبت کنید، روم‌های تازه برپا کنید و آثار محبوبتان را در قفسه شخصی خود نگه دارید.'}
        </p>
      </div>

      {/* Cohesive Authentication Group */}
      <div className={`rounded-2xl p-4 sm:p-5 space-y-3.5 ${surfaceCls}`}>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleOpenAuth('login')}
            className="min-h-[44px] px-4 rounded-xl text-xs font-extrabold flex items-center justify-center transition active:scale-[0.98] bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] whitespace-nowrap cursor-pointer"
          >
            {t('auth.login')}
          </button>

          <button
            type="button"
            onClick={() => handleOpenAuth('register')}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center justify-center transition active:scale-[0.98] bg-[#F2EEE5] dark:bg-[#141B24] hover:border-[#C1A46B] ${primaryTextCls} border ${hairlineBorderCls} whitespace-nowrap cursor-pointer`}
          >
            {t('auth.register')}
          </button>
        </div>

        <div className="relative flex items-center justify-center py-0.5">
          <div className={`border-t w-full ${hairlineBorderCls}`} />
          <span className={`px-3 text-[11px] font-medium shrink-0 bg-[#FAF8F5] dark:bg-[#1B2735] ${mutedTextCls}`}>
            {locale === 'en' ? 'or continue with' : locale === 'ar' ? 'أو المتابعة عبر' : 'یا ادامه با'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleQuickGoogle}
          className={`w-full min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2.5 transition active:scale-[0.98] bg-white/80 dark:bg-[#141B24]/90 border ${hairlineBorderCls} hover:border-[#C1A46B] ${primaryTextCls} whitespace-nowrap cursor-pointer`}
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>{t('auth.googleSignIn')}</span>
        </button>
      </div>
    </section>
  );

  /* Authenticated User Profile Editorial Block */
  const userProfileSection = user && (
    <section className="space-y-5">
      <div className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => setIsEditModalOpen(true)}
          aria-label={t('profile.editProfile')}
          title={t('profile.editProfile')}
          className="relative shrink-0 rounded-full group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C1A46B]"
        >
          <img
            src={resolvePredefinedAvatar(user.photoURL, user.id)}
            alt={user.displayName}
            onError={handleAvatarImgError}
            className="w-16 h-16 rounded-full object-cover ring-2 ring-[#C1A46B]/50 group-hover:ring-[#C1A46B] transition"
          />
          <span className="absolute bottom-0 end-0 w-6 h-6 rounded-full border border-white/30 bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] flex items-center justify-center group-hover:scale-105 transition-transform">
            <Edit3 className="w-3 h-3" />
          </span>
        </button>

        <div className="flex-1 min-w-0 space-y-1 text-start">
          <h2 className={`text-lg font-black truncate ${primaryTextCls}`}>
            {user.displayName}
          </h2>

          <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs ${mutedTextCls}`}>
            <span className="font-mono" dir="ltr">@{user.username}</span>
            {user.city && (
              <>
                <span aria-hidden="true">·</span>
                <span>{user.city}</span>
              </>
            )}
          </div>

          {user.bio && (
            <p className={`text-xs sm:text-[13px] leading-relaxed pt-1.5 ${secondaryTextCls}`}>
              {user.bio}
            </p>
          )}
        </div>
      </div>

      {user.readingInterests && user.readingInterests.length > 0 && (
        <div className={`pt-3.5 border-t ${hairlineBorderCls} flex flex-wrap items-center gap-x-2 gap-y-1 text-xs`}>
          <span className={`font-bold ${mutedTextCls}`}>{t('profile.interestsEdit')}:</span>
          <span className={`font-semibold ${accentTextCls}`}>
            {Array.from(
              new Set(
                user.readingInterests
                  .map((interest) => getTopicLocalizedLabel(interest, locale, availableTopics))
                  .filter(Boolean)
              )
            ).join(' · ')}
          </span>
        </div>
      )}

      {/* Profile Reading Metrics Strip */}
      <div
        className={`grid grid-cols-3 divide-x rtl:divide-x-reverse divide-[#E5DFD3] dark:divide-[#2F435C] rounded-2xl py-3 ${surfaceCls}`}
      >
        <div className="px-2 text-center flex flex-col items-center justify-center">
          <Headphones className={`w-4 h-4 mb-1 ${accentTextCls}`} aria-hidden="true" />
          <span className={`text-base font-black block tabular-nums ${primaryTextCls}`}>
            {formatNumber(summary.joinedRoomsCount)}
          </span>
          <span className={`text-[11px] font-medium ${mutedTextCls}`}>{t('profile.statsJoined')}</span>
        </div>
        <div className="px-2 text-center flex flex-col items-center justify-center">
          <Clock className={`w-4 h-4 mb-1 ${accentTextCls}`} aria-hidden="true" />
          <span className={`text-base font-black block tabular-nums ${accentTextCls}`}>
            {formatNumber(summary.speakingHours)}{' '}
            {locale === 'en' ? 'h' : locale === 'ar' ? 'ساعة' : 'ساعت'}
          </span>
          <span className={`text-[11px] font-medium ${mutedTextCls}`}>{t('profile.statsHours')}</span>
        </div>
        <div className="px-2 text-center flex flex-col items-center justify-center">
          <Radio className={`w-4 h-4 mb-1 ${accentTextCls}`} aria-hidden="true" />
          <span className={`text-base font-black block tabular-nums ${primaryTextCls}`}>
            {formatNumber(summary.createdRoomsCount)}
          </span>
          <span className={`text-[11px] font-medium ${mutedTextCls}`}>{t('profile.statsCreated')}</span>
        </div>
      </div>

      {/* Cohesive Account Actions */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setIsEditModalOpen(true)}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98] hover:border-[#C1A46B] ${surfaceCls} ${primaryTextCls} whitespace-nowrap cursor-pointer`}
        >
          <Edit3 className={`w-3.5 h-3.5 ${accentTextCls}`} />
          <span>{locale === 'en' ? 'Edit' : locale === 'ar' ? 'تعديل' : 'ویرایش'}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsSecurityModalOpen(true)}
          className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98] hover:border-[#C1A46B] ${surfaceCls} ${primaryTextCls} whitespace-nowrap cursor-pointer`}
        >
          <Shield className={`w-3.5 h-3.5 ${accentTextCls}`} />
          <span>{locale === 'en' ? 'Security' : locale === 'ar' ? 'الأمان' : 'امنیت'}</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[42px] rounded-xl bg-rose-50/80 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-100/80 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98] whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t('auth.logout')}</span>
        </button>
      </div>
    </section>
  );

  /* Recent Activities */
  const recentActivities = activities.slice(0, 3);

  const recentActivitiesSection = recentActivities.length > 0 && (
    <section className={`pt-6 border-t ${hairlineBorderCls} space-y-3`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className={`w-4 h-4 ${accentTextCls}`} />
          <h3 className={`text-sm font-extrabold ${primaryTextCls}`}>
            {t('profile.activityHistory')}
          </h3>
        </div>
        <Link
          to={webPath('/profile/history')}
          className={`text-xs font-bold hover:underline flex items-center gap-1 whitespace-nowrap ${accentTextCls}`}
        >
          <span>{t('app.seeAll')}</span>
          <ForwardChevron className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className={`rounded-2xl divide-y divide-[#E5DFD3]/75 dark:divide-[#2F435C]/75 ${surfaceCls}`}>
        {recentActivities.map((act) => {
          const isCreated = act.type === 'created_room';
          const isJoined = act.type === 'joined_room';
          const isSpoke = act.type === 'spoke_in_room';
          const isFollowed = act.type === 'followed_topic' || act.type === 'followed_room';

          return (
            <div key={act.id} className="px-4 py-3 flex items-center gap-3 text-xs">
              <span
                className={`w-8 h-8 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] border ${hairlineBorderCls} flex items-center justify-center shrink-0`}
                aria-hidden="true"
              >
                {isCreated ? (
                  <Radio className={`w-4 h-4 ${accentTextCls}`} />
                ) : isJoined ? (
                  <Headphones className={`w-4 h-4 ${accentTextCls}`} />
                ) : isSpoke ? (
                  <Mic className={`w-4 h-4 ${accentTextCls}`} />
                ) : (
                  <BookOpen className={`w-4 h-4 ${accentTextCls}`} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <span className={`font-bold block truncate ${primaryTextCls}`}>
                  {act.targetTitle}
                </span>
                <span className={`text-[11px] ${mutedTextCls}`}>
                  {isCreated
                    ? locale === 'en'
                      ? 'Hosted gathering'
                      : locale === 'ar'
                        ? 'مجلس مستضاف'
                        : 'اتاق میزبانی‌شده'
                    : isJoined
                    ? locale === 'en'
                      ? 'Listener session'
                      : locale === 'ar'
                        ? 'جلسة مستمع'
                        : 'جلسه شنونده'
                    : isSpoke
                    ? locale === 'en'
                      ? 'Spoke on stage'
                      : locale === 'ar'
                        ? 'مشاركة صوتية على المنصة'
                        : 'مشارکت صوتی در تریبون'
                    : isFollowed
                    ? locale === 'en'
                      ? 'Followed topic or room'
                      : locale === 'ar'
                        ? 'متابعة موضوع أو مجلس'
                        : 'دنبال کردن موضوع یا اتاق'
                    : locale === 'en'
                      ? 'LibRoom activity'
                      : locale === 'ar'
                        ? 'نشاط في لايبروم'
                        : 'فعالیت در لایبروم'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  /* Notification Preferences */
  const detailedNotificationStates = [
    preferences.pushEnabled,
    preferences.notifyRoomStart,
    preferences.notifyFollowedTopics,
    preferences.notifyRoomUpdates,
    preferences.notifyBookUpdates !== false,
    preferences.notifyHostStart !== false,
    preferences.notifySpeakingRequests,
    preferences.inAppAlerts,
  ];
  const activeNotificationCount = detailedNotificationStates.filter(Boolean).length;
  const isOverallNotificationsEnabled = activeNotificationCount > 0;

  const handleToggleOverallNotifications = async () => {
    const nextEnabled = !isOverallNotificationsEnabled;
    if (nextEnabled && pushStatus !== 'granted') {
      await requestPushPermission();
    }
    await updatePreferences({
      pushEnabled: nextEnabled,
      notifyRoomStart: nextEnabled,
      notifyFollowedTopics: nextEnabled,
      notifyRoomUpdates: nextEnabled,
      notifyBookUpdates: nextEnabled,
      notifyHostStart: nextEnabled,
      notifySpeakingRequests: nextEnabled,
      notifyRoomInvites: nextEnabled,
      inAppAlerts: nextEnabled,
    });
    triggerToast(
      nextEnabled
        ? locale === 'en'
          ? 'All notifications enabled'
          : locale === 'ar'
            ? 'تم تفعيل جميع الإشعارات'
            : 'اعلان‌های کلی فعال شد'
        : locale === 'en'
          ? 'All notifications paused'
          : locale === 'ar'
            ? 'تم إيقاف جميع الإشعارات'
            : 'اعلان‌های کلی غیرفعال شد'
    );
  };

  const notificationsSection = (
    <section className={`pt-6 border-t ${hairlineBorderCls} space-y-3.5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className={`w-4 h-4 ${accentTextCls}`} />
          <h3 className={`text-sm font-extrabold ${primaryTextCls}`}>
            {t('profile.notificationsSectionTitle')}
          </h3>
        </div>
        <Link
          to={webPath('/notifications')}
          className={`text-xs font-bold hover:underline flex items-center gap-1 whitespace-nowrap ${accentTextCls}`}
        >
          <span>{t('notifications.title')}</span>
          {unreadCount > 0 && (
            <span className="tabular-nums">({formatNumber(unreadCount)})</span>
          )}
          <ForwardChevron className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className={`rounded-2xl px-4 ${surfaceCls}`}>
        {/* Single Overall Notification Switch */}
        <div className="flex items-center justify-between gap-3 py-3.5">
          <div className="min-w-0">
            <span className={`text-xs font-bold block ${primaryTextCls}`}>
              {locale === 'en' ? 'All Notifications' : locale === 'ar' ? 'جميع الإشعارات' : 'اعلان‌های کلی'}
            </span>
            <span className={`text-[11px] ${mutedTextCls}`}>
              {activeNotificationCount === detailedNotificationStates.length
                ? locale === 'en'
                  ? 'All alerts active'
                  : locale === 'ar'
                    ? 'جميع التنبيهات مفعّلة'
                    : 'همه اعلان‌ها فعال است'
                : activeNotificationCount > 0
                ? locale === 'en'
                  ? `${formatNumber(activeNotificationCount)} of ${formatNumber(detailedNotificationStates.length)} active`
                  : locale === 'ar'
                    ? `${formatNumber(activeNotificationCount)} من ${formatNumber(detailedNotificationStates.length)} مفعّلة`
                    : `${formatNumber(activeNotificationCount)} از ${formatNumber(detailedNotificationStates.length)} اعلان فعال است`
                : locale === 'en'
                  ? 'All alerts paused'
                  : locale === 'ar'
                    ? 'جميع التنبيهات متوقفة'
                    : 'همه اعلان‌ها غیرفعال است'}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isOverallNotificationsEnabled}
            aria-label={locale === 'en' ? 'Toggle all notifications' : locale === 'ar' ? 'تبديل جميع الإشعارات' : 'اعلان‌های کلی'}
            onClick={handleToggleOverallNotifications}
            className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(isOverallNotificationsEnabled)}`}
          >
            <span
              className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                isOverallNotificationsEnabled ? 'start-6' : 'start-1'
              }`}
            />
          </button>
        </div>

        {/* More / Dropdown Toggle */}
        <div className="border-t border-[#E5DFD3]/75 dark:border-[#2F435C]/75">
          <button
            type="button"
            onClick={() => setIsNotificationsExpanded((prev) => !prev)}
            aria-expanded={isNotificationsExpanded}
            aria-controls="profile-notifications-dropdown"
            className={`w-full flex items-center justify-between gap-2 py-3 text-xs font-bold transition-colors cursor-pointer ${accentTextCls} hover:opacity-85`}
          >
            <span>
              {isNotificationsExpanded
                ? locale === 'en'
                  ? 'Show less'
                  : locale === 'ar'
                    ? 'أقل'
                    : 'کم‌تر'
                : locale === 'en'
                  ? 'Customize alerts'
                  : locale === 'ar'
                    ? 'المزيد'
                    : 'بیش‌تر'}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                isNotificationsExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Expandable Dropdown for Remaining Notification Controls */}
        <AnimatePresence initial={false}>
          {isNotificationsExpanded && (
            <motion.div
              id="profile-notifications-dropdown"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="divide-y divide-[#E5DFD3]/75 dark:divide-[#2F435C]/75 border-t border-[#E5DFD3]/75 dark:border-[#2F435C]/75">
                {/* 1. Device Push Notifications */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'Device Push Notifications' : locale === 'ar' ? 'إشعارات الجهاز الفورية (Push)' : 'اعلان‌های آنی روی دستگاه (Push)'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {pushStatus === 'granted'
                        ? locale === 'en'
                          ? 'Device permission granted'
                          : locale === 'ar'
                            ? 'تم منح إذن الجهاز'
                            : 'مجوز دستگاه تأیید شده است'
                        : locale === 'en'
                          ? 'Requires browser or Android permission'
                          : locale === 'ar'
                            ? 'يتطلب موافقة المتصفح أو أندرويد'
                            : 'نیازمند تأیید مجوز در مرورگر یا اندروید'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.pushEnabled}
                    aria-label="Push Notifications"
                    onClick={async () => {
                      if (pushStatus !== 'granted') {
                        await requestPushPermission();
                      }
                      const newVal = !preferences.pushEnabled;
                      await updatePreferences({ pushEnabled: newVal });
                      triggerToast(
                        newVal
                          ? locale === 'en' ? 'Push alerts enabled' : locale === 'ar' ? 'تم تفعيل إشعارات Push' : 'اعلان‌های Push فعال شد'
                          : locale === 'en' ? 'Push alerts disabled' : locale === 'ar' ? 'تم إيقاف إشعارات Push' : 'اعلان‌های Push غیرفعال شد'
                      );
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.pushEnabled)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.pushEnabled ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 2. Room Start */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'Followed Salon Starts' : locale === 'ar' ? 'بدء المجالس المتابعة' : 'آغاز روم‌های دنبال‌شده'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {locale === 'en' ? 'Alert 10 minutes before & when a salon starts' : locale === 'ar' ? 'تنبيه قبل البدء بـ ١٠ دقائق وعند الانطلاق' : 'اطلاع‌رسانی هنگام شروع یا ۱۰ دقیقه قبل از آغاز اتاق'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyRoomStart}
                    aria-label="Room start alerts"
                    onClick={async () => {
                      const newVal = !preferences.notifyRoomStart;
                      await updatePreferences({ notifyRoomStart: newVal });
                      triggerToast(locale === 'en' ? 'Preference saved' : locale === 'ar' ? 'تم حفظ الإعداد' : newVal ? 'اعلان آغاز اتاق‌ها فعال شد' : 'اعلان آغاز اتاق‌ها خاموش شد');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.notifyRoomStart)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.notifyRoomStart ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 3. Followed Topics */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'Followed Topics' : locale === 'ar' ? 'الموضوعات المتابعة' : 'موضوعات دنبال‌شده'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {locale === 'en' ? 'Notify when new salons open in your chosen topics' : locale === 'ar' ? 'إشعار عند فتح مجالس جديدة في مجالاتك المفضلة' : 'اعلان هنگام تشکیل اتاق‌های تازه در حوزه‌های مورد علاقه شما'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyFollowedTopics}
                    aria-label="Followed topic alerts"
                    onClick={async () => {
                      const newVal = !preferences.notifyFollowedTopics;
                      await updatePreferences({ notifyFollowedTopics: newVal });
                      triggerToast(locale === 'en' ? 'Preference saved' : locale === 'ar' ? 'تم حفظ الإعداد' : newVal ? 'اعلان موضوعات فعال شد' : 'اعلان موضوعات خاموش شد');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.notifyFollowedTopics)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.notifyFollowedTopics ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 4. Room Updates */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'Schedule Changes & Cancellations' : locale === 'ar' ? 'تحديثات الوقت وإلغاء المجالس' : 'تغییر زمان و لغو اتاق‌ها'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {locale === 'en' ? 'Alert if a host reschedules or cancels a gathering' : locale === 'ar' ? 'تنبيه عند تعديل الموعد أو إلغاء الجلسة' : 'اطلاع‌رسانی در صورت تغییر زمان یا لغو روم توسط میزبان'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyRoomUpdates}
                    aria-label="Room update alerts"
                    onClick={async () => {
                      const newVal = !preferences.notifyRoomUpdates;
                      await updatePreferences({ notifyRoomUpdates: newVal });
                      triggerToast(locale === 'en' ? 'Preference saved' : locale === 'ar' ? 'تم حفظ الإعداد' : newVal ? 'اعلان تغییرات اتاق‌ها فعال شد' : 'اعلان تغییرات اتاق‌ها خاموش شد');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.notifyRoomUpdates)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.notifyRoomUpdates ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 5. Followed Books */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'Bookmarked Books' : locale === 'ar' ? 'الكتب المحفوظة' : 'کتاب‌های دنبال‌شده'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {locale === 'en' ? 'Notify when a gathering is scheduled for your saved books' : locale === 'ar' ? 'تنبيه عند جدولة جلسة لأحد كتبك المحفوظة' : 'اطلاع‌رسانی هنگام زمان‌بندی یا آغاز هم‌نشینی برای کتاب‌های شما'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyBookUpdates !== false}
                    aria-label="Followed book alerts"
                    onClick={async () => {
                      const newVal = preferences.notifyBookUpdates === false;
                      await updatePreferences({ notifyBookUpdates: newVal });
                      triggerToast(locale === 'en' ? 'Preference saved' : locale === 'ar' ? 'تم حفظ الإعداد' : newVal ? 'اعلان کتاب‌های دنبال‌شده فعال شد' : 'اعلان کتاب‌های دنبال‌شده خاموش شد');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.notifyBookUpdates !== false)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.notifyBookUpdates !== false ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 6. Host Start Alerts */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'Followed Hosts Going Live' : locale === 'ar' ? 'انطلاق مجالس المضيفين المختارين' : 'شروع روم میزبان‌های منتخب'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {locale === 'en' ? 'Alert when your selected literary hosts start a live salon' : locale === 'ar' ? 'إشعار عندما يبدأ المضيفون المختارون بثًا مباشرًا' : 'دریافت اعلان هنگام شروع گفت‌وگوی زنده توسط میزبان‌های برگزیده شما'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifyHostStart !== false}
                    aria-label="Host start alerts"
                    onClick={async () => {
                      const newVal = preferences.notifyHostStart === false;
                      await updatePreferences({ notifyHostStart: newVal });
                      triggerToast(locale === 'en' ? 'Preference saved' : locale === 'ar' ? 'تم حفظ الإعداد' : newVal ? 'اعلان میزبان‌های منتخب فعال شد' : 'اعلان میزبان‌های منتخب خاموش شد');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.notifyHostStart !== false)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.notifyHostStart !== false ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 7. Speaking Requests */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'Stage Request Updates' : locale === 'ar' ? 'حالة طلبات التحدث' : 'پاسخ به درخواست‌های تریبون'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {locale === 'en' ? 'Alert when a host approves or updates your speaker role' : locale === 'ar' ? 'تنبيه عند قبول أو تعديل دور المتحدث بواسطة المضيف' : 'اعلان هنگام تأیید، رد یا تغییر نقش سخنرانی توسط میزبان'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.notifySpeakingRequests}
                    aria-label="Speaking request alerts"
                    onClick={async () => {
                      const newVal = !preferences.notifySpeakingRequests;
                      await updatePreferences({ notifySpeakingRequests: newVal });
                      triggerToast(locale === 'en' ? 'Preference saved' : locale === 'ar' ? 'تم حفظ الإعداد' : newVal ? 'اعلان تریبون فعال شد' : 'اعلان تریبون خاموش شد');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.notifySpeakingRequests)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.notifySpeakingRequests ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>

                {/* 8. In-App Notifications */}
                <div className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block ${primaryTextCls}`}>
                      {locale === 'en' ? 'In-App Banners & Soft Sound' : locale === 'ar' ? 'التنبيهات الداخلية والصوت الهادئ' : 'اعلان‌های درون‌برنامه و صدا'}
                    </span>
                    <span className={`text-[11px] ${mutedTextCls}`}>
                      {locale === 'en' ? 'Play a subtle chime and display event banners while browsing' : locale === 'ar' ? 'تشغيل صوت خفيف وعرض لافتة الأحداث داخل التطبيق' : 'پخش صدای ملایم و نمایش بنر رویدادها هنگام کار با اپلیکیشن'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.inAppAlerts}
                    aria-label="In-app alerts"
                    onClick={async () => {
                      const newVal = !preferences.inAppAlerts;
                      await updatePreferences({ inAppAlerts: newVal });
                      triggerToast(locale === 'en' ? 'Preference saved' : locale === 'ar' ? 'تم حفظ الإعداد' : newVal ? 'اعلان‌های درون‌برنامه فعال شد' : 'اعلان‌های درون‌برنامه خاموش شد');
                    }}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${toggleTrack(preferences.inAppAlerts)}`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                        preferences.inAppAlerts ? 'start-6' : 'start-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );

  /* Saved Items */
  const savedItemsSection = (
    <section className={`pt-6 border-t ${hairlineBorderCls} space-y-3.5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bookmark className={`w-4 h-4 ${accentTextCls}`} />
          <h3 className={`text-sm font-extrabold ${primaryTextCls}`}>
            {t('profile.savedShelf')}
          </h3>
        </div>
        <Link
          to={webPath('/rooms')}
          className={`text-xs font-bold hover:underline flex items-center gap-0.5 whitespace-nowrap ${accentTextCls}`}
        >
          <span>{t('app.manageAll')}</span>
          <ForwardChevron className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${surfaceCls}`}>
        <button
          type="button"
          onClick={() => setSavedSubTab('rooms')}
          className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
            savedSubTab === 'rooms'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
              : `${secondaryTextCls} hover:text-[#26364A] dark:hover:text-[#F5F0E6]`
          }`}
        >
          <Radio className="w-3.5 h-3.5 shrink-0" />
          <span>{t('profile.savedRooms', { count: formatNumber(savedRooms.length) })}</span>
        </button>

        <button
          type="button"
          onClick={() => setSavedSubTab('books')}
          className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
            savedSubTab === 'books'
              ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
              : `${secondaryTextCls} hover:text-[#26364A] dark:hover:text-[#F5F0E6]`
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>{t('profile.savedBooks', { count: formatNumber(savedBooks.length) })}</span>
        </button>
      </div>

      {savedSubTab === 'rooms' && (
        <div className={`rounded-2xl ${surfaceCls}`}>
          {savedRooms.length === 0 ? (
            <div className="py-7 px-5 text-center">
              <p className={`text-xs font-bold ${primaryTextCls}`}>
                {t('profile.savedRoomsEmpty')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5DFD3]/75 dark:divide-[#2F435C]/75">
              {savedRooms.map((rawRoom) => {
                const room = localizeRoom(rawRoom, locale);
                return (
                  <div
                    key={room.id}
                    onClick={() => navigate(room.status === 'live' ? webPath(`/room/${room.id}`) : webPath('/rooms'))}
                    className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F2EEE5]/60 dark:hover:bg-[#141B24]/50 transition-colors first:rounded-t-2xl last:rounded-b-2xl"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={room.coverImageUrl || '/covers/white-nights.jpg'}
                        alt={room.title}
                        referrerPolicy="no-referrer"
                        onError={handleCoverImgError}
                        className={`w-11 h-14 rounded-lg object-cover shrink-0 border ${hairlineBorderCls}`}
                      />
                      <div className="min-w-0 space-y-0.5">
                        <h4 className={`text-xs font-extrabold truncate ${primaryTextCls}`}>
                          {room.title}
                        </h4>
                        <p className={`text-[11px] truncate ${mutedTextCls}`}>
                          {room.bookSnapshot?.title || getTopicLocalizedLabel(room.categoryName, locale, availableTopics)} · {localizeHostName(room.hostUser?.id || room.creatorId, room.hostUser?.displayName || '', locale)}
                        </p>
                        <span className={`inline-block text-[10px] font-bold ${accentTextCls}`}>
                          {room.status === 'live'
                            ? t('profile.liveJoinHint')
                            : room.scheduledStartTime
                            ? formatDate(room.scheduledStartTime, { month: 'short', day: 'numeric' })
                            : t('profile.scheduledLabel')}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveSavedRoom(rawRoom, e)}
                      aria-label={t('app.cancel')}
                      className={`min-w-[36px] min-h-[36px] rounded-lg ${mutedTextCls} hover:text-rose-600 flex items-center justify-center shrink-0 transition cursor-pointer`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {savedSubTab === 'books' && (
        <div className={`rounded-2xl ${surfaceCls}`}>
          {savedBooks.length === 0 ? (
            <div className="py-7 px-5 text-center">
              <p className={`text-xs font-bold ${primaryTextCls}`}>
                {t('profile.savedBooksEmpty')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5DFD3]/75 dark:divide-[#2F435C]/75">
              {savedBooks.map((rawBook) => {
                const book = localizeBook(rawBook, locale);
                return (
                  <div
                    key={book.id}
                    onClick={() => navigate(webPath(`/book/${book.id}`))}
                    className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#F2EEE5]/60 dark:hover:bg-[#141B24]/50 transition-colors first:rounded-t-2xl last:rounded-b-2xl"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={book.coverImageUrl || book.coverImage || '/covers/white-nights.jpg'}
                        alt={book.title}
                        referrerPolicy="no-referrer"
                        onError={handleCoverImgError}
                        className={`w-11 h-14 rounded-lg object-cover shrink-0 border ${hairlineBorderCls}`}
                      />
                      <div className="min-w-0 space-y-0.5">
                        <h4 className={`text-xs font-extrabold truncate ${primaryTextCls}`}>
                          {book.title}
                        </h4>
                        <p className={`text-[11px] truncate ${mutedTextCls}`}>
                          {book.authors.join(', ')} · {getTopicLocalizedLabel(book.categoryName, locale, availableTopics)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveSavedBook(book.id, e)}
                      aria-label={t('app.cancel')}
                      className={`min-w-[36px] min-h-[36px] rounded-lg ${mutedTextCls} hover:text-rose-600 flex items-center justify-center shrink-0 transition cursor-pointer`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );

  /* Language Selector Section */
  const languageSelectorSection = (
    <section className={`pt-6 border-t ${hairlineBorderCls} space-y-3.5`}>
      <div className="flex items-center gap-2">
        <Globe className={`w-4 h-4 ${accentTextCls}`} />
        <h3 className={`text-sm font-extrabold ${primaryTextCls}`}>
          {t('profile.languageSectionTitle')}
        </h3>
      </div>

      <LanguageSwitcher
        variant="card"
        onChanged={() => triggerToast(t('languageGate.changedToast'))}
      />
    </section>
  );

  /* Theme Selector */
  const themeSelectorSection = (
    <section className={`pt-6 border-t ${hairlineBorderCls} space-y-3.5`}>
      <div className="flex items-center gap-2">
        <Sun className={`w-4 h-4 ${accentTextCls}`} />
        <h3 className={`text-sm font-extrabold ${primaryTextCls}`}>
          {t('profile.themeSectionTitle')}
        </h3>
      </div>

      <div
        className={`rounded-2xl overflow-hidden border ${hairlineBorderCls} ${
          isWebMode
            ? 'grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-[#FAF8F5] dark:bg-[#1B2735] sm:bg-[#E5DFD3] sm:dark:bg-[#2F435C]'
            : 'divide-y divide-[#E5DFD3]/75 dark:divide-[#2F435C]/75 bg-[#FAF8F5] dark:bg-[#1B2735]'
        }`}
      >
        {themeOptions.map((opt) => {
          const isSelected = themeMode === opt.mode;
          const Icon = opt.icon;

          return (
            <button
              key={opt.mode}
              type="button"
              onClick={() => {
                setThemeMode(opt.mode);
                triggerToast(t('profile.themeChangedToast', { title: opt.title }));
              }}
              className={`w-full text-start px-4 py-3.5 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                isSelected
                  ? 'bg-[#FAF6EE] dark:bg-[#223042]'
                  : 'bg-[#FAF8F5] dark:bg-[#1B2735] hover:bg-[#F2EEE5]/70 dark:hover:bg-[#141B24]/50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isSelected ? accentTextCls : mutedTextCls
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-xs sm:text-[13px] font-bold ${primaryTextCls}`}>
                      {opt.title}
                    </span>
                    {opt.recommended && (
                      <span className={`text-[11px] font-semibold ${accentTextCls}`}>
                        · {t('app.recommended')}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <span
                aria-hidden="true"
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                  isSelected
                    ? 'border-[#C1A46B] bg-[#C1A46B] text-[#141B24]'
                    : `border-[#D8D0C0] dark:border-[#2F435C] bg-transparent`
                }`}
              >
                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );

  return (
    <div
      className={
        isWebMode
          ? 'min-h-screen bg-transparent pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:pb-14 pt-5 lg:pt-8 px-4 sm:px-6 lg:px-8 max-w-[1160px] mx-auto transition-colors duration-300'
          : 'min-h-screen bg-transparent pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-4 sm:pt-6 px-4 sm:px-5 max-w-lg mx-auto transition-colors duration-300'
      }
      dir={direction}
    >
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-[#26364A] dark:bg-[#1B2735] text-[#FAF8F5] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-[#C1A46B]/45">
            <Sparkles className="w-4 h-4 text-[#D4BC84]" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Editorial Top Header */}
      <header className={`flex items-center justify-between gap-4 pb-4 mb-6 border-b ${hairlineBorderCls}`}>
        <div className="min-w-0">
          <h1 className={`text-xl sm:text-2xl font-black tracking-tight ${primaryTextCls}`}>
            {isAuthenticated ? t('profile.titleAuthenticated') : t('profile.titleGuest')}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleQuickThemeToggle}
          aria-label={t('profile.quickThemeAria')}
          className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition hover:border-[#C1A46B] shrink-0 whitespace-nowrap cursor-pointer ${surfaceCls} ${primaryTextCls}`}
        >
          {resolvedTheme === 'dark' ? (
            <Sun className={`w-3.5 h-3.5 ${accentTextCls}`} />
          ) : (
            <Moon className={`w-3.5 h-3.5 ${accentTextCls}`} />
          )}
          <span>{resolvedTheme === 'dark' ? t('profile.quickLight') : t('profile.quickDark')}</span>
        </button>
      </header>

      {/* Top Dismissible Benefits Strip */}
      {benefitsTopStrip}

      {isWebMode ? (
        /* Desktop Web Editorial Multi-Column Layout (/web/profile) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start animate-in fade-in duration-200">
          <div className="lg:col-span-5 space-y-6">
            {!isAuthenticated || !user ? (
              guestGatewaySection
            ) : (
              <>
                {userProfileSection}
                {recentActivitiesSection}
              </>
            )}
          </div>

          <div className="lg:col-span-7 space-y-6">
            {isAuthenticated && user && notificationsSection}
            <div className={isAuthenticated && user ? '' : 'lg:[&>section:first-child]:pt-0 lg:[&>section:first-child]:border-t-0'}>
              {savedItemsSection}
            </div>
            {languageSelectorSection}
            {themeSelectorSection}
          </div>
        </div>
      ) : (
        /* Mobile Editorial Layout (/profile) */
        <div className="space-y-7 animate-in fade-in duration-200">
          {!isAuthenticated || !user ? (
            guestGatewaySection
          ) : (
            <>
              {userProfileSection}
              {recentActivitiesSection}
              {notificationsSection}
            </>
          )}
          {savedItemsSection}
          {languageSelectorSection}
          {themeSelectorSection}
        </div>
      )}

      {/* MODALS */}
      {isAuthenticated && user && (
        <>
          <EditProfileModal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            onSuccess={triggerToast}
          />

          <AccountSecurityModal
            isOpen={isSecurityModalOpen}
            onClose={() => setIsSecurityModalOpen(false)}
            onSuccess={triggerToast}
          />
        </>
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalInitialMode}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => triggerToast(t('auth.loginSuccess'))}
      />

      <OnboardingModal
        isOpen={isOnboardingModalOpen}
        onClose={() => setIsOnboardingModalOpen(false)}
        onComplete={() => triggerToast(t('app.save'))}
      />
    </div>
  );
};
