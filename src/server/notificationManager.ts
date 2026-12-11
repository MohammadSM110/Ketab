/**
 * KetabGap - Authoritative Server Notification Manager
 * Manages notification events, multi-channel dispatch, preferences, deduplication, and device tokens.
 */

import {
  AppNotification,
  NotificationType,
  NotificationCategory,
  NotificationEntityType,
  UserNotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DevicePushToken,
  WebPushSubscriptionJSON,
  NotificationDeliveryRecord,
  NotificationDeliveryMetrics,
  NotificationDeliveryStatus,
} from '../types/notification';
import fs from 'fs';
import path from 'path';
import { PushDeliveryEngine } from './pushDeliveryEngine';

const HOST_ALERTS_CACHE_FILE = path.resolve('.ketabgap-host-alerts.json');

interface DispatchOptions {
  recipientId: string;
  entityType?: NotificationEntityType;
  type: NotificationType;
  title: string;
  body: string;
  actionUrl?: string;
  targetRoute?: string;
  roomId?: string;
  roomTitle?: string;
  topicId?: string;
  topicName?: string;
  bookId?: string;
  bookTitle?: string;
  jobId?: string;
  scheduledStartTime?: string;
  timeZone?: string;
  dedupKey?: string;
  permanentDedup?: boolean;
  actor?: {
    userId?: string;
    id?: string;
    displayName: string;
    avatarUrl?: string;
    photoURL?: string;
  };
}

interface AnnouncementSeedItem {
  id: string;
  title: string;
  message: string;
  targetRoute?: string;
  createdAt: string;
}

class AuthoritativeNotificationManager {
  // In-memory notification store keyed by userId -> AppNotification[]
  private notifications: Map<string, AppNotification[]> = new Map();

  // Active platform announcements to record in user notifications
  private platformAnnouncements: Map<string, AnnouncementSeedItem> = new Map();

  // Track which announcements have already been synced for a given userId
  private syncedUserAnnouncements: Map<string, Set<string>> = new Map();

  // User notification preferences keyed by userId
  private preferences: Map<string, UserNotificationPreferences> = new Map();

  // Registered device tokens keyed by userId -> DevicePushToken[]
  private deviceTokens: Map<string, DevicePushToken[]> = new Map();

  // Deduplication cache: key -> timestamp (ms)
  private dedupCache: Map<string, number> = new Map();
  // Permanent idempotency cache for scheduled jobs (survives >60s)
  private permanentDedupKeys: Set<string> = new Set();
  private readonly DEDUP_WINDOW_MS = 60 * 1000; // 60 seconds deduplication window

  constructor() {
    this.seedInitialNotifications();
    this.loadHostAlertsFromDisk();
  }

  /**
   * Register a platform announcement so it is recorded in Notifications for all users
   */
  public registerPlatformAnnouncement(ann: {
    id: string;
    title: string;
    message: string;
    targetRoute?: string;
    createdAt?: string;
  }): void {
    const item: AnnouncementSeedItem = {
      id: ann.id,
      title: ann.title,
      message: ann.message,
      targetRoute: ann.targetRoute || '/monetization',
      createdAt: ann.createdAt || new Date().toISOString(),
    };
    this.platformAnnouncements.set(item.id, item);

    // Sync immediately for all existing users in the notification store
    for (const userId of this.notifications.keys()) {
      this.ensureUserAnnouncements(userId);
    }
  }

  /**
   * Remove or deactivate a platform announcement from user notifications
   */
  public removePlatformAnnouncement(announcementId: string): void {
    this.platformAnnouncements.delete(announcementId);
    const notifId = `notif_${announcementId}`;
    for (const [userId, userList] of this.notifications.entries()) {
      const filtered = userList.filter((n) => n.id !== notifId);
      if (filtered.length !== userList.length) {
        this.notifications.set(userId, filtered);
      }
      const synced = this.syncedUserAnnouncements.get(userId);
      if (synced) {
        synced.delete(announcementId);
      }
    }
  }

