/**
 * KetabGap - Authoritative Backend Monetization Engine
 * Manages Creator Profiles, Audio Content Submissions, Operator Review Workflows,
 * Authenticated Listening Session Telemetry & Anti-Fraud Validation,
 * Effective-Dated Rate Configurations, Wallets, Financial Ledger, and Idempotent Monthly Settlements.
 */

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
  ValidatedTimeRange,
  WalletTransaction,
} from '../types/monetization';
import { NotificationManager } from './notificationManager';
import { resolvePredefinedAvatar } from '../core/config/avatars';

interface ListenerContentHistory {
  listenerId: string;
  contentId: string;
  coveredRanges: ValidatedTimeRange[];
  totalUniqueValidatedSeconds: number;
  lastSessionAt: number;
}

export class MonetizationManager {
  // Authoritative Role Registry (Server-Side RBAC)
  private static adminUserIds: Set<string> = new Set([
    'user_sara_ahmadi',
    'user_ali_rezaei',
    'user_babak',
    'admin_ketabgap',
  ]);
  private static adminEmails: Set<string> = new Set([
    'metalsut93@gmail.com',
  ]);
  private static operatorUserIds: Set<string> = new Set([
    'user_ali_rezaei',
    'user_maryam_tehrani',
    'user_babak',
    'operator_ketabgap',
  ]);

  // Data Stores
  private static creatorProfiles: Map<string, CreatorProfile> = new Map();
  private static audioContents: Map<string, AudioContentSubmission> = new Map();
  private static rateConfigs: MonetizationRateConfig[] = [];
  private static listeningSessions: Map<string, ListeningSessionRecord> = new Map();
  private static listenerHistory: Map<string, ListenerContentHistory> = new Map();
  private static wallets: Map<string, UserWallet> = new Map();
  private static transactions: Map<string, WalletTransaction> = new Map();
  private static idempotencyIndex: Map<string, string> = new Map(); // idempotencyKey -> transactionId
  private static settlements: Map<string, MonthlySettlementRecord> = new Map(); // `${yearMonth}_${userId}` -> record
  private static settlementRequests: Map<string, SettlementRequest> = new Map();

  // Tracks cumulative validated listening seconds per content that have already been converted into confirmed ledger transactions
  private static contentRewardedListeningSeconds: Map<string, number> = new Map();

  private static initialized = false;

