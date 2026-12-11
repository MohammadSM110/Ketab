/**
 * KetabGap - Admin Control Center & Security Domain Models
 * Pure TypeScript interfaces for Administrative RBAC, Cryptographic Login Security,
 * Dashboard Analytics, User & Role Governance, Live Room Oversight, Moderation & Reports,
 * System Notification Templates, Content/Platform Settings, and Audit Logs.
 */

import { ModerationReason, ModerationTargetType } from './room';
import {
  NotificationDeliveryMetrics,
  NotificationDeliveryRecord,
  ScheduledNotificationJob,
} from './notification';

export type AdminRole =
  | 'super_admin'
  | 'admin'
  | 'content_moderator'
  | 'financial_operator';

export type UserAccountType =
  | 'regular'
  | 'host'
  | 'publisher'
  | 'facilitator'
  | 'voice_actor';

export type AccountModerationStatus =
  | 'active'
  | 'warned'
  | 'suspended'
  | 'banned';

export type AdminUserStatus =
  | 'active'
  | 'warned'
  | 'suspended'
  | 'banned'
  | 'deactivated';

export type RoomVisibilityStatus = 'public' | 'unlisted' | 'hidden';

export type ViolationCategory =
  | 'inappropriate_content'
  | 'harassment'
  | 'hate_speech'
  | 'disruption'
  | 'misleading_info'
  | 'guideline_violation'
  | 'copyright'
  | 'spam'
  | 'other';

export type ExtendedViolationCategory =
  | ModerationReason
  | 'misleading_info'
  | 'guideline_violation';

export type ReportResolutionStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'escalated';

export type AdminReportStatus =
  | 'pending'
  | 'reviewed'
  | 'resolved'
  | 'dismissed'
  | 'escalated'
  | 'approved'
  | 'rejected';

export type AdminDashboardDateRange = 'today' | '7d' | '30d';

export type AdminActionCategory =
  | 'user_moderation'
  | 'room_management'
  | 'room_moderation'
  | 'report_review'
  | 'report_resolution'
  | 'system_notification'
  | 'monetization'
  | 'content_settings'
  | 'content_management'
  | 'role_management'
  | 'security_auth'
  | 'platform_settings';

export interface AdminPermissions {
  canViewDashboard: boolean;
  canManageUsers: boolean;
  canManageLiveRooms: boolean;
  canModerateReports: boolean;
  canSendSystemNotifications: boolean;
  canManageMonetization: boolean;
  canManageContentAndSettings: boolean;
  canManageAdminRoles: boolean;
  canViewAuditLogs: boolean;
}

export interface AdminAuthCheckResponse {
  userId: string;
  username?: string;
  displayName: string;
  email?: string;
  adminRole: AdminRole | null;
  isAuthorized: boolean;
  isAuthenticatedSession?: boolean;
  sessionExpiresAt?: string;
  permissions: AdminPermissions;
}

export interface AdminCredentialMetadata {
  userId: string;
  username: string;
  displayName: string;
  adminRole: AdminRole;
  lastLoginAt?: string;
  failedAttempts: number;
  lockedUntil?: string;
  passwordUpdatedAt: string;
}

export interface AdminActiveSession {
  tokenId: string;
  userId: string;
  username: string;
  displayName: string;
  adminRole: AdminRole;
  issuedAt: string;
  expiresAt: string;
  ipAddress?: string;
}

export interface AdminLoginResult {
  success: boolean;
  token?: string;
  expiresAt?: string;
  auth?: AdminAuthCheckResponse;
  error?: string;
  remainingAttempts?: number;
  lockedUntilSeconds?: number;
}

export interface UserCapabilityFlags {
  canCreateRooms: boolean;
  canMonetize: boolean;
  canSpeakInRooms: boolean;
}

