/**
 * KetabGap - useNotifications React Hook
 * Provides reactive access to notifications, unread count, preferences, and action dispatchers.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  AppNotification,
  NotificationCategory,
  UserNotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '../types/notification';
import { NotificationClient } from '../services/notification.service';
import { useUser } from '../core/user/UserContext';
import { CrossPlatformPushAdapter } from '../core/platform/PushAdapter';
import { logger } from '../core/logger/logger';
import { useI18n } from '../core/i18n/I18nContext';

export function useNotifications() {
  const { user } = useUser();
  const { locale } = useI18n();
  const userId = NotificationClient.resolveUserId(user?.id);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [pageOffset, setPageOffset] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<NotificationCategory | 'all'>('all');
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);
  const [preferences, setPreferences] = useState<UserNotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [pushStatus, setPushStatus] = useState<'default' | 'granted' | 'denied'>('default');

  const PAGE_LIMIT = 20;

  // Load preferences
  const loadPreferences = useCallback(async () => {
    try {
      const prefs = await NotificationClient.getPreferences(userId);
      setPreferences(prefs);
    } catch (err) {
      logger.warn('useNotifications', 'Failed to load notification preferences', err);
    }
  }, [userId]);

  // Load notifications (first page or refresh)
  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError(null);
    try {
      const response = await NotificationClient.getNotifications({
        userId,
        category: categoryFilter === 'all' ? undefined : categoryFilter,
        unreadOnly,
        limit: PAGE_LIMIT,
        offset: 0,
      });
      setNotifications(response.items);
      setUnreadCount(response.unreadCount);
      setTotalCount(response.total);
      setHasMore(response.hasMore);
      setPageOffset(response.items.length);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      const fallback =
        locale === 'en'
          ? 'Could not load notifications'
          : locale === 'ar'
          ? 'تعذر تحميل الإشعارات'
          : 'خطا در دریافت اعلان‌ها';
      setError(msg || fallback);
    } finally {
      setLoading(false);
    }
  }, [userId, categoryFilter, unreadOnly, locale]);

  // Load more notifications for pagination
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const response = await NotificationClient.getNotifications({
        userId,
        category: categoryFilter === 'all' ? undefined : categoryFilter,
        unreadOnly,
        limit: PAGE_LIMIT,
        offset: pageOffset,
      });
      setNotifications((prev) => [...prev, ...response.items]);
      setUnreadCount(response.unreadCount);
      setHasMore(response.hasMore);
      setTotalCount(response.total);
      setPageOffset((prev) => prev + response.items.length);
    } catch (err: unknown) {
      logger.warn('useNotifications', 'Failed to load more notifications', err);
    } finally {
      setLoadingMore(false);
    }
  }, [userId, categoryFilter, unreadOnly, pageOffset, hasMore, loadingMore]);

  // Initial load and filter changes
  useEffect(() => {
    loadNotifications();
    loadPreferences();
  }, [loadNotifications, loadPreferences]);

  // Subscribe to real-time incoming notification events & unread count changes
  useEffect(() => {
    const unsubNotification = NotificationClient.onNotification((newNotif) => {
      // If matches category filter or 'all'
      if (categoryFilter === 'all' || newNotif.category === categoryFilter) {
        setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);
      }
    });

    const unsubCount = NotificationClient.onUnreadCount((count) => {
      setUnreadCount(count);
    });

    // Check push permission status
    if (CrossPlatformPushAdapter.isSupported()) {
      CrossPlatformPushAdapter.getPermissionStatus().then((status) => {
        setPushStatus(status);
      });
    }

    return () => {
      unsubNotification();
      unsubCount();
    };
  }, [categoryFilter]);

  // Mark single as read
  const markAsRead = useCallback(async (notificationId: string) => {
    const ok = await NotificationClient.markAsRead(notificationId, userId);
    if (ok) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
      );
    }
    return ok;
  }, [userId]);

  // Mark all as read
  const markAllAsRead = useCallback(async () => {
    const ok = await NotificationClient.markAllAsRead(userId);
    if (ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    }
    return ok;
  }, [userId]);

  // Delete notification
  const deleteNotification = useCallback(async (notificationId: string) => {
    const ok = await NotificationClient.deleteNotification(notificationId, userId);
    if (ok) {
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
    }
    return ok;
  }, [userId]);

  // Update preferences
  const updatePreferences = useCallback(
    async (newPrefs: Partial<UserNotificationPreferences>) => {
      const updated = await NotificationClient.updatePreferences(userId, newPrefs);
      setPreferences(updated);
      return updated;
    },
    [userId]
  );

  // Request push notification permission
  const requestPushPermission = useCallback(async (): Promise<boolean> => {
    const granted = await NotificationClient.setupPushNotifications(userId);
    const status = await CrossPlatformPushAdapter.getPermissionStatus();
    setPushStatus(status);
    return granted;
  }, [userId]);

  // Trigger test notification
  const triggerTestNotification = useCallback(
    async (
      type: string,
      customPayload?: Partial<Parameters<typeof NotificationClient.triggerTestEvent>[0]>
    ) => {
      let title = 'اعلان آزمایشی لایبروم';
      let body = 'این یک اعلان تستی از سامانه اعلان‌های هماهنگ لایبروم است.';

      if (type === 'room_live') {
        title = 'اتاق گفت‌وگو آغاز شد';
        body = 'اتاق «روایت‌شناسی ادبیات معاصر» هم‌اکنون به صورت زنده آغاز شد.';
      } else if (type === 'speaker_approved') {
        title = 'درخواست سخنرانی شما پذیرفته شد';
        body = 'میزبان به شما دسترسی تریبون داد. میکروفون شما اکنون آماده است.';
      } else if (type === 'topic_new_room') {
        title = 'اتاق جدید در موضوع دنبال‌شده';
        body = 'اتاق گفت‌وگوی جدیدی پیرامون «رمان و داستان کلاسیک» برنامه‌ریزی شد.';
      } else if (type === 'room_invite') {
        title = 'دعوت به اتاق گفت‌وگو';
        body = 'سارا احمدی شما را به اتاق گفت‌وگوی زنده دعوت کرده است.';
      }

      await NotificationClient.triggerTestEvent({
        recipientId: userId,
        type,
        title,
        body,
        roomId: 'room-1-white-nights',
        roomTitle: 'شب‌های روشن؛ رویاپردازی و تنهایی در سن‌پترزبورگ',
        topicId: 'literature',
        topicName: 'ادبیات',
        actor: {
          userId: 'user_sara_ahmadi',
          displayName: 'سارا احمدی',
          avatarUrl: '/icon.svg',
        },
        ...customPayload,
      });

      // Reload
      loadNotifications(true);
    },
    [userId, loadNotifications]
  );

  // Run test scenario 1 to 12
  const runScenario = useCallback(
    async (scenarioId: number) => {
      const res = await NotificationClient.runTestScenario(scenarioId, userId);
      await loadNotifications(true);
      return res;
    },
    [userId, loadNotifications]
  );

  // Run all 12 test scenarios
  const runAllScenarios = useCallback(async () => {
    const res = await NotificationClient.runAllTestScenarios(userId);
    await loadNotifications(true);
    return res;
  }, [userId, loadNotifications]);

  return {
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
    preferences,
    updatePreferences,
    pushStatus,
    requestPushPermission,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    triggerTestNotification,
    runScenario,
    runAllScenarios,
    refresh: () => loadNotifications(true),
  };
}
