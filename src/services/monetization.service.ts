/**
 * KetabGap - Audio Content Monetization Client Service
 * Communicates with authoritative backend endpoints (/api/monetization/*),
 * synchronizes Firestore collections where configured, and manages
 * resilient recording interruption recovery drafts.
 */

import {
  doc,
  setDoc,
} from 'firebase/firestore';
import { auth, db, isFirestoreReachable } from './firebase/client';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { handleFirestoreError, OperationType } from './firebase/errorHandler';
import {
  AudioContentSubmission,
  AudioQualityAssessment,
  AudioReviewStatus,
  ContentCommentaryAssessment,
  CreatorProfile,
  ListeningSessionRecord,
  MonetizationRateConfig,
  MonthlySettlementRecord,
  RoleAuthorizationResponse,
  SettlementPayoutStatus,
  SettlementRequest,
  SettlementRequestStatus,
  UserWallet,
  WalletTransaction,
} from '../types/monetization';

const RECORDING_RECOVERY_STORAGE_KEY = 'ketabgap_monetization_recording_recovery_v1';

export interface RecordingRecoveryDraft {
  bookId: string;
  bookTitle: string;
  title: string;
  description: string;
  commentaryType: AudioContentSubmission['commentaryType'];
  audioDataUrl?: string;
  audioMimeType?: string;
  durationSeconds: number;
  savedAt: string;
}

async function getCallerAuthHeadersAsync(
  explicitUserId?: string,
  explicitEmail?: string
): Promise<Record<string, string>> {
  let userId = explicitUserId || auth?.currentUser?.uid || '';
  let email = explicitEmail || auth?.currentUser?.email || '';
  let adminToken = '';
  let phoneToken = '';

  if (typeof window !== 'undefined') {
    try {
      adminToken = sessionStorage.getItem('ketabgap_admin_session_token') || '';
      const localAuth = localStorage.getItem('ketabgap_auth_session');
      if (localAuth) {
        const parsed = JSON.parse(localAuth);
        if (!userId && parsed?.user?.id) userId = parsed.user.id;
        if (!email && parsed?.email) email = parsed.email;
        if (typeof parsed?.phoneSessionToken === 'string') {
          phoneToken = parsed.phoneSessionToken;
        }
      }
      const sessionUser = sessionStorage.getItem('ketabgap_user');
      if (!userId && sessionUser) {
        const parsed = JSON.parse(sessionUser);
        if (parsed?.id) userId = parsed.id;
      }
    } catch {}
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (userId) headers['x-user-id'] = userId;
  if (email) headers['x-user-email'] = email;
  if (adminToken) headers['x-admin-token'] = adminToken;
  if (phoneToken) headers['x-phone-token'] = phoneToken;

  if (auth?.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        headers['Authorization'] = `Bearer ${idToken}`;
      }
    } catch {}
  }

  return headers;
}

export class MonetizationService {
  /**
   * Verify server-side role for current user (User / Operator / Admin)
   */
  public static async verifyServerRole(
    userId?: string,
    email?: string
  ): Promise<RoleAuthorizationResponse> {
    const res = await fetch(resolveApiUrl('/api/monetization/auth-role'), {
      method: 'GET',
      headers: await getCallerAuthHeadersAsync(userId, email),
    });
    if (!res.ok) {
      return {
        userId: userId || 'guest',
        role: 'user',
        canAccessOperatorReview: false,
        canAccessAdminMonetization: false,
      };
    }
    return res.json();
  }

  /**
   * Get active rate and rate history
   */
  public static async getRates(): Promise<{
    activeRate: MonetizationRateConfig;
    rateHistory: MonetizationRateConfig[];
  }> {
    const res = await fetch(resolveApiUrl('/api/monetization/rates'));
    if (!res.ok) {
      throw new Error('خطا در دریافت نرخ‌های درآمدزایی');
    }
    return res.json();
  }

  /**
   * Resolve playable audio URL for an audio submission
   */
  public static getAudioStreamUrl(item: AudioContentSubmission): string {
    if (item.audioUrl && item.audioUrl.trim()) {
      if (item.audioUrl.startsWith('/api/')) {
        return resolveApiUrl(item.audioUrl);
      }
      return item.audioUrl;
    }
    return resolveApiUrl(`/api/monetization/audio-stream/${encodeURIComponent(item.id)}`);
  }

