import { BookSnapshot } from './book';
import { EntityId, UserSnapshot } from './common';

export type RoomStatus = 'scheduled' | 'live' | 'ended' | 'completed' | 'cancelled';
export type RoomVisibility = 'public' | 'unlisted' | 'private' | 'hidden';
export type RoomMemberRole = 'host' | 'moderator' | 'speaker' | 'listener';
export type RoomMemberStatus = 'active' | 'muted' | 'left' | 'banned';

/**
 * Gathering Room
 * Path: /rooms/{roomId}
 */
export interface Room {
  id: EntityId;
  creatorId: EntityId;
  creatorSnapshot?: UserSnapshot;
  bookId: EntityId;
  bookSnapshot?: BookSnapshot;
  topicIds?: EntityId[];
  title: string;
  subtitle?: string;
  description?: string;
  status: RoomStatus;
  visibility: RoomVisibility;
  capacity?: number; // 0 or undefined = unlimited
  memberCount: number;
  followerCount: number;
  scheduledStartTime: string;
  timeZone?: string;
  actualStartTime?: string | null;
  startedAt?: string | null;
  endTime?: string | null;
  endedAt?: string | null;
  durationMinutes?: number;
  durationSeconds?: number;
  sessionSummary?: string;
  speakersNames?: string[];
  isSeed?: boolean;
  coverImageUrl?: string;
  isPrivatePaid?: boolean;
  entryFee?: number; // Toman (10,000 - 1,000,000 for private paid rooms; 0 or undefined for free)
  commissionRate?: number; // 0% platform commission in this phase
  paidParticipantIds?: EntityId[];
  moderationPolicyAcceptedAt?: string;
  bannedUserIds?: EntityId[];
  moderatorIds?: EntityId[];
  createdAt: string;
  updatedAt?: string;
}

/**
 * Active Room Member (Joined user)
 * Path: /rooms/{roomId}/members/{userId}
 *
 * NOTE: Joining a room indicates active live participation or admission inside the room.
 */
export interface RoomMember {
  id: EntityId;
  roomId: EntityId;
  userId: EntityId;
  userSnapshot?: UserSnapshot;
  role: RoomMemberRole;
  status: RoomMemberStatus;
  joinedAt: string;
  leftAt?: string | null;
}

export interface RoomNotificationPreferences {
  onStart: boolean;
  onScheduleChange: boolean;
}

/**
 * Room Follower (Alert Subscriber)
 * Path: /room_follows/{userId}_{roomId}
 *
 * NOTE: Following a room indicates interest and alerts for upcoming sessions.
 * Independent from RoomMember. A user can follow without joining, or join without following.
 */
export interface RoomFollow {
  id: string; // `${userId}_${roomId}`
  userId: EntityId;
  roomId: EntityId;
  notificationPreferences?: RoomNotificationPreferences;
  createdAt: string;
}

/**
 * Book Follower (Modular Extensible Alert Subscriber)
 * Path: /book_follows/{userId}_{bookId}
 */
export interface BookFollow {
  id: string; // `${userId}_${bookId}`
  userId: EntityId;
  bookId: EntityId;
  createdAt: string;
}

/**
 * Moderation Report Target & Reason Types
 */
export type ModerationTargetType = 'room' | 'user';

export type ModerationReason =
  | 'inappropriate_content' // محتوای نامناسب
  | 'harassment'            // آزار و مزاحمت
  | 'hate_speech'           // نفرت‌پراکنی و توهین
  | 'disruption'            // اخلال در نظم اتاق
  | 'copyright'             // نقض حقوق مولف
  | 'spam'                  // هرزنامه و تبلیغات
  | 'other';                // سایر موارد

export interface ModerationReport {
  id: string;
  targetType: ModerationTargetType;
  targetId: string;
  targetTitle?: string;
  roomId?: string;
  reporterId: string;
  reporterName: string;
  reason: ModerationReason;
  reasonLabel: string;
  details?: string;
  createdAt: string;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
}

/**
 * Blocked User Relationship
 */
export interface UserBlock {
  id: string; // `${userId}_${blockedUserId}`
  userId: string;
  blockedUserId: string;
  blockedUserName?: string;
  createdAt: string;
}