  /**
   * Ensure all registered platform announcements are recorded in the user's notifications
   */
  private ensureUserAnnouncements(userId: string): void {
    if (!userId) return;
    let syncedSet = this.syncedUserAnnouncements.get(userId);
    if (!syncedSet) {
      syncedSet = new Set();
      this.syncedUserAnnouncements.set(userId, syncedSet);
    }

    const userList = this.notifications.get(userId) || [];

    for (const ann of this.platformAnnouncements.values()) {
      if (syncedSet.has(ann.id)) continue;
      syncedSet.add(ann.id);

      const notifId = `notif_${ann.id}`;
      if (!userList.some((n) => n.id === notifId)) {
        const annNotif: AppNotification = {
          id: notifId,
          recipientId: userId,
          type: 'system',
          category: 'system',
          title: ann.title,
          body: ann.message,
          isRead: false,
          createdAt: ann.createdAt,
          actionUrl: ann.targetRoute || '/monetization',
        };
        userList.unshift(annNotif);
      }
    }

    this.notifications.set(userId, userList);
  }

  /**
   * Initialize default subscriptions without injecting fake unread notifications
   */
  private seedInitialNotifications() {
    // Seed default topic subscriptions for demo personas without fake unread notifications
    this.followTopic('philosophy', 'user_sara_ahmadi');
    this.followTopic('topic_philosophy', 'user_sara_ahmadi');
    this.followTopic('literature', 'user_sara_ahmadi');
    this.followTopic('literature', 'user_ali_rezaei');
  }

  public clearSeedNotifications(): void {
    this.platformAnnouncements.delete('ann_seed_1');
    for (const [userId, list] of this.notifications.entries()) {
      const cleaned = list.filter((n) => !n.id.startsWith('notif_seed_') && n.id !== 'notif_ann_seed_1');
      this.notifications.set(userId, cleaned);
    }
  }

  /**
   * Helper to derive category from type
   */
  private deriveCategory(type: NotificationType): NotificationCategory {
    switch (type) {
      case 'creator_room_start':
      case 'host_gathering_live':
      case 'room_scheduled_start':
      case 'room_starting_soon':
      case 'room_live':
      case 'joined_room_live':
      case 'room_updated':
      case 'room_cancelled':
      case 'room_invite':
        return 'room';
      case 'speaker_approved':
      case 'speaker_rejected':
      case 'speaker_demoted':
      case 'room_status_changed':
        return 'stage';
      case 'topic_new_room':
      case 'topic_upcoming_room':
      case 'book_new_room':
      case 'book_room_starting':
        return 'topic';
      default:
        return 'system';
    }
  }

  /**
   * Check if a recipient wants to receive this notification based on preferences
   */
  public shouldDeliver(recipientId: string, type: NotificationType): boolean {
    const prefs = this.getUserPreferences(recipientId);

    switch (type) {
      case 'creator_room_start':
        // Creators always receive start-time reminders unless they disabled both in-app and push
        return prefs.inAppAlerts !== false || prefs.pushEnabled !== false;
      case 'host_gathering_live':
        return prefs.notifyRoomStart !== false && prefs.notifyHostStart !== false;
      case 'room_scheduled_start':
      case 'room_starting_soon':
      case 'room_live':
      case 'joined_room_live':
        return prefs.notifyRoomStart;
      case 'room_updated':
      case 'room_cancelled':
        return prefs.notifyRoomUpdates;
      case 'speaker_approved':
      case 'speaker_rejected':
      case 'speaker_demoted':
        return prefs.notifySpeakingRequests;
      case 'topic_new_room':
      case 'topic_upcoming_room':
        return prefs.notifyFollowedTopics;
      case 'book_new_room':
      case 'book_room_starting':
        return prefs.notifyBookUpdates !== false;
      case 'room_invite':
        return prefs.notifyRoomInvites;
      default:
        return true;
    }
  }

  /**
   * Alias for dispatch supporting targetRoute
   */
  public createAndDispatch(options: DispatchOptions): AppNotification | null {
    return this.dispatch({
      ...options,
      actionUrl: options.actionUrl || options.targetRoute,
    });
  }

