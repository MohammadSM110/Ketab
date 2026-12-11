/**
 * KetabGap - Notification Service
 * Client API for notification delivery, state management, preferences, and push registration.
 */

import {
  AppNotification,
  NotificationCategory,
  NotificationListResponse,
  UserNotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
  WebPushSubscriptionJSON,
  NotificationDeliveryMetrics,
  NotificationDeliveryRecord,
  ScheduledNotificationJob,
} from '../types/notification';
import { CrossPlatformPushAdapter } from '../core/platform/PushAdapter';
import { auth, db, isFirestoreReachable, withFirestoreTimeout } from './firebase/client';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { logger } from '../core/logger/logger';

type NotificationListener = (notification: AppNotification) => void;
type UnreadCountListener = (count: number) => void;

class NotificationService {
  private static instance: NotificationService;
  private notificationListeners: Set<NotificationListener> = new Set();
  private unreadCountListeners: Set<UnreadCountListener> = new Set();
  private cachedUnreadCount: number = 0;
  private pollIntervalId: any = null;

  private constructor() {
    // Listen to incoming push notifications from platform adapter
    CrossPlatformPushAdapter.onNotificationReceived((push) => {
      const notif: AppNotification = {
        id: push.id || `notif_${Date.now()}`,
        recipientId: this.getActiveUserId(),
        type: (push.data?.type as any) || 'system',
        category: (push.data?.category as any) || 'room',
        title: push.title,
        body: push.body,
        isRead: false,
        createdAt: new Date().toISOString(),
        actionUrl: push.actionUrl,
        roomId: push.data?.roomId as string | undefined,
        roomTitle: push.data?.roomTitle as string | undefined,
        topicId: push.data?.topicId as string | undefined,
        topicName: push.data?.topicName as string | undefined,
      };
      this.notifyListeners(notif);
      this.cachedUnreadCount += 1;
      this.notifyUnreadCountListeners(this.cachedUnreadCount);
    });

    // Start background light polling & auto-sync already-granted push tokens
    if (typeof window !== 'undefined') {
      this.startPolling();
      this.syncGrantedPushIfReady().catch(() => {});
    }
  }

  private async syncGrantedPushIfReady(): Promise<void> {
    if (!CrossPlatformPushAdapter.isSupported()) return;
    const status = await CrossPlatformPushAdapter.getPermissionStatus();
    if (status !== 'granted') return;
    const payload = await CrossPlatformPushAdapter.getRegistrationPayload();
    if (!payload?.token) return;
    const platform = CrossPlatformPushAdapter.isNativeAndroid() ? 'android' : 'web';
    await this.registerPushToken(this.getActiveUserId(), payload.token, platform, {
      webPushSubscription: payload.webPushSubscription,
      timeZone: payload.timeZone,
      userAgent: payload.userAgent,
    });
  }

