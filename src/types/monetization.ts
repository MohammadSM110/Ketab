/**
 * KetabGap - Audio Content Monetization Domain Models
 * Pure TypeScript interfaces for Creator Profiles, Audio Content Submissions,
 * Operator Reviews, Validated Listening Sessions, Centralized Rate Configs,
 * Wallets, Financial Transactions, and Monthly Settlements.
 */

export type CurrencyCode = 'TOMAN';

export type CreatorMonetizationStatus = 'active' | 'pending_review' | 'suspended' | 'ineligible';

export interface CreatorProfile {
  userId: string;
  displayName: string;
  username: string;
  photoURL?: string | null;
  isEligible: boolean;
  monetizationStatus: CreatorMonetizationStatus;
  eligibilityNotes?: string;
  approvedContentCount: number;
  totalApprovedDurationSeconds: number;
  totalValidListeningSeconds: number;
  shabaNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export type AudioCommentaryType =
  | 'analysis'
  | 'interpretation'
  | 'criticism'
  | 'personal_commentary';

export type AudioReviewStatus =
  | 'draft'
  | 'pending_review'
  | 'correction_requested'
  | 'approved'
  | 'rejected';

export type AudioQualityAssessment = 'good' | 'acceptable' | 'poor';
export type ContentCommentaryAssessment =
  | 'meaningful_commentary'
  | 'pure_reading_ineligible'
  | 'pure_reading_rejected'
  | 'needs_improvement'
  | 'superficial';

export interface AudioContentSubmission {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorUsername: string;
  creatorAvatar?: string | null;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  bookCoverUrl: string;
  title: string;
  description: string;
  commentaryType: AudioCommentaryType;
  isOriginalCommentaryConfirmed: boolean;
  isPureReadingFlagged?: boolean;
  audioUrl: string;
  audioMimeType: string;
  durationSeconds: number;
  fileSizeBytes: number;
  audioQualityScore?: AudioQualityAssessment;
  contentQualityScore?: ContentCommentaryAssessment;
  status: AudioReviewStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewerName?: string;
  reviewedAt?: string;
  publishedAt?: string;
  uploadRewardAmount: number;
  listeningRewardTotal: number;
  appliedRateId?: string;
  totalPlaySessions: number;
  totalValidatedListeningSeconds: number;
  uniqueListenersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MonetizationRateConfig {
  id: string;
  currency: CurrencyCode;
  uploadRewardPerHour: number;
  listeningRewardPer30Min: number;
  minAudioDurationSeconds: number;
  minValidSessionSeconds: number;
  maxMonthlyCreatorEarnings: number;
  maxMonthlyPlatformBudget: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
  createdBy: string;
  notes?: string;
  createdAt: string;
}

export interface ValidatedTimeRange {
  startSec: number;
  endSec: number;
}

export interface ListeningSessionRecord {
  id: string;
  listenerId: string;
  listenerName?: string;
  contentId: string;
  creatorId: string;
  audioDurationSeconds: number;
  startedAt: string;
  lastHeartbeatAt: string;
  endedAt?: string;
  lastPositionSec: number;
  validatedRanges: ValidatedTimeRange[];
  rawReportedSeconds: number;
  validatedSeconds: number;
  validListeningMinutes: number;
  interruptionCount: number;
  isCompleted: boolean;
  isSelfListen: boolean;
  isEligibleForReward: boolean;
  fraudFlags: string[];
}

export type WalletTransactionType =
  | 'upload_reward'
  | 'listening_reward'
  | 'monthly_settlement'
  | 'payout_completed'
  | 'admin_adjustment'
  | 'wallet_topup'
  | 'room_ticket_payment'
  | 'room_earning_pending'
  | 'room_refund'
  | 'settlement_request';

export type WalletTransactionStatus =
  | 'pending'
  | 'confirmed'
  | 'settled'
  | 'paid'
  | 'cancelled';

export interface WalletTransaction {
  id: string;
  idempotencyKey: string;
  userId: string;
  type: WalletTransactionType;
  status: WalletTransactionStatus;
  amount: number;
  currency: CurrencyCode;
  contentId?: string;
  contentTitle?: string;
  roomId?: string;
  roomTitle?: string;
  relatedUserId?: string;
  settlementId?: string;
  settlementRequestId?: string;
  appliedRateId?: string;
  rateSnapshot?: {
    uploadRewardPerHour: number;
    listeningRewardPer30Min: number;
  };
  description: string;
  createdAt: string;
  confirmedAt?: string;
}

export interface UserWallet {
  userId: string;
  currency: CurrencyCode;
  pendingEarnings: number;
  pendingRoomEarnings?: number;
  confirmedEarnings: number;
  confirmedUnsettledBalance?: number;
  reservedForSettlement?: number;
  availableBalance: number;
  totalEarnedAllTime: number;
  totalSettledPaid: number;
  lastSettlementPeriod?: string;
  updatedAt: string;
}

export type SettlementPayoutStatus = 'unpaid' | 'processing' | 'paid';

export type SettlementRequestStatus = 'pending' | 'approved' | 'paid' | 'rejected';

export interface SettlementRequest {
  id: string;
  userId: string;
  userDisplayName: string;
  userUsername?: string;
  shabaNumber: string;
  amount: number;
  currency: CurrencyCode;
  status: SettlementRequestStatus;
  payoutReference?: string;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewerName?: string;
  createdAt: string;
  reviewedAt?: string;
  paidAt?: string;
}

export interface MonthlySettlementRecord {
  id: string; // `${periodYearMonth}_${userId}`
  periodYearMonth: string; // YYYY-MM
  userId: string;
  userDisplayName: string;
  uploadEarnings: number;
  listeningEarnings: number;
  totalConfirmedAmount: number;
  transactionIds: string[];
  transactionCount: number;
  payoutStatus: SettlementPayoutStatus;
  payoutReference?: string;
  settledAt: string;
  paidAt?: string;
  processedBy: string;
}

export interface RoleAuthorizationResponse {
  userId: string;
  email?: string;
  role: 'user' | 'operator' | 'admin';
  canAccessOperatorReview: boolean;
  canAccessAdminMonetization: boolean;
}
