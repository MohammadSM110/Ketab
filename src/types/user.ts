import { AccountStatus, EntityId, UserPreferences, UserRole } from './common';
import { AudioCommentaryType } from './monetization';

/**
 * Extended roles for future user tiers
 */
export type ExtendedUserRole =
  | 'user'
  | 'publisher'
  | 'reader'
  | 'facilitator'
  | 'host'
  | 'voice_actor'
  | 'moderator'
  | 'admin';

/**
 * Public User Profile
 * Path: /users/{userId}
 */
export interface User {
  id: EntityId;
  displayName: string;
  username: string;
  bio?: string;
  photoURL: string | null;
  city?: string;
  readingInterests?: string[];
  status: AccountStatus;
  role?: ExtendedUserRole;
  preferences?: UserPreferences;
  hasCompletedOnboarding?: boolean;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Private User Account Information (PII)
 * Path: /users/{userId}/private/account
 */
export interface UserPrivateAccount {
  email: string | null;
  phoneNumber?: string | null;
  emailVerified: boolean;
  systemRole: UserRole | ExtendedUserRole;
  authProvider?: 'password' | 'google.com' | 'phone' | 'custom';
  fcmTokens?: string[];
  updatedAt: string;
}

/**
 * Future-Ready User Follow Relationship
 * Path: /user_follows/{followerId}_{targetUserId}
 * Note: Dormant in Phase 1-2 UI (no public follower counters).
 */
export interface UserFollow {
  id: string; // `${followerId}_${targetUserId}`
  followerId: EntityId;
  targetUserId: EntityId;
  createdAt: string;
}

/**
 * User Activity Records
 */
export type UserActivityType =
  | 'created_room'
  | 'joined_room'
  | 'followed_room'
  | 'followed_topic'
  | 'spoke_in_room';

export interface UserActivityItem {
  id: string;
  userId: EntityId;
  type: UserActivityType;
  targetId: string;
  targetTitle: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface UserActivitySummary {
  createdRoomsCount: number;
  joinedRoomsCount: number;
  followedRoomsCount: number;
  followedTopicsCount: number;
  speakingHours: number;
  speakingSessionsCount: number;
}

/**
 * PII-stripped compact public user result for Explore & People Discovery
 */
export interface PublicUserSummary {
  id: EntityId;
  displayName: string;
  username: string;
  bio?: string;
  photoURL: string | null;
  publishedRecordingsCount: number;
  completedGatheringsCount: number;
  totalHostingMinutes: number;
}

/**
 * Completed hosted gathering history item (excludes cancelled & incomplete)
 */
export interface PublicHostedGatheringItem {
  roomId: string;
  title: string;
  bookId?: string;
  bookTitle: string;
  bookAuthor?: string;
  bookCoverUrl?: string;
  categoryName?: string;
  date: string;
  durationMinutes: number;
}

/**
 * Approved & published voice recording item on public profile
 */
export interface PublicVoiceRecordingItem {
  id: string;
  title: string;
  description?: string;
  bookId: string;
  bookTitle: string;
  bookAuthor?: string;
  bookCoverUrl?: string;
  commentaryType: AudioCommentaryType;
  durationSeconds: number;
  audioUrl: string;
  publishedAt: string;
}

/**
 * Full PII-stripped public user profile
 */
export interface PublicUserProfile {
  id: EntityId;
  displayName: string;
  username: string;
  bio?: string;
  photoURL: string | null;
  createdAt?: string;
  stats: {
    publishedRecordingsCount: number;
    completedGatheringsCount: number;
    totalHostingMinutes: number;
  };
  publishedRecordings: PublicVoiceRecordingItem[];
  hostedGatherings: PublicHostedGatheringItem[];
  viewerNotifyMeEnabled?: boolean;
}

/**
 * Private per-visitor alert subscription for a specific host's live gatherings
 * Path: /users/{subscriberId}/host_alerts/{targetUserId}
 */
export interface HostAlertSubscription {
  id: string; // targetUserId
  subscriberId: EntityId;
  targetUserId: EntityId;
  createdAt: string;
}