export interface UserViolationRecord {
  id: string;
  userId: string;
  type:
    | 'warning'
    | 'suspension'
    | 'ban'
    | 'capability_restriction'
    | 'temporary_suspension'
    | 'permanent_ban'
    | 'room_terminated'
    | 'restriction';
  category?: ViolationCategory;
  reason: string;
  actionLabel?: string;
  issuedByAdminId?: string;
  issuedByAdminName?: string;
  adminId?: string;
  adminName?: string;
  createdAt: string;
  expiresAt?: string;
  isActive?: boolean;
}

export interface AdminUserRecord {
  id: string;
  displayName: string;
  username: string;
  email: string;
  photoURL: string;
  city?: string;
  bio?: string;
  registeredAt: string;
  lastActiveAt: string;
  accountType: UserAccountType;
  adminRole: AdminRole | null;
  adminUsername?: string;
  accountStatus: AccountModerationStatus;
  statusReason?: string;
  suspendedUntil?: string;
  capabilities: UserCapabilityFlags;
  hostedRoomsCount: number;
  attendedRoomsCount: number;
  speakingMinutes: number;
  violationsCount: number;
  violationHistory: UserViolationRecord[];
  isSeed?: boolean;
}

export interface AdminRoomRecord {
  roomId: string;
  title: string;
  subtitle: string;
  description: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  coverImageUrl: string;
  categoryName: string;
  hostId: string;
  hostName: string;
  hostAvatar?: string;
  hostAccountStatus?: AccountModerationStatus;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  visibility: RoomVisibilityStatus;
  isFeatured: boolean;
  isPrivatePaid?: boolean;
  entryFee?: number;
  paidParticipantsCount?: number;
  participantsCount: number;
  speakersCount: number;
  listenersCount: number;
  capacity: number;
  scheduledStartTime?: string;
  startedAt?: string;
  endedAt?: string;
  reportsCount: number;
  terminatedByAdmin?: boolean;
  terminationReason?: string;
  terminatedAt?: string;
  terminatedByAdminId?: string;
  speakers: { id: string; name?: string; displayName?: string; role: string; isMuted: boolean; isSpeaking?: boolean }[];
  listeners: { id: string; name?: string; displayName?: string; handRaised?: boolean }[];
  moderationHistory: {
    id: string;
    action: string;
    reason: string;
    adminName: string;
    timestamp: string;
  }[];
}

export interface AdminModerationReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ModerationTargetType | 'content' | 'message';
  targetId: string;
  targetName: string;
  roomId?: string;
  roomTitle?: string;
  category: ViolationCategory;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  status: ReportResolutionStatus;
  createdAt: string;
  reviewedByAdminId?: string;
  reviewedByAdminName?: string;
  reviewedAt?: string;
  decisionReason?: string;
  appliedActionLabel?: string;
  actionTaken?: string;
  resolvedAt?: string;
}

export interface SystemNotificationTemplate {
  id: string;
  code: string;
  title?: string;
  label?: string;
  actionType?: string;
  violationCategory?: string;
  category?: ViolationCategory | 'monetization' | 'account_status' | 'general';
  defaultTitle?: string;
  titleTemplate?: string;
  bodyTemplate: string;
  suggestedReason?: string;
}