  public static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * Start polling for unread count in background
   */
  private startPolling() {
    if (this.pollIntervalId) return;
    this.pollIntervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const activeUser = this.getActiveUserId();
      if (activeUser) {
        this.fetchUnreadCount(activeUser).catch(() => {});
      }
    }, 15000); // 15 seconds
  }

  /**
   * Resolve consistent userId across Guest, Persona, and Authenticated states
   */
  public resolveUserId(explicitUserId?: string): string {
    if (explicitUserId && explicitUserId.trim() && explicitUserId.trim() !== 'guest') {
      return explicitUserId.trim();
    }
    return this.getActiveUserId();
  }

  private getActiveUserId(): string {
    if (auth?.currentUser?.uid) {
      return auth.currentUser.uid;
    }
    if (typeof window !== 'undefined') {
      try {
        const authSession = localStorage.getItem('ketabgap_auth_session');
        if (authSession) {
          const parsed = JSON.parse(authSession);
          if (parsed?.user?.id && parsed.user.id !== 'guest') return parsed.user.id;
        }
      } catch {}
      try {
        const sessionUser = sessionStorage.getItem('ketabgap_user');
        if (sessionUser) {
          const parsed = JSON.parse(sessionUser);
          if (parsed?.id && parsed.id !== 'guest') return parsed.id;
        }
      } catch {}
      try {
        const stored = localStorage.getItem('ketabgap_active_persona');
        if (stored && stored !== 'guest') return stored;
      } catch {}
    }
    return 'user_sara_ahmadi';
  }

  /**
   * Fetch list of notifications with filtering and pagination
   */
  public async getNotifications(params?: {
    userId?: string;
    category?: NotificationCategory;
    unreadOnly?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<NotificationListResponse> {
    const userId = this.resolveUserId(params?.userId);
    const query = new URLSearchParams({
      userId,
      limit: String(params?.limit || 50),
      offset: String(params?.offset || 0),
    });

    if (params?.category) {
      query.append('category', params.category);
    }
    if (params?.unreadOnly) {
      query.append('unreadOnly', 'true');
    }

    try {
      const res = await fetch(resolveApiUrl(`/api/notifications?${query.toString()}`));
      if (!res.ok) {
        throw new Error(`Failed to fetch notifications: ${res.statusText}`);
      }
      const data: NotificationListResponse = await res.json();
      if (typeof data.unreadCount === 'number') {
        this.cachedUnreadCount = data.unreadCount;
        this.notifyUnreadCountListeners(this.cachedUnreadCount);
      }
      return data;
    } catch (err) {
      logger.warn('NotificationService', 'Network error fetching notifications, falling back to cached state', err);
      return {
        items: [],
        total: 0,
        unreadCount: this.cachedUnreadCount,
        hasMore: false,
      };
    }
  }

  /**
   * Fetch unread notification count
   */
  public async fetchUnreadCount(userId?: string): Promise<number> {
    const targetUser = this.resolveUserId(userId);
    try {
      const res = await fetch(resolveApiUrl(`/api/notifications/unread-count?userId=${encodeURIComponent(targetUser)}`));
      if (res.ok) {
        const data = await res.json();
        const count = typeof data.unreadCount === 'number' ? data.unreadCount : 0;
        this.cachedUnreadCount = count;
        this.notifyUnreadCountListeners(count);
        return count;
      }
    } catch (err) {
      logger.debug('NotificationService', 'Failed to get unread count', err);
    }
    return this.cachedUnreadCount;
  }

  /**
   * Mark a single notification as read
   */
  public async markAsRead(notificationId: string, userId?: string): Promise<boolean> {
    const targetUser = this.resolveUserId(userId);
    try {
      const res = await fetch(resolveApiUrl(`/api/notifications/${encodeURIComponent(notificationId)}/read`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === 'number') {
          this.cachedUnreadCount = data.unreadCount;
        } else if (this.cachedUnreadCount > 0) {
          this.cachedUnreadCount -= 1;
        }
        this.notifyUnreadCountListeners(this.cachedUnreadCount);
        return true;
      }
    } catch (err) {
      logger.error('NotificationService', 'Error marking notification as read', err);
    }
    return false;
  }

  /**
   * Mark all notifications as read for current user
   */
  public async markAllAsRead(userId?: string): Promise<boolean> {
    const targetUser = this.resolveUserId(userId);
    try {
      const res = await fetch(resolveApiUrl('/api/notifications/read-all'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser }),
      });
      if (res.ok) {
        const data = await res.json();
        this.cachedUnreadCount = typeof data.unreadCount === 'number' ? data.unreadCount : 0;
        this.notifyUnreadCountListeners(this.cachedUnreadCount);
        return true;
      }
    } catch (err) {
      logger.error('NotificationService', 'Error marking all notifications as read', err);
    }
    return false;
  }

  /**
   * Delete a notification
   */
  public async deleteNotification(notificationId: string, userId?: string): Promise<boolean> {
    const targetUser = this.resolveUserId(userId);
    try {
      const res = await fetch(resolveApiUrl(`/api/notifications/${encodeURIComponent(notificationId)}?userId=${encodeURIComponent(targetUser)}`), {
        method: 'DELETE',
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === 'number') {
          this.cachedUnreadCount = data.unreadCount;
          this.notifyUnreadCountListeners(this.cachedUnreadCount);
        } else {
          await this.fetchUnreadCount(targetUser);
        }
        return true;
      }
    } catch (err) {
      logger.error('NotificationService', 'Error deleting notification', err);
    }
    return false;
  }

  /**
   * Get notification preferences
   */
  public async getPreferences(userId?: string): Promise<UserNotificationPreferences> {
    const targetUser = this.resolveUserId(userId);

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && auth.currentUser.uid === targetUser) {
      try {
        const snap = await withFirestoreTimeout(getDoc(doc(db, 'users', targetUser, 'settings', 'notifications')), 2500);
        if (snap.exists()) {
          return snap.data() as UserNotificationPreferences;
        }
      } catch {}
    }

    try {
      const res = await fetch(resolveApiUrl(`/api/notifications/preferences?userId=${encodeURIComponent(targetUser)}`));
      if (res.ok) {
        const data = await res.json();
        if (data.preferences) {
          return data.preferences;
        }
      }
    } catch (err) {
      logger.warn('NotificationService', 'Error fetching preferences', err);
    }
    return { ...DEFAULT_NOTIFICATION_PREFERENCES, userId: targetUser };
  }

  /**
   * Update notification preferences
   */
  public async updatePreferences(
    userId: string,
    preferences: Partial<UserNotificationPreferences>
  ): Promise<UserNotificationPreferences> {
    const targetUser = this.resolveUserId(userId);
    const updatedPayload: UserNotificationPreferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...preferences,
      userId: targetUser,
      updatedAt: new Date().toISOString(),
    };

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && auth.currentUser.uid === targetUser) {
      setDoc(doc(db, 'users', targetUser, 'settings', 'notifications'), updatedPayload, { merge: true }).catch(() => {});
    }

    try {
      const res = await fetch(resolveApiUrl('/api/notifications/preferences'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser, preferences }),
      });
      if (res.ok) {
        const data = await res.json();
        return data.preferences;
      }
    } catch (err) {
      logger.error('NotificationService', 'Error updating preferences', err);
    }
    return updatedPayload;
  }

  /**
   * Register push notification token (FCM or Web Push VAPID PushSubscription) on backend
   */
  public async registerPushToken(
    userId: string,
    token: string,
    platform: 'android' | 'web' | 'ios',
    extra?: {
      webPushSubscription?: WebPushSubscriptionJSON;
      timeZone?: string;
      userAgent?: string;
    }
  ): Promise<boolean> {
    try {
      const timeZone =
        extra?.timeZone ||
        (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Tehran');
      const res = await fetch(resolveApiUrl('/api/notifications/register-token'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: this.resolveUserId(userId),
          token,
          platform,
          webPushSubscription: extra?.webPushSubscription,
          timeZone,
          userAgent: extra?.userAgent,
        }),
      });
      return res.ok;
    } catch (err) {
      logger.error('NotificationService', 'Error registering device token', err);
      return false;
    }
  }

  /**
   * Initialize Push on device/browser and register real subscription/token with server
   */
  public async setupPushNotifications(userId: string): Promise<boolean> {
    const granted = await CrossPlatformPushAdapter.requestPermission();
    if (granted) {
      const payload = await CrossPlatformPushAdapter.getRegistrationPayload();
      if (payload?.token) {
        const platform = CrossPlatformPushAdapter.isNativeAndroid() ? 'android' : 'web';
        return await this.registerPushToken(this.resolveUserId(userId), payload.token, platform, {
          webPushSubscription: payload.webPushSubscription,
          timeZone: payload.timeZone,
          userAgent: payload.userAgent,
        });
      }
    }
    return false;
  }

  /**
   * Trigger simulated notification event (e.g. for testing / demo)
   */
  public async triggerTestEvent(payload: {
    recipientId?: string;
    type: string;
    title: string;
    body: string;
    roomId?: string;
    roomTitle?: string;
    topicId?: string;
    topicName?: string;
    actor?: {
      userId: string;
      displayName: string;
      avatarUrl?: string;
    };
  }): Promise<AppNotification | null> {
    try {
      const normalizedPayload = {
        ...payload,
        recipientId: this.resolveUserId(payload.recipientId),
      };
      const res = await fetch(resolveApiUrl('/api/notifications/trigger-event'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalizedPayload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.notification) {
          this.notifyListeners(data.notification);
          if (typeof data.unreadCount === 'number') {
            this.cachedUnreadCount = data.unreadCount;
          } else {
            this.cachedUnreadCount += 1;
          }
          this.notifyUnreadCountListeners(this.cachedUnreadCount);
          return data.notification;
        }
      }
    } catch (err) {
      logger.error('NotificationService', 'Error triggering test notification', err);
    }
    return null;
  }

  /**
   * Run a specific automated test scenario (1 to 12)
   */
  public async runTestScenario(scenarioId: number, userId?: string): Promise<any> {
    const targetUser = this.resolveUserId(userId);
    try {
      const res = await fetch(resolveApiUrl('/api/notifications/run-test-scenario'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId, userId: targetUser }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === 'number') {
          this.cachedUnreadCount = data.unreadCount;
          this.notifyUnreadCountListeners(this.cachedUnreadCount);
        } else {
          await this.fetchUnreadCount(targetUser);
        }
        return data;
      }
    } catch (err) {
      logger.error('NotificationService', `Error running test scenario ${scenarioId}`, err);
    }
    return null;
  }

  /**
   * Run all 12 test scenarios
   */
  public async runAllTestScenarios(userId?: string): Promise<any> {
    const targetUser = this.resolveUserId(userId);
    try {
      const res = await fetch(resolveApiUrl(`/api/notifications/test-scenarios/run-all?userId=${encodeURIComponent(targetUser)}`));
      if (res.ok) {
        const data = await res.json();
        await this.fetchUnreadCount(targetUser);
        return data;
      }
    } catch (err) {
      logger.error('NotificationService', 'Error running all test scenarios', err);
    }
    return null;
  }

  /**
   * Fetch push delivery audit logs
   */
  public async getAuditLog(userId?: string): Promise<any[]> {
    const targetUser = this.resolveUserId(userId);
    try {
      const res = await fetch(resolveApiUrl(`/api/notifications/audit-log?userId=${encodeURIComponent(targetUser)}`));
      if (res.ok) {
        const data = await res.json();
        return data.logs || [];
      }
    } catch (err) {
      logger.warn('NotificationService', 'Failed to fetch audit logs', err);
    }
    return [];
  }

  /**
   * Synchronize room follow state with notification engine
   */
  public async syncRoomFollow(roomId: string, isFollowed: boolean, userId?: string): Promise<void> {
    const targetUser = this.resolveUserId(userId);
    const endpoint = isFollowed ? `/api/rooms/${roomId}/follow` : `/api/rooms/${roomId}/unfollow`;
    try {
      await fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser }),
      });
    } catch (e) {
      logger.debug('NotificationService', 'Failed to sync room follow with notification backend', e);
    }
  }

  /**
   * Synchronize topic follow state with notification engine
   */
  public async syncTopicFollow(topicId: string, isFollowed: boolean, userId?: string): Promise<void> {
    const targetUser = userId || this.getActiveUserId();
    const endpoint = isFollowed ? `/api/topics/${topicId}/follow` : `/api/topics/${topicId}/unfollow`;
    try {
      await fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser }),
      });
    } catch (e) {
      logger.debug('NotificationService', 'Failed to sync topic follow with notification backend', e);
    }
  }

  /**
   * Synchronize book follow state with modular notification engine
   */
  public async syncBookFollow(bookId: string, isFollowed: boolean, userId?: string): Promise<void> {
    const targetUser = this.resolveUserId(userId);
    const endpoint = isFollowed ? `/api/books/${bookId}/follow` : `/api/books/${bookId}/unfollow`;
    try {
      await fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: targetUser }),
      });
    } catch (e) {
      logger.debug('NotificationService', 'Failed to sync book follow with notification backend', e);
    }
  }

  public async getDeliveryMetrics(): Promise<NotificationDeliveryMetrics | null> {
    try {
      const res = await fetch(resolveApiUrl('/api/notifications/delivery-metrics'));
      if (res.ok) {
        const data = await res.json();
        return data.metrics || null;
      }
    } catch {}
    return null;
  }

  public async getDeliveryLogs(params?: {
    platform?: string;
    status?: string;
    limit?: number;
  }): Promise<NotificationDeliveryRecord[]> {
    try {
      const query = new URLSearchParams();
      if (params?.platform) query.set('platform', params.platform);
      if (params?.status) query.set('status', params.status);
      if (params?.limit) query.set('limit', String(params.limit));
      const res = await fetch(resolveApiUrl(`/api/notifications/delivery-logs?${query.toString()}`));
      if (res.ok) {
        const data = await res.json();
        return data.logs || [];
      }
    } catch {}
    return [];
  }

  public async getScheduledJobs(): Promise<ScheduledNotificationJob[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/notifications/scheduled-jobs'));
      if (res.ok) {
        const data = await res.json();
        return data.jobs || [];
      }
    } catch {}
    return [];
  }

  /**
   * Trigger room starting soon alert
   */
  public async notifyRoomStartingSoon(roomId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl(`/api/rooms/${roomId}/starting-soon`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      return res.ok;
    } catch (err) {
      logger.error('NotificationService', 'Failed to notify room starting soon', err);
      return false;
    }
  }

  /**
   * Invite user to room
   */
  public async inviteUserToRoom(roomId: string, targetUserId: string, hostId?: string): Promise<boolean> {
    const host = hostId || this.getActiveUserId();
    try {
      const res = await fetch(resolveApiUrl(`/api/rooms/${roomId}/invite`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: host, targetUserId }),
      });
      return res.ok;
    } catch (err) {
      logger.error('NotificationService', 'Failed to send room invite', err);
      return false;
    }
  }

  /**
   * Subscribe to real-time notification events
   */
  public onNotification(listener: NotificationListener): () => void {
    this.notificationListeners.add(listener);
    return () => this.notificationListeners.delete(listener);
  }

  /**
   * Subscribe to unread count changes
   */
  public onUnreadCount(listener: UnreadCountListener): () => void {
    this.unreadCountListeners.add(listener);
    // Emit immediate current value
    listener(this.cachedUnreadCount);
    return () => this.unreadCountListeners.delete(listener);
  }

  private notifyListeners(notification: AppNotification) {
    this.notificationListeners.forEach((listener) => {
      try {
        listener(notification);
      } catch (e) {
        logger.error('NotificationService', 'Error in notification listener', e);
      }
    });
  }

  private notifyUnreadCountListeners(count: number) {
    this.unreadCountListeners.forEach((listener) => {
      try {
        listener(count);
      } catch (e) {
        logger.error('NotificationService', 'Error in unread count listener', e);
      }
    });
  }
}

export const NotificationClient = NotificationService.getInstance();
