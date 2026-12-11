import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Headphones,
  Radio,
  Mic,
  BookOpen,
  Trash2,
  AlertTriangle,
  X,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../core/auth/AuthContext';
import { ActivityService } from '../services/activity.service';
import { RoomService } from '../services/room.service';
import { UserActivityItem } from '../types/user';
import { useWebRoute } from '../utils/webRoute';
import { useI18n } from '../core/i18n/I18nContext';

type HistoryTab = 'all' | 'hosted' | 'listener';

export const ActivityHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isWebMode, webPath } = useWebRoute();
  const { user, isAuthenticated } = useAuth();
  const { locale, direction, isRtl, t, formatNumber, formatDate } = useI18n();
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const initialTabParam = searchParams.get('tab');
  const initialTab: HistoryTab =
    initialTabParam === 'hosted' || initialTabParam === 'listener'
      ? initialTabParam
      : 'all';

  const [activeTab, setActiveTab] = useState<HistoryTab>(initialTab);
  const [activities, setActivities] = useState<UserActivityItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmHostedItem, setConfirmHostedItem] = useState<UserActivityItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    if (isAuthenticated && user?.id) {
      setLoading(true);
      ActivityService.getUserActivities(user.id, 100)
        .then((items) => {
          if (mounted) {
            setActivities(items);
          }
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
    } else {
      setActivities([]);
      setLoading(false);
    }
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (!confirmHostedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingId) {
        setConfirmHostedItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmHostedItem, deletingId]);

  const performDeleteActivity = async (act: UserActivityItem) => {
    if (!user?.id || deletingId) return;
    setActionError(null);
    setDeletingId(act.id);
    try {
      if (act.type === 'created_room') {
        const res = await RoomService.deleteHostedRoom(act.targetId, user.id);
        if (!res.success) {
          setActionError(
            res.error ||
              (locale === 'en'
                ? 'Could not delete hosted room.'
                : locale === 'ar'
                  ? 'تعذر حذف المجلس المستضاف.'
                  : 'امکان حذف اتاق میزبانی‌شده وجود نداشت.')
          );
          return;
        }
      }
      await ActivityService.deleteActivity(user.id, act.id);
      setActivities((prev) => prev.filter((item) => item.id !== act.id));
      setConfirmHostedItem(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleRequestDelete = (act: UserActivityItem) => {
    if (deletingId) return;
    setActionError(null);
    if (act.type === 'created_room') {
      setConfirmHostedItem(act);
      return;
    }
    void performDeleteActivity(act);
  };

  const handleTabChange = (tab: HistoryTab) => {
    setActiveTab(tab);
    if (tab === 'all') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
  };

  const hostedActivities = useMemo(
    () => activities.filter((act) => act.type === 'created_room'),
    [activities]
  );

  const listenerActivities = useMemo(
    () => activities.filter((act) => act.type === 'joined_room'),
    [activities]
  );

  const displayedActivities = useMemo(() => {
    if (activeTab === 'hosted') return hostedActivities;
    if (activeTab === 'listener') return listenerActivities;
    return activities;
  }, [activeTab, activities, hostedActivities, listenerActivities]);

  const primaryTextCls = 'text-[#26364A] dark:text-[#F5F0E6]';
  const secondaryTextCls = 'text-[#4B627F] dark:text-[#9EAAB8]';
  const mutedTextCls = 'text-[#758496] dark:text-[#8E9CAD]';
  const accentTextCls = 'text-[#87672B] dark:text-[#D4BC84]';
  const hairlineBorderCls = 'border-[#E5DFD3] dark:border-[#2F435C]';
  const surfaceCls = `bg-[#FAF8F5] dark:bg-[#1B2735] border ${hairlineBorderCls}`;

  const renderActivityMeta = (act: UserActivityItem) => {
    if (act.type === 'created_room') {
      return {
        icon: <Radio className={`w-4 h-4 shrink-0 ${accentTextCls}`} />,
        label: locale === 'en' ? 'Hosted gathering' : locale === 'ar' ? 'مجلس مستضاف' : 'اتاق میزبانی‌شده',
      };
    }
    if (act.type === 'joined_room') {
      return {
        icon: <Headphones className={`w-4 h-4 shrink-0 ${accentTextCls}`} />,
        label: locale === 'en' ? 'Listener session' : locale === 'ar' ? 'جلسة مستمع' : 'جلسه شنونده',
      };
    }
    if (act.type === 'spoke_in_room') {
      return {
        icon: <Mic className={`w-4 h-4 shrink-0 ${accentTextCls}`} />,
        label: locale === 'en' ? 'Spoke on stage' : locale === 'ar' ? 'مشاركة على المنصة' : 'مشارکت صوتی در تریبون',
      };
    }
    return {
      icon: <BookOpen className={`w-4 h-4 shrink-0 ${accentTextCls}`} />,
      label: locale === 'en' ? 'Followed topic or salon' : locale === 'ar' ? 'متابعة موضوع أو مجلس' : 'دنبال کردن موضوع یا اتاق',
    };
  };

  return (
    <div
      className={
        isWebMode
          ? 'min-h-screen bg-transparent pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:pb-14 pt-5 lg:pt-8 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto transition-colors duration-300'
          : 'min-h-screen bg-transparent pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-4 sm:pt-6 px-4 sm:px-5 max-w-lg mx-auto transition-colors duration-300'
      }
      dir={direction}
    >
      {/* Top Header with Back Button */}
      <header className={`flex items-center gap-3 pb-4 mb-6 border-b ${hairlineBorderCls}`}>
        <button
          type="button"
          onClick={() => navigate(webPath('/profile'))}
          aria-label={t('app.back')}
          className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition hover:border-[#C1A46B] shrink-0 cursor-pointer ${surfaceCls} ${primaryTextCls}`}
        >
          <BackArrow className="w-4 h-4" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className={`text-lg sm:text-xl font-black tracking-tight ${primaryTextCls}`}>
            {t('profile.activityHistory')}
          </h1>
          <p className={`text-xs font-medium mt-0.5 ${mutedTextCls}`}>
            {locale === 'en'
              ? 'Timeline of your hosted gatherings and listening sessions'
              : locale === 'ar'
                ? 'سجل المجالس التي استضفتها وجلسات الاستماع'
                : 'تاریخچه اتاق‌های میزبانی‌شده و جلسات شنونده'}
          </p>
        </div>
      </header>

      {!isAuthenticated || !user ? (
        <div className={`rounded-2xl p-6 text-center space-y-3 ${surfaceCls}`}>
          <p className={`text-sm font-bold ${primaryTextCls}`}>
            {locale === 'en'
              ? 'Sign in to view your activity history'
              : locale === 'ar'
                ? 'سجّل الدخول لعرض سجل نشاطك'
                : 'برای مشاهده سابقه فعالیت‌ها وارد حساب کاربری خود شوید'}
          </p>
          <p className={`text-xs ${secondaryTextCls}`}>
            {locale === 'en'
              ? 'All salons you host or attend as a listener are recorded here.'
              : locale === 'ar'
                ? 'تُحفظ هنا جميع الجلسات التي استضفتها أو حضرتها كمستمع.'
                : 'تمام روم‌های میزبانی‌شده و جلسات شنونده شما در این صفحه ثبت و نگهداری می‌شود.'}
          </p>
          <button
            type="button"
            onClick={() => navigate(webPath('/profile'))}
            className="min-h-[42px] px-5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center bg-[#26364A] hover:bg-[#1B2735] dark:bg-[#C1A46B] dark:hover:bg-[#D4BC84] text-[#FAF8F5] dark:text-[#141B24] transition cursor-pointer"
          >
            {t('app.back')}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Segmented Tabs */}
          <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl ${surfaceCls}`}>
            <button
              type="button"
              onClick={() => handleTabChange('all')}
              className={`min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                  : `${secondaryTextCls} hover:text-[#26364A] dark:hover:text-[#F5F0E6]`
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{t('home.filterAll')} ({formatNumber(activities.length)})</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('hosted')}
              className={`min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'hosted'
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                  : `${secondaryTextCls} hover:text-[#26364A] dark:hover:text-[#F5F0E6]`
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>{t('profile.statsCreated')} ({formatNumber(hostedActivities.length)})</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('listener')}
              className={`min-h-[40px] px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                activeTab === 'listener'
                  ? 'bg-[#26364A] dark:bg-[#C1A46B] text-[#FAF8F5] dark:text-[#141B24]'
                  : `${secondaryTextCls} hover:text-[#26364A] dark:hover:text-[#F5F0E6]`
              }`}
            >
              <Headphones className="w-3.5 h-3.5 shrink-0" />
              <span>{t('profile.statsJoined')} ({formatNumber(listenerActivities.length)})</span>
            </button>
          </div>

          {/* Activity List */}
          <div className={`rounded-2xl ${surfaceCls}`}>
            {loading ? (
              <div className="py-10 text-center">
                <span className={`text-xs font-medium ${mutedTextCls}`}>
                  {t('app.loading')}
                </span>
              </div>
            ) : displayedActivities.length === 0 ? (
              <div className="py-10 px-5 text-center space-y-1.5">
                <p className={`text-xs font-bold ${primaryTextCls}`}>
                  {activeTab === 'hosted'
                    ? locale === 'en' ? 'No hosted rooms yet' : locale === 'ar' ? 'لم تستضف أي مجلس بعد' : 'هنوز اتاقی میزبانی نکرده‌اید'
                    : activeTab === 'listener'
                    ? locale === 'en' ? 'No listening sessions yet' : locale === 'ar' ? 'لم تنضم كمستمع بعد' : 'هنوز در جلسه‌ای به‌عنوان شنونده حضور نداشته‌اید'
                    : locale === 'en' ? 'No activity recorded yet' : locale === 'ar' ? 'لا يوجد نشاط مسجل بعد' : 'هنوز فعالیتی ثبت نشده است'}
                </p>
                <p className={`text-[11px] leading-relaxed ${mutedTextCls}`}>
                  {activeTab === 'hosted'
                    ? locale === 'en'
                      ? 'Start your first literary gathering and it will appear here.'
                      : locale === 'ar'
                        ? 'عند استضافة أول مجلس أدبي سيظهر سجلك هنا.'
                        : 'با برپایی نخستین هم‌نشینی کتاب‌خوانی، سابقه میزبانی شما اینجا نمایش داده می‌شود.'
                    : locale === 'en'
                      ? 'Join live audio salons to keep track of your listening journey.'
                      : locale === 'ar'
                        ? 'عند حضور المجالس الصوتية المباشرة سيُحفظ سجل استماعك هنا.'
                        : 'با حضور در اتاق‌های زنده، تاریخچه جلسات شنونده شما در این بخش ثبت خواهد شد.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5DFD3]/75 dark:divide-[#2F435C]/75">
                {displayedActivities.map((act) => {
                  const meta = renderActivityMeta(act);
                  return (
                    <div
                      key={act.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className={`w-9 h-9 rounded-xl bg-[#F2EEE5] dark:bg-[#141B24] border ${hairlineBorderCls} flex items-center justify-center shrink-0`}
                        >
                          {meta.icon}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <span className={`font-bold block truncate ${primaryTextCls}`}>
                            {act.targetTitle}
                          </span>
                          <span className={`text-[11px] block ${mutedTextCls}`}>
                            {meta.label}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className={`text-[11px] font-medium tabular-nums ${mutedTextCls}`}>
                          {formatDate(act.timestamp, { year: 'numeric', month: 'short', day: 'numeric' })}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRequestDelete(act)}
                          disabled={deletingId === act.id}
                          aria-label={
                            locale === 'en'
                              ? `Delete ${act.targetTitle}`
                              : locale === 'ar'
                                ? `حذف ${act.targetTitle}`
                                : `حذف ${act.targetTitle}`
                          }
                          title={
                            locale === 'en'
                              ? 'Delete from history'
                              : locale === 'ar'
                                ? 'حذف من السجل'
                                : 'حذف از تاریخچه'
                          }
                          className={`w-9 h-9 rounded-xl border border-transparent flex items-center justify-center transition cursor-pointer disabled:opacity-50 ${mutedTextCls} hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/35 hover:border-rose-200 dark:hover:border-rose-800/60`}
                        >
                          {deletingId === act.id && !confirmHostedItem ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {actionError && !confirmHostedItem && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400 px-1">
              {actionError}
            </p>
          )}
        </div>
      )}

      {/* Hosted Room Deletion Confirmation Modal */}
      {confirmHostedItem && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1722]/60 backdrop-blur-sm flex items-center justify-center p-4"
          data-android-back-close="true"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-hosted-room-title"
          onClick={() => {
            if (!deletingId) {
              setConfirmHostedItem(null);
              setActionError(null);
            }
          }}
        >
          <div
            className={`w-full max-w-md rounded-[28px] p-5 sm:p-6 shadow-2xl space-y-4 ${surfaceCls}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <h2
                  id="delete-hosted-room-title"
                  className={`text-base font-black ${primaryTextCls}`}
                >
                  {locale === 'en'
                    ? 'Delete Hosted Gathering'
                    : locale === 'ar'
                      ? 'حذف المجلس المستضاف'
                      : 'حذف میزبانی و کارت اتاق'}
                </h2>
              </div>

              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => {
                  setConfirmHostedItem(null);
                  setActionError(null);
                }}
                aria-label={t('app.cancel')}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition cursor-pointer ${mutedTextCls} hover:bg-[#F2EEE5] dark:hover:bg-[#141B24]`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className={`text-xs sm:text-[13px] leading-relaxed font-medium ${secondaryTextCls}`}>
                {locale === 'en'
                  ? `Deleting “${confirmHostedItem.targetTitle}” will permanently remove this room card and all its information from the timeline and your history. It will no longer be displayed. Are you sure?`
                  : locale === 'ar'
                    ? `سيؤدي حذف «${confirmHostedItem.targetTitle}» إلى إزالة بطاقة هذا المجلس وجميع معلوماته من الخط الزمني وسجلك نهائياً ولن يتم عرضه بعد الآن. هل أنت متأكد؟`
                    : `با حذف میزبانی «${confirmHostedItem.targetTitle}»، کارت این اتاق و تمام اطلاعات آن از تایم‌لاین و تاریخچه برای همیشه حذف شده و دیگر نمایش داده نمی‌شود. آیا مطمئن هستید؟`}
              </p>

              {actionError && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  {actionError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => {
                  setConfirmHostedItem(null);
                  setActionError(null);
                }}
                className={`min-h-[42px] px-4 rounded-[18px] text-xs font-bold border ${hairlineBorderCls} ${secondaryTextCls} hover:bg-[#F2EEE5] dark:hover:bg-[#141B24] transition cursor-pointer disabled:opacity-50`}
              >
                {t('app.cancel')}
              </button>

              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => void performDeleteActivity(confirmHostedItem)}
                className="min-h-[42px] px-5 rounded-[18px] text-xs font-extrabold inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer disabled:opacity-60"
              >
                {deletingId === confirmHostedItem.id && (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                )}
                <span>
                  {locale === 'en'
                    ? 'Yes, delete'
                    : locale === 'ar'
                      ? 'نعم، احذف'
                      : 'بله، حذف شود'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