export interface MonetizationApplicationRecord {
  id: string;
  userId: string;
  displayName?: string;
  userDisplayName?: string;
  username: string;
  photoURL?: string | null;
  accountType: UserAccountType;
  requestedTier?: 'host_monetization' | 'publisher_monetization' | 'audio_creator';
  specialty?: string;
  portfolioSummary?: string;
  portfolioNote?: string;
  sampleBookTitle?: string;
  shabaNumber: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  submittedAt?: string;
  appliedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface AdminCatalogBookItem {
  id: string;
  title: string;
  author: string;
  authors?: string[];
  translator?: string;
  publisher?: string;
  coverImageUrl?: string;
  coverUrl?: string;
  categoryName: string;
  description?: string;
  topicIds?: string[];
  isFeatured: boolean;
  isVisible: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  submittedByUserId?: string;
  submittedByName?: string;
  submittedAt?: string;
  reviewedByAdminId?: string;
  reviewedByAdminName?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  roomId?: string;
  activeRoomsCount: number;
  totalDiscussionsCount?: number;
  reportsCount?: number;
}

export interface AdminCatalogTopicItem {
  id: string;
  name: string;
  slug?: string;
  description: string;
  followersCount: number;
  activeRoomsCount: number;
  booksCount?: number;
  isFeatured: boolean;
  isVisible: boolean;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  type?: 'info' | 'warning' | 'success';
  targetRoute?: string;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
}

export interface SmsProviderConfig {
  enabled: boolean;
  providerId: string;
  providerLabel: string;
  apiEndpoint: string;
  apiKey?: string;
  hasApiKey?: boolean;
  senderLine?: string;
  templateName?: string;
  otpLength: number;
  otpTtlSeconds: number;
  headers?: Record<string, string>;
  updatedAt?: string;
}

export interface PlatformSettingsConfig {
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  allowNewRoomCreation: boolean;
  requireMonetizationApproval: boolean;
  maxDefaultRoomCapacity: number;
  communityGuidelinesVersion: string;
  activeAnnouncements: PlatformAnnouncement[];
  smsProvider?: SmsProviderConfig;
  updatedAt: string;
  updatedBy: string;
}

export interface AdminAuditLogEntry {
  id: string;
  adminId: string;
  adminName: string;
  adminRole: AdminRole;
  category: AdminActionCategory | 'settlement' | 'platform_settings' | 'rate';
  actionType: string;
  actionLabel: string;
  targetType: 'user' | 'room' | 'report' | 'monetization' | 'book' | 'topic' | 'system' | 'settlement' | 'rate' | 'settings';
  targetId: string;
  targetName: string;
  reason: string;
  metadata?: Record<string, unknown>;
  createdAt?: string;
  timestamp?: string;
}

export interface AdminTrendPoint {
  label: string;
  activeUsers: number;
  newUsers?: number;
  liveRooms?: number;
  participants?: number;
  revenueToman?: number;
  roomsCount?: number;
  participantsCount?: number;
  revenueAmount?: number;
}

export interface AdminDashboardOverview {
  range: AdminDashboardDateRange;
  kpis: {
    totalUsers: number;
    newRegistrationsInPeriod: number;
    activeUsersInPeriod: number;
    suspendedOrBannedUsers: number;
    activeLiveRoomsCount?: number;
    liveRoomsCount?: number;
    scheduledRoomsCount: number;
    completedRoomsInPeriod?: number;
    completedRoomsCount?: number;
    totalRoomParticipantsInPeriod?: number;
    totalParticipantsActive?: number;
    avgEngagementMinutes: number;
    totalRevenueTomanInPeriod?: number;
    totalRevenueConfirmed?: number;
    pendingSettlementsAmountToman?: number;
    pendingSettlementsAmount?: number;
    pendingSettlementsCount: number;
    pendingMonetizationAppsCount?: number;
    pendingMonetizationApps?: number;
    pendingReportsCount: number;
    escalatedReportsCount?: number;
    highSeverityAlertsCount?: number;
    resolvedReportsInPeriod?: number;
  };
  trends: AdminTrendPoint[];
  popularBooks: {
    id: string;
    title: string;
    author: string;
    coverImageUrl?: string;
    coverUrl?: string;
    roomsCount: number;
    participantsCount: number;
  }[];
  popularTopics: {
    id: string;
    name: string;
    followersCount: number;
    roomsCount?: number;
    activeRoomsCount?: number;
  }[];
  popularRooms: {
    roomId: string;
    title: string;
    hostName: string;
    bookTitle: string;
    participantsCount: number;
    status: string;
  }[];
  recentEvents: AdminAuditLogEntry[];
}

export interface SeedDataStatusResponse {
  seedPurged: boolean;
  seedRoomsCount: number;
  seedUsersCount: number;
  seedReportsCount: number;
  customRoomsCount: number;
}

export interface AdminNotificationObservabilityResponse {
  metrics: NotificationDeliveryMetrics;
  logs: NotificationDeliveryRecord[];
  jobs: ScheduledNotificationJob[];
}