  /**
   * Get published (approved) audio content items
   */
  public static async getPublishedContents(options?: {
    bookId?: string;
    creatorId?: string;
    searchQuery?: string;
  }): Promise<{
    items: AudioContentSubmission[];
    activeRate: MonetizationRateConfig;
  }> {
    const params = new URLSearchParams();
    if (options?.bookId) params.set('bookId', options.bookId);
    if (options?.creatorId) params.set('creatorId', options.creatorId);
    if (options?.searchQuery) params.set('q', options.searchQuery);

    const url = resolveApiUrl(`/api/monetization/content${params.toString() ? `?${params.toString()}` : ''}`);
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('خطا در بارگذاری محتواهای صوتی منتشرشده');
    }
    return res.json();
  }

  /**
   * Get creator's own audio submissions
   */
  public static async getMySubmissions(userId?: string): Promise<AudioContentSubmission[]> {
    const res = await fetch(resolveApiUrl('/api/monetization/content/my'), {
      headers: await getCallerAuthHeadersAsync(userId),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.items || [];
  }

  /**
   * Submit new book audio commentary for operator review
   */
  public static async submitAudioContent(params: {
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
    commentaryType: AudioContentSubmission['commentaryType'];
    isOriginalCommentaryConfirmed: boolean;
    audioUrl: string;
    audioMimeType?: string;
    durationSeconds: number;
    fileSizeBytes?: number;
  }): Promise<AudioContentSubmission> {
    const res = await fetch(resolveApiUrl('/api/monetization/content'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(params.creatorId),
      body: JSON.stringify(params),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'ارسال محتوای صوتی با خطا مواجه شد.');
    }

    const submission: AudioContentSubmission = data.submission;

    // Also mirror metadata to Firestore if authenticated (excluding bulky inline base64 audio to respect 1MB doc limit)
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser) {
      const firestoreDoc = {
        ...submission,
        creatorId: auth.currentUser.uid,
        audioUrl: submission.audioUrl.startsWith('data:')
          ? `/api/monetization/audio-stream/${submission.id}`
          : submission.audioUrl,
      };
      try {
        await setDoc(doc(db, 'audio_contents', submission.id), firestoreDoc);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `audio_contents/${submission.id}`, auth.currentUser.uid, true);
        } catch {}
      }
    }

    // Clear recovery draft upon successful submission
    this.clearRecordingRecoveryDraft();

    return submission;
  }

  /**
   * Start authenticated listening session on the backend
   */
  public static async startListeningSession(params: {
    listenerId: string;
    listenerName?: string;
    contentId: string;
    initialPositionSec?: number;
  }): Promise<ListeningSessionRecord> {
    const res = await fetch(resolveApiUrl('/api/monetization/sessions/start'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(params.listenerId),
      body: JSON.stringify(params),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در آغاز نشست شنیداری');
    }
    return data.session;
  }

  /**
   * Send playback heartbeat to backend for server-side validation
   */
  public static async sendListeningHeartbeat(params: {
    sessionId: string;
    listenerId: string;
    currentPositionSec: number;
    clientReportedDeltaSec?: number;
    playbackRate?: number;
    interrupted?: boolean;
    completed?: boolean;
  }): Promise<{
    session: ListeningSessionRecord;
    newlyValidatedSeconds: number;
    newRewardTransaction: WalletTransaction | null;
  }> {
    const res = await fetch(resolveApiUrl('/api/monetization/sessions/heartbeat'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(params.listenerId),
      body: JSON.stringify(params),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در ثبت زمان شنیدن');
    }
    return data;
  }

  /**
   * Get user wallet, creator profile, transactions, and monthly settlements
   */
  public static async getWalletSummary(userId: string): Promise<{
    wallet: UserWallet;
    creatorProfile: CreatorProfile;
    transactions: WalletTransaction[];
    settlements: MonthlySettlementRecord[];
    settlementRequests: SettlementRequest[];
    activeRate: MonetizationRateConfig;
  }> {
    const res = await fetch(resolveApiUrl(`/api/monetization/wallet?userId=${encodeURIComponent(userId)}`), {
      headers: await getCallerAuthHeadersAsync(userId),
    });
    if (!res.ok) {
      throw new Error('خطا در بارگذاری اطلاعات کیف پول');
    }
    const data = await res.json();
    return {
      ...data,
      settlementRequests: Array.isArray(data.settlementRequests) ? data.settlementRequests : [],
    };
  }

  /**
   * Top up KetabGap Wallet balance (TOMAN)
   */
  public static async topUpWallet(
    userId: string,
    amount: number,
    note?: string
  ): Promise<{
    wallet: UserWallet;
    transaction: WalletTransaction;
  }> {
    const res = await fetch(resolveApiUrl('/api/monetization/wallet/topup'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(userId),
      body: JSON.stringify({ userId, amount, note }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'شارژ کیف پول با خطا مواجه شد.');
    }
    return {
      wallet: data.wallet,
      transaction: data.transaction,
    };
  }

  /**
   * Pay entry fee for a paid private room via KetabGap Wallet
   */
  public static async payRoomEntry(params: {
    roomId: string;
    participantId: string;
    participantName?: string;
  }): Promise<{
    success: boolean;
    alreadyPaid?: boolean;
    insufficientBalance?: boolean;
    availableBalance?: number;
    requiredAmount?: number;
    wallet?: UserWallet;
    session?: any;
    error?: string;
  }> {
    const res = await fetch(
      resolveApiUrl(`/api/rooms/${encodeURIComponent(params.roomId)}/pay-entry`),
      {
        method: 'POST',
        headers: await getCallerAuthHeadersAsync(params.participantId),
        body: JSON.stringify({
          participantId: params.participantId,
          participantName: params.participantName,
        }),
      }
    );
    const data = await res.json();
    if (res.status === 402 || data.insufficientBalance) {
      return {
        success: false,
        insufficientBalance: true,
        availableBalance: Number(data.availableBalance ?? 0),
        requiredAmount: Number(data.requiredAmount ?? 0),
        error: data.error || 'موجودی کیف پول برای پرداخت ورودی این اتاق کافی نیست.',
      };
    }
    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data.error || 'پرداخت ورودی اتاق خصوصی با خطا مواجه شد.',
      };
    }
    return data;
  }

  /**
   * Acknowledge mandatory host responsibility & moderation policy notice for paid private room
   */
  public static async acknowledgeRoomModerationPolicy(
    roomId: string,
    hostId: string
  ): Promise<{ success: boolean; session?: any; error?: string }> {
    const res = await fetch(
      resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/acknowledge-policy`),
      {
        method: 'POST',
        headers: await getCallerAuthHeadersAsync(hostId),
        body: JSON.stringify({ hostId }),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'ثبت تاییدیه مسئولیت میزبان با خطا مواجه شد.');
    }
    return data;
  }

  /**
   * Create a host/creator settlement request for available balance
   */
  public static async createSettlementRequest(params: {
    userId: string;
    userDisplayName?: string;
    userUsername?: string;
    shabaNumber: string;
    amount: number;
  }): Promise<{
    request: SettlementRequest;
    wallet: UserWallet;
  }> {
    const res = await fetch(resolveApiUrl('/api/monetization/settlement-requests'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(params.userId),
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'ثبت درخواست تسویه حساب با خطا مواجه شد.');
    }
    return {
      request: data.request,
      wallet: data.wallet,
    };
  }

  /**
   * List settlement requests (filtered by userId when provided)
   */
  public static async getSettlementRequests(userId?: string): Promise<SettlementRequest[]> {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const res = await fetch(resolveApiUrl(`/api/monetization/settlement-requests${qs}`), {
      headers: await getCallerAuthHeadersAsync(userId),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.requests) ? data.requests : [];
  }

  /**
   * Admin: Review and process a settlement request
   */
  public static async reviewSettlementRequest(params: {
    adminUserId: string;
    adminEmail?: string;
    requestId: string;
    decision: Extract<SettlementRequestStatus, 'approved' | 'paid' | 'rejected'>;
    payoutReference?: string;
    reviewNotes?: string;
  }): Promise<SettlementRequest> {
    const res = await fetch(
      resolveApiUrl(`/api/monetization/admin/settlement-requests/${encodeURIComponent(params.requestId)}/review`),
      {
        method: 'POST',
        headers: await getCallerAuthHeadersAsync(params.adminUserId, params.adminEmail),
        body: JSON.stringify(params),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'بررسی درخواست تسویه با خطا مواجه شد.');
    }
    return data.request;
  }

  /**
   * Update Creator SHABA / IBAN payout reference
   */
  public static async updatePayoutShaba(
    userId: string,
    shabaNumber: string
  ): Promise<CreatorProfile> {
    const res = await fetch(resolveApiUrl('/api/monetization/profile/payout-info'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(userId),
      body: JSON.stringify({ userId, shabaNumber }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'ذخیره شماره شبا با خطا مواجه شد.');
    }
    return data.profile;
  }

  // --- Operator Review Methods ---

  public static async getOperatorReviewQueue(
    operatorUserId: string,
    operatorEmail?: string,
    statusFilter: AudioReviewStatus | 'all' = 'all'
  ): Promise<AudioContentSubmission[]> {
    const res = await fetch(
      resolveApiUrl(`/api/monetization/operator/queue?status=${encodeURIComponent(statusFilter)}`),
      {
        headers: await getCallerAuthHeadersAsync(operatorUserId, operatorEmail),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در دریافت صف بررسی اپراتور');
    }
    return data.submissions || [];
  }

  public static async submitOperatorReview(params: {
    operatorUserId: string;
    operatorEmail?: string;
    operatorName?: string;
    contentId: string;
    decision: 'approved' | 'correction_requested' | 'rejected';
    audioQualityScore?: AudioQualityAssessment;
    contentQualityScore?: ContentCommentaryAssessment;
    isPureReadingFlagged?: boolean;
    reviewNotes?: string;
  }): Promise<{
    submission: AudioContentSubmission;
    transaction?: WalletTransaction | null;
  }> {
    const res = await fetch(resolveApiUrl(`/api/monetization/operator/review/${encodeURIComponent(params.contentId)}`), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(params.operatorUserId, params.operatorEmail),
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'ثبت نتیجه بررسی با خطا مواجه شد.');
    }
    return data;
  }

  // --- Administrator Monetization Methods ---

  public static async getAdminOverview(adminUserId: string, adminEmail?: string) {
    const res = await fetch(resolveApiUrl('/api/monetization/admin/overview'), {
      headers: await getCallerAuthHeadersAsync(adminUserId, adminEmail),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'دسترسی به اطلاعات مدیریت درآمدزایی امکان‌پذیر نیست.');
    }
    return data;
  }

  public static async updateMonetizationRates(params: {
    adminUserId: string;
    adminEmail?: string;
    uploadRewardPerHour: number;
    listeningRewardPer30Min: number;
    minAudioDurationSeconds: number;
    minValidSessionSeconds?: number;
    maxMonthlyCreatorEarnings?: number;
    maxMonthlyPlatformBudget?: number;
    effectiveFrom?: string;
    notes?: string;
  }): Promise<MonetizationRateConfig> {
    const res = await fetch(resolveApiUrl('/api/monetization/admin/rates'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(params.adminUserId, params.adminEmail),
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'به‌روزرسانی تعرفه‌های درآمدزایی با خطا مواجه شد.');
    }
    return data.rate;
  }

  public static async runMonthlySettlement(params: {
    adminUserId: string;
    adminEmail?: string;
    periodYearMonth: string;
  }): Promise<{
    periodYearMonth: string;
    processedSettlements: MonthlySettlementRecord[];
    skippedAlreadySettledCount: number;
  }> {
    const res = await fetch(resolveApiUrl('/api/monetization/admin/settlements/run'), {
      method: 'POST',
      headers: await getCallerAuthHeadersAsync(params.adminUserId, params.adminEmail),
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'اجرای تسویه حساب ماهانه با خطا مواجه شد.');
    }
    return data;
  }

  public static async updateSettlementPayoutStatus(params: {
    adminUserId: string;
    adminEmail?: string;
    settlementId: string;
    payoutStatus: SettlementPayoutStatus;
    payoutReference?: string;
  }): Promise<MonthlySettlementRecord> {
    const res = await fetch(
      resolveApiUrl(`/api/monetization/admin/settlements/${encodeURIComponent(params.settlementId)}/status`),
      {
        method: 'PATCH',
        headers: await getCallerAuthHeadersAsync(params.adminUserId, params.adminEmail),
        body: JSON.stringify(params),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'تغییر وضعیت پرداخت تسویه با خطا مواجه شد.');
    }
    return data.settlement;
  }

  // --- Interruption Recovery for In-App Audio Recording ---

  public static saveRecordingRecoveryDraft(draft: RecordingRecoveryDraft): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(RECORDING_RECOVERY_STORAGE_KEY, JSON.stringify(draft));
    } catch {}
  }

  public static getRecordingRecoveryDraft(): RecordingRecoveryDraft | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(RECORDING_RECOVERY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  public static clearRecordingRecoveryDraft(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(RECORDING_RECOVERY_STORAGE_KEY);
    } catch {}
  }
}
