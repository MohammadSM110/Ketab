import { EntityId } from './common';

export type NotificationEntityType = 'creator' | 'host_alert' | 'room' | 'topic' | 'book' | 'system';

export type NotificationType =
  // Creator & Room Notifications
  | 'creator_room_start'
  | 'host_gathering_live'
  | 'room_scheduled_start'
  | 'room_starting_soon'
  | 'room_live'
  | 'joined_room_live'
  | 'room_updated'
  | 'room_cancelled'
  | 'room_invite'
  // Topic Notifications
  | 'topic_new_room'
  | 'topic_upcoming_room'
  // Book Notifications (Extensible Module)
  | 'book_new_room'
  | 'book_room_starting'
  // Room Activity / Stage Notifications
  | 'speaker_approved'
  | 'speaker_rejected'
  | 'speaker_demoted'
  | 'room_status_changed'
  // System Notifications
  | 'system';

export type NotificationCategory = 'all' | 'room' | 'rooms' | 'topic' | 'topics' | 'stage' | 'system';

export type NotificationTargetType = 'room' | 'book' | 'topic' | 'user';

export interface WebPushSubscriptionJSON {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

/**
 * In-App User Notification
 * Path: /users/{userId}/notifications/{notificationId}
 */
export interface AppNotification {
  id: EntityId;
  recipientId: EntityId;
  entityType?: NotificationEntityType;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  actionUrl?: string;
  roomId?: string;
  roomTitle?: string;
  topicId?: string;
  topicName?: string;
  bookId?: string;
  bookTitle?: string;
  jobId?: string;
  scheduledStartTime?: string;
  timeZone?: string;
  actor?: {
    userId?: string;
    id?: string;
    displayName: string;
    avatarUrl?: string;
    photoURL?: string;
  };
}

/**
 * User Notification Preferences
 * Path: /users/{userId}/settings/notifications
 */
export interface UserNotificationPreferences {
  userId: string;
  roomStartAlerts?: boolean;
  topicRoomAlerts?: boolean;
  roomUpdateAlerts?: boolean;
  speakingStageAlerts?: boolean;
  notifyRoomStart: boolean;
  notifyHostStart?: boolean;
  notifyFollowedTopics: boolean;
  notifyRoomUpdates: boolean;
  notifyBookUpdates?: boolean;
  notifySpeakingRequests: boolean;
  notifyRoomInvites: boolean;
  pushEnabled: boolean;
  inAppAlerts: boolean;
  soundEnabled: boolean;
  updatedAt: string;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: UserNotificationPreferences = {
  userId: '',
  roomStartAlerts: true,
  topicRoomAlerts: true,
  roomUpdateAlerts: true,
  speakingStageAlerts: true,
  notifyRoomStart: true,
  notifyHostStart: true,
  notifyFollowedTopics: true,
  notifyRoomUpdates: true,
  notifyBookUpdates: true,
  notifySpeakingRequests: true,
  notifyRoomInvites: true,
  pushEnabled: true,
  inAppAlerts: true,
  soundEnabled: true,
  updatedAt: new Date().toISOString(),
};

/**
 * Device Push Token Record
 * Path: /users/{userId}/device_tokens/{tokenId}
 */
export interface DevicePushToken {
  id: string;
  userId: string;
  token: string;
  platform: 'android' | 'web' | 'ios';
  webPushSubscription?: WebPushSubscriptionJSON;
  timeZone?: string;
  deviceModel?: string;
  userAgent?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export type ScheduledJobStatus =
  | 'pending'
  | 'processing'
  | 'dispatched'
  | 'cancelled'
  | 'skipped_already_live';

export interface ScheduledNotificationJob {
  jobId: string;
  roomId: string;
  roomTitle: string;
  bookId?: string;
  bookTitle?: string;
  topicIds: string[];
  categoryName?: string;
  creatorId: string;
  creatorName?: string;
  scheduledStartTime: string; // Canonical UTC ISO-8601
  creatorTimeZone?: string;
  scheduleVersion: number;
  status: ScheduledJobStatus;
  dispatchedCounts?: {
    creator: number;
    room: number;
    topic: number;
    book: number;
  };
  createdAt: string;
  updatedAt: string;
  processedAt?: string;
  lastError?: string;
}

export type NotificationDeliveryStatus =
  | 'delivered'
  | 'failed'
  | 'invalid_token'
  | 'filtered_by_preference'
  | 'provider_unconfigured';

export type NotificationDeliveryChannel = 'web_push' | 'fcm_v1' | 'in_app';

export interface NotificationDeliveryRecord {
  deliveryId: string;
  timestamp: string;
  userId: string;
  token: string;
  platform: 'android' | 'web' | 'ios' | string;
  channel: NotificationDeliveryChannel;
  notificationId: string;
  jobId?: string;
  entityType?: NotificationEntityType;
  type: NotificationType;
  title: string;
  status: NotificationDeliveryStatus;
  errorCode?: string;
  errorMessage?: string;
}

export interface NotificationDeliveryMetrics {
  totalAttempted: number;
  delivered: number;
  failed: number;
  invalidToken: number;
  filteredByPreference: number;
  providerUnconfigured: number;
  byPlatform: {
    web: { delivered: number; failed: number; invalidToken: number; providerUnconfigured: number };
    android: { delivered: number; failed: number; invalidToken: number; providerUnconfigured: number };
  };
  scheduler: {
    pendingJobs: number;
    dispatchedJobs: number;
    cancelledJobs: number;
    isRunning: boolean;
    lastTickAt?: string;
  };
  providers: {
    webPushVapidConfigured: boolean;
    fcmV1Configured: boolean;
  };
}

export interface NotificationListResponse {
  items: AppNotification[];
  total: number;
  unreadCount: number;
  hasMore: boolean;
}