  public static init(): void {
    if (this.initialized) return;
    this.initialized = true;

    // 1. Seed Initial Centralized Rate Configuration (50,000 Toman/hr upload, 5,000 Toman/30m listen, 3m min duration)
    const initialRate: MonetizationRateConfig = {
      id: 'rate_cfg_initial_2026',
      currency: 'TOMAN',
      uploadRewardPerHour: 50000,
      listeningRewardPer30Min: 5000,
      minAudioDurationSeconds: 180, // 3 minutes minimum duration
      minValidSessionSeconds: 30,
      maxMonthlyCreatorEarnings: 50000000, // 50M Toman monthly creator cap
      maxMonthlyPlatformBudget: 500000000, // 500M Toman monthly platform cap
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      effectiveTo: null,
      isActive: true,
      createdBy: 'system_bootstrap',
      notes: 'نرخ پایه مصوب لایبروم: ۵۰,۰۰۰ تومان به ازای هر ساعت محتوای صوتی تأییدشده و ۵,۰۰۰ تومان به ازای هر ۳۰ دقیقه شنیدن معتبر',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    this.rateConfigs.push(initialRate);

    // 2. Seed Creator Profiles
    const seededCreators: CreatorProfile[] = [
      {
        userId: 'user_sara_ahmadi',
        displayName: 'سارا احمدی',
        username: 'sara_ahmadi',
        photoURL: '/avatars/avatar-06.png',
        isEligible: true,
        monetizationStatus: 'active',
        eligibilityNotes: 'تأییدشده به عنوان منتقد ادبی و تولیدکننده محتوای تحلیلی',
        approvedContentCount: 2,
        totalApprovedDurationSeconds: 1620,
        totalValidListeningSeconds: 5400,
        shabaNumber: 'IR820540102680020817909002',
        createdAt: '2026-09-01T10:00:00.000Z',
        updatedAt: '2026-10-15T12:00:00.000Z',
      },
      {
        userId: 'user_ali_rezaei',
        displayName: 'علی رضایی',
        username: 'ali_rezaei',
        photoURL: '/avatars/avatar-02.png',
        isEligible: true,
        monetizationStatus: 'active',
        eligibilityNotes: 'پژوهشگر فلسفه و ادبیات داستانی',
        approvedContentCount: 1,
        totalApprovedDurationSeconds: 900,
        totalValidListeningSeconds: 3600,
        shabaNumber: 'IR450120000000009876543210',
        createdAt: '2026-09-10T10:00:00.000Z',
        updatedAt: '2026-10-18T14:30:00.000Z',
      },
      {
        userId: 'user_babak',
        displayName: 'بابک خرمدین',
        username: 'babak_k',
        photoURL: '/avatars/avatar-01.png',
        isEligible: true,
        monetizationStatus: 'active',
        eligibilityNotes: 'تحلیلگر متون کلاسیک و معاصر',
        approvedContentCount: 0,
        totalApprovedDurationSeconds: 0,
        totalValidListeningSeconds: 0,
        createdAt: '2026-10-01T09:00:00.000Z',
        updatedAt: '2026-10-20T09:00:00.000Z',
      },
    ];

    for (const profile of seededCreators) {
      this.creatorProfiles.set(profile.userId, profile);
      this.ensureWallet(profile.userId);
    }

    // 3. Seed Authentic Book Audio Submissions (Approved + Pending Review + Correction Requested)
    const seededSubmissions: AudioContentSubmission[] = [
      {
        id: 'audio_sub_white_nights_1',
        creatorId: 'user_sara_ahmadi',
        creatorName: 'سارا احمدی',
        creatorUsername: 'sara_ahmadi',
        creatorAvatar: '/avatars/avatar-06.png',
        bookId: 'book-white-nights',
        bookTitle: 'شب‌های روشن',
        bookAuthor: 'فئودور داستایفسکی',
        bookCoverUrl: '/covers/white-nights.jpg',
        title: 'واکاوی روان‌شناختی شخصیت رویاپرداز در شب‌های روشن داستایفسکی',
        description:
          'در این گفتار تحلیلی ۱۴ دقیقه‌ای، مکانیسم دفاعی خیال‌پردازی و گریز از واقعیت در شخصیت راوی شب‌های روشن را از منظر روان‌درمانی اگزیستانسیال بررسی کرده‌ام و تفاوت عشق خیالی با مواجهه واقعی با ناستنکا را به بحث گذاشته‌ام.',
        commentaryType: 'analysis',
        isOriginalCommentaryConfirmed: true,
        isPureReadingFlagged: false,
        audioUrl: '/api/monetization/audio-stream/audio_sub_white_nights_1',
        audioMimeType: 'audio/wav',
        durationSeconds: 840, // 14 minutes
        fileSizeBytes: 6720000,
        audioQualityScore: 'good',
        contentQualityScore: 'meaningful_commentary',
        status: 'approved',
        reviewNotes: 'تحلیل روان‌شناختی بسیار عمیق و ساختارمند؛ کیفیت صدای شفاف و رعایت کامل استانداردهای محتوای تفسیری.',
        reviewedBy: 'user_ali_rezaei',
        reviewerName: 'علی رضایی',
        reviewedAt: '2026-10-12T16:00:00.000Z',
        publishedAt: '2026-10-12T16:00:00.000Z',
        uploadRewardAmount: 11667, // (840 / 3600) * 50000
        listeningRewardTotal: 10000, // 2 * 30min blocks
        appliedRateId: initialRate.id,
        totalPlaySessions: 18,
        totalValidatedListeningSeconds: 3600, // 60 mins validated
        uniqueListenersCount: 11,
        createdAt: '2026-10-12T11:30:00.000Z',
        updatedAt: '2026-10-20T18:00:00.000Z',
      },
      {
        id: 'audio_sub_blind_owl_2',
        creatorId: 'user_sara_ahmadi',
        creatorName: 'سارا احمدی',
        creatorUsername: 'sara_ahmadi',
        creatorAvatar: '/avatars/avatar-06.png',
        bookId: 'book-blind-owl',
        bookTitle: 'بوف کور',
        bookAuthor: 'صادق هدایت',
        bookCoverUrl: '/covers/the-blind-owl.jpg',
        title: 'نقد کهن‌الگوی سایه و دوگانگی زن اثیری و لکاته در بوف کور',
        description:
          'تفسیر و کالبدشکافی ساختار دوپاره رمان بوف کور صادق هدایت بر پایه نظریه کهن‌الگوهای یونگ و بررسی تکرار موتیف‌های بصری (پیرمرد خنزپنزری، سرو و نهر آب) به عنوان استعاره‌های ناخودآگاه.',
        commentaryType: 'interpretation',
        isOriginalCommentaryConfirmed: true,
        isPureReadingFlagged: false,
        audioUrl: '/api/monetization/audio-stream/audio_sub_blind_owl_2',
        audioMimeType: 'audio/wav',
        durationSeconds: 780, // 13 minutes
        fileSizeBytes: 6240000,
        audioQualityScore: 'good',
        contentQualityScore: 'meaningful_commentary',
        status: 'approved',
        reviewNotes: 'تفسیر ادبی اصیل و مستند به متن اثر.',
        reviewedBy: 'user_ali_rezaei',
        reviewerName: 'علی رضایی',
        reviewedAt: '2026-10-16T19:20:00.000Z',
        publishedAt: '2026-10-16T19:20:00.000Z',
        uploadRewardAmount: 10833, // (780 / 3600) * 50000
        listeningRewardTotal: 5000, // 1 * 30min block
        appliedRateId: initialRate.id,
        totalPlaySessions: 9,
        totalValidatedListeningSeconds: 1800, // 30 mins validated
        uniqueListenersCount: 7,
        createdAt: '2026-10-16T10:15:00.000Z',
        updatedAt: '2026-10-21T14:10:00.000Z',
      },
      {
        id: 'audio_sub_stranger_3',
        creatorId: 'user_ali_rezaei',
        creatorName: 'علی رضایی',
        creatorUsername: 'ali_rezaei',
        creatorAvatar: '/avatars/avatar-02.png',
        bookId: 'book-the-stranger',
        bookTitle: 'بیگانه',
        bookAuthor: 'آلبر کامو',
        bookCoverUrl: '/covers/the-stranger.jpg',
        title: 'فلسفه پوچ‌انگاری و عصیان صداقت در دادگاه مورسو',
        description:
          'نقد فلسفی رمان بیگانه آلبر کامو در پیوند با رساله افسانه سیزیف؛ چرا جامعه مدرن مورسو را نه به جرم عمل، بلکه به جرم نپذیرفتن بازی‌های نمایشی و عاطفی محکوم می‌کند؟',
        commentaryType: 'criticism',
        isOriginalCommentaryConfirmed: true,
        isPureReadingFlagged: false,
        audioUrl: '/api/monetization/audio-stream/audio_sub_stranger_3',
        audioMimeType: 'audio/wav',
        durationSeconds: 900, // 15 minutes
        fileSizeBytes: 7200000,
        audioQualityScore: 'good',
        contentQualityScore: 'meaningful_commentary',
        status: 'approved',
        reviewNotes: 'بحث فلسفی دقیق و روشنگرانه.',
        reviewedBy: 'user_sara_ahmadi',
        reviewerName: 'سارا احمدی',
        reviewedAt: '2026-10-18T11:00:00.000Z',
        publishedAt: '2026-10-18T11:00:00.000Z',
        uploadRewardAmount: 12500, // (900 / 3600) * 50000
        listeningRewardTotal: 10000,
        appliedRateId: initialRate.id,
        totalPlaySessions: 14,
        totalValidatedListeningSeconds: 3600,
        uniqueListenersCount: 9,
        createdAt: '2026-10-17T20:00:00.000Z',
        updatedAt: '2026-10-22T09:00:00.000Z',
      },
      {
        id: 'audio_sub_1984_pending_4',
        creatorId: 'user_babak',
        creatorName: 'بابک خرمدین',
        creatorUsername: 'babak_k',
        creatorAvatar: '/avatars/avatar-01.png',
        bookId: 'book-1984',
        bookTitle: '۱۹۸۴',
        bookAuthor: 'جورج اورول',
        bookCoverUrl: '/covers/1984.jpg',
        title: 'مهندسی زبان نوگفتار (Newspeak) و تسخیر اندیشه در ۱۹۸۴ جورج اورول',
        description:
          'بررسی تحلیلی نحوه محدودسازی دایره واژگان در جامعه پادآرمان‌شهری اورول برای ناممکن ساختن اندیشه انتقادی و مقایسه آن با سازوکارهای رسانه‌ای معاصر.',
        commentaryType: 'analysis',
        isOriginalCommentaryConfirmed: true,
        isPureReadingFlagged: false,
        audioUrl: '/api/monetization/audio-stream/audio_sub_1984_pending_4',
        audioMimeType: 'audio/wav',
        durationSeconds: 600, // 10 minutes
        fileSizeBytes: 4800000,
        status: 'pending_review',
        uploadRewardAmount: 0,
        listeningRewardTotal: 0,
        totalPlaySessions: 0,
        totalValidatedListeningSeconds: 0,
        uniqueListenersCount: 0,
        createdAt: '2026-10-22T17:30:00.000Z',
        updatedAt: '2026-10-22T17:30:00.000Z',
      },
      {
        id: 'audio_sub_zarathustra_pending_5',
        creatorId: 'user_sara_ahmadi',
        creatorName: 'سارا احمدی',
        creatorUsername: 'sara_ahmadi',
        creatorAvatar: '/avatars/avatar-06.png',
        bookId: 'book-zarathustra',
        bookTitle: 'چنین گفت زرتشت',
        bookAuthor: 'فردریش نیچه',
        bookCoverUrl: '/covers/thus-spoke-zarathustra.jpg',
        title: 'تمثیل سه دگردیسی روح: از شتر و شیر تا کودک در چنین گفت زرتشت',
        description:
          'خوانش تفسیری خطابه سه دگردیسی نیچه و چگونگی گذار انسان از مرحله بارکشی سنت‌ها (شتر) و طغیان سلبی (شیر) به آفرینش ارزش‌های نوین (کودک).',
        commentaryType: 'interpretation',
        isOriginalCommentaryConfirmed: true,
        isPureReadingFlagged: false,
        audioUrl: '/api/monetization/audio-stream/audio_sub_zarathustra_pending_5',
        audioMimeType: 'audio/wav',
        durationSeconds: 720, // 12 minutes
        fileSizeBytes: 5760000,
        status: 'pending_review',
        uploadRewardAmount: 0,
        listeningRewardTotal: 0,
        totalPlaySessions: 0,
        totalValidatedListeningSeconds: 0,
        uniqueListenersCount: 0,
        createdAt: '2026-10-22T20:15:00.000Z',
        updatedAt: '2026-10-22T20:15:00.000Z',
      },
    ];

    for (const sub of seededSubmissions) {
      this.audioContents.set(sub.id, sub);
      if (sub.status === 'approved') {
        this.contentRewardedListeningSeconds.set(sub.id, sub.totalValidatedListeningSeconds);
      }
    }

    // 4. Record Seeded Auditable Financial Transactions for Approved Content
    this.recordTransaction({
      idempotencyKey: 'upload_reward_audio_sub_white_nights_1',
      userId: 'user_sara_ahmadi',
      type: 'upload_reward',
      status: 'confirmed',
      amount: 11667,
      contentId: 'audio_sub_white_nights_1',
      contentTitle: 'واکاوی روان‌شناختی شخصیت رویاپرداز در شب‌های روشن داستایفسکی',
      appliedRateId: initialRate.id,
      rateSnapshot: {
        uploadRewardPerHour: initialRate.uploadRewardPerHour,
        listeningRewardPer30Min: initialRate.listeningRewardPer30Min,
      },
      description: 'پاداش انتشار محتوای صوتی تأییدشده (۱۴ دقیقه تحلیل شب‌های روشن)',
      createdAt: '2026-10-12T16:00:00.000Z',
    });

    this.recordTransaction({
      idempotencyKey: 'listening_reward_audio_sub_white_nights_1_block_1',
      userId: 'user_sara_ahmadi',
      type: 'listening_reward',
      status: 'confirmed',
      amount: 10000,
      contentId: 'audio_sub_white_nights_1',
      contentTitle: 'واکاوی روان‌شناختی شخصیت رویاپرداز در شب‌های روشن داستایفسکی',
      appliedRateId: initialRate.id,
      rateSnapshot: {
        uploadRewardPerHour: initialRate.uploadRewardPerHour,
        listeningRewardPer30Min: initialRate.listeningRewardPer30Min,
      },
      description: 'پاداش ۶۰ دقیقه شنیدن معتبر توسط کاربران (۲ واحد ۳۰ دقیقه‌ای)',
      createdAt: '2026-10-19T18:30:00.000Z',
    });

    this.recordTransaction({
      idempotencyKey: 'upload_reward_audio_sub_blind_owl_2',
      userId: 'user_sara_ahmadi',
      type: 'upload_reward',
      status: 'confirmed',
      amount: 10833,
      contentId: 'audio_sub_blind_owl_2',
      contentTitle: 'نقد کهن‌الگوی سایه و دوگانگی زن اثیری و لکاته در بوف کور',
      appliedRateId: initialRate.id,
      rateSnapshot: {
        uploadRewardPerHour: initialRate.uploadRewardPerHour,
        listeningRewardPer30Min: initialRate.listeningRewardPer30Min,
      },
      description: 'پاداش انتشار محتوای صوتی تأییدشده (۱۳ دقیقه تفسیر بوف کور)',
      createdAt: '2026-10-16T19:20:00.000Z',
    });

    this.recordTransaction({
      idempotencyKey: 'listening_reward_audio_sub_blind_owl_2_block_1',
      userId: 'user_sara_ahmadi',
      type: 'listening_reward',
      status: 'confirmed',
      amount: 5000,
      contentId: 'audio_sub_blind_owl_2',
      contentTitle: 'نقد کهن‌الگوی سایه و دوگانگی زن اثیری و لکاته در بوف کور',
      appliedRateId: initialRate.id,
      rateSnapshot: {
        uploadRewardPerHour: initialRate.uploadRewardPerHour,
        listeningRewardPer30Min: initialRate.listeningRewardPer30Min,
      },
      description: 'پاداش ۳۰ دقیقه شنیدن معتبر توسط کاربران (۱ واحد ۳۰ دقیقه‌ای)',
      createdAt: '2026-10-21T14:10:00.000Z',
    });

    this.recordTransaction({
      idempotencyKey: 'upload_reward_audio_sub_stranger_3',
      userId: 'user_ali_rezaei',
      type: 'upload_reward',
      status: 'confirmed',
      amount: 12500,
      contentId: 'audio_sub_stranger_3',
      contentTitle: 'فلسفه پوچ‌انگاری و عصیان صداقت در دادگاه مورسو',
      appliedRateId: initialRate.id,
      rateSnapshot: {
        uploadRewardPerHour: initialRate.uploadRewardPerHour,
        listeningRewardPer30Min: initialRate.listeningRewardPer30Min,
      },
      description: 'پاداش انتشار محتوای صوتی تأییدشده (۱۵ دقیقه نقد فلسفی بیگانه)',
      createdAt: '2026-10-18T11:00:00.000Z',
    });

    this.recordTransaction({
      idempotencyKey: 'listening_reward_audio_sub_stranger_3_block_1',
      userId: 'user_ali_rezaei',
      type: 'listening_reward',
      status: 'confirmed',
      amount: 10000,
      contentId: 'audio_sub_stranger_3',
      contentTitle: 'فلسفه پوچ‌انگاری و عصیان صداقت در دادگاه مورسو',
      appliedRateId: initialRate.id,
      rateSnapshot: {
        uploadRewardPerHour: initialRate.uploadRewardPerHour,
        listeningRewardPer30Min: initialRate.listeningRewardPer30Min,
      },
      description: 'پاداش ۶۰ دقیقه شنیدن معتبر توسط کاربران (۲ واحد ۳۰ دقیقه‌ای)',
      createdAt: '2026-10-22T09:00:00.000Z',
    });

    // Seed a historical settled month record (2026-09) so creators & admins see historical settlement data
    const septSettlement: MonthlySettlementRecord = {
      id: '2026-09_user_sara_ahmadi',
      periodYearMonth: '2026-09',
      userId: 'user_sara_ahmadi',
      userDisplayName: 'سارا احمدی',
      uploadEarnings: 25000,
      listeningEarnings: 15000,
      totalConfirmedAmount: 40000,
      transactionIds: ['tx_hist_sept_1', 'tx_hist_sept_2'],
      transactionCount: 2,
      payoutStatus: 'paid',
      payoutReference: 'PAY-KG-140506-99812',
      settledAt: '2026-09-30T23:59:00.000Z',
      paidAt: '2026-10-02T10:30:00.000Z',
      processedBy: 'system_monthly_settlement',
    };
    this.settlements.set(septSettlement.id, septSettlement);
    const saraWallet = this.ensureWallet('user_sara_ahmadi');
    saraWallet.totalSettledPaid += 40000;
    saraWallet.totalEarnedAllTime += 40000;
    saraWallet.lastSettlementPeriod = '2026-09';
    this.recalculateWalletBalances('user_sara_ahmadi');
    this.recalculateWalletBalances('user_ali_rezaei');
  }

  // ============================================================================
  // 1. SERVER-SIDE ROLE-BASED ACCESS CONTROL (RBAC)
  // ============================================================================

  public static verifyUserRole(userId?: string, email?: string): RoleAuthorizationResponse {
    this.init();
    const cleanUid = (userId || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    const isAdmin =
      (cleanEmail && this.adminEmails.has(cleanEmail)) ||
      (cleanUid && this.adminUserIds.has(cleanUid));

    if (isAdmin) {
      return {
        userId: cleanUid || 'admin',
        email: cleanEmail || undefined,
        role: 'admin',
        canAccessOperatorReview: true,
        canAccessAdminMonetization: true,
      };
    }

    const isOperator = Boolean(cleanUid && this.operatorUserIds.has(cleanUid));
    if (isOperator) {
      return {
        userId: cleanUid,
        email: cleanEmail || undefined,
        role: 'operator',
        canAccessOperatorReview: true,
        canAccessAdminMonetization: false,
      };
    }

    return {
      userId: cleanUid || 'guest',
      email: cleanEmail || undefined,
      role: 'user',
      canAccessOperatorReview: false,
      canAccessAdminMonetization: false,
    };
  }

  // ============================================================================
  // 2. CENTRALIZED, EFFECTIVE-DATED RATE CONFIGURATION ENGINE
  // ============================================================================

  /**
   * Resolves the rate configuration effective at the given timestamp.
   * Ensures historical rates are honored and past earnings are never silently altered.
   */
  public static getEffectiveRate(atTimestampIso?: string): MonetizationRateConfig {
    this.init();
    const targetTime = atTimestampIso ? new Date(atTimestampIso).getTime() : Date.now();

    const sorted = [...this.rateConfigs].sort(
      (a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime()
    );

    for (const rate of sorted) {
      const fromMs = new Date(rate.effectiveFrom).getTime();
      const toMs = rate.effectiveTo ? new Date(rate.effectiveTo).getTime() : Infinity;
      if (targetTime >= fromMs && targetTime <= toMs) {
        return rate;
      }
    }

    return sorted[sorted.length - 1];
  }

  public static getAllRates(): MonetizationRateConfig[] {
    this.init();
    return [...this.rateConfigs].sort(
      (a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime()
    );
  }

  /**
   * Admin-only: Create a new effective-dated rate configuration.
   * Does not mutate previously accrued transactions.
   */
  public static updateRateConfiguration(params: {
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
  }): { success: boolean; rate?: MonetizationRateConfig; error?: string } {
    this.init();
    const authCheck = this.verifyUserRole(params.adminUserId, params.adminEmail);
    if (!authCheck.canAccessAdminMonetization) {
      return { success: false, error: 'دسترسی غیرمجاز: فقط مدیر سیستم مجاز به تغییر نرخ‌های درآمدزایی است.' };
    }

    if (
      typeof params.uploadRewardPerHour !== 'number' ||
      params.uploadRewardPerHour < 0 ||
      typeof params.listeningRewardPer30Min !== 'number' ||
      params.listeningRewardPer30Min < 0 ||
      typeof params.minAudioDurationSeconds !== 'number' ||
      params.minAudioDurationSeconds < 0
    ) {
      return { success: false, error: 'مقادیر نرخ و حداقل زمان باید اعداد نامنفی معتبر باشند.' };
    }

    const nowIso = new Date().toISOString();
    const effectiveFromIso = params.effectiveFrom
      ? new Date(params.effectiveFrom).toISOString()
      : nowIso;

    // Close out previous active rate if its effectiveFrom is earlier than the new effectiveFrom
    for (const existing of this.rateConfigs) {
      if (existing.isActive && new Date(existing.effectiveFrom).getTime() <= new Date(effectiveFromIso).getTime()) {
        existing.effectiveTo = effectiveFromIso;
        existing.isActive = false;
      }
    }

    const prevRate = this.getEffectiveRate();
    const newRate: MonetizationRateConfig = {
      id: `rate_cfg_${Date.now()}`,
      currency: 'TOMAN',
      uploadRewardPerHour: Math.round(params.uploadRewardPerHour),
      listeningRewardPer30Min: Math.round(params.listeningRewardPer30Min),
      minAudioDurationSeconds: Math.round(params.minAudioDurationSeconds),
      minValidSessionSeconds:
        typeof params.minValidSessionSeconds === 'number'
          ? Math.max(5, Math.round(params.minValidSessionSeconds))
          : prevRate.minValidSessionSeconds,
      maxMonthlyCreatorEarnings:
        typeof params.maxMonthlyCreatorEarnings === 'number'
          ? Math.round(params.maxMonthlyCreatorEarnings)
          : prevRate.maxMonthlyCreatorEarnings,
      maxMonthlyPlatformBudget:
        typeof params.maxMonthlyPlatformBudget === 'number'
          ? Math.round(params.maxMonthlyPlatformBudget)
          : prevRate.maxMonthlyPlatformBudget,
      effectiveFrom: effectiveFromIso,
      effectiveTo: null,
      isActive: true,
      createdBy: params.adminUserId,
      notes: params.notes || 'به‌روزرسانی تعرفه درآمدزایی توسط مدیریت',
      createdAt: nowIso,
    };

    this.rateConfigs.push(newRate);
    return { success: true, rate: newRate };
  }

  // ============================================================================
  // 3. CREATOR PROFILES & ELIGIBILITY
  // ============================================================================

  public static getOrCreateCreatorProfile(params: {
    userId: string;
    displayName?: string;
    username?: string;
    photoURL?: string | null;
  }): CreatorProfile {
    this.init();
    const existing = this.creatorProfiles.get(params.userId);
    if (existing) {
      if (params.displayName) existing.displayName = params.displayName;
      if (params.username) existing.username = params.username;
      if (params.photoURL !== undefined) {
        existing.photoURL = resolvePredefinedAvatar(params.photoURL, params.userId);
      } else {
        existing.photoURL = resolvePredefinedAvatar(existing.photoURL, params.userId);
      }
      return existing;
    }

    const nowIso = new Date().toISOString();
    const created: CreatorProfile = {
      userId: params.userId,
      displayName: params.displayName || 'کاربر لایبروم',
      username: params.username || `user_${params.userId.slice(0, 6)}`,
      photoURL: resolvePredefinedAvatar(params.photoURL, params.userId),
      isEligible: params.userId !== 'guest',
      monetizationStatus: params.userId !== 'guest' ? 'active' : 'pending_review',
      eligibilityNotes: 'واجد شرایط مشارکت در سامانه درآمدزایی محتوای صوتی تحلیلی',
      approvedContentCount: 0,
      totalApprovedDurationSeconds: 0,
      totalValidListeningSeconds: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.creatorProfiles.set(params.userId, created);
    this.ensureWallet(params.userId);
    return created;
  }

  public static updateCreatorPayoutInfo(
    userId: string,
    shabaNumber: string
  ): { success: boolean; profile?: CreatorProfile; error?: string } {
    this.init();
    if (!userId || userId === 'guest') {
      return { success: false, error: 'کاربر باید وارد حساب کاربری خود شود.' };
    }
    const cleanShaba = shabaNumber.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanShaba && !/^IR[0-9]{24}$/.test(cleanShaba)) {
      return {
        success: false,
        error: 'شماره شبا باید با IR آغاز شده و شامل ۲۴ رقم باشد (مثال: IR820540102680020817909002).',
      };
    }

    const profile = this.getOrCreateCreatorProfile({ userId });
    profile.shabaNumber = cleanShaba;
    profile.updatedAt = new Date().toISOString();
    return { success: true, profile };
  }

  // ============================================================================
  // 4. AUDIO CONTENT SUBMISSION & CREATION
  // ============================================================================

  public static submitAudioContent(params: {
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
  }): { success: boolean; submission?: AudioContentSubmission; error?: string } {
    this.init();

    if (!params.creatorId || params.creatorId === 'guest') {
      return { success: false, error: 'برای ثبت محتوای صوتی و کسب درآمد ابتدا وارد حساب کاربری خود شوید.' };
    }

    const creatorProfile = this.getOrCreateCreatorProfile({
      userId: params.creatorId,
      displayName: params.creatorName,
      username: params.creatorUsername,
      photoURL: params.creatorAvatar,
    });

    if (!creatorProfile.isEligible || creatorProfile.monetizationStatus === 'suspended') {
      return { success: false, error: 'وضعیت درآمدزایی حساب شما در حال حاضر غیرفعال یا معلق است.' };
    }

    if (!params.bookId || !params.bookTitle) {
      return { success: false, error: 'انتخاب کتاب مرتبط از کاتالوگ الزامی است.' };
    }

    const cleanTitle = (params.title || '').trim();
    if (cleanTitle.length < 5 || cleanTitle.length > 150) {
      return { success: false, error: 'عنوان فایل صوتی باید بین ۵ تا ۱۵۰ کاراکتر باشد.' };
    }

    const cleanDesc = (params.description || '').trim();
    if (cleanDesc.length < 25 || cleanDesc.length > 3000) {
      return {
        success: false,
        error: 'توضیحات، تحلیل و محورهای نقد کتاب باید حداقل ۲۵ کاراکتر باشد.',
      };
    }

    if (!params.isOriginalCommentaryConfirmed) {
      return {
        success: false,
        error:
          'تأیید اینکه محتوای صوتی شامل تحلیل، نقد یا دیدگاه شخصی است (و روخوانی صرف متن کتاب نیست) الزامی است.',
      };
    }

    const durationSec = Math.round(Number(params.durationSeconds) || 0);
    if (durationSec <= 0) {
      return { success: false, error: 'مدت‌زمان فایل صوتی معتبر نیست.' };
    }

    // Heuristic check for pure reading mentions in description/title
    const lowerText = `${cleanTitle} ${cleanDesc}`.toLowerCase();
    const isPureReadingFlagged =
      lowerText.includes('روخوانی صرف') ||
      lowerText.includes('فقط روخوانی متن') ||
      lowerText.includes('کتاب صوتی کامل بدون نقد');

    const nowIso = new Date().toISOString();
    const id = `audio_sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    // If client did not supply a data URL/blob or used a placeholder, bind to our valid WAV synthesizer stream
    const resolvedAudioUrl =
      params.audioUrl && (params.audioUrl.startsWith('data:audio/') || params.audioUrl.startsWith('/api/'))
        ? params.audioUrl
        : `/api/monetization/audio-stream/${id}`;

    const submission: AudioContentSubmission = {
      id,
      creatorId: params.creatorId,
      creatorName: params.creatorName || creatorProfile.displayName,
      creatorUsername: params.creatorUsername || creatorProfile.username,
      creatorAvatar: resolvePredefinedAvatar(params.creatorAvatar || creatorProfile.photoURL, params.creatorId),
      bookId: params.bookId,
      bookTitle: params.bookTitle,
      bookAuthor: params.bookAuthor || 'نویسنده',
      bookCoverUrl: params.bookCoverUrl || '/covers/white-nights.jpg',
      title: cleanTitle,
      description: cleanDesc,
      commentaryType: params.commentaryType || 'analysis',
      isOriginalCommentaryConfirmed: Boolean(params.isOriginalCommentaryConfirmed),
      isPureReadingFlagged,
      audioUrl: resolvedAudioUrl,
      audioMimeType: params.audioMimeType || 'audio/webm',
      durationSeconds: durationSec,
      fileSizeBytes: params.fileSizeBytes || durationSec * 8000,
      status: 'pending_review',
      uploadRewardAmount: 0,
      listeningRewardTotal: 0,
      totalPlaySessions: 0,
      totalValidatedListeningSeconds: 0,
      uniqueListenersCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.audioContents.set(id, submission);
    this.recalculateWalletBalances(params.creatorId);

    return { success: true, submission };
  }

  public static getPublishedAudioContents(options?: {
    bookId?: string;
    creatorId?: string;
    searchQuery?: string;
  }): AudioContentSubmission[] {
    this.init();
    let list = Array.from(this.audioContents.values()).filter((c) => c.status === 'approved');

    if (options?.bookId) {
      list = list.filter((c) => c.bookId === options.bookId);
    }
    if (options?.creatorId) {
      list = list.filter((c) => c.creatorId === options.creatorId);
    }
    if (options?.searchQuery && options.searchQuery.trim()) {
      const q = options.searchQuery.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.bookTitle.toLowerCase().includes(q) ||
          c.bookAuthor.toLowerCase().includes(q) ||
          c.creatorName.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime());
  }

  public static getCreatorSubmissions(creatorId: string): AudioContentSubmission[] {
    this.init();
    return Array.from(this.audioContents.values())
      .filter((c) => c.creatorId === creatorId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static getSubmissionById(contentId: string): AudioContentSubmission | null {
    this.init();
    return this.audioContents.get(contentId) || null;
  }

  // ============================================================================
  // 5. OPERATOR REVIEW WORKFLOW & CONTENT UPLOAD REWARD ENGINE
  // ============================================================================

  public static getOperatorReviewQueue(params: {
    operatorUserId: string;
    operatorEmail?: string;
    statusFilter?: AudioReviewStatus | 'all';
  }): { success: boolean; submissions?: AudioContentSubmission[]; error?: string } {
    this.init();
    const roleCheck = this.verifyUserRole(params.operatorUserId, params.operatorEmail);
    if (!roleCheck.canAccessOperatorReview) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط اپراتورهای بررسی محتوا و مدیران به صف بازبینی دسترسی دارند.',
      };
    }

    let list = Array.from(this.audioContents.values());
    if (params.statusFilter && params.statusFilter !== 'all') {
      list = list.filter((c) => c.status === params.statusFilter);
    }

    list.sort((a, b) => {
      // Pending review first
      if (a.status === 'pending_review' && b.status !== 'pending_review') return -1;
      if (b.status === 'pending_review' && a.status !== 'pending_review') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return { success: true, submissions: list };
  }

  /**
   * Operator Review Action: Approve, Request Corrections, or Reject
   * Computes Content Upload Reward on the backend when approved.
   */
  public static reviewAudioSubmission(params: {
    operatorUserId: string;
    operatorEmail?: string;
    operatorName?: string;
    contentId: string;
    decision: 'approved' | 'correction_requested' | 'rejected';
    audioQualityScore?: AudioQualityAssessment;
    contentQualityScore?: ContentCommentaryAssessment;
    isPureReadingFlagged?: boolean;
    reviewNotes?: string;
  }): {
    success: boolean;
    submission?: AudioContentSubmission;
    transaction?: WalletTransaction | null;
    error?: string;
  } {
    this.init();
    const roleCheck = this.verifyUserRole(params.operatorUserId, params.operatorEmail);
    if (!roleCheck.canAccessOperatorReview) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز بررسی و تأیید محتوای صوتی را ندارید.',
      };
    }

    const submission = this.audioContents.get(params.contentId);
    if (!submission) {
      return { success: false, error: 'محتوای صوتی مورد نظر یافت نشد.' };
    }

    const nowIso = new Date().toISOString();
    const effectiveRate = this.getEffectiveRate(nowIso);

    if (params.isPureReadingFlagged !== undefined) {
      submission.isPureReadingFlagged = Boolean(params.isPureReadingFlagged);
    }
    if (params.audioQualityScore) {
      submission.audioQualityScore = params.audioQualityScore;
    }
    if (params.contentQualityScore) {
      submission.contentQualityScore = params.contentQualityScore;
    }

    if (params.decision === 'approved') {
      // Rule: Pure reading of book text without meaningful commentary must NOT qualify
      if (
        submission.isPureReadingFlagged ||
        submission.contentQualityScore === 'pure_reading_ineligible' ||
        (submission.contentQualityScore as string) === 'pure_reading_rejected'
      ) {
        return {
          success: false,
          error:
            'طبق قوانین درآمدزایی لایبروم، روخوانی صرف متن کتاب بدون تحلیل، نقد یا تفسیر شخصی واجد شرایط تأیید و پاداش نیست.',
        };
      }

      if (submission.audioQualityScore === 'poor') {
        return {
          success: false,
          error: 'فایل صوتی با کیفیت صدای ضعیف قابل تأیید نهایی نیست؛ لطفاً درخواست اصلاح ثبت کنید.',
        };
      }

      submission.status = 'approved';
      submission.reviewedBy = params.operatorUserId;
      submission.reviewerName = params.operatorName || 'اپراتور بازبینی';
      submission.reviewedAt = nowIso;
      submission.publishedAt = submission.publishedAt || nowIso;
      submission.reviewNotes =
        params.reviewNotes || 'محتوای تحلیلی و کیفیت صوتی مورد تأیید قرار گرفت و منتشر شد.';
      submission.updatedAt = nowIso;

      let uploadTx: WalletTransaction | null = null;

      // Calculate Content Upload Reward if duration >= minAudioDurationSeconds
      if (submission.durationSeconds >= effectiveRate.minAudioDurationSeconds) {
        const rawReward = Math.round(
          (submission.durationSeconds / 3600) * effectiveRate.uploadRewardPerHour
        );
        const cappedReward = this.applyMonthlyBudgetCaps(
          submission.creatorId,
          rawReward,
          effectiveRate
        );

        submission.uploadRewardAmount = cappedReward;
        submission.appliedRateId = effectiveRate.id;

        if (cappedReward > 0) {
          uploadTx = this.recordTransaction({
            idempotencyKey: `upload_reward_${submission.id}`,
            userId: submission.creatorId,
            type: 'upload_reward',
            status: 'confirmed',
            amount: cappedReward,
            contentId: submission.id,
            contentTitle: submission.title,
            appliedRateId: effectiveRate.id,
            rateSnapshot: {
              uploadRewardPerHour: effectiveRate.uploadRewardPerHour,
              listeningRewardPer30Min: effectiveRate.listeningRewardPer30Min,
            },
            description: `پاداش آپلود محتوای صوتی تأییدشده (${Math.round(
              submission.durationSeconds / 60
            )} دقیقه - کتاب «${submission.bookTitle}»)`,
            createdAt: nowIso,
          });
        }
      } else {
        submission.uploadRewardAmount = 0;
        submission.appliedRateId = effectiveRate.id;
      }

      // Update Creator Profile aggregates
      const creatorProfile = this.getOrCreateCreatorProfile({
        userId: submission.creatorId,
        displayName: submission.creatorName,
        username: submission.creatorUsername,
      });
      const creatorApprovedList = Array.from(this.audioContents.values()).filter(
        (c) => c.creatorId === submission.creatorId && c.status === 'approved'
      );
      creatorProfile.approvedContentCount = creatorApprovedList.length;
      creatorProfile.totalApprovedDurationSeconds = creatorApprovedList.reduce(
        (acc, item) => acc + item.durationSeconds,
        0
      );
      creatorProfile.updatedAt = nowIso;

      this.recalculateWalletBalances(submission.creatorId);

      // Notify creator
      NotificationManager.dispatch({
        recipientId: submission.creatorId,
        type: 'system',
        title: `تأیید و انتشار تحلیل صوتی «${submission.title}»`,
        body:
          submission.uploadRewardAmount > 0
            ? `محتوای صوتی شما تأیید شد و مبلغ ${submission.uploadRewardAmount.toLocaleString(
                'fa-IR'
              )} تومان پاداش آپلود به کیف پول شما افزوده گردید.`
            : `محتوای صوتی شما تأیید و منتشر گردید.`,
        actionUrl: '/monetization',
      });

      return { success: true, submission, transaction: uploadTx };
    }

    if (params.decision === 'correction_requested') {
      if (!params.reviewNotes || params.reviewNotes.trim().length < 5) {
        return {
          success: false,
          error: 'لطفاً علت درخواست اصلاح و راهنمایی لازم برای تولیدکننده محتوا را وارد کنید.',
        };
      }
      submission.status = 'correction_requested';
      submission.reviewedBy = params.operatorUserId;
      submission.reviewerName = params.operatorName || 'اپراتور بازبینی';
      submission.reviewedAt = nowIso;
      submission.reviewNotes = params.reviewNotes.trim();
      submission.updatedAt = nowIso;

      this.recalculateWalletBalances(submission.creatorId);

      NotificationManager.dispatch({
        recipientId: submission.creatorId,
        type: 'system',
        title: `نیاز به ویرایش محتوای صوتی «${submission.title}»`,
        body: `اپراتور بررسی یادداشتی برای اصلاح محتوای شما ثبت کرد: ${submission.reviewNotes}`,
        actionUrl: '/monetization',
      });

      return { success: true, submission, transaction: null };
    }

    // Rejected
    submission.status = 'rejected';
    submission.reviewedBy = params.operatorUserId;
    submission.reviewerName = params.operatorName || 'اپراتور بازبینی';
    submission.reviewedAt = nowIso;
    submission.reviewNotes =
      params.reviewNotes?.trim() || 'محتوای ارسالی با معیارهای کیفی و تحلیلی لایبروم مطابقت نداشت.';
    submission.updatedAt = nowIso;

    this.recalculateWalletBalances(submission.creatorId);

    NotificationManager.dispatch({
      recipientId: submission.creatorId,
      type: 'system',
      title: `عدم تأیید محتوای صوتی «${submission.title}»`,
      body: submission.reviewNotes,
      actionUrl: '/monetization',
    });

    return { success: true, submission, transaction: null };
  }

  // ============================================================================
  // 6. AUTHENTICATED LISTENING SESSION TRACKING & ANTI-FRAUD ENGINE
  // ============================================================================

  /**
   * Starts a server-validated playback session for an authenticated user.
   */
  public static startListeningSession(params: {
    listenerId: string;
    listenerName?: string;
    contentId: string;
    initialPositionSec?: number;
  }): {
    success: boolean;
    session?: ListeningSessionRecord;
    error?: string;
  } {
    this.init();

    if (!params.listenerId || params.listenerId === 'guest') {
      return {
        success: false,
        error: 'برای ثبت زمان شنیدن معتبر، ورود به حساب کاربری الزامی است.',
      };
    }

    const content = this.audioContents.get(params.contentId);
    if (!content || content.status !== 'approved') {
      return {
        success: false,
        error: 'این محتوای صوتی هنوز تأیید نشده یا در دسترس نیست.',
      };
    }

    const nowIso = new Date().toISOString();
    const isSelfListen = params.listenerId === content.creatorId;
    const isEligibleForReward =
      !isSelfListen &&
      !content.isPureReadingFlagged &&
      content.contentQualityScore !== 'pure_reading_ineligible';

    const sessionId = `lsess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const startPos = Math.max(
      0,
      Math.min(content.durationSeconds, Number(params.initialPositionSec) || 0)
    );

    const session: ListeningSessionRecord = {
      id: sessionId,
      listenerId: params.listenerId,
      listenerName: params.listenerName || 'شنونده لایبروم',
      contentId: content.id,
      creatorId: content.creatorId,
      audioDurationSeconds: content.durationSeconds,
      startedAt: nowIso,
      lastHeartbeatAt: nowIso,
      lastPositionSec: startPos,
      validatedRanges: [],
      rawReportedSeconds: 0,
      validatedSeconds: 0,
      validListeningMinutes: 0,
      interruptionCount: 0,
      isCompleted: false,
      isSelfListen,
      isEligibleForReward,
      fraudFlags: isSelfListen ? ['self_listen_excluded'] : [],
    };

    this.listeningSessions.set(sessionId, session);
    content.totalPlaySessions += 1;

    return { success: true, session };
  }

  /**
   * Processes playback heartbeat or completion event.
   * Never trusts client-reported duration blindly:
   * - Cross-checks elapsed server wall-clock time against position delta
   * - Rejects playback speed / timer manipulation
   * - Deduplicates overlapping/repeated ranges per (listenerId, contentId)
   * - Credits Listening Rewards when validated listening time crosses thresholds
   */
  public static recordListeningHeartbeat(params: {
    sessionId: string;
    listenerId: string;
    currentPositionSec: number;
    clientReportedDeltaSec?: number;
    playbackRate?: number;
    interrupted?: boolean;
    completed?: boolean;
  }): {
    success: boolean;
    session?: ListeningSessionRecord;
    newlyValidatedSeconds?: number;
    newRewardTransaction?: WalletTransaction | null;
    error?: string;
  } {
    this.init();

    const session = this.listeningSessions.get(params.sessionId);
    if (!session) {
      return { success: false, error: 'نشست پخش صوتی یافت نشد.' };
    }

    if (session.listenerId !== params.listenerId) {
      return { success: false, error: 'عدم تطابق شناسه شنونده با نشست فعال.' };
    }

    const content = this.audioContents.get(session.contentId);
    if (!content || content.status !== 'approved') {
      return { success: false, error: 'محتوای صوتی معتبر نیست.' };
    }

    const nowMs = Date.now();
    const lastHeartbeatMs = new Date(session.lastHeartbeatAt).getTime();
    const wallClockDeltaSec = Math.max(0, (nowMs - lastHeartbeatMs) / 1000);

    // Prevent rapid-fire duplicate event flooding (< 0.4s apart)
    if (wallClockDeltaSec < 0.4 && !params.completed) {
      return {
        success: true,
        session,
        newlyValidatedSeconds: 0,
        newRewardTransaction: null,
      };
    }

    if (params.interrupted) {
      session.interruptionCount += 1;
    }

    const clampedPos = Math.max(
      0,
      Math.min(content.durationSeconds, Number(params.currentPositionSec) || 0)
    );
    const prevPos = session.lastPositionSec;
    const rawPosDelta = Math.max(0, clampedPos - prevPos);
    const reportedDelta = Math.max(0, Number(params.clientReportedDeltaSec) || rawPosDelta);
    session.rawReportedSeconds += Math.round(reportedDelta);

    // Anti-Fraud Guard 1: Check playback rate manipulation (> 1.5x)
    const rate = Number(params.playbackRate) || 1;
    if (rate > 1.5 && !session.fraudFlags.includes('excessive_playback_speed')) {
      session.fraudFlags.push('excessive_playback_speed');
    }

    // Anti-Fraud Guard 2: Server wall-clock bound (allow reasonable network jitter up to 30s per heartbeat)
    // Even if client claims 600s elapsed in 2 seconds of wall-clock time, server bounds by wallClockDeltaSec
    const maxAllowedWallDelta = Math.min(35, Math.max(1, wallClockDeltaSec * 1.35 + 1.5));
    if (rawPosDelta > maxAllowedWallDelta + 5) {
      if (!session.fraudFlags.includes('seek_or_timer_jump_clamped')) {
        session.fraudFlags.push('seek_or_timer_jump_clamped');
      }
    }

    const boundedSegmentDuration = Math.min(
      rawPosDelta > 0 ? rawPosDelta : Math.min(reportedDelta, maxAllowedWallDelta),
      maxAllowedWallDelta,
      content.durationSeconds
    );

    let newlyValidatedSeconds = 0;
    let newRewardTransaction: WalletTransaction | null = null;

    if (boundedSegmentDuration > 0 && rate <= 1.5) {
      const segStart = Math.max(0, clampedPos - boundedSegmentDuration);
      const segEnd = clampedPos;

      if (segEnd > segStart) {
        // Update session local ranges
        session.validatedRanges = this.mergeTimeRanges([
          ...session.validatedRanges,
          { startSec: segStart, endSec: segEnd },
        ]);
        session.validatedSeconds = this.sumRangesDuration(session.validatedRanges);
        session.validListeningMinutes = Number((session.validatedSeconds / 60).toFixed(2));

        // Deduplicate across all sessions for this (listenerId, contentId) pair so repeated loops don't inflate rewards
        if (session.isEligibleForReward) {
          const histKey = `${session.listenerId}_${session.contentId}`;
          let hist = this.listenerHistory.get(histKey);
          const isNewUniqueListener = !hist;
          if (!hist) {
            hist = {
              listenerId: session.listenerId,
              contentId: session.contentId,
              coveredRanges: [],
              totalUniqueValidatedSeconds: 0,
              lastSessionAt: nowMs,
            };
            this.listenerHistory.set(histKey, hist);
          }

          const prevUniqueTotal = hist.totalUniqueValidatedSeconds;
          hist.coveredRanges = this.mergeTimeRanges([
            ...hist.coveredRanges,
            { startSec: segStart, endSec: segEnd },
          ]);
          hist.totalUniqueValidatedSeconds = this.sumRangesDuration(hist.coveredRanges);
          hist.lastSessionAt = nowMs;

          newlyValidatedSeconds = Math.max(0, hist.totalUniqueValidatedSeconds - prevUniqueTotal);

          if (isNewUniqueListener && hist.totalUniqueValidatedSeconds >= 5) {
            content.uniqueListenersCount += 1;
          }

          if (newlyValidatedSeconds > 0) {
            content.totalValidatedListeningSeconds += newlyValidatedSeconds;
            content.updatedAt = new Date(nowMs).toISOString();

            const creatorProfile = this.getOrCreateCreatorProfile({ userId: content.creatorId });
            creatorProfile.totalValidListeningSeconds += newlyValidatedSeconds;
            creatorProfile.updatedAt = new Date(nowMs).toISOString();

            // Evaluate Listening Reward Engine
            newRewardTransaction = this.evaluateListeningRewardsForContent(
              content,
              new Date(nowMs).toISOString()
            );
            this.recalculateWalletBalances(content.creatorId);
          }
        }
      }
    }

    session.lastPositionSec = clampedPos;
    session.lastHeartbeatAt = new Date(nowMs).toISOString();

    if (params.completed || clampedPos >= content.durationSeconds * 0.95) {
      session.isCompleted = true;
      session.endedAt = new Date(nowMs).toISOString();
    }

    return {
      success: true,
      session,
      newlyValidatedSeconds,
      newRewardTransaction,
    };
  }

  /**
   * Evaluates whether a content item has accumulated a new 30-minute (1,800s) validated listening block
   * (or proportional confirmed milestone) and issues an immutable WalletTransaction using the effective rate.
   */
  private static evaluateListeningRewardsForContent(
    content: AudioContentSubmission,
    atTimestampIso: string
  ): WalletTransaction | null {
    if (content.status !== 'approved' || content.isPureReadingFlagged) {
      return null;
    }

    const effectiveRate = this.getEffectiveRate(atTimestampIso);
    const alreadyRewardedSec = this.contentRewardedListeningSeconds.get(content.id) || 0;
    const unrewardedSec = content.totalValidatedListeningSeconds - alreadyRewardedSec;

    // 30 minutes = 1800 seconds per full block
    const BLOCK_SECONDS = 1800;
    if (unrewardedSec < BLOCK_SECONDS) {
      return null;
    }

    const blocksToReward = Math.floor(unrewardedSec / BLOCK_SECONDS);
    const secondsBeingRewarded = blocksToReward * BLOCK_SECONDS;
    const newRewardedTotalSec = alreadyRewardedSec + secondsBeingRewarded;
    const blockIndex = Math.round(newRewardedTotalSec / BLOCK_SECONDS);

    const rawAmount = blocksToReward * effectiveRate.listeningRewardPer30Min;
    const cappedAmount = this.applyMonthlyBudgetCaps(
      content.creatorId,
      rawAmount,
      effectiveRate
    );

    this.contentRewardedListeningSeconds.set(content.id, newRewardedTotalSec);
    content.listeningRewardTotal += cappedAmount;

    if (cappedAmount <= 0) {
      return null;
    }

    const tx = this.recordTransaction({
      idempotencyKey: `listening_reward_${content.id}_block_${blockIndex}`,
      userId: content.creatorId,
      type: 'listening_reward',
      status: 'confirmed',
      amount: cappedAmount,
      contentId: content.id,
      contentTitle: content.title,
      appliedRateId: effectiveRate.id,
      rateSnapshot: {
        uploadRewardPerHour: effectiveRate.uploadRewardPerHour,
        listeningRewardPer30Min: effectiveRate.listeningRewardPer30Min,
      },
      description: `پاداش ${blocksToReward * 30} دقیقه شنیدن معتبر کاربران برای «${content.title}»`,
      createdAt: atTimestampIso,
    });

    return tx;
  }

  private static mergeTimeRanges(ranges: ValidatedTimeRange[]): ValidatedTimeRange[] {
    if (ranges.length === 0) return [];
    const sorted = [...ranges]
      .map((r) => ({
        startSec: Math.max(0, Number(r.startSec) || 0),
        endSec: Math.max(0, Number(r.endSec) || 0),
      }))
      .filter((r) => r.endSec > r.startSec)
      .sort((a, b) => a.startSec - b.startSec);

    if (sorted.length === 0) return [];

    const merged: ValidatedTimeRange[] = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const current = sorted[i];
      const last = merged[merged.length - 1];
      if (current.startSec <= last.endSec + 0.5) {
        last.endSec = Math.max(last.endSec, current.endSec);
      } else {
        merged.push(current);
      }
    }
    return merged;
  }

  private static sumRangesDuration(ranges: ValidatedTimeRange[]): number {
    return Math.round(
      ranges.reduce((sum, r) => sum + Math.max(0, r.endSec - r.startSec), 0)
    );
  }

  // ============================================================================
  // 7. WALLETS, FINANCIAL TRANSACTIONS & MONTHLY SETTLEMENTS
  // ============================================================================

  private static ensureWallet(userId: string): UserWallet {
    let wallet = this.wallets.get(userId);
    if (!wallet) {
      wallet = {
        userId,
        currency: 'TOMAN',
        pendingEarnings: 0,
        pendingRoomEarnings: 0,
        confirmedEarnings: 0,
        reservedForSettlement: 0,
        availableBalance: 0,
        totalEarnedAllTime: 0,
        totalSettledPaid: 0,
        updatedAt: new Date().toISOString(),
      };
      this.wallets.set(userId, wallet);
    }
    return wallet;
  }

  private static applyMonthlyBudgetCaps(
    creatorId: string,
    requestedAmount: number,
    rate: MonetizationRateConfig
  ): number {
    if (requestedAmount <= 0) return 0;
    const currentYearMonth = new Date().toISOString().slice(0, 7);

    let creatorMonthTotal = 0;
    let platformMonthTotal = 0;

    for (const tx of this.transactions.values()) {
      if (
        (tx.type === 'upload_reward' || tx.type === 'listening_reward') &&
        tx.status !== 'cancelled' &&
        tx.createdAt.startsWith(currentYearMonth)
      ) {
        platformMonthTotal += tx.amount;
        if (tx.userId === creatorId) {
          creatorMonthTotal += tx.amount;
        }
      }
    }

    const remainingCreatorCap = Math.max(0, rate.maxMonthlyCreatorEarnings - creatorMonthTotal);
    const remainingPlatformCap = Math.max(0, rate.maxMonthlyPlatformBudget - platformMonthTotal);

    return Math.max(0, Math.min(requestedAmount, remainingCreatorCap, remainingPlatformCap));
  }

  private static recordTransaction(params: {
    idempotencyKey: string;
    userId: string;
    type: WalletTransaction['type'];
    status: WalletTransaction['status'];
    amount: number;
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
    createdAt?: string;
  }): WalletTransaction {
    // Idempotency protection: never create duplicate financial transactions
    const existingTxId = this.idempotencyIndex.get(params.idempotencyKey);
    if (existingTxId) {
      const existingTx = this.transactions.get(existingTxId);
      if (existingTx) return existingTx;
    }

    const nowIso = params.createdAt || new Date().toISOString();
    const txId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const tx: WalletTransaction = {
      id: txId,
      idempotencyKey: params.idempotencyKey,
      userId: params.userId,
      type: params.type,
      status: params.status,
      amount: Math.round(params.amount),
      currency: 'TOMAN',
      contentId: params.contentId,
      contentTitle: params.contentTitle,
      roomId: params.roomId,
      roomTitle: params.roomTitle,
      relatedUserId: params.relatedUserId,
      settlementId: params.settlementId,
      settlementRequestId: params.settlementRequestId,
      appliedRateId: params.appliedRateId,
      rateSnapshot: params.rateSnapshot,
      description: params.description,
      createdAt: nowIso,
      confirmedAt: params.status === 'confirmed' ? nowIso : undefined,
    };

    this.transactions.set(txId, tx);
    this.idempotencyIndex.set(params.idempotencyKey, txId);
    this.recalculateWalletBalances(params.userId);
    return tx;
  }

  /**
   * Recalculates a user's wallet balances deterministically from validated internal records:
   * - pendingEarnings: Estimated value of pending_review uploads + accrued fractional listening seconds not yet converted to 30m blocks
   * - confirmedEarnings: Sum of 'confirmed' reward transactions not yet settled
   * - availableBalance: Sum of 'confirmed' + 'settled' (unpaid) earnings ready for payout
   */
  public static recalculateWalletBalances(userId: string): UserWallet {
    const wallet = this.ensureWallet(userId);
    const currentRate = this.getEffectiveRate();

    // 1. Compute Pending Earnings (pending uploads + fractional unrewarded listening seconds on approved content)
    let pendingAmount = 0;
    for (const content of this.audioContents.values()) {
      if (content.creatorId !== userId) continue;
      if (
        content.status === 'pending_review' &&
        !content.isPureReadingFlagged &&
        content.durationSeconds >= currentRate.minAudioDurationSeconds
      ) {
        pendingAmount += Math.round(
          (content.durationSeconds / 3600) * currentRate.uploadRewardPerHour
        );
      } else if (content.status === 'approved' && !content.isPureReadingFlagged) {
        const rewardedSec = this.contentRewardedListeningSeconds.get(content.id) || 0;
        const unrewardedSec = Math.max(0, content.totalValidatedListeningSeconds - rewardedSec);
        if (unrewardedSec >= currentRate.minValidSessionSeconds) {
          pendingAmount += Math.round(
            (unrewardedSec / 1800) * currentRate.listeningRewardPer30Min
          );
        }
      }
    }

    // 2. Compute Confirmed Earnings, Paid Room Pending/Confirmed Earnings, Top-ups, Tickets, Refunds & Settlement Requests
    let confirmedUnsettled = 0;
    let settledUnpaid = 0;
    let paidTotal = 0;

    let pendingRoomEarnings = 0;
    let confirmedRoomEarnings = 0;
    let totalTopups = 0;
    let totalTicketPayments = 0;
    let totalRefunds = 0;
    let totalAdminAdjustments = 0;
    let reservedForSettlement = 0;
    let paidViaRequests = 0;

    for (const tx of this.transactions.values()) {
      if (tx.userId !== userId) continue;

      if (tx.type === 'upload_reward' || tx.type === 'listening_reward') {
        if (tx.status === 'confirmed') {
          confirmedUnsettled += tx.amount;
        } else if (tx.status === 'settled') {
          settledUnpaid += tx.amount;
        } else if (tx.status === 'paid') {
          paidTotal += tx.amount;
        }
      } else if (tx.type === 'room_earning_pending') {
        if (tx.status === 'pending') {
          pendingRoomEarnings += Math.max(0, tx.amount);
        } else if (tx.status === 'confirmed') {
          confirmedRoomEarnings += Math.max(0, tx.amount);
        }
      } else if (tx.type === 'wallet_topup' && tx.status === 'confirmed') {
        totalTopups += Math.max(0, tx.amount);
      } else if (tx.type === 'room_ticket_payment' && tx.status === 'confirmed') {
        totalTicketPayments += Math.abs(tx.amount);
      } else if (tx.type === 'room_refund' && tx.status === 'confirmed') {
        totalRefunds += Math.max(0, tx.amount);
      } else if (tx.type === 'admin_adjustment' && tx.status === 'confirmed') {
        totalAdminAdjustments += tx.amount;
      } else if (tx.type === 'settlement_request') {
        if (tx.status === 'pending' || tx.status === 'settled') {
          reservedForSettlement += Math.abs(tx.amount);
        } else if (tx.status === 'paid') {
          paidViaRequests += Math.abs(tx.amount);
        }
      }
    }

    // Include any historical paid settlements not individually expanded
    const userSettlements = Array.from(this.settlements.values()).filter(
      (s) => s.userId === userId
    );
    const totalFromPaidSettlements = userSettlements
      .filter((s) => s.payoutStatus === 'paid')
      .reduce((acc, s) => acc + s.totalConfirmedAmount, 0);
    const totalFromUnpaidSettlements = userSettlements
      .filter((s) => s.payoutStatus !== 'paid')
      .reduce((acc, s) => acc + s.totalConfirmedAmount, 0);

    const resolvedPaid = Math.max(paidTotal, totalFromPaidSettlements);
    const resolvedSettledUnpaid = Math.max(settledUnpaid, totalFromUnpaidSettlements);

    const rawAvailable =
      confirmedUnsettled +
      resolvedSettledUnpaid +
      confirmedRoomEarnings +
      totalTopups +
      totalRefunds +
      totalAdminAdjustments -
      totalTicketPayments -
      reservedForSettlement -
      paidViaRequests;

    wallet.pendingEarnings = pendingAmount;
    wallet.pendingRoomEarnings = pendingRoomEarnings;
    wallet.confirmedEarnings = confirmedUnsettled + confirmedRoomEarnings;
    wallet.reservedForSettlement = reservedForSettlement;
    wallet.availableBalance = Math.max(0, rawAvailable);
    wallet.totalSettledPaid = resolvedPaid + paidViaRequests;
    wallet.totalEarnedAllTime =
      confirmedUnsettled + resolvedSettledUnpaid + resolvedPaid + confirmedRoomEarnings;
    wallet.updatedAt = new Date().toISOString();

    return wallet;
  }

  public static getUserWalletSummary(userId: string): {
    wallet: UserWallet;
    creatorProfile: CreatorProfile;
    transactions: WalletTransaction[];
    settlements: MonthlySettlementRecord[];
    settlementRequests: SettlementRequest[];
    activeRate: MonetizationRateConfig;
  } {
    this.init();
    const creatorProfile = this.getOrCreateCreatorProfile({ userId });
    const wallet = this.recalculateWalletBalances(userId);
    const transactions = Array.from(this.transactions.values())
      .filter((tx) => tx.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const settlements = Array.from(this.settlements.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.periodYearMonth.localeCompare(a.periodYearMonth));
    const settlementRequests = this.getSettlementRequests(userId);

    return {
      wallet,
      creatorProfile,
      transactions,
      settlements,
      settlementRequests,
      activeRate: this.getEffectiveRate(),
    };
  }

  /**
   * Admin-only: Execute Idempotent Monthly Settlement for a given YYYY-MM period.
   * Aggregates all confirmed upload_reward and listening_reward transactions for each eligible creator.
   * Idempotent: Re-running for the same periodYearMonth will not duplicate records or double-count transactions.
   */
  public static runMonthlySettlement(params: {
    adminUserId: string;
    adminEmail?: string;
    periodYearMonth: string; // e.g., '2026-10'
  }): {
    success: boolean;
    periodYearMonth?: string;
    processedSettlements?: MonthlySettlementRecord[];
    skippedAlreadySettledCount?: number;
    error?: string;
  } {
    this.init();
    const roleCheck = this.verifyUserRole(params.adminUserId, params.adminEmail);
    if (!roleCheck.canAccessAdminMonetization) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر سیستم مجاز به اجرای تسویه ماهانه است.',
      };
    }

    const period = (params.periodYearMonth || '').trim();
    if (!/^\d{4}-\d{2}$/.test(period)) {
      return {
        success: false,
        error: 'فرمت دوره ماهانه باید به صورت YYYY-MM باشد (مانند 2026-10).',
      };
    }

    const processedSettlements: MonthlySettlementRecord[] = [];
    let skippedAlreadySettledCount = 0;

    // Group confirmed, unsettled reward transactions matching the period by userId
    const txByUser = new Map<string, WalletTransaction[]>();
    for (const tx of this.transactions.values()) {
      if (
        (tx.type === 'upload_reward' || tx.type === 'listening_reward') &&
        tx.status === 'confirmed' &&
        tx.createdAt.startsWith(period)
      ) {
        const list = txByUser.get(tx.userId) || [];
        list.push(tx);
        txByUser.set(tx.userId, list);
      }
    }

    const nowIso = new Date().toISOString();

    for (const [userId, userTxs] of txByUser.entries()) {
      const settlementId = `${period}_${userId}`;
      const existingSettlement = this.settlements.get(settlementId);

      if (existingSettlement) {
        // Idempotency: If already settled and no new transactions exist, skip safely
        const newTxs = userTxs.filter((t) => !existingSettlement.transactionIds.includes(t.id));
        if (newTxs.length === 0) {
          skippedAlreadySettledCount += 1;
          processedSettlements.push(existingSettlement);
          continue;
        }
      }

      const uploadEarnings = userTxs
        .filter((t) => t.type === 'upload_reward')
        .reduce((sum, t) => sum + t.amount, 0);
      const listeningEarnings = userTxs
        .filter((t) => t.type === 'listening_reward')
        .reduce((sum, t) => sum + t.amount, 0);
      const totalConfirmedAmount = uploadEarnings + listeningEarnings;

      if (totalConfirmedAmount <= 0) continue;

      const currentWallet = this.recalculateWalletBalances(userId);
      if (currentWallet.availableBalance < totalConfirmedAmount) {
        continue;
      }

      const profile = this.getOrCreateCreatorProfile({ userId });

      // Mark included transactions as settled
      for (const tx of userTxs) {
        tx.status = 'settled';
        tx.settlementId = settlementId;
      }

      const settlementRecord: MonthlySettlementRecord = {
        id: settlementId,
        periodYearMonth: period,
        userId,
        userDisplayName: profile.displayName,
        uploadEarnings,
        listeningEarnings,
        totalConfirmedAmount,
        transactionIds: userTxs.map((t) => t.id),
        transactionCount: userTxs.length,
        payoutStatus: 'unpaid',
        settledAt: nowIso,
        processedBy: params.adminUserId,
      };

      this.settlements.set(settlementId, settlementRecord);

      // Record an auditable settlement summary transaction in the ledger
      this.recordTransaction({
        idempotencyKey: `monthly_settlement_${settlementId}`,
        userId,
        type: 'monthly_settlement',
        status: 'settled',
        amount: totalConfirmedAmount,
        settlementId,
        description: `تسویه حساب پایان ماه دوره ${period} (${userTxs.length} تراکنش تأییدشده)`,
        createdAt: nowIso,
      });

      const wallet = this.ensureWallet(userId);
      wallet.lastSettlementPeriod = period;
      this.recalculateWalletBalances(userId);

      processedSettlements.push(settlementRecord);
    }

    return {
      success: true,
      periodYearMonth: period,
      processedSettlements,
      skippedAlreadySettledCount,
    };
  }

  /**
   * Admin-only: Update payout status of a monthly settlement record (unpaid -> processing -> paid)
   */
  public static updateSettlementPayoutStatus(params: {
    adminUserId: string;
    adminEmail?: string;
    settlementId: string;
    payoutStatus: SettlementPayoutStatus;
    payoutReference?: string;
  }): {
    success: boolean;
    settlement?: MonthlySettlementRecord;
    error?: string;
  } {
    this.init();
    const roleCheck = this.verifyUserRole(params.adminUserId, params.adminEmail);
    if (!roleCheck.canAccessAdminMonetization) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر سیستم مجاز به تغییر وضعیت پرداخت تسویه‌ها است.',
      };
    }

    const settlement = this.settlements.get(params.settlementId);
    if (!settlement) {
      return { success: false, error: 'رکورد تسویه ماهانه یافت نشد.' };
    }

    const nowIso = new Date().toISOString();
    settlement.payoutStatus = params.payoutStatus;
    if (params.payoutReference) {
      settlement.payoutReference = params.payoutReference.trim();
    }

    if (params.payoutStatus === 'paid') {
      settlement.paidAt = settlement.paidAt || nowIso;
      settlement.payoutReference =
        settlement.payoutReference || `PAY-KG-${Date.now().toString().slice(-6)}`;

      // Update linked reward transactions to 'paid'
      for (const txId of settlement.transactionIds) {
        const tx = this.transactions.get(txId);
        if (tx) {
          tx.status = 'paid';
        }
      }

      // Record payout completion entry in ledger (idempotent)
      this.recordTransaction({
        idempotencyKey: `payout_completed_${settlement.id}`,
        userId: settlement.userId,
        type: 'payout_completed',
        status: 'paid',
        amount: settlement.totalConfirmedAmount,
        settlementId: settlement.id,
        description: `پرداخت نهایی تسویه دوره ${settlement.periodYearMonth} (شناسه مرجع: ${settlement.payoutReference})`,
        createdAt: nowIso,
      });
    }

    this.recalculateWalletBalances(settlement.userId);
    return { success: true, settlement };
  }