  /**
   * Dispatch a notification to a specific recipient with idempotency deduplication
   */
  public dispatch(options: DispatchOptions): AppNotification | null {
    const { recipientId, type, roomId, topicId, bookId } = options;

    // Check user notification preferences
    if (!this.shouldDeliver(recipientId, type)) {
      this.recordDelivery({
        userId: recipientId,
        token: '-',
        platform: 'in_app',
        channel: 'in_app',
        notificationId: `skipped_${Date.now()}`,
        jobId: options.jobId,
        entityType: options.entityType,
        type,
        title: options.title,
        status: 'filtered_by_preference',
        errorCode: 'PREFERENCE_DISABLED',
        errorMessage: 'کاربر دریافت این دسته از اعلان‌ها را غیرفعال کرده است.',
      });
      return null;
    }

    // Deduplication key: explicit versioned key or recipient + type + targetId
    const dedupTarget = roomId || topicId || bookId || options.title;
    const dedupKey = options.dedupKey || `${recipientId}_${type}_${dedupTarget}`;

    if (options.permanentDedup && this.permanentDedupKeys.has(dedupKey)) {
      return null;
    }

    const now = Date.now();
    const lastSent = this.dedupCache.get(dedupKey);

    if (lastSent && now - lastSent < this.DEDUP_WINDOW_MS) {
      // Ignored duplicate event within throttle window
      return null;
    }
    this.dedupCache.set(dedupKey, now);
    if (options.permanentDedup) {
      this.permanentDedupKeys.add(dedupKey);
    }

    const category = this.deriveCategory(type);
    const newNotif: AppNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      recipientId,
      entityType: options.entityType,
      type,
      category,
      title: options.title,
      body: options.body,
      isRead: false,
      createdAt: new Date().toISOString(),
      actionUrl: options.actionUrl || options.targetRoute,
      roomId: options.roomId,
      roomTitle: options.roomTitle,
      topicId: options.topicId,
      topicName: options.topicName,
      bookId: options.bookId,
      bookTitle: options.bookTitle,
      jobId: options.jobId,
      scheduledStartTime: options.scheduledStartTime,
      timeZone: options.timeZone,
      actor: options.actor,
    };

    this.ensureUserAnnouncements(recipientId);
    const userList = this.notifications.get(recipientId) || [];
    userList.unshift(newNotif);
    // Keep max 200 notifications per user
    if (userList.length > 200) {
      userList.pop();
    }
    this.notifications.set(recipientId, userList);

    this.recordDelivery({
      userId: recipientId,
      token: 'in_app_inbox',
      platform: 'in_app',
      channel: 'in_app',
      notificationId: newNotif.id,
      jobId: newNotif.jobId,
      entityType: newNotif.entityType,
      type: newNotif.type,
      title: newNotif.title,
      status: 'delivered',
    });

    // Deliver push to user's registered devices (Android FCM HTTP v1 & Web Push VAPID)
    void this.deliverPushToDevices(recipientId, newNotif);

