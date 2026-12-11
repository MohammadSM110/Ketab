import React, { useState } from 'react';
import {
  Bell,
  AudioLines,
  Calendar,
  Sparkles,
  Mic,
  CheckCheck,
  Trash2,
  Bookmark,
  SlidersHorizontal,
  X,
  AlertCircle,
  Radio,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../hooks/useNotifications';
import { AppNotification, NotificationCategory } from '../types/notification';
import { useWebRoute } from '../utils/webRoute';
import { handleAvatarImgError } from '../types';
import { getTopicLocalizedLabel } from '../utils/topics';
import { useI18n, SupportedLocale } from '../core/i18n/I18nContext';
import { localizeHostName } from '../core/i18n/localizedCatalog';
import { appConfig } from '../core/config/app.config';

interface ScenarioRunResult {
  scenarioId?: number;
  title?: string;
  message?: string;
  result?: string;
}

interface AllScenariosResult {
  passedCount: number;
  totalScenarios: number;
  allPassed: boolean;
  scenarios: ScenarioRunResult[];
}

const NOTIF_COPY: Record<
  SupportedLocale,
  {
    headerTitle: string;
    unreadSubtitle: (countStr: string) => string;
    allSyncedSubtitle: string;
    markAllRead: string;
    simTitleAttr: string;
    simAria: string;
    pushTitle: string;
    pushDesc: string;
    pushActivating: string;
    pushEnable: string;
    unreadOnly: string;
    simPanelTitle: string;
    simPanelDesc: string;
    simAutoTitle: string;
    simAutoDesc: string;
    simRunning: string;
    simRunAll: string;
    simScorecard: (passed: string, total: string) => string;
    simAllPassed: string;
    simNeedsReview: string;
    loading: string;
    retry: string;
    emptyUnreadTitle: string;
    emptyAllTitle: string;
    emptyDesc: string;
    showAllBtn: string;
    userAlt: string;
    unreadDotTitle: string;
    deleteTitle: string;
    loadingMore: string;
    loadMore: (totalStr: string) => string;
    tabs: Array<{ id: NotificationCategory; label: string }>;
    scenarios: Array<{ id: number; title: string; desc: string }>;
  }
> = {
  fa: {
    headerTitle: 'اعلان‌ها و رویدادها',
    unreadSubtitle: (countStr) => `${countStr} اعلان خوانده‌نشده`,
    allSyncedSubtitle: 'همگام با آخرین روم‌ها و تریبون‌ها',
    markAllRead: 'خواندن همه',
    simTitleAttr: 'شبیه‌ساز و ارزیابی ۱۲ سناریوی اعلان',
    simAria: 'شبیه‌ساز و تست اعلان‌ها',
    pushTitle: 'فعال‌سازی اعلان‌های آنی (Push Notifications)',
    pushDesc: 'برای اطلاع به‌موقع از آغاز اتاق‌های دنبال‌شده و پاسخ میزبان به درخواست سخنرانی روی گوشی یا مرورگر',
    pushActivating: 'در حال فعال‌سازی...',
    pushEnable: 'فعال‌سازی اعلان',
    unreadOnly: 'فقط خوانده‌نشده',
    simPanelTitle: 'محیط ارزیابی و شبیه‌سازی ۱۲ سناریوی اعلان (End-to-End Testing)',
    simPanelDesc: 'تست مجزا برای هر سناریوی اعلانات اتاق‌ها، موضوعات، تریبون، چند دستگاه و پیشگیری از تکرار:',
    simAutoTitle: 'ارزیابی خودکار سرتاسری',
    simAutoDesc: 'اجرای ترتیبی تمامی ۱۲ آزمون و تولید کارنامه اعتبارسنجی',
    simRunning: 'در حال ارزیابی...',
    simRunAll: 'اجرای تمامی ۱۲ سناریو',
    simScorecard: (passed, total) => `کارنامه اعتبارسنجی ۱۲ سناریو: ${passed} از ${total} سناریو موفق`,
    simAllPassed: '۱۰۰٪ موفق و معتبر',
    simNeedsReview: 'نیازمند بررسی',
    loading: 'در حال بارگذاری اعلان‌ها...',
    retry: 'تلاش مجدد',
    emptyUnreadTitle: 'اعلان خوانده‌نشده‌ای وجود ندارد',
    emptyAllTitle: 'هنوز اعلانی ثبت نشده است',
    emptyDesc: 'با دنبال کردن کتاب‌ها، موضوعات یا اتاق‌های گفت‌وگو، رویدادها و آغاز روم‌ها به شما اطلاع داده می‌شود.',
    showAllBtn: 'نمایش همه اعلان‌ها',
    userAlt: 'کاربر',
    unreadDotTitle: 'خوانده‌نشده',
    deleteTitle: 'حذف اعلان',
    loadingMore: 'در حال بارگذاری اعلان‌های قدیمی‌تر...',
    loadMore: (totalStr) => `بارگذاری اعلان‌های بیشتر (${totalStr} مورد)`,
    tabs: [
      { id: 'all', label: 'همه' },
      { id: 'room', label: 'اتاق‌ها' },
      { id: 'stage', label: 'تریبون' },
      { id: 'topic', label: 'موضوعات' },
      { id: 'system', label: 'سامانه' },
    ],
    scenarios: [
      { id: 1, title: '۱. آغاز اتاق دنبال‌شده', desc: 'room_live' },
      { id: 2, title: '۲. ساخت اتاق در موضوع', desc: 'topic_new_room' },
      { id: 3, title: '۳. آغاز اتاق عضو شده', desc: 'joined_room_live' },
      { id: 4, title: '۴. لغو روم برنامه‌ریزی', desc: 'room_cancelled' },
      { id: 5, title: '۵. تأیید تریبون سخنرانی', desc: 'speaker_approved' },
      { id: 6, title: '۶. خواندن یک اعلان', desc: 'markAsRead' },
      { id: 7, title: '۷. خواندن تمام اعلان‌ها', desc: 'markAllAsRead' },
      { id: 8, title: '۸. فیلتر ترجیحات کاربر', desc: 'توقف بر اساس تنظیم' },
      { id: 9, title: '۹. دیپ‌لینک به اتاق', desc: 'هدایت به /room/:id' },
      { id: 10, title: '۱۰. ارسال به چند دستگاه', desc: 'چند توکن هم‌زمان' },
      { id: 11, title: '۱۱. مدیریت توکن منقضی', desc: 'مدیریت ایمن خطا' },
      { id: 12, title: '۱۲. پیشگیری از تکرار', desc: 'پنجره زمانی ۶۰ ثانیه' },
    ],
  },
  en: {
    headerTitle: 'Notifications & Activity',
    unreadSubtitle: (countStr) => `${countStr} unread notifications`,
    allSyncedSubtitle: 'Up to date with your salons and stage updates',
    markAllRead: 'Mark All Read',
    simTitleAttr: 'Notification Scenario Simulator (12 E2E scenarios)',
    simAria: 'Notification simulator and tests',
    pushTitle: 'Enable Live Push Notifications',
    pushDesc: 'Receive timely reminders when followed salons go live or when a host responds to your stage request.',
    pushActivating: 'Enabling...',
    pushEnable: 'Enable Notifications',
    unreadOnly: 'Unread Only',
    simPanelTitle: 'Notification E2E Testing Simulator (12 Scenarios)',
    simPanelDesc: 'Test room alerts, topic launches, stage approvals, multi-device tokens, and deduplication rules:',
    simAutoTitle: 'Automated Full Suite',
    simAutoDesc: 'Run all 12 verification tests sequentially and inspect the validation scorecard',
    simRunning: 'Running tests...',
    simRunAll: 'Run All 12 Scenarios',
    simScorecard: (passed, total) => `Validation Scorecard: ${passed} of ${total} scenarios passed`,
    simAllPassed: '100% Passed',
    simNeedsReview: 'Needs Review',
    loading: 'Loading notifications...',
    retry: 'Try Again',
    emptyUnreadTitle: 'No unread notifications',
    emptyAllTitle: 'No notifications yet',
    emptyDesc: 'Follow books, topics, or book salons to stay informed whenever a new gathering begins.',
    showAllBtn: 'Show All Notifications',
    userAlt: 'Reader',
    unreadDotTitle: 'Unread',
    deleteTitle: 'Delete notification',
    loadingMore: 'Loading older notifications...',
    loadMore: (totalStr) => `Load More Notifications (${totalStr} total)`,
    tabs: [
      { id: 'all', label: 'All' },
      { id: 'room', label: 'Rooms' },
      { id: 'stage', label: 'Stage' },
      { id: 'topic', label: 'Topics' },
      { id: 'system', label: 'System' },
    ],
    scenarios: [
      { id: 1, title: '1. Followed Room Live', desc: 'room_live' },
      { id: 2, title: '2. New Topic Room', desc: 'topic_new_room' },
      { id: 3, title: '3. Joined Room Live', desc: 'joined_room_live' },
      { id: 4, title: '4. Cancelled Salon', desc: 'room_cancelled' },
      { id: 5, title: '5. Stage Request Approved', desc: 'speaker_approved' },
      { id: 6, title: '6. Mark One as Read', desc: 'markAsRead' },
      { id: 7, title: '7. Mark All as Read', desc: 'markAllAsRead' },
      { id: 8, title: '8. Preference Filtering', desc: 'Respect user opt-out' },
      { id: 9, title: '9. Room Deep Link', desc: 'Navigate to /room/:id' },
      { id: 10, title: '10. Multi-Device Push', desc: 'Simultaneous tokens' },
      { id: 11, title: '11. Expired Token Guard', desc: 'Safe error handling' },
      { id: 12, title: '12. Deduplication', desc: '60-second window' },
    ],
  },
  ar: {
    headerTitle: 'الإشعارات والأحداث',
    unreadSubtitle: (countStr) => `${countStr} إشعار غير مقروء`,
    allSyncedSubtitle: 'محدّث بآخر المجالس وتحديثات المنصة',
    markAllRead: 'تحديد الكل كمقروء',
    simTitleAttr: 'محاكي وتقييم سيناريوهات الإشعارات',
    simAria: 'محاكي واختبار الإشعارات',
    pushTitle: 'تفعيل الإشعارات الفورية (Push Notifications)',
    pushDesc: 'لتلقي تنبيهات فورية عند بدء الغرف التي تتابعها أو قبول المضيف لطلب التحدث على الهاتف أو المتصفح',
    pushActivating: 'جارٍ التفعيل...',
    pushEnable: 'تفعيل الإشعارات',
    unreadOnly: 'غير المقروءة فقط',
    simPanelTitle: 'بيئة اختبار ومحاكي ١٢ سيناريو للإشعارات (End-to-End)',
    simPanelDesc: 'اختبار منفصل لإشعارات الغرف والمواضيع والمنصة وتعدد الأجهزة ومنع التكرار:',
    simAutoTitle: 'تقييم تلقائي شامل',
    simAutoDesc: 'تشغيل جميع الاختبارات الإلزامية الاثني عشر بالتسلسل وإصدار بطاقة التحقق',
    simRunning: 'جارٍ التقييم...',
    simRunAll: 'تشغيل جميع السيناريوهات الـ ١٢',
    simScorecard: (passed, total) => `نتيجة التحقق من ١٢ سيناريو: ${passed} من ${total} ناجح`,
    simAllPassed: '١٠٠٪ ناجح ومعتمد',
    simNeedsReview: 'يحتاج إلى مراجعة',
    loading: 'جارٍ تحميل الإشعارات...',
    retry: 'إعادة المحاولة',
    emptyUnreadTitle: 'لا توجد إشعارات غير مقروءة',
    emptyAllTitle: 'لا توجد إشعارات مسجّلة بعد',
    emptyDesc: 'عند متابعة الكتب أو المواضيع أو مجالس الحوار، ستصلك تنبيهات الأحداث وبداية الغرف هنا.',
    showAllBtn: 'عرض جميع الإشعارات',
    userAlt: 'مستخدم',
    unreadDotTitle: 'غير مقروء',
    deleteTitle: 'حذف الإشعار',
    loadingMore: 'جارٍ تحميل الإشعارات الأقدم...',
    loadMore: (totalStr) => `تحميل المزيد من الإشعارات (${totalStr})`,
    tabs: [
      { id: 'all', label: 'الكل' },
      { id: 'room', label: 'الغرف' },
      { id: 'stage', label: 'المنصة' },
      { id: 'topic', label: 'المواضيع' },
      { id: 'system', label: 'النظام' },
    ],
    scenarios: [
      { id: 1, title: '١. بدء غرفة متابَعة', desc: 'room_live' },
      { id: 2, title: '٢. إنشاء غرفة في موضوع', desc: 'topic_new_room' },
      { id: 3, title: '٣. بدء غرفة منضم إليها', desc: 'joined_room_live' },
      { id: 4, title: '٤. إلغاء مجلس مجدول', desc: 'room_cancelled' },
      { id: 5, title: '٥. قبول طلب المنصة', desc: 'speaker_approved' },
      { id: 6, title: '٦. قراءة إشعار واحد', desc: 'markAsRead' },
      { id: 7, title: '٧. قراءة جميع الإشعارات', desc: 'markAllAsRead' },
      { id: 8, title: '٨. تصفية تفضيلات المستخدم', desc: 'احترام الإعدادات' },
      { id: 9, title: '٩. رابط عميق للغرفة', desc: 'التوجيه إلى /room/:id' },
      { id: 10, title: '١٠. الإرسال لعدة أجهزة', desc: 'رموز متزامنة' },
      { id: 11, title: '١١. معالجة الرمز المنتهي', desc: 'معالجة آمنة للخطأ' },
      { id: 12, title: '١٢. منع التكرار', desc: 'نافذة ٦٠ ثانية' },
    ],
  },
};

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { isWebMode, webPath } = useWebRoute();
  const { locale, direction, formatNumber, formatRelativeTime } = useI18n();
  const copy = NOTIF_COPY[locale];

  const {
    notifications,
    unreadCount,
    loading,
    loadingMore,
    hasMore,
    totalCount,
    loadMore,
    error,
    categoryFilter,
    setCategoryFilter,
    unreadOnly,
    setUnreadOnly,
    pushStatus,
    requestPushPermission,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    runScenario,
    runAllScenarios,
    refresh,
  } = useNotifications();

  const [showSimModal, setShowSimModal] = useState<boolean>(false);
  const showTestSimulator = !import.meta.env.PROD || appConfig.features.enableTestParticipantSwitcher;
  const [testingType, setTestingType] = useState<string | null>(null);
  const [pushRequesting, setPushRequesting] = useState<boolean>(false);
  const [activeScenarioResult, setActiveScenarioResult] = useState<ScenarioRunResult | null>(null);
  const [allScenariosResult, setAllScenariosResult] = useState<AllScenariosResult | null>(null);
  const [runningAll, setRunningAll] = useState<boolean>(false);

  const getNotificationVisuals = (notif: AppNotification) => {
    switch (notif.category) {
      case 'room':
        return {
          icon:
            notif.type === 'room_live'
              ? AudioLines
              : notif.type === 'host_gathering_live'
              ? Radio
              : Calendar,
          badgeBg:
            'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40',
          dotColor: 'bg-[#C1A46B]',
        };
      case 'stage':
        return {
          icon: Mic,
          badgeBg:
            'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30',
          dotColor: 'bg-emerald-500',
        };
      case 'topic':
        return {
          icon: Bookmark,
          badgeBg:
            'bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border border-[#C1A46B]/40',
          dotColor: 'bg-[#C1A46B]',
        };
      default:
        return {
          icon: Bell,
          badgeBg:
            'bg-[#F2EEE5] dark:bg-[#26364A] text-[#26364A] dark:text-[#D4BC84] border border-[#E5DFD3] dark:border-[#2F435C]',
          dotColor: 'bg-[#C1A46B]',
        };
    }
  };

  const handleNotificationClick = async (notif: AppNotification) => {
    if (!notif.isRead) {
      await markAsRead(notif.id);
    }
    if (notif.actionUrl) {
      navigate(webPath(notif.actionUrl));
    }
  };

  const handlePushPermission = async () => {
    setPushRequesting(true);
    try {
      await requestPushPermission();
    } finally {
      setPushRequesting(false);
    }
  };

  const handleRunScenario = async (scenarioId: number) => {
    setTestingType(`scenario_${scenarioId}`);
    try {
      const res = (await runScenario(scenarioId)) as ScenarioRunResult | null;
      setActiveScenarioResult(res);
    } finally {
      setTestingType(null);
    }
  };

  const handleRunAllScenarios = async () => {
    setRunningAll(true);
    try {
      const res = (await runAllScenarios()) as AllScenariosResult | null;
      setAllScenariosResult(res);
    } finally {
      setRunningAll(false);
    }
  };

  return (
    <div
      className={`min-h-screen bg-transparent select-none ${
        isWebMode
          ? 'pb-24 lg:pb-12 pt-5 px-4 sm:px-6 lg:px-8 max-w-[1200px] mx-auto'
          : 'pb-32 pt-4 px-4 sm:px-5 max-w-2xl mx-auto'
      }`}
      dir={direction}
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div>
            <h1
              className={`font-black tracking-tight flex items-center gap-2 text-[#26364A] dark:text-[#F5F0E6] ${
                isWebMode ? 'text-2xl lg:text-[26px]' : 'text-xl'
              }`}
            >
              <span className="relative">
                <Bell className="w-5 h-5 text-[#C1A46B]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -start-1.5 min-w-[16px] h-[16px] px-1 text-[9px] font-black rounded-full flex items-center justify-center ring-2 animate-pulse bg-[#C1A46B] text-[#141B24] ring-[#FAF8F5] dark:ring-[#141B24]">
                    {formatNumber(unreadCount)}
                  </span>
                )}
              </span>
              <span>{copy.headerTitle}</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full border text-xs font-black tabular-nums bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84] border-[#C1A46B]/40">
                  {formatNumber(unreadCount)}
                </span>
              )}
            </h1>
            <p className="text-xs mt-0.5 text-[#4B627F] dark:text-[#9FAFC2]">
              {unreadCount > 0
                ? copy.unreadSubtitle(formatNumber(unreadCount))
                : copy.allSyncedSubtitle}
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={() => markAllAsRead()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border hover:opacity-90 transition active:scale-95 shadow-2xs cursor-pointer text-[#87672B] dark:text-[#D4BC84] bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]/40"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{copy.markAllRead}</span>
            </button>
          )}

          {/* Test Simulator Button (Dev/QA only) */}
          {showTestSimulator && (
            <button
              onClick={() => setShowSimModal(!showSimModal)}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                showSimModal
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] border-[#C1A46B]'
                  : 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9FAFC2] hover:border-[#C1A46B]'
              }`}
              title={copy.simTitleAttr}
              aria-label={copy.simAria}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Push Permission Educational Banner (if not granted) */}
      {pushStatus !== 'granted' && (
        <div className="mb-5 p-4 rounded-[24px] border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B]/40">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
                {copy.pushTitle}
              </h3>
              <p className="text-[11px] mt-0.5 leading-relaxed text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.pushDesc}
              </p>
            </div>
          </div>
          <button
            onClick={handlePushPermission}
            disabled={pushRequesting}
            className="shrink-0 px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer bg-[#26364A] hover:bg-[#1C2A3B] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24]"
          >
            {pushRequesting ? copy.pushActivating : copy.pushEnable}
          </button>
        </div>
      )}

      {/* Category Tabs & Unread Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {copy.tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap active:scale-95 cursor-pointer ${
                categoryFilter === tab.id
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] shadow-xs'
                  : 'bg-[#FAF8F5] dark:bg-[#1B2735] text-[#4B627F] dark:text-[#9FAFC2] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Unread Only Switch */}
        <button
          onClick={() => setUnreadOnly(!unreadOnly)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
            unreadOnly
              ? 'bg-[#F2EEE5] dark:bg-[#26364A] border-[#C1A46B] text-[#87672B] dark:text-[#D4BC84]'
              : 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] text-[#4B627F] dark:text-[#9FAFC2]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              unreadOnly ? 'bg-[#C1A46B]' : 'bg-[#E5DFD3] dark:bg-[#2F435C]'
            }`}
          />
          <span>{copy.unreadOnly}</span>
        </button>
      </div>

      {/* Comprehensive Testing Simulator Panel (12 Scenarios - Dev/QA only) */}
      {showTestSimulator && showSimModal && (
        <div className="mb-6 p-4.5 rounded-[26px] bg-[#FAF8F5] dark:bg-[#1B2735] border border-[#C1A46B]/45 shadow-md space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs sm:text-sm font-black text-[#26364A] dark:text-[#F5F0E6] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#87672B] dark:text-[#D4BC84]" />
                {copy.simPanelTitle}
              </h4>
              <p className="text-[11px] text-[#4B627F] dark:text-[#9FAFC2] mt-0.5">
                {copy.simPanelDesc}
              </p>
            </div>
            <button
              onClick={() => setShowSimModal(false)}
              className="text-[#758496] hover:text-[#26364A] dark:hover:text-[#F5F0E6] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Action: Run All 12 Scenarios */}
          <div className="p-3 rounded-2xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs">
              <span className="font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                {copy.simAutoTitle}
              </span>
              <span className="text-[10px] text-[#4B627F] dark:text-[#9FAFC2]">
                {copy.simAutoDesc}
              </span>
            </div>
            <button
              onClick={handleRunAllScenarios}
              disabled={runningAll}
              className="px-4 py-2 rounded-xl bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-95 shrink-0"
            >
              {runningAll ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-[#D4BC84] dark:border-[#141B24] border-t-transparent rounded-full animate-spin" />
                  <span>{copy.simRunning}</span>
                </>
              ) : (
                <>
                  <CheckCheck className="w-3.5 h-3.5 text-[#D4BC84] dark:text-[#141B24]" />
                  <span>{copy.simRunAll}</span>
                </>
              )}
            </button>
          </div>

          {/* All Scenarios Scorecard Display */}
          {allScenariosResult && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {copy.simScorecard(
                    formatNumber(allScenariosResult.passedCount),
                    formatNumber(allScenariosResult.totalScenarios)
                  )}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold">
                  {allScenariosResult.allPassed ? copy.simAllPassed : copy.simNeedsReview}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto no-scrollbar pt-1">
                {allScenariosResult.scenarios.map((sc, idx) => (
                  <div
                    key={sc.scenarioId ?? idx}
                    className="p-2 rounded-xl bg-white dark:bg-[#1B2735] border border-emerald-500/20 text-[10px] flex items-start gap-2"
                  >
                    <span className="w-4 h-4 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center shrink-0">
                      ✓
                    </span>
                    <div>
                      <span className="font-bold text-[#26364A] dark:text-[#F5F0E6] block">
                        {sc.title}
                      </span>
                      <span className="text-[#4B627F] dark:text-[#9FAFC2]">
                        {sc.result || sc.message}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Individual Scenario Execution Result */}
          {activeScenarioResult && (
            <div className="p-3 rounded-2xl bg-[#FAF6EE] dark:bg-[#26364A] border border-[#C1A46B]/40 space-y-1">
              <span className="text-xs font-bold text-[#87672B] dark:text-[#D4BC84] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C1A46B]" />
                {activeScenarioResult.title}
              </span>
              <p className="text-[11px] text-[#26364A] dark:text-[#F5F0E6]">
                {activeScenarioResult.message}
              </p>
            </div>
          )}

          {/* 12 Individual Scenario Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {copy.scenarios.map((sc) => (
              <button
                key={sc.id}
                onClick={() => handleRunScenario(sc.id)}
                disabled={!!testingType || runningAll}
                className="p-2.5 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] border border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] text-start transition active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <span className="block text-[11px] font-bold text-[#26364A] dark:text-[#F5F0E6] truncate">
                  {sc.title}
                </span>
                <span className="block text-[9px] text-[#758496] dark:text-[#9EAAB8] mt-0.5 truncate">
                  {sc.desc}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Notifications List */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <div className="w-8 h-8 mx-auto border-3 border-t-transparent rounded-full animate-spin border-[#C1A46B]" />
          <p className="text-xs text-[#4B627F] dark:text-[#9FAFC2]">{copy.loading}</p>
        </div>
      ) : error ? (
        <div className="py-12 text-center space-y-3 bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 rounded-[24px] p-6">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-xs text-rose-600 dark:text-rose-400 font-bold">{error}</p>
          <button
            onClick={() => refresh()}
            className="px-4 py-1.5 rounded-xl bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24] text-xs font-bold cursor-pointer"
          >
            {copy.retry}
          </button>
        </div>
      ) : notifications.length === 0 ? (
        <div className="py-16 text-center space-y-4 rounded-[28px] border p-8 shadow-[0_4px_24px_-4px_rgba(38,54,74,0.06)] bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C]">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto shadow-xs bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]">
            <Bell className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-sm font-black text-[#26364A] dark:text-[#F5F0E6]">
              {unreadOnly ? copy.emptyUnreadTitle : copy.emptyAllTitle}
            </h3>
            <p className="text-xs mt-1 max-w-xs mx-auto leading-relaxed text-[#4B627F] dark:text-[#9FAFC2]">
              {copy.emptyDesc}
            </p>
          </div>
          {unreadOnly && (
            <button
              onClick={() => setUnreadOnly(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer bg-[#F2EEE5] text-[#87672B] dark:bg-[#26364A] dark:text-[#D4BC84] border-[#C1A46B]/40"
            >
              {copy.showAllBtn}
            </button>
          )}
        </div>
      ) : (
        <div className={isWebMode ? 'grid grid-cols-1 lg:grid-cols-2 gap-3.5' : 'space-y-3'}>
          {notifications.map((n) => {
            const visuals = getNotificationVisuals(n);
            const Icon = visuals.icon;
            const actorName = n.actor?.displayName
              ? localizeHostName(n.actor.userId || n.actor.id, n.actor.displayName, locale)
              : copy.userAlt;

            return (
              <div
                key={n.id}
                onClick={() => handleNotificationClick(n)}
                className={`group relative p-4 rounded-[24px] border transition-all cursor-pointer ${
                  !n.isRead
                    ? 'bg-[#FAF8F5] dark:bg-[#1B2735] border-[#C1A46B] shadow-[0_4px_24px_-4px_rgba(38,54,74,0.08)] ring-1 ring-[#C1A46B]/30'
                    : 'bg-[#FAF8F5]/85 dark:bg-[#1B2735]/80 border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B]/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Avatar or Icon Badge */}
                  {Boolean(n.actor?.avatarUrl && n.actor.avatarUrl.trim()) ? (
                    <div className="relative shrink-0">
                      <img
                        src={n.actor!.avatarUrl}
                        alt={actorName}
                        referrerPolicy="no-referrer"
                        onError={handleAvatarImgError}
                        className="w-11 h-11 rounded-2xl object-cover border border-[#E5DFD3] dark:border-[#2F435C]"
                      />
                      <div
                        className={`absolute -bottom-1 -start-1 w-5 h-5 rounded-full flex items-center justify-center ${visuals.badgeBg}`}
                      >
                        <Icon className="w-3 h-3" />
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${visuals.badgeBg}`}
                    >
                      <Icon className="w-5 h-5 stroke-[2]" />
                    </div>
                  )}

                  {/* Body Content */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-xs sm:text-sm font-bold truncate ${
                          !n.isRead
                            ? 'text-[#26364A] dark:text-[#F5F0E6]'
                            : 'text-[#26364A]/85 dark:text-[#F5F0E6]/85'
                        }`}
                      >
                        {n.title}
                      </h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] text-[#758496] dark:text-[#9FAFC2]">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                        {!n.isRead && (
                          <span
                            className={`w-2 h-2 rounded-full ${visuals.dotColor} ring-2 ring-[#FAF8F5] dark:ring-[#1B2735]`}
                            title={copy.unreadDotTitle}
                          />
                        )}
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed line-clamp-2 text-[#4B627F] dark:text-[#9FAFC2]">
                      {n.body}
                    </p>

                    {/* Room or Topic Reference Tag */}
                    {(n.roomTitle || n.topicName) && (
                      <div className="flex items-center gap-2 pt-1">
                        {n.roomTitle && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]">
                            <AudioLines className="w-3 h-3 text-[#C1A46B]" />
                            {n.roomTitle}
                          </span>
                        )}
                        {n.topicName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F2EEE5] dark:bg-[#26364A] text-[#87672B] dark:text-[#D4BC84]">
                            <Bookmark className="w-3 h-3 text-[#C1A46B]" />
                            {getTopicLocalizedLabel(n.topicName, locale)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Delete Action */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(n.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg text-[#758496] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    title={copy.deleteTitle}
                    aria-label={copy.deleteTitle}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Pagination: Load More Button */}
          {hasMore && (
            <div className={`pt-2 text-center ${isWebMode ? 'col-span-full' : ''}`}>
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-2xl border text-xs font-bold shadow-2xs transition active:scale-95 flex items-center justify-center gap-2 mx-auto cursor-pointer bg-[#FAF8F5] dark:bg-[#1B2735] border-[#E5DFD3] dark:border-[#2F435C] hover:border-[#C1A46B] text-[#26364A] dark:text-[#F5F0E6]"
              >
                {loadingMore ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-t-transparent rounded-full animate-spin border-[#C1A46B]" />
                    <span>{copy.loadingMore}</span>
                  </>
                ) : (
                  <span>{copy.loadMore(formatNumber(totalCount))}</span>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