  /**
   * Admin-only: Overview of all rates, settlements, transactions, and platform-wide monetization metrics
   */
  public static getAdminOverview(params: {
    adminUserId: string;
    adminEmail?: string;
  }): {
    success: boolean;
    activeRate?: MonetizationRateConfig;
    rateHistory?: MonetizationRateConfig[];
    settlements?: MonthlySettlementRecord[];
    settlementRequests?: SettlementRequest[];
    recentTransactions?: WalletTransaction[];
    sessions?: ListeningSessionRecord[];
    metrics?: {
      totalApprovedContents: number;
      totalPendingReviews: number;
      totalValidatedListeningMinutes: number;
      totalConfirmedCreatorEarnings: number;
      totalPaidSettlements: number;
    };
    error?: string;
  } {
    this.init();
    const roleCheck = this.verifyUserRole(params.adminUserId, params.adminEmail);
    if (!roleCheck.canAccessAdminMonetization) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیران سیستم به پنل مدیریت نرخ‌ها و تسویه‌های درآمدزایی دسترسی دارند.',
      };
    }

    const contents = Array.from(this.audioContents.values());
    const totalApprovedContents = contents.filter((c) => c.status === 'approved').length;
    const totalPendingReviews = contents.filter((c) => c.status === 'pending_review').length;
    const totalValidatedSeconds = contents.reduce(
      (sum, c) => sum + c.totalValidatedListeningSeconds,
      0
    );

    const allSettlements = Array.from(this.settlements.values()).sort((a, b) =>
      b.periodYearMonth.localeCompare(a.periodYearMonth)
    );
    const allTransactions = Array.from(this.transactions.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const totalConfirmedCreatorEarnings = allTransactions
      .filter(
        (tx) =>
          (tx.type === 'upload_reward' || tx.type === 'listening_reward') &&
          tx.status !== 'cancelled'
      )
      .reduce((sum, tx) => sum + tx.amount, 0);

    const totalPaidSettlements = allSettlements
      .filter((s) => s.payoutStatus === 'paid')
      .reduce((sum, s) => sum + s.totalConfirmedAmount, 0);

    return {
      success: true,
      activeRate: this.getEffectiveRate(),
      rateHistory: this.getAllRates(),
      settlements: allSettlements,
      settlementRequests: this.getSettlementRequests(),
      recentTransactions: allTransactions.slice(0, 50),
      sessions: Array.from(this.listeningSessions.values()).slice(-30).reverse(),
      metrics: {
        totalApprovedContents,
        totalPendingReviews,
        totalValidatedListeningMinutes: Math.round(totalValidatedSeconds / 60),
        totalConfirmedCreatorEarnings,
        totalPaidSettlements,
      },
    };
  }

  // ============================================================================
  // 8. PAID PRIVATE ROOMS, WALLET TOP-UPS, REFUNDS & SETTLEMENT REQUESTS
  // ============================================================================

  public static topUpWallet(params: {
    userId: string;
    amount: number;
    note?: string;
  }): {
    success: boolean;
    wallet?: UserWallet;
    transaction?: WalletTransaction;
    error?: string;
  } {
    this.init();
    const cleanUid = (params.userId || '').trim();
    if (!cleanUid || cleanUid === 'guest') {
      return { success: false, error: 'برای افزایش موجودی کیف پول ابتدا وارد حساب کاربری شوید.' };
    }

    const amount = Math.round(Number(params.amount) || 0);
    if (!Number.isFinite(amount) || amount < 1000 || amount > 50000000) {
      return {
        success: false,
        error: 'مبلغ افزایش موجودی باید بین ۱,۰۰۰ تا ۵۰,۰۰۰,۰۰۰ تومان باشد.',
      };
    }

    this.getOrCreateCreatorProfile({ userId: cleanUid });
    const nowIso = new Date().toISOString();
    const tx = this.recordTransaction({
      idempotencyKey: `wallet_topup_${cleanUid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: cleanUid,
      type: 'wallet_topup',
      status: 'confirmed',
      amount,
      description: params.note?.trim() || `افزایش موجودی کیف پول لایبروم به مبلغ ${amount.toLocaleString('fa-IR')} تومان`,
      createdAt: nowIso,
    });

    const wallet = this.recalculateWalletBalances(cleanUid);
    return { success: true, wallet, transaction: tx };
  }

  public static payPaidRoomEntry(params: {
    roomId: string;
    roomTitle: string;
    hostId: string;
    participantId: string;
    participantName?: string;
    entryFee: number;
  }): {
    success: boolean;
    alreadyPaid?: boolean;
    insufficientBalance?: boolean;
    availableBalance?: number;
    requiredAmount?: number;
    wallet?: UserWallet;
    debitTx?: WalletTransaction;
    hostPendingTx?: WalletTransaction;
    error?: string;
  } {
    this.init();
    const cleanParticipantId = (params.participantId || '').trim();
    if (!cleanParticipantId || cleanParticipantId === 'guest') {
      return { success: false, error: 'برای پرداخت ورودی اتاق خصوصی ابتدا وارد حساب کاربری شوید.' };
    }

    if (cleanParticipantId === params.hostId) {
      const hostWallet = this.recalculateWalletBalances(params.hostId);
      return { success: true, alreadyPaid: true, wallet: hostWallet };
    }

    const entryFee = Math.round(Number(params.entryFee) || 0);
    if (!Number.isFinite(entryFee) || entryFee < 10000 || entryFee > 1000000) {
      return {
        success: false,
        error: 'مبلغ ورودی اتاق خصوصی باید بین ۱۰,۰۰۰ تا ۱,۰۰۰,۰۰۰ تومان باشد.',
      };
    }

    const ticketKey = `room_ticket_${params.roomId}_${cleanParticipantId}`;
    const existingTicketId = this.idempotencyIndex.get(ticketKey);
    if (existingTicketId) {
      const existingTicket = this.transactions.get(existingTicketId);
      if (existingTicket && existingTicket.status !== 'cancelled') {
        const wallet = this.recalculateWalletBalances(cleanParticipantId);
        return { success: true, alreadyPaid: true, wallet, debitTx: existingTicket };
      }
    }

    this.getOrCreateCreatorProfile({ userId: cleanParticipantId, displayName: params.participantName });
    this.getOrCreateCreatorProfile({ userId: params.hostId });

    const participantWallet = this.recalculateWalletBalances(cleanParticipantId);
    if (participantWallet.availableBalance < entryFee) {
      return {
        success: false,
        insufficientBalance: true,
        availableBalance: participantWallet.availableBalance,
        requiredAmount: entryFee,
        error: `موجودی کیف پول شما (${participantWallet.availableBalance.toLocaleString('fa-IR')} تومان) برای پرداخت ورودی ${entryFee.toLocaleString('fa-IR')} تومانی کافی نیست.`,
      };
    }

    const nowIso = new Date().toISOString();
    const cleanTitle = (params.roomTitle || 'هم‌نشینی خصوصی').trim();

    // 1. Deduct entryFee from participant's wallet
    const debitTx = this.recordTransaction({
      idempotencyKey: ticketKey,
      userId: cleanParticipantId,
      type: 'room_ticket_payment',
      status: 'confirmed',
      amount: -entryFee,
      roomId: params.roomId,
      roomTitle: cleanTitle,
      relatedUserId: params.hostId,
      description: `پرداخت ورودی هم‌نشینی خصوصی «${cleanTitle}» (۱۰۰٪ سهم میزبان - بدون کارمزد)`,
      createdAt: nowIso,
    });

    // 2. Credit 100% of entryFee (0% commission) to host as pending room earning until room completion
    const hostPendingTx = this.recordTransaction({
      idempotencyKey: `room_earning_${params.roomId}_${cleanParticipantId}`,
      userId: params.hostId,
      type: 'room_earning_pending',
      status: 'pending',
      amount: entryFee,
      roomId: params.roomId,
      roomTitle: cleanTitle,
      relatedUserId: cleanParticipantId,
      description: `درآمد معلق بلیت هم‌نشینی خصوصی «${cleanTitle}» از ${params.participantName || 'شرکت‌کننده'} (آزادسازی پس از اتمام موفق)`,
      createdAt: nowIso,
    });

    const updatedWallet = this.recalculateWalletBalances(cleanParticipantId);
    this.recalculateWalletBalances(params.hostId);

    return {
      success: true,
      alreadyPaid: false,
      wallet: updatedWallet,
      debitTx,
      hostPendingTx,
    };
  }

  public static confirmPaidRoomEarnings(roomId: string): {
    confirmedCount: number;
    totalConfirmedAmount: number;
  } {
    this.init();
    const nowIso = new Date().toISOString();
    const hostTotals = new Map<string, { amount: number; roomTitle: string }>();
    let confirmedCount = 0;
    let totalConfirmedAmount = 0;

    for (const tx of this.transactions.values()) {
      if (
        tx.type === 'room_earning_pending' &&
        tx.roomId === roomId &&
        tx.status === 'pending'
      ) {
        tx.status = 'confirmed';
        tx.confirmedAt = nowIso;
        confirmedCount += 1;
        totalConfirmedAmount += Math.max(0, tx.amount);

        const prev = hostTotals.get(tx.userId) || {
          amount: 0,
          roomTitle: tx.roomTitle || 'هم‌نشینی خصوصی',
        };
        prev.amount += Math.max(0, tx.amount);
        hostTotals.set(tx.userId, prev);
      }
    }

    for (const [hostId, info] of hostTotals.entries()) {
      this.recalculateWalletBalances(hostId);
      NotificationManager.dispatch({
        recipientId: hostId,
        type: 'system',
        title: `آزادسازی درآمد هم‌نشینی «${info.roomTitle}»`,
        body: `پس از اتمام موفق هم‌نشینی خصوصی، مبلغ ${info.amount.toLocaleString('fa-IR')} تومان به موجودی قابل تسویه کیف پول شما اضافه شد.`,
        actionUrl: '/monetization',
        roomId,
        roomTitle: info.roomTitle,
      });
    }

    return { confirmedCount, totalConfirmedAmount };
  }

  public static refundPaidRoomParticipants(
    roomId: string,
    reason?: string
  ): {
    refundedCount: number;
    totalRefundedAmount: number;
  } {
    this.init();
    const nowIso = new Date().toISOString();
    let refundedCount = 0;
    let totalRefundedAmount = 0;
    const affectedHosts = new Set<string>();

    // 1. Refund every confirmed participant ticket payment idempotently
    for (const tx of Array.from(this.transactions.values())) {
      if (
        tx.type === 'room_ticket_payment' &&
        tx.roomId === roomId &&
        tx.status === 'confirmed'
      ) {
        const refundKey = `room_refund_${roomId}_${tx.userId}`;
        if (!this.idempotencyIndex.has(refundKey)) {
          const refundAmount = Math.abs(tx.amount);
          const roomTitle = tx.roomTitle || 'هم‌نشینی خصوصی';
          this.recordTransaction({
            idempotencyKey: refundKey,
            userId: tx.userId,
            type: 'room_refund',
            status: 'confirmed',
            amount: refundAmount,
            roomId,
            roomTitle,
            relatedUserId: tx.relatedUserId,
            description: `بازگشت کامل وجه هم‌نشینی لغوشده «${roomTitle}» به کیف پول${reason ? ` (${reason})` : ''}`,
            createdAt: nowIso,
          });
          refundedCount += 1;
          totalRefundedAmount += refundAmount;

          NotificationManager.dispatch({
            recipientId: tx.userId,
            type: 'room_cancelled',
            title: `بازگشت وجه هم‌نشینی «${roomTitle}»`,
            body: `به دلیل لغو یا عدم برگزاری هم‌نشینی خصوصی، مبلغ ${refundAmount.toLocaleString('fa-IR')} تومان به کیف پول شما بازگردانده شد.`,
            actionUrl: '/monetization',
            roomId,
            roomTitle,
          });
        }
      }
    }

    // 2. Cancel all pending room earnings for this room so host cannot settle cancelled room earnings
    for (const tx of this.transactions.values()) {
      if (
        tx.type === 'room_earning_pending' &&
        tx.roomId === roomId &&
        tx.status !== 'cancelled'
      ) {
        tx.status = 'cancelled';
        affectedHosts.add(tx.userId);
      }
    }

    for (const hostId of affectedHosts) {
      this.recalculateWalletBalances(hostId);
    }

    return { refundedCount, totalRefundedAmount };
  }

  public static createSettlementRequest(params: {
    userId: string;
    userDisplayName?: string;
    userUsername?: string;
    shabaNumber: string;
    amount: number;
  }): {
    success: boolean;
    request?: SettlementRequest;
    wallet?: UserWallet;
    transaction?: WalletTransaction;
    error?: string;
  } {
    this.init();
    const cleanUid = (params.userId || '').trim();
    if (!cleanUid || cleanUid === 'guest') {
      return { success: false, error: 'برای ثبت درخواست تسویه حساب ابتدا وارد حساب کاربری شوید.' };
    }

    const cleanShaba = (params.shabaNumber || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^IR[0-9]{24}$/.test(cleanShaba)) {
      return {
        success: false,
        error: 'شماره شبا باید با IR آغاز شده و شامل ۲۴ رقم معتبر باشد.',
      };
    }

    const amount = Math.round(Number(params.amount) || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { success: false, error: 'مبلغ درخواست تسویه باید عددی مثبت و معتبر باشد.' };
    }

    const profile = this.getOrCreateCreatorProfile({
      userId: cleanUid,
      displayName: params.userDisplayName,
      username: params.userUsername,
    });
    profile.shabaNumber = cleanShaba;
    profile.updatedAt = new Date().toISOString();

    const wallet = this.recalculateWalletBalances(cleanUid);
    if (amount > wallet.availableBalance) {
      return {
        success: false,
        error: `مبلغ درخواستی (${amount.toLocaleString('fa-IR')} تومان) از موجودی قابل تسویه شما (${wallet.availableBalance.toLocaleString('fa-IR')} تومان) بیشتر است. توجه: درآمد اتاق‌های خصوصی فقط پس از اتمام موفق جلسه قابل تسویه می‌شود.`,
      };
    }

    const nowIso = new Date().toISOString();
    const requestId = `setreq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const request: SettlementRequest = {
      id: requestId,
      userId: cleanUid,
      userDisplayName: params.userDisplayName?.trim() || profile.displayName,
      userUsername: params.userUsername?.trim() || profile.username,
      shabaNumber: cleanShaba,
      amount,
      currency: 'TOMAN',
      status: 'pending',
      createdAt: nowIso,
    };

    this.settlementRequests.set(requestId, request);

    const tx = this.recordTransaction({
      idempotencyKey: `settlement_req_${requestId}`,
      userId: cleanUid,
      type: 'settlement_request',
      status: 'pending',
      amount: -amount,
      settlementRequestId: requestId,
      description: `درخواست تسویه حساب به شبای ${cleanShaba} (در انتظار بررسی و تایید مدیر)`,
      createdAt: nowIso,
    });

    const updatedWallet = this.recalculateWalletBalances(cleanUid);
    return { success: true, request, wallet: updatedWallet, transaction: tx };
  }

  public static getSettlementRequests(userId?: string): SettlementRequest[] {
    this.init();
    let list = Array.from(this.settlementRequests.values());
    if (userId) {
      list = list.filter((r) => r.userId === userId);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static reviewSettlementRequest(params: {
    adminUserId: string;
    adminEmail?: string;
    reviewerName?: string;
    requestId: string;
    decision: Exclude<SettlementRequestStatus, 'pending'>;
    payoutReference?: string;
    reviewNotes?: string;
  }): {
    success: boolean;
    request?: SettlementRequest;
    wallet?: UserWallet;
    error?: string;
  } {
    this.init();
    const roleCheck = this.verifyUserRole(params.adminUserId, params.adminEmail);
    if (!roleCheck.canAccessAdminMonetization) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر سیستم یا اپراتور مالی مجاز به بررسی درخواست‌های تسویه است.',
      };
    }

    const request = this.settlementRequests.get(params.requestId);
    if (!request) {
      return { success: false, error: 'درخواست تسویه حساب مورد نظر یافت نشد.' };
    }

    if (request.status === 'paid' || request.status === 'rejected') {
      return {
        success: false,
        error: 'این درخواست تسویه قبلاً به صورت نهایی تعیین تکلیف شده است.',
      };
    }

    const nowIso = new Date().toISOString();
    request.status = params.decision;
    request.reviewedBy = params.adminUserId;
    request.reviewerName = params.reviewerName || 'مدیر مالی لایبروم';
    request.reviewedAt = nowIso;
    if (params.reviewNotes?.trim()) {
      request.reviewNotes = params.reviewNotes.trim();
    }

    const linkedTx = Array.from(this.transactions.values()).find(
      (tx) => tx.type === 'settlement_request' && tx.settlementRequestId === request.id
    );

    if (params.decision === 'paid') {
      request.paidAt = nowIso;
      request.payoutReference =
        params.payoutReference?.trim() || `PAY-KG-${Date.now().toString().slice(-6)}`;
      if (linkedTx) {
        linkedTx.status = 'paid';
        linkedTx.confirmedAt = nowIso;
        linkedTx.description = `تسویه حساب پرداخت‌شده به شبای ${request.shabaNumber} (شناسه مرجع: ${request.payoutReference})`;
      }
      NotificationManager.dispatch({
        recipientId: request.userId,
        type: 'system',
        title: 'پرداخت درخواست تسویه حساب',
        body: `درخواست تسویه مبلغ ${request.amount.toLocaleString('fa-IR')} تومان تأیید و با شناسه ${request.payoutReference} به حساب شما واریز شد.`,
        actionUrl: '/monetization',
      });
    } else if (params.decision === 'rejected') {
      if (linkedTx) {
        linkedTx.status = 'cancelled';
        linkedTx.description = `درخواست تسویه حساب رد شد و مبلغ به موجودی قابل استفاده کیف پول بازگشت${request.reviewNotes ? ` (${request.reviewNotes})` : ''}`;
      }
      NotificationManager.dispatch({
        recipientId: request.userId,
        type: 'system',
        title: 'رد درخواست تسویه حساب',
        body: `درخواست تسویه ${request.amount.toLocaleString('fa-IR')} تومانی شما رد شد و مبلغ به موجودی کیف پول بازگردانده شد.${request.reviewNotes ? ` علت: ${request.reviewNotes}` : ''}`,
        actionUrl: '/monetization',
      });
    } else if (params.decision === 'approved') {
      if (linkedTx) {
        linkedTx.description = `درخواست تسویه حساب تأیید شد و در صف واریز بانکی قرار دارد (${request.shabaNumber})`;
      }
    }

    const wallet = this.recalculateWalletBalances(request.userId);
    return { success: true, request, wallet };
  }

  /**
   * Generates a clean, valid PCM WAV buffer so seeded or synthesized audio commentaries
   * can be played back reliably in standard HTML5 <audio> elements during review and listening.
   */
  public static generateSynthesizedAudioWav(contentId: string, durationHintSec = 25): Buffer {
    const sampleRate = 8000;
    const numSeconds = Math.min(30, Math.max(10, durationHintSec));
    const numSamples = sampleRate * numSeconds;
    const bytesPerSample = 2; // 16-bit mono
    const dataSize = numSamples * bytesPerSample;
    const buffer = Buffer.alloc(44 + dataSize);

    // RIFF header
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + dataSize, 4);
    buffer.write('WAVE', 8);
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16); // PCM chunk size
    buffer.writeUInt16LE(1, 20); // PCM format = 1
    buffer.writeUInt16LE(1, 22); // Mono = 1 channel
    buffer.writeUInt32LE(sampleRate, 24);
    buffer.writeUInt32LE(sampleRate * bytesPerSample, 28);
    buffer.writeUInt16LE(bytesPerSample, 32);
    buffer.writeUInt16LE(16, 34); // 16 bits per sample
    buffer.write('data', 36);
    buffer.writeUInt32LE(dataSize, 40);

    // Pick a warm harmonic chord based on contentId hash
    let hash = 0;
    for (let i = 0; i < contentId.length; i++) {
      hash = (hash * 31 + contentId.charCodeAt(i)) & 0xffff;
    }
    const baseFreq = 220 + (hash % 110); // Warm A3-D4 range

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      // Soft speech-cadence envelope
      const cadence = 0.55 + 0.45 * Math.sin(2 * Math.PI * 1.8 * t) * Math.cos(2 * Math.PI * 0.4 * t);
      const wave =
        0.5 * Math.sin(2 * Math.PI * baseFreq * t) +
        0.3 * Math.sin(2 * Math.PI * (baseFreq * 1.25) * t) +
        0.2 * Math.sin(2 * Math.PI * (baseFreq * 1.5) * t);
      const sample = Math.max(-1, Math.min(1, wave * cadence * 0.25));
      buffer.writeInt16LE(Math.floor(sample * 32767), 44 + i * 2);
    }

    return buffer;
  }

  /**
   * Synchronize Admin Control Center 4-tier RBAC roles with MonetizationManager
   */
  public static syncAdminRole(
    userId: string,
    adminRole: 'super_admin' | 'admin' | 'content_moderator' | 'financial_operator' | null
  ): void {
    this.init();
    const uid = (userId || '').trim();
    if (!uid) return;

    this.adminUserIds.delete(uid);
    this.operatorUserIds.delete(uid);

    if (adminRole === 'super_admin' || adminRole === 'admin' || adminRole === 'financial_operator') {
      this.adminUserIds.add(uid);
      this.operatorUserIds.add(uid);
    } else if (adminRole === 'content_moderator') {
      this.operatorUserIds.add(uid);
    }
  }

  public static getAllCreatorProfiles(): CreatorProfile[] {
    this.init();
    return Array.from(this.creatorProfiles.values());
  }

  public static getAllWallets(): UserWallet[] {
    this.init();
    return Array.from(this.wallets.values());
  }

  public static getAllAudioSubmissions(): AudioContentSubmission[] {
    this.init();
    return Array.from(this.audioContents.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public static getAllTransactionsList(): WalletTransaction[] {
    this.init();
    return Array.from(this.transactions.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public static getAllSettlementsList(): MonthlySettlementRecord[] {
    this.init();
    return Array.from(this.settlements.values()).sort((a, b) =>
      b.periodYearMonth.localeCompare(a.periodYearMonth)
    );
  }

  /**
   * Authoritative Admin method to update a creator's monetization eligibility and status
   */
  public static adminUpdateCreatorEligibility(params: {
    userId: string;
    displayName?: string;
    username?: string;
    photoURL?: string;
    isEligible: boolean;
    monetizationStatus: 'active' | 'suspended' | 'ineligible';
    eligibilityNotes?: string;
    shabaNumber?: string;
  }): CreatorProfile {
    this.init();
    const nowIso = new Date().toISOString();
    const existing = this.creatorProfiles.get(params.userId);
    let profile: CreatorProfile;
    if (!existing) {
      profile = {
        userId: params.userId,
        displayName: params.displayName || 'کاربر لایبروم',
        username: params.username || params.userId,
        photoURL: resolvePredefinedAvatar(params.photoURL, params.userId),
        isEligible: params.isEligible,
        monetizationStatus: params.monetizationStatus,
        eligibilityNotes: params.eligibilityNotes || '',
        approvedContentCount: 0,
        totalApprovedDurationSeconds: 0,
        totalValidListeningSeconds: 0,
        shabaNumber: params.shabaNumber,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.creatorProfiles.set(params.userId, profile);
      this.ensureWallet(params.userId);
    } else {
      profile = existing;
      profile.isEligible = params.isEligible;
      profile.monetizationStatus = params.monetizationStatus;
      if (params.eligibilityNotes !== undefined) {
        profile.eligibilityNotes = params.eligibilityNotes;
      }
      if (params.shabaNumber !== undefined) {
        profile.shabaNumber = params.shabaNumber;
      }
      if (params.displayName) profile.displayName = params.displayName;
      if (params.username) profile.username = params.username;
      if (params.photoURL) {
        profile.photoURL = resolvePredefinedAvatar(params.photoURL, params.userId);
      } else {
        profile.photoURL = resolvePredefinedAvatar(profile.photoURL, params.userId);
      }
      profile.updatedAt = nowIso;
    }
    return profile;
  }
}