    return newNotif;
  }

  /**
   * Broadcast a notification to multiple recipients (e.g. room followers)
   */
  public broadcast(recipientIds: string[], options: Omit<DispatchOptions, 'recipientId'>): AppNotification[] {
    const results: AppNotification[] = [];
    recipientIds.forEach((recipientId) => {
      const delivered = this.dispatch({ ...options, recipientId });
      if (delivered) {
        results.push(delivered);
      }
    });
    return results;
  }

  /**
   * Get user notifications with filtering and pagination
   */
  public getNotifications(params: {
    userId: string;
    category?: NotificationCategory;
    unreadOnly?: boolean;
    limit?: number;
    offset?: number;
  }): { items: AppNotification[]; total: number; unreadCount: number; hasMore: boolean } {
    this.ensureUserAnnouncements(params.userId);
    const all = this.notifications.get(params.userId) || [];

    let filtered = all;
    if (params.category && params.category !== 'all') {
      const normCat = params.category === 'rooms' ? 'room' : params.category === 'topics' ? 'topic' : params.category;
      filtered = filtered.filter((n) => {
        const itemCat = n.category === 'rooms' ? 'room' : n.category === 'topics' ? 'topic' : n.category;
        return itemCat === normCat;
      });
    }

    if (params.unreadOnly) {
      filtered = filtered.filter((n) => !n.isRead);
    }

    const unreadCount = all.filter((n) => !n.isRead).length;
    const offset = params.offset || 0;
    const limit = params.limit || 50;
    const paginated = filtered.slice(offset, offset + limit);

    return {
      items: paginated,
      total: filtered.length,
      unreadCount,
      hasMore: offset + limit < filtered.length,
    };
  }

  /**
   * Get unread notification count
   */
  public getUnreadCount(userId: string): number {
    this.ensureUserAnnouncements(userId);
    const list = this.notifications.get(userId) || [];
    return list.filter((n) => !n.isRead).length;
  }

  /**
   * Mark a single notification as read
   */
  public markAsRead(notificationId: string, userId: string): boolean {
    this.ensureUserAnnouncements(userId);
    const list = this.notifications.get(userId);
    if (!list) return false;

    const notif = list.find((n) => n.id === notificationId);
    if (notif) {
      notif.isRead = true;
      return true;
    }
    return false;
  }

  /**
   * Mark all notifications as read for a user
   */
  public markAllAsRead(userId: string): number {
    this.ensureUserAnnouncements(userId);
    const list = this.notifications.get(userId);
    if (!list) return 0;

    let updated = 0;
    list.forEach((n) => {
      if (!n.isRead) {
        n.isRead = true;
        updated++;
      }
    });
    return updated;
  }

  /**
   * Delete a notification
   */
  public deleteNotification(notificationId: string, userId: string): boolean {
    this.ensureUserAnnouncements(userId);
    const list = this.notifications.get(userId);
    if (!list) return false;

    const initialLen = list.length;
    const remaining = list.filter((n) => n.id !== notificationId);
    this.notifications.set(userId, remaining);
    return remaining.length < initialLen;
  }

  /**
   * Get user preferences
   */
  public getUserPreferences(userId: string): UserNotificationPreferences {
    const existing = this.preferences.get(userId);
    if (existing) {
      return existing;
    }
    const fresh: UserNotificationPreferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      userId,
    };
    this.preferences.set(userId, fresh);
    return fresh;
  }

  /**
   * Update user preferences
   */
  public updateUserPreferences(
    userId: string,
    updates: Partial<UserNotificationPreferences>
  ): UserNotificationPreferences {
    const current = this.getUserPreferences(userId);
    const updated: UserNotificationPreferences = {
      ...current,
      ...updates,
      userId,
      updatedAt: new Date().toISOString(),
    };
    this.preferences.set(userId, updated);
    return updated;
  }

  // Subscription maps for targeting (strictly separated by entity type)
  private roomFollowers: Map<string, Set<string>> = new Map();
  private topicFollowers: Map<string, Set<string>> = new Map();
  private bookFollowers: Map<string, Set<string>> = new Map();
  private roomMembers: Map<string, Set<string>> = new Map();
  // Private host start alerts: targetUserId -> Set<subscriberId> (never exposed as counts or lists)
  private hostAlertSubscribers: Map<string, Set<string>> = new Map();

  // Granular delivery ledger for Web Push, Android FCM HTTP v1, and in-app events
  private deliveryLedger: NotificationDeliveryRecord[] = [];

  private recordDelivery(entry: Omit<NotificationDeliveryRecord, 'deliveryId' | 'timestamp'>): NotificationDeliveryRecord {
    const record: NotificationDeliveryRecord = {
      deliveryId: `dlv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.deliveryLedger.unshift(record);
    if (this.deliveryLedger.length > 1000) {
      this.deliveryLedger.length = 1000;
    }
    return record;
  }

  /**
   * Seed/restore permanent dedup keys from persisted scheduler state
   */
  public restorePermanentDedupKeys(keys: string[]): void {
    keys.forEach((k) => this.permanentDedupKeys.add(k));
  }

  public getPermanentDedupKeys(): string[] {
    return Array.from(this.permanentDedupKeys);
  }

  /**
   * Room Follow Subscription
   */
  public followRoom(roomId: string, userId: string): void {
    let set = this.roomFollowers.get(roomId);
    if (!set) {
      set = new Set();
      this.roomFollowers.set(roomId, set);
    }
    set.add(userId);
  }

  public unfollowRoom(roomId: string, userId: string): void {
    const set = this.roomFollowers.get(roomId);
    if (set) {
      set.delete(userId);
    }
  }

  public getRoomFollowers(roomId: string): string[] {
    const set = this.roomFollowers.get(roomId);
    return set ? Array.from(set) : [];
  }

  /**
   * Topic Follow Subscription
   */
  public followTopic(topicId: string, userId: string): void {
    let set = this.topicFollowers.get(topicId);
    if (!set) {
      set = new Set();
      this.topicFollowers.set(topicId, set);
    }
    set.add(userId);
  }

  public unfollowTopic(topicId: string, userId: string): void {
    const set = this.topicFollowers.get(topicId);
    if (set) {
      set.delete(userId);
    }
  }

  public getTopicFollowers(topicId: string): string[] {
    const set = this.topicFollowers.get(topicId);
    return set ? Array.from(set) : [];
  }

  /**
   * Book Follow Subscription (Modular Extensible Store)
   */
  public followBook(bookId: string, userId: string): void {
    let set = this.bookFollowers.get(bookId);
    if (!set) {
      set = new Set();
      this.bookFollowers.set(bookId, set);
    }
    set.add(userId);
  }

  public unfollowBook(bookId: string, userId: string): void {
    const set = this.bookFollowers.get(bookId);
    if (set) {
      set.delete(userId);
    }
  }

  public getBookFollowers(bookId: string): string[] {
    const set = this.bookFollowers.get(bookId);
    return set ? Array.from(set) : [];
  }

  /**
   * Room Member Join/Leave
   */
  public joinRoom(roomId: string, userId: string): void {
    let set = this.roomMembers.get(roomId);
    if (!set) {
      set = new Set();
      this.roomMembers.set(roomId, set);
    }
    set.add(userId);
  }

  public leaveRoom(roomId: string, userId: string): void {
    const set = this.roomMembers.get(roomId);
    if (set) {
      set.delete(userId);
    }
  }

  public getRoomMembers(roomId: string): string[] {
    const set = this.roomMembers.get(roomId);
    return set ? Array.from(set) : [];
  }

  /**
   * Private Host Start Alert Subscriptions ("Notify Me")
   * Strictly one-way and anonymous: host is never notified and lists/counts are never exposed.
   */
  private loadHostAlertsFromDisk(): void {
    try {
      if (!fs.existsSync(HOST_ALERTS_CACHE_FILE)) return;
      const raw = JSON.parse(fs.readFileSync(HOST_ALERTS_CACHE_FILE, 'utf-8'));
      if (raw && typeof raw === 'object') {
        for (const [targetUserId, subscriberIds] of Object.entries(raw)) {
          if (Array.isArray(subscriberIds)) {
            this.hostAlertSubscribers.set(
              targetUserId,
              new Set(subscriberIds.filter((id): id is string => typeof id === 'string' && id !== targetUserId))
            );
          }
        }
      }
    } catch {
      // Ignore file read errors
    }
  }

  private saveHostAlertsToDisk(): void {
    try {
      const serializable: Record<string, string[]> = {};
      for (const [targetUserId, set] of this.hostAlertSubscribers.entries()) {
        if (set.size > 0) {
          serializable[targetUserId] = Array.from(set);
        }
      }
      fs.writeFileSync(HOST_ALERTS_CACHE_FILE, JSON.stringify(serializable, null, 2), 'utf-8');
    } catch {
      // Ignore on read-only FS
    }
  }

  public subscribeToHostAlerts(subscriberId: string, targetUserId: string): boolean {
    if (!subscriberId || !targetUserId || subscriberId === targetUserId || subscriberId === 'guest') {
      return false;
    }
    let set = this.hostAlertSubscribers.get(targetUserId);
    if (!set) {
      set = new Set();
      this.hostAlertSubscribers.set(targetUserId, set);
    }
    set.add(subscriberId);
    this.saveHostAlertsToDisk();
    return true;
  }

  public unsubscribeFromHostAlerts(subscriberId: string, targetUserId: string): boolean {
    if (!subscriberId || !targetUserId) return false;
    const set = this.hostAlertSubscribers.get(targetUserId);
    if (set) {
      set.delete(subscriberId);
      this.saveHostAlertsToDisk();
    }
    return true;
  }

  public isSubscribedToHostAlerts(subscriberId: string, targetUserId: string): boolean {
    if (!subscriberId || !targetUserId || subscriberId === targetUserId) return false;
    return Boolean(this.hostAlertSubscribers.get(targetUserId)?.has(subscriberId));
  }

  public getHostAlertSubscribers(targetUserId: string): string[] {
    const set = this.hostAlertSubscribers.get(targetUserId);
    return set ? Array.from(set).filter((uid) => uid !== targetUserId) : [];
  }

  /**
   * Get user device tokens
   */
  public getUserDeviceTokens(userId: string): DevicePushToken[] {
    return this.deviceTokens.get(userId) || [];
  }

  /**
   * Mark token as invalid (expired / revoked by FCM or Web Push 410 Gone)
   */
  public invalidateToken(userId: string, token: string, errorMessage?: string): boolean {
    const tokens = this.deviceTokens.get(userId);
    if (!tokens) return false;
    const item = tokens.find((t) => t.token === token);
    if (item) {
      item.isActive = false;
      item.updatedAt = new Date().toISOString();
      if (errorMessage) {
        item.lastError = errorMessage;
      }
      return true;
    }
    return false;
  }

  /**
   * Remove a device token completely
   */
  public removeDeviceToken(userId: string, token: string): boolean {
    const tokens = this.deviceTokens.get(userId);
    if (!tokens) return false;
    const initialLen = tokens.length;
    const filtered = tokens.filter((t) => t.token !== token);
    this.deviceTokens.set(userId, filtered);
    return filtered.length < initialLen;
  }

  /**
   * Deliver push notification to user's registered Web Push (VAPID) and Android (FCM HTTP v1) devices
   */
  private async deliverPushToDevices(recipientId: string, notif: AppNotification): Promise<void> {
    const prefs = this.getUserPreferences(recipientId);
    const tokens = this.getUserDeviceTokens(recipientId);
    if (tokens.length === 0) return;

    if (!prefs.pushEnabled) {
      tokens.forEach((t) => {
        this.recordDelivery({
          userId: recipientId,
          token: t.token,
          platform: t.platform,
          channel: t.platform === 'android' ? 'fcm_v1' : 'web_push',
          notificationId: notif.id,
          jobId: notif.jobId,
          entityType: notif.entityType,
          type: notif.type,
          title: notif.title,
          status: 'filtered_by_preference',
          errorCode: 'PUSH_DISABLED_BY_USER',
          errorMessage: 'کاربر دریافت Push روی دستگاه را غیرفعال کرده است.',
        });
      });
      return;
    }

    await Promise.all(
      tokens.map(async (t) => {
        const result = await PushDeliveryEngine.deliverToDevice(t, notif);
        if (result.shouldDeactivate) {
          this.invalidateToken(recipientId, t.token, result.errorMessage);
        } else if (result.status === 'failed' && result.errorMessage) {
          t.lastError = result.errorMessage;
        }
        this.recordDelivery({
          userId: recipientId,
          token: t.token,
          platform: t.platform,
          channel: result.channel,
          notificationId: notif.id,
          jobId: notif.jobId,
          entityType: notif.entityType,
          type: notif.type,
          title: notif.title,
          status: result.status,
          errorCode: result.errorCode,
          errorMessage: result.errorMessage,
        });
      })
    );
  }

  /**
   * Get push delivery audit logs (filtered optionally by userId, platform, status)
   */
  public getPushAuditLog(userId?: string): NotificationDeliveryRecord[] {
    if (userId) {
      return this.deliveryLedger.filter((log) => log.userId === userId);
    }
    return this.deliveryLedger;
  }

  public getDeliveryLogs(filters?: {
    userId?: string;
    platform?: string;
    status?: NotificationDeliveryStatus | 'all';
    channel?: string;
    limit?: number;
  }): NotificationDeliveryRecord[] {
    let logs = this.deliveryLedger;
    if (filters?.userId) {
      logs = logs.filter((l) => l.userId === filters.userId);
    }
    if (filters?.platform && filters.platform !== 'all') {
      logs = logs.filter((l) => l.platform === filters.platform);
    }
    if (filters?.status && filters.status !== 'all') {
      logs = logs.filter((l) => l.status === filters.status);
    }
    if (filters?.channel && filters.channel !== 'all') {
      logs = logs.filter((l) => l.channel === filters.channel);
    }
    const limit = filters?.limit || 100;
    return logs.slice(0, limit);
  }

  public getDeliveryMetrics(schedulerStats: {
    pendingJobs: number;
    dispatchedJobs: number;
    cancelledJobs: number;
    isRunning: boolean;
    lastTickAt?: string;
  }): NotificationDeliveryMetrics {
    const pushLogs = this.deliveryLedger.filter((l) => l.channel !== 'in_app');
    const filteredCount = this.deliveryLedger.filter(
      (l) => l.status === 'filtered_by_preference'
    ).length;
    const metrics: NotificationDeliveryMetrics = {
      totalAttempted: pushLogs.length,
      delivered: 0,
      failed: 0,
      invalidToken: 0,
      filteredByPreference: filteredCount,
      providerUnconfigured: 0,
      byPlatform: {
        web: { delivered: 0, failed: 0, invalidToken: 0, providerUnconfigured: 0 },
        android: { delivered: 0, failed: 0, invalidToken: 0, providerUnconfigured: 0 },
      },
      scheduler: schedulerStats,
      providers: PushDeliveryEngine.getProviderStatus(),
    };

    for (const log of pushLogs) {
      if (log.status === 'delivered') metrics.delivered++;
      else if (log.status === 'failed') metrics.failed++;
      else if (log.status === 'invalid_token') metrics.invalidToken++;
      else if (log.status === 'provider_unconfigured') metrics.providerUnconfigured++;

      if (log.platform === 'web' || log.platform === 'android') {
        const bucket = metrics.byPlatform[log.platform];
        if (log.status === 'delivered') bucket.delivered++;
        else if (log.status === 'failed') bucket.failed++;
        else if (log.status === 'invalid_token') bucket.invalidToken++;
        else if (log.status === 'provider_unconfigured') bucket.providerUnconfigured++;
      }
    }

    return metrics;
  }

  /**
   * Register device push token (FCM token or Web Push VAPID subscription)
   */
  public registerDeviceToken(params: {
    userId: string;
    token: string;
    platform: 'android' | 'web' | 'ios';
    webPushSubscription?: WebPushSubscriptionJSON;
    timeZone?: string;
    userAgent?: string;
  }): DevicePushToken {
    const userTokens = this.deviceTokens.get(params.userId) || [];
    const existing = userTokens.find((t) => t.token === params.token);
    if (existing) {
      existing.updatedAt = new Date().toISOString();
      existing.isActive = true;
      existing.lastError = undefined;
      if (params.webPushSubscription) {
        existing.webPushSubscription = params.webPushSubscription;
      }
      if (params.timeZone) {
        existing.timeZone = params.timeZone;
      }
      if (params.userAgent) {
        existing.userAgent = params.userAgent;
      }
      return existing;
    }

    const newToken: DevicePushToken = {
      id: `token_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId: params.userId,
      token: params.token,
      platform: params.platform,
      webPushSubscription: params.webPushSubscription,
      timeZone: params.timeZone,
      userAgent: params.userAgent,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isActive: true,
    };

    userTokens.push(newToken);
    this.deviceTokens.set(params.userId, userTokens);
    return newToken;
  }
}

export const NotificationManager = new AuthoritativeNotificationManager();

