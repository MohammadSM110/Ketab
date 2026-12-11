/**
 * KetabGap - Authoritative Admin Control Center Manager & Cryptographic Security Gate
 * Powers the 8 core modules of the Admin Control Center + Hardened Username/Password Security:
 * 0. Cryptographic Admin Authentication (Scrypt password hashing, 256-bit session tokens, 5-attempt brute-force lockout)
 * 1. Admin Dashboard (KPIs, trends for today/7d/30d, popular items, recent events)
 * 2. User Management (search, roles, account types, warnings, suspensions, bans, capability restrictions)
 * 3. Live Room Management (live/scheduled/completed inspection, real-time WebSocket termination, visibility)
 * 4. Moderation & Reports (report queue, violation categorization, approve/reject/escalate + linked actions)
 * 5. System Notifications (predefined official Persian templates, one-way NotificationManager dispatch)
 * 6. Monetization Management (applications, eligibility, rates, settlements, wallets, review queue)
 * 7. Content & Platform Management (books, topics, featured toggles, visibility, platform announcements/settings)
 * 8. Admin Roles & Activity History (4-tier RBAC + immutable audit log)
 */

import crypto from 'crypto';
import {
  AccountModerationStatus,
  AdminActionCategory,
  AdminActiveSession,
  AdminAuditLogEntry,
  AdminAuthCheckResponse,
  AdminCatalogBookItem,
  AdminCatalogTopicItem,
  AdminCredentialMetadata,
  AdminDashboardDateRange,
  AdminDashboardOverview,
  AdminLoginResult,
  AdminModerationReport,
  AdminPermissions,
  AdminRole,
  AdminRoomRecord,
  AdminTrendPoint,
  AdminUserRecord,
  MonetizationApplicationRecord,
  PlatformAnnouncement,
  PlatformSettingsConfig,
  ReportResolutionStatus,
  RoomVisibilityStatus,
  SeedDataStatusResponse,
  SmsProviderConfig,
  SystemNotificationTemplate,
  UserAccountType,
  UserCapabilityFlags,
  UserViolationRecord,
  ViolationCategory,
} from '../types/admin';
import { SmsAuthManager } from './smsAuthManager';
import { AudioRoomManager } from './audioRoomManager';
import { MonetizationManager } from './monetizationManager';
import { NotificationManager } from './notificationManager';
import { PublicProfileManager } from './publicProfileManager';
import { ScheduledNotificationEngine } from './scheduledNotificationEngine';
import { resolvePredefinedAvatar } from '../core/config/avatars';

interface StoredAdminCredential {
  userId: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  lastLoginAt?: string;
  failedAttempts: number;
  lockedUntilMs?: number;
  passwordUpdatedAt: string;
}

interface StoredAdminSession extends AdminActiveSession {
  token: string;
  expiresAtMs: number;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export class AdminManager {
  private static initialized = false;

  // 4-Tier Admin Role Assignments (userId -> AdminRole)
  private static userAdminRoles: Map<string, AdminRole> = new Map([
    ['user_sara_ahmadi', 'super_admin'],
    ['admin_ketabgap', 'super_admin'],
    ['user_ali_rezaei', 'admin'],
    ['user_maryam_tehrani', 'content_moderator'],
    ['user_babak', 'financial_operator'],
  ]);

  // Super Admin Email Whitelist
  private static superAdminEmails: Set<string> = new Set([
    'metalsut93@gmail.com',
  ]);

  // Cryptographic Admin Credentials Store (userId -> StoredAdminCredential)
  private static adminCredentials: Map<string, StoredAdminCredential> = new Map();

  // Active Authenticated Admin Sessions (token -> StoredAdminSession)
  private static activeSessions: Map<string, StoredAdminSession> = new Map();

  // Brute-force IP/Username tracker for unknown usernames
  private static unknownUserAttempts: Map<string, { count: number; lockedUntilMs?: number }> =
    new Map();

  // Authoritative Stores
  private static users: Map<string, AdminUserRecord> = new Map();
  private static roomMetadata: Map<
    string,
    {
      visibility: RoomVisibilityStatus;
      isFeatured: boolean;
      reportsCount: number;
      terminatedByAdmin?: boolean;
      terminationReason?: string;
      terminatedAt?: string;
      terminatedByAdminId?: string;
      moderationHistory: {
        id: string;
        action: string;
        reason: string;
        adminName: string;
        timestamp: string;
      }[];
    }
  > = new Map();
  private static reports: Map<string, AdminModerationReport> = new Map();
  private static notificationTemplates: Map<string, SystemNotificationTemplate> = new Map();
  private static monetizationApplications: Map<string, MonetizationApplicationRecord> = new Map();
  private static books: Map<string, AdminCatalogBookItem> = new Map();
  private static topics: Map<string, AdminCatalogTopicItem> = new Map();
  private static auditLogs: AdminAuditLogEntry[] = [];
  private static platformSettings: PlatformSettingsConfig = {
    maintenanceMode: false,
    allowNewRegistrations: true,
    allowNewRoomCreation: true,
    requireMonetizationApproval: true,
    maxDefaultRoomCapacity: 100,
    communityGuidelinesVersion: '۲.۴ (مهر ۱۴۰۵)',
    activeAnnouncements: [],
    smsProvider: {
      enabled: true,
      providerId: process.env.SMS_PROVIDER_ID || 'unconfigured',
      providerLabel: process.env.SMS_PROVIDER_LABEL || 'پیکربندی‌نشده (آماده اتصال در پنل مدیریت)',
      apiEndpoint: process.env.SMS_API_ENDPOINT || '',
      apiKey: process.env.SMS_API_KEY || '',
      senderLine: process.env.SMS_SENDER_LINE || '',
      templateName: process.env.SMS_TEMPLATE_NAME || 'ketabgap-otp',
      otpLength: 5,
      otpTtlSeconds: 120,
      updatedAt: new Date().toISOString(),
    },
    updatedAt: new Date().toISOString(),
    updatedBy: 'سارا احمدی (مدیر ارشد)',
  };

  public static init(): void {
    if (this.initialized) return;
    this.initialized = true;

    MonetizationManager.init();
    SmsAuthManager.registerConfigProvider(() => this.platformSettings.smsProvider!);
    AudioRoomManager.setUserAccessChecker((uid) => this.canUserSpeakOrJoin(uid));
    this.seedUsers();
    this.seedAdminCredentials();
    this.seedRoomMetadata();
    this.seedNotificationTemplates();
    this.seedModerationReports();
    this.seedMonetizationApplications();
    this.seedCatalogContent();
    this.seedPlatformSettings();
    this.seedAuditLogs();
  }

  // ============================================================================
  // 0. CRYPTOGRAPHIC ADMIN AUTHENTICATION & HARDENED SECURITY GATE
  // ============================================================================

  private static hashPassword(password: string, salt: string): string {
    return crypto.scryptSync(password, salt, 64).toString('hex');
  }

  private static verifyPasswordHash(
    password: string,
    salt: string,
    expectedHashHex: string
  ): boolean {
    try {
      const derivedHex = this.hashPassword(password, salt);
      const a = Buffer.from(derivedHex, 'hex');
      const b = Buffer.from(expectedHashHex, 'hex');
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  public static validatePasswordStrength(password: string): {
    valid: boolean;
    error?: string;
  } {
    if (!password || password.length < 10) {
      return {
        valid: false,
        error: 'رمز عبور امنیتی ادمین باید حداقل ۱۰ کاراکتر باشد.',
      };
    }
    if (!/[A-Z]/.test(password)) {
      return {
        valid: false,
        error: 'رمز عبور باید حداقل شامل یک حرف بزرگ انگلیسی (A-Z) باشد.',
      };
    }
    if (!/[a-z]/.test(password)) {
      return {
        valid: false,
        error: 'رمز عبور باید حداقل شامل یک حرف کوچک انگلیسی (a-z) باشد.',
      };
    }
    if (!/[0-9]/.test(password)) {
      return {
        valid: false,
        error: 'رمز عبور باید حداقل شامل یک عدد (0-9) باشد.',
      };
    }
    if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
      return {
        valid: false,
        error: 'رمز عبور باید حداقل شامل یک کاراکتر ویژه (!@#$%^&*) باشد.',
      };
    }
    return { valid: true };
  }

  private static seedAdminCredentials(): void {
    const nowIso = new Date().toISOString();
    const isProd = process.env.NODE_ENV === 'production';
    const enableDemoAccounts =
      !isProd || process.env.ADMIN_ENABLE_DEMO_ACCOUNTS === 'true';

    if (isProd && !process.env.ADMIN_MASTER_PASSWORD) {
      console.warn(
        '[AdminManager] WARNING: ADMIN_MASTER_PASSWORD is not set in production environment. Set ADMIN_MASTER_PASSWORD or sign in via verified Super Admin Firebase SSO.'
      );
    }

    const initialAccounts: {
      userId: string;
      username: string;
      password: string;
    }[] = [
      {
        userId: 'user_sara_ahmadi',
        username: process.env.ADMIN_MASTER_USERNAME || 'sara_superadmin',
        password: process.env.ADMIN_MASTER_PASSWORD || 'KetabGap@2026!Super',
      },
    ];

    if (enableDemoAccounts) {
      initialAccounts.push(
        {
          userId: 'user_ali_rezaei',
          username: 'ali_admin',
          password: process.env.ADMIN_ALI_PASSWORD || 'KetabGap@2026!Admin',
        },
        {
          userId: 'user_maryam_tehrani',
          username: 'maryam_mod',
          password: process.env.ADMIN_MARYAM_PASSWORD || 'KetabGap@2026!Mod',
        },
        {
          userId: 'user_babak',
          username: 'babak_finance',
          password: process.env.ADMIN_BABAK_PASSWORD || 'KetabGap@2026!Fin',
        }
      );
    }

    for (const item of initialAccounts) {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = this.hashPassword(item.password, salt);
      this.adminCredentials.set(item.userId, {
        userId: item.userId,
        username: item.username,
        passwordSalt: salt,
        passwordHash,
        failedAttempts: 0,
        passwordUpdatedAt: nowIso,
      });
      const u = this.users.get(item.userId);
      if (u) {
        u.adminUsername = item.username;
      }
    }
  }

  public static loginWithCredentials(params: {
    username: string;
    password: string;
    ipAddress?: string;
  }): AdminLoginResult {
    this.init();
    const cleanUsername = (params.username || '').trim().toLowerCase();
    const rawPassword = params.password || '';
    const now = Date.now();

    if (!cleanUsername || !rawPassword) {
      return {
        success: false,
        error: 'لطفاً نام کاربری و رمز عبور امنیتی مدیریت را وارد کنید.',
      };
    }

    // Find matching credential by username
    let matchedCred: StoredAdminCredential | undefined;
    for (const cred of this.adminCredentials.values()) {
      if (cred.username.toLowerCase() === cleanUsername) {
        matchedCred = cred;
        break;
      }
    }

    if (!matchedCred) {
      const trackerKey = `${params.ipAddress || 'local'}_${cleanUsername}`;
      const tracker = this.unknownUserAttempts.get(trackerKey) || { count: 0 };
      if (tracker.lockedUntilMs && tracker.lockedUntilMs > now) {
        const secs = Math.ceil((tracker.lockedUntilMs - now) / 1000);
        return {
          success: false,
          lockedUntilSeconds: secs,
          remainingAttempts: 0,
          error: `به دلیل تلاش‌های ناموفق متوالی، درگاه ورود به مدت ${Math.ceil(secs / 60).toLocaleString('fa-IR')} دقیقه قفل شده است.`,
        };
      }

      tracker.count += 1;
      if (tracker.count >= MAX_FAILED_ATTEMPTS) {
        tracker.lockedUntilMs = now + LOCKOUT_DURATION_MS;
        this.unknownUserAttempts.set(trackerKey, tracker);
        this.recordAuditLog({
          adminId: 'security_guard',
          adminName: 'سپر امنیتی لایبروم',
          adminRole: 'super_admin',
          category: 'security_auth',
          actionType: 'admin_login_lockout',
          actionLabel: 'قفل خودکار درگاه ورود (تلاش با نام کاربری نامعتبر)',
          targetType: 'system',
          targetId: cleanUsername,
          targetName: `نام کاربری: ${cleanUsername}`,
          reason: `۵ تلاش ناموفق پیاپی برای ورود به پنل ادمین با نام کاربری «${cleanUsername}»`,
        });
        return {
          success: false,
          lockedUntilSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
          remainingAttempts: 0,
          error: 'حداکثر تلاش مجاز به پایان رسید. دسترسی ورود به مدت ۱۵ دقیقه مسدود شد.',
        };
      }

      this.unknownUserAttempts.set(trackerKey, tracker);
      return {
        success: false,
        remainingAttempts: MAX_FAILED_ATTEMPTS - tracker.count,
        error: 'نام کاربری یا رمز عبور مدیریتی نامعتبر است.',
      };
    }

    // Check if account is currently locked due to brute-force attempts
    if (matchedCred.lockedUntilMs && matchedCred.lockedUntilMs > now) {
      const secs = Math.ceil((matchedCred.lockedUntilMs - now) / 1000);
      return {
        success: false,
        lockedUntilSeconds: secs,
        remainingAttempts: 0,
        error: `این حساب مدیریتی به دلیل ۵ بار ورود رمز اشتباه، به مدت ${Math.ceil(secs / 60).toLocaleString('fa-IR')} دقیقه دیگر قفل است.`,
      };
    }

    // Verify password hash with timing-safe comparison
    const isPasswordValid = this.verifyPasswordHash(
      rawPassword,
      matchedCred.passwordSalt,
      matchedCred.passwordHash
    );

    const userRecord = this.users.get(matchedCred.userId);
    const adminRole = this.userAdminRoles.get(matchedCred.userId) || null;

    if (
      userRecord &&
      (userRecord.accountStatus === 'banned' || userRecord.accountStatus === 'suspended')
    ) {
      return {
        success: false,
        error:
          userRecord.accountStatus === 'banned'
            ? 'این حساب کاربری مسدود شده و مجاز به ورود به پنل مدیریت نیست.'
            : 'این حساب کاربری در وضعیت تعلیق موقت قرار دارد.',
      };
    }

    if (!isPasswordValid || !adminRole) {
      matchedCred.failedAttempts += 1;
      if (matchedCred.failedAttempts >= MAX_FAILED_ATTEMPTS) {
        matchedCred.lockedUntilMs = now + LOCKOUT_DURATION_MS;
        this.recordAuditLog({
          adminId: matchedCred.userId,
          adminName: userRecord?.displayName || matchedCred.username,
          adminRole: adminRole || 'super_admin',
          category: 'security_auth',
          actionType: 'admin_account_locked',
          actionLabel: 'قفل امنیتی حساب مدیر (۵ خطای رمز عبور)',
          targetType: 'user',
          targetId: matchedCred.userId,
          targetName: userRecord?.displayName || matchedCred.username,
          reason: `حساب مدیریتی «${matchedCred.username}» پس از ۵ تلاش ناموفق به مدت ۱۵ دقیقه قفل شد.`,
        });
        return {
          success: false,
          lockedUntilSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
          remainingAttempts: 0,
          error: 'رمز عبور ۵ مرتبه اشتباه وارد شد. حساب مدیریتی به مدت ۱۵ دقیقه قفل گردید.',
        };
      }

      const remaining = MAX_FAILED_ATTEMPTS - matchedCred.failedAttempts;
      this.recordAuditLog({
        adminId: matchedCred.userId,
        adminName: userRecord?.displayName || matchedCred.username,
        adminRole: adminRole || 'super_admin',
        category: 'security_auth',
        actionType: 'admin_login_failed',
        actionLabel: 'تلاش ناموفق ورود به پنل مدیریت',
        targetType: 'user',
        targetId: matchedCred.userId,
        targetName: userRecord?.displayName || matchedCred.username,
        reason: `رمز عبور نامعتبر برای «${matchedCred.username}» (${remaining.toLocaleString('fa-IR')} تلاش باقی‌مانده)`,
      });

      return {
        success: false,
        remainingAttempts: remaining,
        error: `نام کاربری یا رمز عبور اشتباه است. (${remaining.toLocaleString('fa-IR')} تلاش دیگر تا قفل امنیتی حساب)`,
      };
    }

    // Password valid! Reset failed attempts & issue cryptographic 256-bit session token
    matchedCred.failedAttempts = 0;
    matchedCred.lockedUntilMs = undefined;
    matchedCred.lastLoginAt = new Date(now).toISOString();

    const token = crypto.randomBytes(32).toString('hex');
    const tokenId = `sess_${crypto.randomBytes(6).toString('hex')}`;
    const issuedAt = new Date(now).toISOString();
    const expiresAtMs = now + SESSION_TTL_MS;
    const expiresAt = new Date(expiresAtMs).toISOString();
    const displayName = userRecord?.displayName || matchedCred.username;

    const sessionRecord: StoredAdminSession = {
      token,
      tokenId,
      userId: matchedCred.userId,
      username: matchedCred.username,
      displayName,
      adminRole,
      issuedAt,
      expiresAt,
      expiresAtMs,
      ipAddress: params.ipAddress || '127.0.0.1',
    };

    this.activeSessions.set(token, sessionRecord);

    const authResponse = this.verifyAdminAccess(matchedCred.userId, userRecord?.email);
    authResponse.username = matchedCred.username;
    authResponse.isAuthenticatedSession = true;
    authResponse.sessionExpiresAt = expiresAt;

    this.recordAuditLog({
      adminId: matchedCred.userId,
      adminName: displayName,
      adminRole,
      category: 'security_auth',
      actionType: 'admin_login_success',
      actionLabel: 'ورود موفق با نام کاربری و رمز عبور',
      targetType: 'system',
      targetId: matchedCred.userId,
      targetName: `${displayName} (@${matchedCred.username})`,
      reason: `احراز هویت موفق در درگاه امنیتی مدیریت با نشست شماره ${tokenId}`,
    });

    return {
      success: true,
      token,
      expiresAt,
      auth: authResponse,
    };
  }

  public static loginWithFirebaseAdmin(params: {
    email: string;
    uid?: string;
    displayName?: string;
    ipAddress?: string;
  }): AdminLoginResult {
    this.init();
    const cleanEmail = (params.email || '').trim().toLowerCase();
    const cleanUid = (params.uid || '').trim();
    const now = Date.now();

    if (!cleanEmail && !cleanUid) {
      return {
        success: false,
        error: 'اطلاعات حساب فایربیس برای احراز هویت مدیریتی کامل نیست.',
      };
    }

    let resolvedUserId: string | undefined;
    let resolvedRole: AdminRole | null = null;

    if (cleanUid && this.userAdminRoles.has(cleanUid)) {
      resolvedUserId = cleanUid;
      resolvedRole = this.userAdminRoles.get(cleanUid) || null;
    }

    if (!resolvedRole && cleanEmail) {
      for (const user of this.users.values()) {
        if (user.email?.toLowerCase() === cleanEmail && this.userAdminRoles.has(user.id)) {
          resolvedUserId = user.id;
          resolvedRole = this.userAdminRoles.get(user.id) || null;
          break;
        }
      }
    }

    if (!resolvedRole && cleanEmail && this.superAdminEmails.has(cleanEmail)) {
      resolvedUserId = cleanUid || 'user_sara_ahmadi';
      resolvedRole = 'super_admin';
      this.userAdminRoles.set(resolvedUserId, 'super_admin');
    }

    if (!resolvedRole || !resolvedUserId) {
      return {
        success: false,
        error: 'این حساب فایربیس مجوز دسترسی به مرکز مدیریت لایبروم را ندارد.',
      };
    }

    const userRecord = this.users.get(resolvedUserId);
    if (
      userRecord &&
      (userRecord.accountStatus === 'banned' || userRecord.accountStatus === 'suspended')
    ) {
      return {
        success: false,
        error: 'این حساب مدیریتی در وضعیت تعلیق یا مسدودیت قرار دارد.',
      };
    }
    const credRecord = this.adminCredentials.get(resolvedUserId);
    const displayName =
      params.displayName?.trim() ||
      userRecord?.displayName ||
      credRecord?.username ||
      'مدیر ارشد لایبروم';

    const token = crypto.randomBytes(32).toString('hex');
    const tokenId = `sess_${crypto.randomBytes(6).toString('hex')}`;
    const issuedAt = new Date(now).toISOString();
    const expiresAtMs = now + SESSION_TTL_MS;
    const expiresAt = new Date(expiresAtMs).toISOString();

    const sessionRecord: StoredAdminSession = {
      token,
      tokenId,
      userId: resolvedUserId,
      username: credRecord?.username || userRecord?.username || cleanEmail || resolvedUserId,
      displayName,
      adminRole: resolvedRole,
      issuedAt,
      expiresAt,
      expiresAtMs,
      ipAddress: params.ipAddress || '127.0.0.1',
    };

    this.activeSessions.set(token, sessionRecord);

    const authResponse = this.verifyAdminAccess(resolvedUserId, cleanEmail || userRecord?.email);
    authResponse.username = sessionRecord.username;
    authResponse.displayName = displayName;
    authResponse.isAuthenticatedSession = true;
    authResponse.sessionExpiresAt = expiresAt;

    this.recordAuditLog({
      adminId: resolvedUserId,
      adminName: displayName,
      adminRole: resolvedRole,
      category: 'security_auth',
      actionType: 'admin_login_firebase',
      actionLabel: 'ورود یکپارچه با حساب تأییدشده فایربیس',
      targetType: 'system',
      targetId: resolvedUserId,
      targetName: `${displayName} (${cleanEmail || resolvedUserId})`,
      reason: `احراز هویت موفق از طریق نشست فایربیس (${tokenId})`,
    });

    return {
      success: true,
      token,
      expiresAt,
      auth: authResponse,
    };
  }

  public static verifySessionToken(token?: string): {
    valid: boolean;
    session?: StoredAdminSession;
    auth?: AdminAuthCheckResponse;
    error?: string;
  } {
    this.init();
    const cleanToken = (token || '').trim();
    if (!cleanToken) {
      return {
        valid: false,
        error: 'نشست امنیتی یافت نشد. لطفاً با نام کاربری و رمز عبور مدیریت وارد شوید.',
      };
    }

    const session = this.activeSessions.get(cleanToken);
    if (!session) {
      return {
        valid: false,
        error: 'توکن امنیتی نامعتبر یا منقضی شده است. لطفاً مجدداً وارد شوید.',
      };
    }

    if (Date.now() > session.expiresAtMs) {
      this.activeSessions.delete(cleanToken);
      return {
        valid: false,
        error: 'مهلت زمانی نشست امنیتی شما به پایان رسیده است. لطفاً دوباره وارد شوید.',
      };
    }

    const currentRole = this.userAdminRoles.get(session.userId) || null;
    if (!currentRole) {
      this.activeSessions.delete(cleanToken);
      return {
        valid: false,
        error: 'دسترسی مدیریتی این حساب لغو شده است.',
      };
    }

    const sessionUser = this.users.get(session.userId);
    if (
      sessionUser &&
      (sessionUser.accountStatus === 'banned' || sessionUser.accountStatus === 'suspended')
    ) {
      this.activeSessions.delete(cleanToken);
      return {
        valid: false,
        error: 'حساب مدیریتی شما در وضعیت تعلیق یا مسدودیت قرار دارد.',
      };
    }

    // Keep role synced in session if promoted/changed
    session.adminRole = currentRole;

    const authResponse = this.verifyAdminAccess(session.userId);
    authResponse.username = session.username;
    authResponse.isAuthenticatedSession = true;
    authResponse.sessionExpiresAt = session.expiresAt;

    return {
      valid: true,
      session,
      auth: authResponse,
    };
  }

  public static logoutSession(token?: string): boolean {
    this.init();
    const cleanToken = (token || '').trim();
    if (!cleanToken) return false;
    const session = this.activeSessions.get(cleanToken);
    if (!session) return false;

    this.activeSessions.delete(cleanToken);
    this.recordAuditLog({
      adminId: session.userId,
      adminName: session.displayName,
      adminRole: session.adminRole,
      category: 'security_auth',
      actionType: 'admin_logout',
      actionLabel: 'خروج امن و قفل نشست مدیریتی',
      targetType: 'system',
      targetId: session.userId,
      targetName: `${session.displayName} (@${session.username})`,
      reason: `پایان نشست امنیتی (${session.tokenId}) توسط کاربر مدیر`,
    });
    return true;
  }

  public static getAdminSecurityOverview(actorUserId: string): {
    credentials: AdminCredentialMetadata[];
    activeSessions: AdminActiveSession[];
  } {
    this.init();
    const now = Date.now();
    const credentials: AdminCredentialMetadata[] = [];

    for (const [uid, role] of this.userAdminRoles.entries()) {
      if (uid === 'admin_ketabgap') continue;
      const cred = this.adminCredentials.get(uid);
      const user = this.users.get(uid);
      if (cred) {
        credentials.push({
          userId: uid,
          username: cred.username,
          displayName: user?.displayName || cred.username,
          adminRole: role,
          lastLoginAt: cred.lastLoginAt,
          failedAttempts: cred.failedAttempts,
          lockedUntil:
            cred.lockedUntilMs && cred.lockedUntilMs > now
              ? new Date(cred.lockedUntilMs).toISOString()
              : undefined,
          passwordUpdatedAt: cred.passwordUpdatedAt,
        });
      }
    }

    const activeSessions: AdminActiveSession[] = [];
    for (const [tok, sess] of this.activeSessions.entries()) {
      if (sess.expiresAtMs <= now) {
        this.activeSessions.delete(tok);
        continue;
      }
      activeSessions.push({
        tokenId: sess.tokenId,
        userId: sess.userId,
        username: sess.username,
        displayName: sess.displayName,
        adminRole: sess.adminRole,
        issuedAt: sess.issuedAt,
        expiresAt: sess.expiresAt,
        ipAddress: sess.ipAddress,
      });
    }

    return { credentials, activeSessions };
  }

  public static updateAdminCredentials(params: {
    actorUserId: string;
    targetUserId: string;
    newUsername: string;
    newPassword?: string;
    unlockAccount?: boolean;
  }): { success: boolean; credential?: AdminCredentialMetadata; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId);
    if (!actorAuth.isAuthorized) {
      return { success: false, error: 'دسترسی غیرمجاز.' };
    }

    const isSelf = params.actorUserId === params.targetUserId;
    if (!isSelf && actorAuth.adminRole !== 'super_admin') {
      return {
        success: false,
        error: 'فقط مدیر ارشد (Super Admin) مجاز به ویرایش نام کاربری و رمز عبور سایر مدیران است.',
      };
    }

    const targetRole = this.userAdminRoles.get(params.targetUserId);
    if (!targetRole) {
      return { success: false, error: 'این کاربر دارای نقش مدیریتی فعال نیست.' };
    }

    const cleanUsername = (params.newUsername || '').trim();
    if (!/^[a-zA-Z0-9_.-]{4,32}$/.test(cleanUsername)) {
      return {
        success: false,
        error: 'نام کاربری ادمین باید بین ۴ تا ۳۲ کاراکتر و فقط شامل حروف انگلیسی، اعداد یا خط زیر (_) باشد.',
      };
    }

    // Ensure username uniqueness across admins
    for (const [uid, cred] of this.adminCredentials.entries()) {
      if (uid !== params.targetUserId && cred.username.toLowerCase() === cleanUsername.toLowerCase()) {
        return {
          success: false,
          error: 'این نام کاربری قبلاً برای مدیر دیگری ثبت شده است.',
        };
      }
    }

    const existingCred = this.adminCredentials.get(params.targetUserId);
    const nowIso = new Date().toISOString();

    let passwordSalt = existingCred?.passwordSalt || crypto.randomBytes(16).toString('hex');
    let passwordHash = existingCred?.passwordHash || '';

    if (params.newPassword && params.newPassword.trim()) {
      const strength = this.validatePasswordStrength(params.newPassword.trim());
      if (!strength.valid) {
        return { success: false, error: strength.error };
      }
      passwordSalt = crypto.randomBytes(16).toString('hex');
      passwordHash = this.hashPassword(params.newPassword.trim(), passwordSalt);
    } else if (!existingCred) {
      return {
        success: false,
        error: 'تعیین رمز عبور اولیه برای حساب مدیریتی الزامی است.',
      };
    }

    const updatedCred: StoredAdminCredential = {
      userId: params.targetUserId,
      username: cleanUsername,
      passwordSalt,
      passwordHash,
      lastLoginAt: existingCred?.lastLoginAt,
      failedAttempts: params.unlockAccount ? 0 : existingCred?.failedAttempts || 0,
      lockedUntilMs: params.unlockAccount ? undefined : existingCred?.lockedUntilMs,
      passwordUpdatedAt: params.newPassword ? nowIso : existingCred?.passwordUpdatedAt || nowIso,
    };

    this.adminCredentials.set(params.targetUserId, updatedCred);
    const targetUser = this.users.get(params.targetUserId);
    if (targetUser) {
      targetUser.adminUsername = cleanUsername;
    }

    // If another admin changed this user's password, revoke their active sessions for security
    if (!isSelf && params.newPassword) {
      for (const [tok, sess] of this.activeSessions.entries()) {
        if (sess.userId === params.targetUserId) {
          this.activeSessions.delete(tok);
        }
      }
    }

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'super_admin',
      category: 'security_auth',
      actionType: 'update_admin_credentials',
      actionLabel: 'به‌روزرسانی نام کاربری / رمز عبور امنیتی مدیر',
      targetType: 'user',
      targetId: params.targetUserId,
      targetName: `${targetUser?.displayName || cleanUsername} (@${cleanUsername})`,
      reason: params.newPassword
        ? `تغییر رمز عبور و نام کاربری مدیریتی به «${cleanUsername}»`
        : params.unlockAccount
          ? `رفع قفل امنیتی حساب مدیریتی «${cleanUsername}»`
          : `به‌روزرسانی نام کاربری مدیریتی به «${cleanUsername}»`,
    });

    return {
      success: true,
      credential: {
        userId: params.targetUserId,
        username: updatedCred.username,
        displayName: targetUser?.displayName || updatedCred.username,
        adminRole: targetRole,
        lastLoginAt: updatedCred.lastLoginAt,
        failedAttempts: updatedCred.failedAttempts,
        lockedUntil: undefined,
        passwordUpdatedAt: updatedCred.passwordUpdatedAt,
      },
    };
  }

  public static revokeAdminSessionById(params: {
    actorUserId: string;
    tokenId: string;
  }): { success: boolean; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId);
    if (!actorAuth.isAuthorized) {
      return { success: false, error: 'دسترسی غیرمجاز.' };
    }

    for (const [tok, sess] of this.activeSessions.entries()) {
      if (sess.tokenId === params.tokenId) {
        if (sess.userId !== params.actorUserId && actorAuth.adminRole !== 'super_admin') {
          return {
            success: false,
            error: 'فقط مدیر ارشد مجاز به خاتمه نشست سایر مدیران است.',
          };
        }
        this.activeSessions.delete(tok);
        this.recordAuditLog({
          adminId: actorAuth.userId,
          adminName: actorAuth.displayName,
          adminRole: actorAuth.adminRole || 'super_admin',
          category: 'security_auth',
          actionType: 'revoke_admin_session',
          actionLabel: 'خاتمه اجباری نشست فعال مدیر',
          targetType: 'system',
          targetId: sess.userId,
          targetName: `${sess.displayName} (${sess.tokenId})`,
          reason: `لغو توکن نشست امنیتی ${sess.tokenId}`,
        });
        return { success: true };
      }
    }

    return { success: false, error: 'نشست مورد نظر یافت نشد یا قبلاً منقضی شده است.' };
  }

  // ============================================================================
  // 1. ROLE-BASED ACCESS CONTROL (4 TIERS)
  // ============================================================================

  public static getPermissionsForRole(role: AdminRole | null): AdminPermissions {
    switch (role) {
      case 'super_admin':
        return {
          canViewDashboard: true,
          canManageUsers: true,
          canManageLiveRooms: true,
          canModerateReports: true,
          canSendSystemNotifications: true,
          canManageMonetization: true,
          canManageContentAndSettings: true,
          canManageAdminRoles: true,
          canViewAuditLogs: true,
        };
      case 'admin':
        return {
          canViewDashboard: true,
          canManageUsers: true,
          canManageLiveRooms: true,
          canModerateReports: true,
          canSendSystemNotifications: true,
          canManageMonetization: true,
          canManageContentAndSettings: true,
          canManageAdminRoles: true,
          canViewAuditLogs: true,
        };
      case 'content_moderator':
        return {
          canViewDashboard: true,
          canManageUsers: true,
          canManageLiveRooms: true,
          canModerateReports: true,
          canSendSystemNotifications: true,
          canManageMonetization: false,
          canManageContentAndSettings: true,
          canManageAdminRoles: false,
          canViewAuditLogs: true,
        };
      case 'financial_operator':
        return {
          canViewDashboard: true,
          canManageUsers: false,
          canManageLiveRooms: false,
          canModerateReports: false,
          canSendSystemNotifications: true,
          canManageMonetization: true,
          canManageContentAndSettings: false,
          canManageAdminRoles: false,
          canViewAuditLogs: true,
        };
      default:
        return {
          canViewDashboard: false,
          canManageUsers: false,
          canManageLiveRooms: false,
          canModerateReports: false,
          canSendSystemNotifications: false,
          canManageMonetization: false,
          canManageContentAndSettings: false,
          canManageAdminRoles: false,
          canViewAuditLogs: false,
        };
    }
  }

  public static verifyAdminAccess(userId?: string, email?: string): AdminAuthCheckResponse {
    this.init();
    const cleanUid = (userId || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    let resolvedRole: AdminRole | null = null;
    if (cleanUid && this.userAdminRoles.has(cleanUid)) {
      resolvedRole = this.userAdminRoles.get(cleanUid) || null;
    } else if (cleanEmail && this.superAdminEmails.has(cleanEmail)) {
      resolvedRole = 'super_admin';
    }

    const userRecord = cleanUid ? this.users.get(cleanUid) : undefined;
    if (
      userRecord &&
      (userRecord.accountStatus === 'banned' || userRecord.accountStatus === 'suspended')
    ) {
      resolvedRole = null;
    }

    const credRecord = cleanUid ? this.adminCredentials.get(cleanUid) : undefined;
    const displayName =
      userRecord?.displayName ||
      (resolvedRole === 'super_admin'
        ? 'سارا احمدی'
        : resolvedRole === 'admin'
          ? 'علی رضایی'
          : resolvedRole === 'content_moderator'
            ? 'مریم تهرانی'
            : resolvedRole === 'financial_operator'
              ? 'بابک نوری'
              : 'کاربر');

    const permissions = this.getPermissionsForRole(resolvedRole);

    return {
      userId: cleanUid || 'guest',
      username: credRecord?.username || userRecord?.adminUsername,
      displayName,
      email: cleanEmail || userRecord?.email,
      adminRole: resolvedRole,
      isAuthorized: resolvedRole !== null,
      permissions,
    };
  }

  public static assignAdminRole(params: {
    actorUserId: string;
    actorEmail?: string;
    targetUserId: string;
    newAdminRole: AdminRole | null;
    adminUsername?: string;
    adminPassword?: string;
    reason?: string;
  }): { success: boolean; user?: AdminUserRecord; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageAdminRoles) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر ارشد (Super Admin) و مدیر سامانه مجاز به تخصیص نقش‌های مدیریتی هستند.',
      };
    }

    const targetUser = this.users.get(params.targetUserId);
    if (!targetUser) {
      return { success: false, error: 'کاربر مورد نظر یافت نشد.' };
    }

    // Only super_admin can assign or revoke super_admin
    if (
      (params.newAdminRole === 'super_admin' || targetUser.adminRole === 'super_admin') &&
      actorAuth.adminRole !== 'super_admin'
    ) {
      return {
        success: false,
        error: 'تنها مدیر ارشد (Super Admin) مجاز به اعطا یا تغییر سطح دسترسی مدیر ارشد است.',
      };
    }

    // If assigning a role and username/password provided (or needed for new admin)
    if (params.newAdminRole) {
      const existingCred = this.adminCredentials.get(params.targetUserId);
      const desiredUsername = (
        params.adminUsername ||
        existingCred?.username ||
        `${targetUser.username}_admin`
      ).trim();

      if (params.adminPassword && params.adminPassword.trim()) {
        const strength = this.validatePasswordStrength(params.adminPassword.trim());
        if (!strength.valid) {
          return { success: false, error: strength.error };
        }
        const salt = crypto.randomBytes(16).toString('hex');
        const passwordHash = this.hashPassword(params.adminPassword.trim(), salt);
        this.adminCredentials.set(params.targetUserId, {
          userId: params.targetUserId,
          username: desiredUsername,
          passwordSalt: salt,
          passwordHash,
          failedAttempts: 0,
          passwordUpdatedAt: new Date().toISOString(),
        });
        targetUser.adminUsername = desiredUsername;
      } else if (!existingCred) {
        // Create default strong password if none existed yet
        const defaultPass = 'LibRoom@2026!Role';
        const salt = crypto.randomBytes(16).toString('hex');
        const passwordHash = this.hashPassword(defaultPass, salt);
        this.adminCredentials.set(params.targetUserId, {
          userId: params.targetUserId,
          username: desiredUsername,
          passwordSalt: salt,
          passwordHash,
          failedAttempts: 0,
          passwordUpdatedAt: new Date().toISOString(),
        });
        targetUser.adminUsername = desiredUsername;
      }
    } else {
      // Role revoked -> delete credentials and active sessions
      this.adminCredentials.delete(params.targetUserId);
      targetUser.adminUsername = undefined;
      for (const [tok, sess] of this.activeSessions.entries()) {
        if (sess.userId === params.targetUserId) {
          this.activeSessions.delete(tok);
        }
      }
    }

    const previousRole = targetUser.adminRole;
    targetUser.adminRole = params.newAdminRole;
    if (params.newAdminRole) {
      this.userAdminRoles.set(params.targetUserId, params.newAdminRole);
    } else {
      this.userAdminRoles.delete(params.targetUserId);
    }

    // Sync with MonetizationManager RBAC
    MonetizationManager.syncAdminRole(params.targetUserId, params.newAdminRole);

    const roleLabels: Record<string, string> = {
      super_admin: 'مدیر ارشد (Super Admin)',
      admin: 'مدیر سامانه (Administrator)',
      content_moderator: 'ناظر محتوا (Content Moderator)',
      financial_operator: 'اپراتور مالی (Financial Operator)',
      none: 'کاربر عادی (بدون دسترسی ادمین)',
    };

    const newLabel = roleLabels[params.newAdminRole || 'none'];
    const prevLabel = roleLabels[previousRole || 'none'];

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'super_admin',
      category: 'role_management',
      actionType: params.newAdminRole ? 'assign_admin_role' : 'revoke_admin_role',
      actionLabel: params.newAdminRole ? `ارتقا به ${newLabel}` : 'لغو دسترسی مدیریتی',
      targetType: 'user',
      targetId: targetUser.id,
      targetName: targetUser.displayName,
      reason: params.reason || `تغییر نقش مدیریتی از «${prevLabel}» به «${newLabel}»`,
      metadata: {
        previousRole: previousRole || 'none',
        newRole: params.newAdminRole || 'none',
      },
    });

    // Notify target user via system notification
    NotificationManager.createAndDispatch({
      recipientId: targetUser.id,
      type: 'system',
      title: params.newAdminRole ? 'اعطای سطح دسترسی مدیریتی در لایبروم' : 'تغییر سطح دسترسی مدیریتی',
      body: params.newAdminRole
        ? `سطح دسترسی شما در مرکز کنترل و مدیریت لایبروم به «${newLabel}» تغییر یافت.`
        : 'سطح دسترسی مدیریتی حساب شما به کاربر عادی بازگردانده شد.',
      targetRoute: params.newAdminRole ? '/admin' : '/profile',
    });

    return { success: true, user: targetUser };
  }

  // ============================================================================
  // 2. USER MANAGEMENT & ENFORCEMENT HELPERS
  // ============================================================================

  public static canUserCreateRoom(userId: string): { allowed: boolean; reason?: string } {
    this.init();
    if (!this.platformSettings.allowNewRoomCreation) {
      return {
        allowed: false,
        reason: 'ایجاد اتاق گفت‌وگوی جدید به صورت موقت توسط مدیریت سامانه غیرفعال شده است.',
      };
    }

    const user = this.users.get(userId);
    if (!user) return { allowed: true };

    if (user.accountStatus === 'banned') {
      return {
        allowed: false,
        reason: 'حساب کاربری شما به صورت دائم مسدود شده است و امکان ایجاد اتاق ندارید.',
      };
    }
    if (user.accountStatus === 'suspended') {
      return {
        allowed: false,
        reason: `حساب کاربری شما به دلیل «${user.statusReason || 'نقض قوانین'}» به صورت موقت تعلیق شده است.`,
      };
    }
    if (!user.capabilities.canCreateRooms) {
      return {
        allowed: false,
        reason: 'دسترسی ایجاد و میزبانی اتاق برای حساب کاربری شما توسط مدیریت سامانه محدود شده است.',
      };
    }

    return { allowed: true };
  }

  public static canUserSpeakOrJoin(userId: string): { allowed: boolean; reason?: string } {
    this.init();
    const user = this.users.get(userId);
    if (!user) return { allowed: true };

    if (user.accountStatus === 'banned') {
      return {
        allowed: false,
        reason: 'حساب کاربری شما به دلیل نقض قوانین لایبروم مسدود شده است.',
      };
    }
    if (user.accountStatus === 'suspended') {
      return {
        allowed: false,
        reason: 'حساب کاربری شما در وضعیت تعلیق موقت قرار دارد.',
      };
    }
    return { allowed: true };
  }

  public static syncExternalUser(params: {
    id: string;
    displayName: string;
    username?: string;
    email?: string;
    photoURL?: string | null;
    city?: string;
    bio?: string | null;
    createdAt?: string;
  }): AdminUserRecord | null {
    this.init();
    const id = String(params.id || '').trim();
    const displayName = String(params.displayName || '').trim();
    if (!id || !displayName || id === 'guest') return null;

    const nowIso = new Date().toISOString();
    const existing = this.users.get(id);
    if (existing) {
      existing.displayName = displayName.slice(0, 80);
      if (params.username && params.username.trim()) {
        existing.username = params.username.trim().toLowerCase().slice(0, 40);
      }
      if (params.email && params.email.trim()) {
        existing.email = params.email.trim().toLowerCase();
      }
      if (params.photoURL !== undefined) {
        existing.photoURL = resolvePredefinedAvatar(params.photoURL || existing.photoURL, id);
      } else {
        existing.photoURL = resolvePredefinedAvatar(existing.photoURL, id);
      }
      if (params.city && params.city.trim()) {
        existing.city = params.city.trim();
      }
      if (typeof params.bio === 'string') {
        existing.bio = params.bio.trim();
      }
      existing.lastActiveAt = nowIso;
      return existing;
    }

    const roleFromMap = this.userAdminRoles.get(id) || null;
    const record: AdminUserRecord = {
      id,
      displayName: displayName.slice(0, 80),
      username: (params.username || `user_${id.slice(0, 8)}`)
        .trim()
        .toLowerCase()
        .slice(0, 40),
      email: (params.email || '').trim().toLowerCase(),
      photoURL: resolvePredefinedAvatar(params.photoURL, id),
      city: params.city?.trim() || undefined,
      bio: typeof params.bio === 'string' ? params.bio.trim() : undefined,
      registeredAt: params.createdAt || nowIso,
      lastActiveAt: nowIso,
      accountType: 'regular',
      adminRole: roleFromMap,
      accountStatus: 'active',
      capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
      hostedRoomsCount: 0,
      attendedRoomsCount: 0,
      speakingMinutes: 0,
      violationsCount: 0,
      violationHistory: [],
      isSeed: false,
    };
    this.users.set(id, record);
    return record;
  }

  public static getUsers(filters?: {
    search?: string;
    accountStatus?: string;
    accountType?: string;
    adminRole?: string;
  }): AdminUserRecord[] {
    this.init();
    const allSessions = AudioRoomManager.getAllSessions();
    const hostedCounts = new Map<string, number>();
    for (const s of allSessions) {
      if (s.hostId) {
        hostedCounts.set(s.hostId, (hostedCounts.get(s.hostId) || 0) + 1);
      }
    }

    let list = Array.from(this.users.values()).map((u) => {
      const realHosted = hostedCounts.get(u.id) || 0;
      const effectiveHosted = u.isSeed ? Math.max(u.hostedRoomsCount, realHosted) : realHosted;
      return effectiveHosted !== u.hostedRoomsCount
        ? { ...u, hostedRoomsCount: effectiveHosted }
        : u;
    });

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.city && u.city.toLowerCase().includes(q))
      );
    }

    if (filters?.accountStatus && filters.accountStatus !== 'all') {
      list = list.filter((u) => u.accountStatus === filters.accountStatus);
    }

    if (filters?.accountType && filters.accountType !== 'all') {
      list = list.filter((u) => u.accountType === filters.accountType);
    }

    if (filters?.adminRole && filters.adminRole !== 'all') {
      if (filters.adminRole === 'any_admin') {
        list = list.filter((u) => u.adminRole !== null);
      } else {
        list = list.filter((u) => u.adminRole === filters.adminRole);
      }
    }

    return list;
  }

  public static applyUserModerationAction(params: {
    actorUserId: string;
    actorEmail?: string;
    targetUserId: string;
    action:
      | 'warn'
      | 'suspend'
      | 'ban'
      | 'restore'
      | 'restrict_room_creation'
      | 'restore_room_creation'
      | 'restrict_monetization'
      | 'restore_monetization'
      | 'update_account_type';
    category?: ViolationCategory;
    reason: string;
    suspensionDays?: number;
    accountType?: UserAccountType;
    templateId?: string;
  }): { success: boolean; user?: AdminUserRecord; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageUsers) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز اعمال اقدامات مدیریتی بر روی حساب کاربران را ندارید.',
      };
    }

    const user = this.users.get(params.targetUserId);
    if (!user) {
      return { success: false, error: 'کاربر مورد نظر یافت نشد.' };
    }

    // Prevent moderating a super_admin unless actor is super_admin
    if (
      user.adminRole === 'super_admin' &&
      actorAuth.adminRole !== 'super_admin' &&
      ['suspend', 'ban', 'restrict_room_creation', 'restrict_monetization'].includes(params.action)
    ) {
      return {
        success: false,
        error: 'امکان اعمال محدودیت یا مسدودسازی بر روی حساب مدیر ارشد وجود ندارد.',
      };
    }

    const nowIso = new Date().toISOString();
    const reasonText = (params.reason || 'نقض دستورالعمل‌های جامعه لایبروم').trim();
    const violationCat: ViolationCategory = params.category || 'guideline_violation';

    let actionLabel = '';
    let notifTitle = '';
    let notifBody = '';

    switch (params.action) {
      case 'warn': {
        user.accountStatus = user.accountStatus === 'active' ? 'warned' : user.accountStatus;
        user.statusReason = reasonText;
        user.violationsCount += 1;
        user.violationHistory.unshift({
          id: `viol_${Date.now()}`,
          userId: user.id,
          type: 'warning',
          category: violationCat,
          reason: reasonText,
          issuedByAdminId: actorAuth.userId,
          issuedByAdminName: actorAuth.displayName,
          createdAt: nowIso,
          isActive: true,
        });
        actionLabel = 'ارسال اخطار رسمی به کاربر';
        notifTitle = 'اخطار رسمی رعایت قوانین لایبروم';
        notifBody = `کاربر گرامی، به دلیل «${reasonText}» یک اخطار رسمی در پرونده کاربری شما ثبت شد. لطفاً در گفت‌وگوها و فعالیت‌های خود چارچوب اخلاقی و حرفه‌ای لایبروم را رعایت فرمایید.`;
        break;
      }

      case 'suspend': {
        const days = params.suspensionDays && params.suspensionDays > 0 ? params.suspensionDays : 7;
        const untilDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
        user.accountStatus = 'suspended';
        user.statusReason = reasonText;
        user.suspendedUntil = untilDate;
        user.capabilities.canCreateRooms = false;
        user.capabilities.canSpeakInRooms = false;
        user.violationsCount += 1;
        user.violationHistory.unshift({
          id: `viol_${Date.now()}`,
          userId: user.id,
          type: 'suspension',
          category: violationCat,
          reason: `${reasonText} (تعلیق به مدت ${days.toLocaleString('fa-IR')} روز)`,
          issuedByAdminId: actorAuth.userId,
          issuedByAdminName: actorAuth.displayName,
          createdAt: nowIso,
          expiresAt: untilDate,
          isActive: true,
        });
        actionLabel = `تعلیق موقت حساب کاربری (${days.toLocaleString('fa-IR')} روز)`;
        notifTitle = 'تعلیق موقت حساب کاربری';
        notifBody = `حساب کاربری شما به دلیل «${reasonText}» به مدت ${days.toLocaleString('fa-IR')} روز به حالت تعلیق درآمد. در این مدت امکان میزبانی اتاق و سخنرانی غیرفعال است.`;
        break;
      }

      case 'ban': {
        user.accountStatus = 'banned';
        user.statusReason = reasonText;
        user.suspendedUntil = undefined;
        user.capabilities.canCreateRooms = false;
        user.capabilities.canMonetize = false;
        user.capabilities.canSpeakInRooms = false;
        user.violationsCount += 1;
        user.violationHistory.unshift({
          id: `viol_${Date.now()}`,
          userId: user.id,
          type: 'ban',
          category: violationCat,
          reason: reasonText,
          issuedByAdminId: actorAuth.userId,
          issuedByAdminName: actorAuth.displayName,
          createdAt: nowIso,
          isActive: true,
        });
        MonetizationManager.adminUpdateCreatorEligibility({
          userId: user.id,
          displayName: user.displayName,
          username: user.username,
          photoURL: user.photoURL,
          isEligible: false,
          monetizationStatus: 'suspended',
          eligibilityNotes: `مسدودیت دائم حساب: ${reasonText}`,
        });
        actionLabel = 'مسدودسازی دائم حساب کاربری';
        notifTitle = 'مسدودسازی دائم حساب کاربری در لایبروم';
        notifBody = `حساب کاربری شما به دلیل تخلف جدی «${reasonText}» به صورت دائم در سامانه لایبروم مسدود شد.`;
        break;
      }

      case 'restore': {
        user.accountStatus = 'active';
        user.statusReason = undefined;
        user.suspendedUntil = undefined;
        user.capabilities.canCreateRooms = true;
        user.capabilities.canSpeakInRooms = true;
        user.violationHistory.forEach((v) => {
          if (v.type === 'suspension' || v.type === 'ban') {
            v.isActive = false;
          }
        });
        actionLabel = 'رفع تعلیق و بازگردانی کامل حساب کاربری';
        notifTitle = 'رفع محدودیت و فعال‌سازی مجدد حساب کاربری';
        notifBody = `وضعیت حساب کاربری شما توسط مدیریت لایبروم به حالت «فعال» بازگردانده شد و تمامی محدودیت‌های تعلیق برطرف گردید. (${reasonText})`;
        break;
      }

      case 'restrict_room_creation': {
        user.capabilities.canCreateRooms = false;
        user.violationsCount += 1;
        user.violationHistory.unshift({
          id: `viol_${Date.now()}`,
          userId: user.id,
          type: 'restriction',
          category: violationCat,
          reason: `محدودیت ایجاد اتاق: ${reasonText}`,
          issuedByAdminId: actorAuth.userId,
          issuedByAdminName: actorAuth.displayName,
          createdAt: nowIso,
          isActive: true,
        });
        actionLabel = 'محدودسازی قابلیت ایجاد اتاق گفت‌وگو';
        notifTitle = 'محدودیت دسترسی ایجاد اتاق گفت‌وگو';
        notifBody = `قابلیت ایجاد و میزبانی اتاق‌های گفت‌وگو برای حساب شما به دلیل «${reasonText}» توسط مدیریت محدود شد.`;
        break;
      }

      case 'restore_room_creation': {
        user.capabilities.canCreateRooms = true;
        actionLabel = 'رفع محدودیت ایجاد اتاق گفت‌وگو';
        notifTitle = 'فعال‌سازی مجدد قابلیت میزبانی اتاق';
        notifBody = `محدودیت میزبانی اتاق برای حساب شما برطرف شد و اکنون می‌توانید هم‌نشینی‌های جدید برگزار کنید.`;
        break;
      }

      case 'restrict_monetization': {
        user.capabilities.canMonetize = false;
        user.violationsCount += 1;
        user.violationHistory.unshift({
          id: `viol_${Date.now()}`,
          userId: user.id,
          type: 'restriction',
          category: violationCat,
          reason: `تعلیق دسترسی درآمدزایی: ${reasonText}`,
          issuedByAdminId: actorAuth.userId,
          issuedByAdminName: actorAuth.displayName,
          createdAt: nowIso,
          isActive: true,
        });
        MonetizationManager.adminUpdateCreatorEligibility({
          userId: user.id,
          displayName: user.displayName,
          username: user.username,
          photoURL: user.photoURL,
          isEligible: false,
          monetizationStatus: 'suspended',
          eligibilityNotes: reasonText,
        });
        actionLabel = 'تعلیق امتیاز مشارکت در سیستم درآمدزایی';
        notifTitle = 'تعلیق دسترسی سیستم درآمدزایی';
        notifBody = `دسترسی حساب شما به بخش درآمدزایی محتوای صوتی به دلیل «${reasonText}» به حالت تعلیق درآمد.`;
        break;
      }

      case 'restore_monetization': {
        user.capabilities.canMonetize = true;
        MonetizationManager.adminUpdateCreatorEligibility({
          userId: user.id,
          displayName: user.displayName,
          username: user.username,
          photoURL: user.photoURL,
          isEligible: true,
          monetizationStatus: 'active',
          eligibilityNotes: reasonText,
        });
        actionLabel = 'فعال‌سازی مجدد دسترسی درآمدزایی';
        notifTitle = 'تأیید و فعال‌سازی دسترسی درآمدزایی';
        notifBody = `دسترسی حساب شما به سیستم درآمدزایی محتوای صوتی لایبروم فعال شد. (${reasonText})`;
        break;
      }

      case 'update_account_type': {
        if (params.accountType) {
          user.accountType = params.accountType;
        }
        const typeLabels: Record<UserAccountType, string> = {
          regular: 'کاربر عادی',
          host: 'میزبان روم (Host)',
          publisher: 'ناشر (Publisher)',
          facilitator: 'تسهیل‌گر ادبی (Facilitator)',
          voice_actor: 'گوینده و راوی (Voice Actor)',
        };
        actionLabel = `تغییر نوع حساب به ${typeLabels[user.accountType]}`;
        notifTitle = 'به‌روزرسانی نقش حرفه‌ای حساب کاربری';
        notifBody = `نوع حساب کاربری شما در لایبروم به «${typeLabels[user.accountType]}» ارتقا یافت.`;
        break;
      }
    }

    // Override with predefined template if selected
    if (params.templateId && this.notificationTemplates.has(params.templateId)) {
      const tpl = this.notificationTemplates.get(params.templateId)!;
      notifTitle = tpl.titleTemplate || tpl.title || 'اعلان سامانه';
      notifBody = tpl.bodyTemplate
        .replaceAll('{{reason}}', reasonText)
        .replaceAll('{{userName}}', user.displayName)
        .replaceAll('{{roomTitle}}', 'هم‌نشینی');
    }

    // Enforce account status transitions across active admin sessions, public profiles & live rooms
    if (params.action === 'suspend' || params.action === 'ban') {
      for (const [tok, sess] of this.activeSessions.entries()) {
        if (sess.userId === user.id) {
          this.activeSessions.delete(tok);
        }
      }
      PublicProfileManager.syncPublicUser({
        id: user.id,
        displayName: user.displayName,
        username: user.username,
        bio: user.bio,
        photoURL: user.photoURL,
        status: 'suspended',
      });
      AudioRoomManager.handleUserSanction(user.id, user.accountStatus, reasonText);
    } else if (params.action === 'restore') {
      PublicProfileManager.syncPublicUser({
        id: user.id,
        displayName: user.displayName,
        username: user.username,
        bio: user.bio,
        photoURL: user.photoURL,
        status: 'active',
      });
    }

    // Dispatch one-way system notification
    NotificationManager.createAndDispatch({
      recipientId: user.id,
      type: 'system',
      title: notifTitle,
      body: notifBody,
      targetRoute: '/notifications',
    });

    // Record Audit Log
    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'user_moderation',
      actionType: params.action,
      actionLabel,
      targetType: 'user',
      targetId: user.id,
      targetName: user.displayName,
      reason: reasonText,
    });

    return { success: true, user };
  }

  // ============================================================================
  // 3. LIVE ROOM MANAGEMENT (WITH REAL-TIME WEBSOCKET TERMINATION)
  // ============================================================================

  public static getAdminRooms(filters?: {
    status?: string;
    visibility?: string;
    search?: string;
  }): AdminRoomRecord[] {
    this.init();
    const sessions = AudioRoomManager.getAllSessions();

    let records: AdminRoomRecord[] = sessions.map((session) => {
      const meta = this.ensureRoomMeta(session.roomId);
      const hostUser = this.users.get(session.hostId);
      const speakersCount = session.speakers?.length || 0;
      const listenersCount = session.listeners?.length || 0;

      // Sync visibility from meta or session
      const sessionVis = session.visibility === 'private' ? 'public' : session.visibility;
      const visibility: RoomVisibilityStatus =
        meta.visibility !== 'public'
          ? meta.visibility
          : sessionVis || meta.visibility;

      return {
        roomId: session.roomId,
        title: session.title || 'هم‌نشینی لایبروم',
        subtitle: session.subtitle || '',
        description: session.description || '',
        status: session.status,
        visibility,
        hostId: session.hostId,
        hostName:
          hostUser?.displayName ||
          session.speakers.find((s) => s.id === session.hostId)?.displayName ||
          'میزبان لایبروم',
        hostUsername: hostUser?.username || session.hostId,
        hostAvatar:
          hostUser?.photoURL ||
          session.speakers.find((s) => s.id === session.hostId)?.photoURL ||
          '/covers/white-nights.jpg',
        hostAccountStatus: hostUser?.accountStatus || 'active',
        bookId: session.bookId || 'book-1',
        bookTitle: session.bookTitle || 'شب‌های روشن',
        bookAuthor: session.bookAuthor || 'فئودور داستایفسکی',
        coverImageUrl: session.coverImageUrl || '/covers/white-nights.jpg',
        categoryName: session.categoryName || 'ادبیات',
        participantsCount: speakersCount + listenersCount,
        speakersCount,
        listenersCount,
        capacity: session.capacity || 50,
        scheduledStartTime: session.scheduledStartTime || new Date().toISOString(),
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        reportsCount: meta.reportsCount,
        isFeatured: meta.isFeatured,
        isPrivatePaid: Boolean(session.isPrivatePaid),
        entryFee: session.entryFee || 0,
        paidParticipantsCount: session.paidParticipantIds?.length || 0,
        terminatedByAdmin: Boolean(session.terminatedByAdmin || meta.terminatedByAdmin),
        terminationReason: session.terminationReason || meta.terminationReason,
        terminatedAt: session.terminatedAt || meta.terminatedAt,
        terminatedByAdminId: meta.terminatedByAdminId,
        speakers: (session.speakers || []).map((s) => ({
          id: s.id,
          name: s.displayName,
          displayName: s.displayName,
          role: s.role,
          isMuted: s.isMuted,
          isSpeaking: s.isSpeaking,
        })),
        listeners: (session.listeners || []).map((l) => ({
          id: l.id,
          name: l.displayName,
          displayName: l.displayName,
          handRaised: l.hasHandRaised,
        })),
        moderationHistory: meta.moderationHistory,
      };
    });

    if (filters?.status && filters.status !== 'all') {
      records = records.filter((r) => r.status === filters.status);
    }

    if (filters?.visibility && filters.visibility !== 'all') {
      records = records.filter((r) => r.visibility === filters.visibility);
    }

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      records = records.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.bookTitle.toLowerCase().includes(q) ||
          r.hostName.toLowerCase().includes(q) ||
          r.categoryName.toLowerCase().includes(q)
      );
    }

    // Sort live rooms first, then scheduled, then completed/cancelled
    const statusOrder: Record<string, number> = {
      live: 0,
      scheduled: 1,
      completed: 2,
      cancelled: 3,
    };
    records.sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));

    return records;
  }

  /**
   * Authoritative Room Termination:
   * Immediately terminates the live or scheduled room over WebSockets for all connected participants,
   * optionally restricts/suspends the host, and sends system notifications.
   */
  public static terminateRoomByAdmin(params: {
    actorUserId: string;
    actorEmail?: string;
    roomId: string;
    reason: string;
    category?: ViolationCategory;
    restrictHostRoomCreation?: boolean;
    suspendHostDays?: number;
    hideFromDiscovery?: boolean;
  }): { success: boolean; room?: AdminRoomRecord; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageLiveRooms) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز بستن اضطراری اتاق‌های گفت‌وگو را ندارید.',
      };
    }

    const reasonText = (params.reason || 'نقض دستورالعمل‌های محتوایی لایبروم').trim();
    const termResult = AudioRoomManager.adminTerminateRoom(
      params.roomId,
      actorAuth.displayName,
      reasonText
    );

    if (!termResult.success || !termResult.session) {
      return { success: false, error: termResult.error || 'اتاق مورد نظر یافت نشد.' };
    }

    const session = termResult.session;
    ScheduledNotificationEngine.cancelRoomSchedule(session.roomId);
    const meta = this.ensureRoomMeta(session.roomId);
    const nowIso = new Date().toISOString();

    meta.terminatedByAdmin = true;
    meta.terminationReason = reasonText;
    meta.terminatedAt = nowIso;
    meta.terminatedByAdminId = actorAuth.userId;

    if (params.hideFromDiscovery) {
      meta.visibility = 'hidden';
      AudioRoomManager.adminSetVisibility(session.roomId, 'hidden');
    }

    meta.moderationHistory.unshift({
      id: `rmod_${Date.now()}`,
      action: 'بستن فوری اتاق توسط مدیریت',
      reason: reasonText,
      adminName: actorAuth.displayName,
      timestamp: nowIso,
    });

    // Notify host and all participants via in-app System Notifications
    const participantIds = termResult.affectedParticipantIds || [session.hostId];
    participantIds.forEach((uid) => {
      const isHost = uid === session.hostId;
      NotificationManager.createAndDispatch({
        recipientId: uid,
        type: 'system',
        roomId: session.roomId,
        roomTitle: session.title,
        title: isHost
          ? `بستن اتاق «${session.title}» توسط مدیریت لایبروم`
          : `پایان اتاق «${session.title}» توسط ناظر سامانه`,
        body: isHost
          ? `اتاق گفت‌وگوی شما به دلیل «${reasonText}» و مغایرت با قوانین لایبروم توسط مدیریت سامانه بسته شد.`
          : `این اتاق گفت‌وگو به دلیل نقض قوانین سامانه (${reasonText}) توسط مدیریت لایبروم متوقف شد.`,
        targetRoute: '/notifications',
      });
    });

    // Optional host sanction
    if (params.suspendHostDays && params.suspendHostDays > 0) {
      this.applyUserModerationAction({
        actorUserId: params.actorUserId,
        actorEmail: params.actorEmail,
        targetUserId: session.hostId,
        action: 'suspend',
        category: params.category || 'guideline_violation',
        reason: `میزبانی اتاق متخلف «${session.title}»: ${reasonText}`,
        suspensionDays: params.suspendHostDays,
      });
    } else if (params.restrictHostRoomCreation) {
      this.applyUserModerationAction({
        actorUserId: params.actorUserId,
        actorEmail: params.actorEmail,
        targetUserId: session.hostId,
        action: 'restrict_room_creation',
        category: params.category || 'guideline_violation',
        reason: `میزبانی اتاق متخلف «${session.title}»: ${reasonText}`,
      });
    }

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'room_moderation',
      actionType: 'terminate_room',
      actionLabel: 'بستن فوری اتاق گفت‌وگو',
      targetType: 'room',
      targetId: session.roomId,
      targetName: session.title || session.roomId,
      reason: reasonText,
      metadata: {
        hostId: session.hostId,
        affectedParticipants: participantIds.length,
        hideFromDiscovery: Boolean(params.hideFromDiscovery),
      },
    });

    const updatedRoom = this.getAdminRooms().find((r) => r.roomId === session.roomId);
    return { success: true, room: updatedRoom };
  }

  public static updateRoomVisibilityByAdmin(params: {
    actorUserId: string;
    actorEmail?: string;
    roomId: string;
    visibility: RoomVisibilityStatus;
    isFeatured?: boolean;
    reason?: string;
  }): { success: boolean; room?: AdminRoomRecord; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageLiveRooms) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز تغییر وضعیت نمایش اتاق‌ها را ندارید.',
      };
    }

    const session = AudioRoomManager.getSession(params.roomId);
    if (!session) {
      return { success: false, error: 'اتاق مورد نظر یافت نشد.' };
    }

    const meta = this.ensureRoomMeta(session.roomId);
    meta.visibility = params.visibility;
    if (params.isFeatured !== undefined) {
      meta.isFeatured = params.isFeatured;
    }

    AudioRoomManager.adminSetVisibility(session.roomId, params.visibility);

    const visLabels: Record<RoomVisibilityStatus, string> = {
      public: 'عمومی در صفحه کاوش و خانه',
      unlisted: 'خارج از فهرست کاوش (فقط با لینک)',
      hidden: 'پنهان‌شده توسط مدیریت (حذف از دیسکاوری)',
    };

    const nowIso = new Date().toISOString();
    meta.moderationHistory.unshift({
      id: `rmod_${Date.now()}`,
      action: `تغییر وضعیت نمایش به «${visLabels[params.visibility]}»`,
      reason: params.reason || 'تنظیم نمایش عمومی در بخش کاوش',
      adminName: actorAuth.displayName,
      timestamp: nowIso,
    });

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'room_moderation',
      actionType: 'update_room_visibility',
      actionLabel: `تغییر نمایش اتاق به «${visLabels[params.visibility]}»`,
      targetType: 'room',
      targetId: session.roomId,
      targetName: session.title || session.roomId,
      reason: params.reason || 'مدیریت ویترین و کاوش عمومی',
    });

    const updatedRoom = this.getAdminRooms().find((r) => r.roomId === session.roomId);
    return { success: true, room: updatedRoom };
  }

  /**
   * Authoritative Admin Room Deletion:
   * Permanently removes a room, its metadata, scheduled notifications, and timeline card.
   */
  public static deleteRoomByAdmin(params: {
    actorUserId: string;
    actorEmail?: string;
    roomId: string;
    reason?: string;
  }): { success: boolean; roomId?: string; deletedRoomIds?: string[]; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageLiveRooms) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز حذف اتاق‌های گفت‌وگو را ندارید.',
      };
    }

    const delResult = AudioRoomManager.adminDeleteRoom(params.roomId);
    if (!delResult.success || !delResult.session) {
      return { success: false, error: delResult.error || 'اتاق مورد نظر یافت نشد.' };
    }

    const session = delResult.session;
    ScheduledNotificationEngine.cancelRoomSchedule(session.roomId);

    if (session.status !== 'completed') {
      MonetizationManager.refundPaidRoomParticipants(
        session.roomId,
        'حذف دائمی اتاق توسط مدیریت'
      );
    }

    this.roomMetadata.delete(session.roomId);
    if (params.roomId !== session.roomId) {
      this.roomMetadata.delete(params.roomId);
    }

    const cleanReason = (
      params.reason || 'حذف دائمی اتاق و اطلاعات مربوطه از پایگاه داده توسط مدیریت'
    ).trim();

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'room_management',
      actionType: 'delete_room',
      actionLabel: 'حذف دائمی اتاق از دیتابیس و تایم‌لاین',
      targetType: 'room',
      targetId: session.roomId,
      targetName: session.title || session.roomId,
      reason: cleanReason,
      metadata: {
        hostId: session.hostId,
        previousStatus: session.status,
        affectedParticipants: delResult.affectedParticipantIds?.length || 0,
      },
    });

    return {
      success: true,
      roomId: session.roomId,
      deletedRoomIds: AudioRoomManager.getDeletedRoomIds(),
    };
  }

  // ============================================================================
  // 4. MODERATION & REPORTS CENTER
  // ============================================================================

  public static getModerationReports(filters?: {
    status?: string;
    category?: string;
    targetType?: string;
  }): AdminModerationReport[] {
    this.init();
    let list = Array.from(this.reports.values());

    if (filters?.status && filters.status !== 'all') {
      list = list.filter((r) => r.status === filters.status);
    }
    if (filters?.category && filters.category !== 'all') {
      list = list.filter((r) => r.category === filters.category);
    }
    if (filters?.targetType && filters.targetType !== 'all') {
      list = list.filter((r) => r.targetType === filters.targetType);
    }

    return list.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  /**
   * Called when a user submits a report from inside the app (`POST /api/moderation/reports`)
   */
  public static ingestUserSubmittedReport(payload: {
    id: string;
    reporterId: string;
    reporterName?: string;
    targetType: 'user' | 'room' | 'message' | 'content';
    targetId: string;
    targetName: string;
    roomId?: string;
    category: string;
    description: string;
    createdAt: string;
  }): AdminModerationReport {
    this.init();
    const reporter = this.users.get(payload.reporterId);
    const validCategories: ViolationCategory[] = [
      'inappropriate_content',
      'harassment',
      'hate_speech',
      'disruption',
      'misleading_info',
      'guideline_violation',
      'copyright',
      'spam',
      'other',
    ];
    const category: ViolationCategory = validCategories.includes(
      payload.category as ViolationCategory
    )
      ? (payload.category as ViolationCategory)
      : 'guideline_violation';

    const roomSession = payload.roomId ? AudioRoomManager.getSession(payload.roomId) : null;
    if (payload.roomId) {
      const meta = this.ensureRoomMeta(payload.roomId);
      meta.reportsCount += 1;
    }

    const report: AdminModerationReport = {
      id: payload.id,
      reporterId: payload.reporterId,
      reporterName: payload.reporterName?.trim() || reporter?.displayName || 'کاربر لایبروم',
      targetType: payload.targetType,
      targetId: payload.targetId,
      targetName: payload.targetName || 'مورد گزارش‌شده',
      roomId: payload.roomId,
      roomTitle: roomSession?.title,
      category,
      severity: category === 'hate_speech' || category === 'harassment' ? 'high' : 'medium',
      description: payload.description || 'گزارش ارسال‌شده توسط کاربر',
      status: 'pending',
      createdAt: payload.createdAt || new Date().toISOString(),
    };

    this.reports.set(report.id, report);
    return report;
  }

  public static adjudicateReport(params: {
    actorUserId: string;
    actorEmail?: string;
    reportId: string;
    status: ReportResolutionStatus;
    decisionReason: string;
    linkedAction?:
      | 'none'
      | 'warn_user'
      | 'suspend_user'
      | 'ban_user'
      | 'close_room'
      | 'hide_room'
      | 'restrict_room_creation'
      | 'restrict_monetization';
  }): { success: boolean; report?: AdminModerationReport; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canModerateReports) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز بررسی و تعیین تکلیف گزارش‌های تخلف را ندارید.',
      };
    }

    const report = this.reports.get(params.reportId);
    if (!report) {
      return { success: false, error: 'گزارش مورد نظر یافت نشد.' };
    }

    const nowIso = new Date().toISOString();
    const reasonText = (params.decisionReason || 'بررسی توسط کمیته نظارت لایبروم').trim();

    report.status = params.status;
    report.reviewedByAdminId = actorAuth.userId;
    report.reviewedByAdminName = actorAuth.displayName;
    report.decisionReason = reasonText;
    report.resolvedAt = nowIso;

    let actionSummary = 'بدون اقدام تنبیهی اضافی';

    // Execute linked enforcement action when approved
    if (params.status === 'approved' && params.linkedAction && params.linkedAction !== 'none') {
      const targetUserId =
        report.targetType === 'user'
          ? report.targetId
          : report.roomId
            ? AudioRoomManager.getSession(report.roomId)?.hostId || report.targetId
            : report.targetId;

      switch (params.linkedAction) {
        case 'warn_user':
          this.applyUserModerationAction({
            actorUserId: params.actorUserId,
            actorEmail: params.actorEmail,
            targetUserId,
            action: 'warn',
            category: report.category,
            reason: reasonText,
          });
          actionSummary = 'ارسال اخطار رسمی به کاربر متخلف';
          break;
        case 'suspend_user':
          this.applyUserModerationAction({
            actorUserId: params.actorUserId,
            actorEmail: params.actorEmail,
            targetUserId,
            action: 'suspend',
            category: report.category,
            reason: reasonText,
            suspensionDays: 7,
          });
          actionSummary = 'تعلیق موقت حساب کاربری (۷ روز)';
          break;
        case 'ban_user':
          this.applyUserModerationAction({
            actorUserId: params.actorUserId,
            actorEmail: params.actorEmail,
            targetUserId,
            action: 'ban',
            category: report.category,
            reason: reasonText,
          });
          actionSummary = 'مسدودسازی دائم حساب کاربری';
          break;
        case 'restrict_room_creation':
          this.applyUserModerationAction({
            actorUserId: params.actorUserId,
            actorEmail: params.actorEmail,
            targetUserId,
            action: 'restrict_room_creation',
            category: report.category,
            reason: reasonText,
          });
          actionSummary = 'محدودسازی قابلیت ایجاد اتاق';
          break;
        case 'restrict_monetization':
          this.applyUserModerationAction({
            actorUserId: params.actorUserId,
            actorEmail: params.actorEmail,
            targetUserId,
            action: 'restrict_monetization',
            category: report.category,
            reason: reasonText,
          });
          actionSummary = 'تعلیق دسترسی درآمدزایی';
          break;
        case 'close_room': {
          const rId = report.roomId || report.targetId;
          this.terminateRoomByAdmin({
            actorUserId: params.actorUserId,
            actorEmail: params.actorEmail,
            roomId: rId,
            reason: reasonText,
            category: report.category,
            hideFromDiscovery: true,
          });
          actionSummary = 'بستن فوری اتاق گفت‌وگو و حذف از کاوش';
          break;
        }
        case 'hide_room': {
          const rId = report.roomId || report.targetId;
          this.updateRoomVisibilityByAdmin({
            actorUserId: params.actorUserId,
            actorEmail: params.actorEmail,
            roomId: rId,
            visibility: 'hidden',
            reason: reasonText,
          });
          actionSummary = 'پنهان‌سازی اتاق از فهرست عمومی کاوش';
          break;
        }
      }
    }

    report.actionTaken = actionSummary;

    const statusLabels: Record<ReportResolutionStatus, string> = {
      pending: 'در انتظار بررسی',
      approved: 'تأیید گزارش تخلف',
      rejected: 'رد گزارش (عدم احراز تخلف)',
      escalated: 'ارجاع به مدیر ارشد',
    };

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'content_moderator',
      category: 'report_resolution',
      actionType: `report_${params.status}`,
      actionLabel: `${statusLabels[params.status]} (${actionSummary})`,
      targetType: report.targetType === 'room' ? 'room' : 'report',
      targetId: report.id,
      targetName: report.targetName,
      reason: reasonText,
    });

    return { success: true, report };
  }

  // ============================================================================
  // 5. SYSTEM NOTIFICATIONS (PREDEFINED TEMPLATES, ONE-WAY ONLY)
  // ============================================================================

  public static getNotificationTemplates(): SystemNotificationTemplate[] {
    this.init();
    return Array.from(this.notificationTemplates.values());
  }

  public static dispatchSystemNotification(params: {
    actorUserId: string;
    actorEmail?: string;
    recipientUserId: string | 'all_users' | 'all_hosts';
    templateId: string;
    reason: string;
    roomTitle?: string;
    targetRoute?: string;
  }): { success: boolean; deliveredCount?: number; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canSendSystemNotifications) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز ارسال اعلان‌های سیستمی را ندارید.',
      };
    }

    const template = this.notificationTemplates.get(params.templateId);
    if (!template) {
      return {
        success: false,
        error: 'قالب اعلان سیستمی انتخاب‌شده معتبر نیست.',
      };
    }

    const cleanReason = (params.reason || 'رعایت دستورالعمل‌های جامعه لایبروم').trim();

    let recipientIds: string[] = [];
    if (params.recipientUserId === 'all_users') {
      recipientIds = Array.from(this.users.keys());
    } else if (params.recipientUserId === 'all_hosts') {
      recipientIds = Array.from(this.users.values())
        .filter((u) => u.accountType === 'host' || u.accountType === 'facilitator' || u.accountType === 'publisher')
        .map((u) => u.id);
    } else {
      recipientIds = [params.recipientUserId];
    }

    let deliveredCount = 0;
    for (const uid of recipientIds) {
      const targetUser = this.users.get(uid);
      const userName = targetUser?.displayName || 'کاربر گرامی';
      const templateTitle = template.titleTemplate || template.title || 'اعلان سامانه';
      const title = templateTitle
        .replaceAll('{{userName}}', userName)
        .replaceAll('{{roomTitle}}', params.roomTitle || 'هم‌نشینی');
      const body = template.bodyTemplate
        .replaceAll('{{userName}}', userName)
        .replaceAll('{{reason}}', cleanReason)
        .replaceAll('{{roomTitle}}', params.roomTitle || 'هم‌نشینی');

      NotificationManager.createAndDispatch({
        recipientId: uid,
        type: 'system',
        title,
        body,
        targetRoute: params.targetRoute || '/notifications',
      });
      deliveredCount++;
    }

    const targetDisplay =
      params.recipientUserId === 'all_users'
        ? 'تمامی کاربران سامانه'
        : params.recipientUserId === 'all_hosts'
          ? 'تمامی میزبانان و تسهیل‌گران'
          : this.users.get(params.recipientUserId)?.displayName || params.recipientUserId;

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'system_notification',
      actionType: 'dispatch_template_notification',
      actionLabel: `ارسال اعلان سیستمی «${template.label}»`,
      targetType: 'user',
      targetId: params.recipientUserId,
      targetName: targetDisplay,
      reason: cleanReason,
      metadata: {
        templateId: template.id,
        deliveredCount,
      },
    });

    return { success: true, deliveredCount };
  }

  // ============================================================================
  // 6. MONETIZATION MANAGEMENT (INTEGRATED WITH MONETIZATION MANAGER)
  // ============================================================================

  public static getMonetizationApplications(): MonetizationApplicationRecord[] {
    this.init();
    return Array.from(this.monetizationApplications.values()).sort(
      (a, b) => new Date(b.appliedAt || b.submittedAt || 0).getTime() - new Date(a.appliedAt || a.submittedAt || 0).getTime()
    );
  }

  public static reviewMonetizationApplication(params: {
    actorUserId: string;
    actorEmail?: string;
    applicationId: string;
    decision: 'approved' | 'rejected' | 'suspended';
    reviewNotes: string;
  }): { success: boolean; application?: MonetizationApplicationRecord; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageMonetization) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر سامانه و اپراتور مالی مجاز به بررسی درخواست‌های درآمدزایی هستند.',
      };
    }

    const app = this.monetizationApplications.get(params.applicationId);
    if (!app) {
      return { success: false, error: 'درخواست درآمدزایی مورد نظر یافت نشد.' };
    }

    const nowIso = new Date().toISOString();
    const notes = (params.reviewNotes || 'بررسی توسط واحد مالی و محتوایی لایبروم').trim();

    app.status = params.decision;
    app.reviewedBy = actorAuth.displayName;
    app.reviewedAt = nowIso;
    app.reviewNotes = notes;

    const user = this.users.get(app.userId);
    if (user) {
      user.capabilities.canMonetize = params.decision === 'approved';
      if (params.decision === 'approved' && user.accountType === 'regular') {
        user.accountType = app.accountType;
      }
    }

    MonetizationManager.adminUpdateCreatorEligibility({
      userId: app.userId,
      displayName: app.userDisplayName || app.displayName,
      username: app.username,
      photoURL: app.photoURL || undefined,
      isEligible: params.decision === 'approved',
      monetizationStatus:
        params.decision === 'approved'
          ? 'active'
          : params.decision === 'suspended'
            ? 'suspended'
            : 'ineligible',
      eligibilityNotes: notes,
      shabaNumber: app.shabaNumber,
    });

    const decisionLabels: Record<string, string> = {
      approved: 'تأیید صلاحیت درآمدزایی',
      rejected: 'رد درخواست درآمدزایی',
      suspended: 'تعلیق مجوز درآمدزایی',
    };

    NotificationManager.createAndDispatch({
      recipientId: app.userId,
      type: 'system',
      title: `نتیجه بررسی درخواست درآمدزایی: ${decisionLabels[params.decision]}`,
      body:
        params.decision === 'approved'
          ? `درخواست عضویت شما در طرح درآمدزایی میزبانان و تولیدکنندگان محتوای لایبروم تأیید شد. یادداشت بررسی: ${notes}`
          : `وضعیت درخواست درآمدزایی شما به «${decisionLabels[params.decision]}» تغییر یافت. علت: ${notes}`,
      targetRoute: '/monetization',
    });

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'financial_operator',
      category: 'monetization',
      actionType: `monetization_app_${params.decision}`,
      actionLabel: `${decisionLabels[params.decision]} برای ${app.userDisplayName || app.displayName || app.username}`,
      targetType: 'user',
      targetId: app.userId,
      targetName: app.userDisplayName || app.displayName || app.username,
      reason: notes,
    });

    return { success: true, application: app };
  }

  public static getFullMonetizationControlData(params: {
    actorUserId: string;
    actorEmail?: string;
  }) {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageMonetization) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز به ماژول مدیریت مالی و درآمدزایی.',
      };
    }

    const overview = MonetizationManager.getAdminOverview({
      adminUserId: 'user_sara_ahmadi', // internal authorized call after AdminManager RBAC check
    });

    return {
      success: true,
      activeRate: overview.activeRate,
      rateHistory: overview.rateHistory || [],
      settlements: overview.settlements || [],
      settlementRequests: MonetizationManager.getSettlementRequests(),
      recentTransactions: overview.recentTransactions || [],
      metrics: overview.metrics,
      creatorProfiles: MonetizationManager.getAllCreatorProfiles(),
      wallets: MonetizationManager.getAllWallets(),
      audioSubmissions: MonetizationManager.getAllAudioSubmissions(),
      applications: this.getMonetizationApplications(),
    };
  }

  public static reviewSettlementRequest(params: {
    actorUserId: string;
    actorEmail?: string;
    requestId: string;
    decision: 'approved' | 'paid' | 'rejected';
    payoutReference?: string;
    reviewNotes?: string;
  }) {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageMonetization) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر سامانه و اپراتور مالی مجاز به بررسی درخواست‌های تسویه هستند.',
      };
    }

    MonetizationManager.syncAdminRole(actorAuth.userId, actorAuth.adminRole);
    const result = MonetizationManager.reviewSettlementRequest({
      adminUserId: actorAuth.userId,
      adminEmail: actorAuth.email,
      reviewerName: actorAuth.displayName,
      requestId: params.requestId,
      decision: params.decision,
      payoutReference: params.payoutReference,
      reviewNotes: params.reviewNotes,
    });

    if (result.success && result.request) {
      const decisionLabel =
        params.decision === 'paid'
          ? 'تأیید و پرداخت تسویه حساب'
          : params.decision === 'approved'
            ? 'تأیید اولیه درخواست تسویه'
            : 'رد درخواست تسویه و بازگشت به کیف پول';
      this.recordAuditLog({
        adminId: actorAuth.userId,
        adminName: actorAuth.displayName,
        adminRole: actorAuth.adminRole || 'financial_operator',
        category: 'monetization',
        actionType: `settlement_request_${params.decision}`,
        actionLabel: `${decisionLabel} (${result.request.amount.toLocaleString('fa-IR')} تومان)`,
        targetType: 'settlement',
        targetId: result.request.id,
        targetName: `${result.request.userDisplayName} (${result.request.shabaNumber})`,
        reason:
          params.reviewNotes?.trim() ||
          (result.request.payoutReference
            ? `شناسه واریز: ${result.request.payoutReference}`
            : decisionLabel),
      });
    }

    return result;
  }

  // ============================================================================
  // 7. CONTENT & PLATFORM MANAGEMENT
  // ============================================================================

  private static computeLiveCatalogBooks(): AdminCatalogBookItem[] {
    const sessions = AudioRoomManager.getAllSessions().filter(
      (s) => s.status === 'live' || s.status === 'scheduled'
    );
    return Array.from(this.books.values())
      .map((b) => {
        const activeRoomsCount = sessions.filter(
          (s) =>
            s.bookId === b.id ||
            (s.bookTitle && s.bookTitle.trim() === b.title.trim())
        ).length;
        const resolvedAuthors =
          Array.isArray(b.authors) && b.authors.length > 0
            ? b.authors
            : [b.author || 'نویسنده'];
        const resolvedCover = b.coverImageUrl || b.coverUrl || '/covers/white-nights.jpg';
        return {
          ...b,
          author: b.author || resolvedAuthors[0] || 'نویسنده',
          authors: resolvedAuthors,
          coverUrl: b.coverUrl || resolvedCover,
          coverImageUrl: resolvedCover,
          activeRoomsCount,
        };
      })
      .sort((a, b) => {
        const aPending = a.approvalStatus === 'pending' ? 0 : 1;
        const bPending = b.approvalStatus === 'pending' ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        return 0;
      });
  }

  private static computeLiveCatalogTopics(): AdminCatalogTopicItem[] {
    const sessions = AudioRoomManager.getAllSessions().filter(
      (s) => s.status === 'live' || s.status === 'scheduled'
    );
    const visibleBooks = Array.from(this.books.values()).filter(
      (b) => b.approvalStatus !== 'pending' && b.approvalStatus !== 'rejected' && b.isVisible !== false
    );
    const seedPurged = AudioRoomManager.isSeedPurged();

    return Array.from(this.topics.values()).map((t) => {
      const slugWithoutPrefix = t.id.replace(/^topic-/, '').toLowerCase();
      const topicSlug = (t.slug || slugWithoutPrefix).toLowerCase();
      const activeRoomsCount = sessions.filter(
        (s) =>
          s.topicIds?.some((tid) => {
            const norm = tid.toLowerCase();
            return norm === t.id.toLowerCase() || norm === slugWithoutPrefix || norm === topicSlug;
          }) ||
          (s.categoryName && s.categoryName.includes(t.name))
      ).length;

      const matchedBooksCount = visibleBooks.filter(
        (b) =>
          b.topicIds?.some((tid) => {
            const norm = tid.toLowerCase();
            return norm === t.id.toLowerCase() || norm === slugWithoutPrefix || norm === topicSlug;
          }) ||
          (b.categoryName && b.categoryName.includes(t.name))
      ).length;

      return {
        ...t,
        activeRoomsCount,
        booksCount: seedPurged ? matchedBooksCount : Math.max(t.booksCount ?? 0, matchedBooksCount),
      };
    });
  }

  public static getSanitizedPlatformSettings(): PlatformSettingsConfig {
    this.init();
    const sms = this.platformSettings.smsProvider;
    return {
      ...this.platformSettings,
      smsProvider: sms
        ? {
            ...sms,
            hasApiKey: Boolean(sms.apiKey && sms.apiKey.trim()),
            apiKey: undefined,
          }
        : undefined,
    };
  }

  public static getCatalogAndSettings(): {
    books: AdminCatalogBookItem[];
    topics: AdminCatalogTopicItem[];
    settings: PlatformSettingsConfig;
  } {
    this.init();
    return {
      books: this.computeLiveCatalogBooks(),
      topics: this.computeLiveCatalogTopics(),
      settings: this.getSanitizedPlatformSettings(),
    };
  }

  public static getApprovedPublicBooks(): AdminCatalogBookItem[] {
    this.init();
    return this.computeLiveCatalogBooks().filter(
      (b) => b.approvalStatus !== 'pending' && b.approvalStatus !== 'rejected' && b.isVisible !== false
    );
  }

  public static getCatalogBookById(bookId: string): AdminCatalogBookItem | null {
    this.init();
    const aliasMap: Record<string, string> = {
      'book-white-nights': 'book-1',
      'book_white_nights': 'book-1',
      'book-the-stranger': 'book-2',
      'book-blind-owl': 'book-3',
      'book-crime-and-punishment': 'book-4',
      'book-hundred-years-of-solitude': 'book-5',
      'book-mans-search-for-meaning': 'book-6',
    };
    const allBooks = this.computeLiveCatalogBooks();
    return (
      allBooks.find((b) => b.id === bookId) ||
      (aliasMap[bookId] ? allBooks.find((b) => b.id === aliasMap[bookId]) : null) ||
      null
    );
  }

  public static getPublicTopics(): AdminCatalogTopicItem[] {
    this.init();
    return this.computeLiveCatalogTopics().filter((t) => t.isVisible !== false);
  }

  public static submitUserBook(params: {
    bookId?: string;
    title: string;
    author?: string;
    authors?: string[];
    translator?: string;
    publisher?: string;
    coverImageUrl?: string;
    categoryName?: string;
    description?: string;
    topicIds?: string[];
    submittedByUserId?: string;
    submittedByName?: string;
    roomId?: string;
  }): { success: boolean; book?: AdminCatalogBookItem; deduplicated?: boolean; error?: string } {
    this.init();
    const cleanTitle = (params.title || '').trim();
    if (!cleanTitle) {
      return { success: false, error: 'عنوان کتاب الزامی است.' };
    }

    const normalizedTitle = cleanTitle.toLowerCase();
    const existing = Array.from(this.books.values()).find(
      (b) => b.title.trim().toLowerCase() === normalizedTitle && b.approvalStatus !== 'rejected'
    );
    if (existing) {
      return { success: true, book: existing, deduplicated: true };
    }

    const cleanAuthors =
      Array.isArray(params.authors) && params.authors.length > 0
        ? params.authors.map((a) => a.trim()).filter(Boolean)
        : [(params.author || 'نویسنده').trim() || 'نویسنده'];
    const resolvedAuthor = cleanAuthors[0] || 'نویسنده';
    const resolvedCover = (params.coverImageUrl || '/covers/white-nights.jpg').trim();
    const nowIso = new Date().toISOString();
    const id =
      (params.bookId && params.bookId.trim()) ||
      `book_user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const book: AdminCatalogBookItem = {
      id,
      title: cleanTitle,
      author: resolvedAuthor,
      authors: cleanAuthors,
      translator: params.translator?.trim() || undefined,
      publisher: params.publisher?.trim() || 'ثبت‌شده توسط کاربر',
      coverUrl: resolvedCover,
      coverImageUrl: resolvedCover,
      categoryName: (params.categoryName || 'ادبیات').trim(),
      description: params.description?.trim() || '',
      topicIds:
        Array.isArray(params.topicIds) && params.topicIds.length > 0
          ? params.topicIds
          : ['literature'],
      isFeatured: false,
      isVisible: false,
      approvalStatus: 'pending',
      submittedByUserId: params.submittedByUserId || 'anonymous',
      submittedByName: params.submittedByName || 'کاربر لایبروم',
      submittedAt: nowIso,
      roomId: params.roomId,
      activeRoomsCount: params.roomId ? 1 : 0,
      reportsCount: 0,
    };

    this.books.set(book.id, book);
    return { success: true, book, deduplicated: false };
  }

  public static reviewCatalogBook(params: {
    actorUserId: string;
    actorEmail?: string;
    bookId: string;
    decision: 'approved' | 'rejected';
    reviewNotes?: string;
  }): { success: boolean; book?: AdminCatalogBookItem; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageContentAndSettings) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز تایید یا رد کتاب‌ها را ندارید.',
      };
    }

    const book = this.books.get(params.bookId);
    if (!book) {
      return {
        success: false,
        error: 'کتاب مورد نظر در صف بررسی یافت نشد.',
      };
    }

    const nowIso = new Date().toISOString();
    const notes = (params.reviewNotes || '').trim();
    book.approvalStatus = params.decision;
    book.isVisible = params.decision === 'approved';
    book.reviewedByAdminId = actorAuth.userId;
    book.reviewedByAdminName = actorAuth.displayName;
    book.reviewedAt = nowIso;
    if (notes) {
      book.reviewNotes = notes;
    }

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'content_management',
      actionType: params.decision === 'approved' ? 'approve_book_explore' : 'reject_book_explore',
      actionLabel:
        params.decision === 'approved'
          ? `تایید و افزودن کتاب «${book.title}» به آرشیو کاوش`
          : `رد افزودن کتاب «${book.title}» به آرشیو کاوش`,
      targetType: 'book',
      targetId: book.id,
      targetName: book.title,
      reason:
        notes ||
        (params.decision === 'approved'
          ? 'تایید اطلاعات و جلد کتاب برای انتشار در آرشیو کاوش'
          : 'عدم احراز شرایط انتشار در آرشیو عمومی کاوش'),
    });

    if (book.submittedByUserId && book.submittedByUserId !== 'anonymous') {
      NotificationManager.createAndDispatch({
        recipientId: book.submittedByUserId,
        type: 'system',
        title:
          params.decision === 'approved'
            ? `کتاب «${book.title}» به آرشیو کاوش اضافه شد`
            : `کتاب «${book.title}» برای آرشیو کاوش تایید نشد`,
        body:
          params.decision === 'approved'
            ? `کتاب پیشنهادی شما «${book.title}» توسط مدیریت تایید شد و اکنون در بخش کاوش لایبروم برای همه کاربران قابل مشاهده است.`
            : `کتاب «${book.title}» پس از بررسی مدیریت برای نمایش در آرشیو کاوش تایید نشد.${notes ? ` دلیل: ${notes}` : ''}`,
        targetRoute: params.decision === 'approved' ? `/book/${book.id}` : '/explore',
        bookId: book.id,
        bookTitle: book.title,
      });
    }

    return { success: true, book };
  }

  public static updateCatalogBook(params: {
    actorUserId: string;
    actorEmail?: string;
    bookId: string;
    title?: string;
    author?: string;
    translator?: string;
    publisher?: string;
    coverImageUrl?: string;
    description?: string;
    topicIds?: string[];
    categoryName?: string;
    isFeatured?: boolean;
    isVisible?: boolean;
    approvalStatus?: 'pending' | 'approved' | 'rejected';
    reason?: string;
  }): { success: boolean; book?: AdminCatalogBookItem; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageContentAndSettings) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز ویرایش کاتالوگ کتاب‌ها را ندارید.',
      };
    }

    let book = this.books.get(params.bookId);
    if (!book) {
      const resolvedCover = params.coverImageUrl?.trim() || '/covers/white-nights.jpg';
      const resolvedAuthor = (params.author || 'نویسنده').trim();
      book = {
        id: params.bookId || `book_${Date.now()}`,
        title: params.title?.trim() || 'کتاب جدید',
        author: resolvedAuthor,
        authors: [resolvedAuthor],
        translator: params.translator?.trim(),
        publisher: params.publisher?.trim() || 'نشر',
        coverUrl: resolvedCover,
        coverImageUrl: resolvedCover,
        description: params.description?.trim() || '',
        topicIds: Array.isArray(params.topicIds) && params.topicIds.length > 0 ? params.topicIds : ['literature'],
        categoryName: params.categoryName?.trim() || 'ادبیات داستانی',
        isFeatured: Boolean(params.isFeatured),
        isVisible: params.isVisible !== undefined ? params.isVisible : true,
        approvalStatus: params.approvalStatus || 'approved',
        activeRoomsCount: 0,
        reportsCount: 0,
      };
      this.books.set(book.id, book);
    } else {
      if (params.title !== undefined) book.title = params.title.trim();
      if (params.author !== undefined) {
        book.author = params.author.trim();
        book.authors = [book.author];
      }
      if (params.translator !== undefined) book.translator = params.translator.trim();
      if (params.publisher !== undefined) book.publisher = params.publisher.trim();
      if (params.coverImageUrl !== undefined && params.coverImageUrl.trim()) {
        book.coverUrl = params.coverImageUrl.trim();
        book.coverImageUrl = params.coverImageUrl.trim();
      }
      if (params.description !== undefined) book.description = params.description.trim();
      if (Array.isArray(params.topicIds) && params.topicIds.length > 0) {
        book.topicIds = params.topicIds;
      }
      if (params.categoryName !== undefined) book.categoryName = params.categoryName.trim();
      if (params.isFeatured !== undefined) book.isFeatured = params.isFeatured;
      if (params.isVisible !== undefined) book.isVisible = params.isVisible;
      if (params.approvalStatus !== undefined) book.approvalStatus = params.approvalStatus;
    }

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'content_management',
      actionType: 'update_book',
      actionLabel: `به‌روزرسانی کتاب «${book.title}» (${book.isVisible ? 'نمایش عمومی' : 'پنهان‌شده'} | ${book.isFeatured ? 'برگزیده' : 'عادی'})`,
      targetType: 'book',
      targetId: book.id,
      targetName: book.title,
      reason: params.reason || 'مدیریت کاتالوگ کتاب‌ها و ویترین کاوش',
    });

    return { success: true, book };
  }

  public static updateCatalogTopic(params: {
    actorUserId: string;
    actorEmail?: string;
    topicId: string;
    name?: string;
    description?: string;
    isFeatured?: boolean;
    isVisible?: boolean;
    reason?: string;
  }): { success: boolean; topic?: AdminCatalogTopicItem; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageContentAndSettings) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز مدیریت موضوعات را ندارید.',
      };
    }

    let topic = this.topics.get(params.topicId);
    if (!topic) {
      topic = {
        id: params.topicId || `topic_${Date.now()}`,
        name: params.name || 'موضوع جدید',
        slug: (params.name || 'topic').toLowerCase().replace(/\s+/g, '-'),
        description: params.description || '',
        followersCount: 0,
        activeRoomsCount: 0,
        booksCount: 0,
        isFeatured: Boolean(params.isFeatured),
        isVisible: params.isVisible !== undefined ? params.isVisible : true,
      };
      this.topics.set(topic.id, topic);
    } else {
      if (params.name !== undefined) topic.name = params.name.trim();
      if (params.description !== undefined) topic.description = params.description.trim();
      if (params.isFeatured !== undefined) topic.isFeatured = params.isFeatured;
      if (params.isVisible !== undefined) topic.isVisible = params.isVisible;
    }

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'content_management',
      actionType: 'update_topic',
      actionLabel: `به‌روزرسانی موضوع «${topic.name}» (${topic.isVisible ? 'فعال' : 'غیرفعال'} | ${topic.isFeatured ? 'برگزیده' : 'عادی'})`,
      targetType: 'topic',
      targetId: topic.id,
      targetName: topic.name,
      reason: params.reason || 'مدیریت دسته‌بندی‌ها و موضوعات لایبروم',
    });

    return { success: true, topic };
  }

  public static updatePlatformSettings(params: {
    actorUserId: string;
    actorEmail?: string;
    maintenanceMode?: boolean;
    allowNewRegistrations?: boolean;
    allowNewRoomCreation?: boolean;
    requireMonetizationApproval?: boolean;
    maxDefaultRoomCapacity?: number;
    newAnnouncement?: {
      title: string;
      message: string;
      severity: 'info' | 'warning' | 'urgent';
      targetRoute?: string;
    };
    toggleAnnouncementId?: string;
    deleteAnnouncementId?: string;
    smsProvider?: Partial<SmsProviderConfig>;
    reason?: string;
  }): { success: boolean; settings?: PlatformSettingsConfig; error?: string } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (!actorAuth.isAuthorized || !actorAuth.permissions.canManageContentAndSettings) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: شما مجوز تغییر تنظیمات کلان سامانه را ندارید.',
      };
    }

    const nowIso = new Date().toISOString();
    if (params.maintenanceMode !== undefined) {
      this.platformSettings.maintenanceMode = params.maintenanceMode;
    }
    if (params.allowNewRegistrations !== undefined) {
      this.platformSettings.allowNewRegistrations = params.allowNewRegistrations;
    }
    if (params.allowNewRoomCreation !== undefined) {
      this.platformSettings.allowNewRoomCreation = params.allowNewRoomCreation;
    }
    if (params.requireMonetizationApproval !== undefined) {
      this.platformSettings.requireMonetizationApproval = params.requireMonetizationApproval;
    }
    if (
      typeof params.maxDefaultRoomCapacity === 'number' &&
      params.maxDefaultRoomCapacity >= 10
    ) {
      this.platformSettings.maxDefaultRoomCapacity = params.maxDefaultRoomCapacity;
    }

    if (params.smsProvider) {
      const currentSms = this.platformSettings.smsProvider || {
        enabled: true,
        providerId: 'unconfigured',
        providerLabel: 'پیکربندی‌نشده (آماده اتصال در پنل مدیریت)',
        apiEndpoint: '',
        otpLength: 5,
        otpTtlSeconds: 120,
      };
      this.platformSettings.smsProvider = {
        ...currentSms,
        ...params.smsProvider,
        apiKey:
          params.smsProvider.apiKey !== undefined
            ? params.smsProvider.apiKey
            : currentSms.apiKey,
        otpLength:
          typeof params.smsProvider.otpLength === 'number'
            ? Math.min(Math.max(params.smsProvider.otpLength, 4), 8)
            : currentSms.otpLength,
        otpTtlSeconds:
          typeof params.smsProvider.otpTtlSeconds === 'number'
            ? Math.min(Math.max(params.smsProvider.otpTtlSeconds, 60), 600)
            : currentSms.otpTtlSeconds,
        updatedAt: nowIso,
      };
    }

    if (params.newAnnouncement && params.newAnnouncement.title.trim()) {
      const ann: PlatformAnnouncement = {
        id: `ann_${Date.now()}`,
        title: params.newAnnouncement.title.trim(),
        message: params.newAnnouncement.message.trim(),
        severity: params.newAnnouncement.severity || 'info',
        isActive: true,
        targetRoute: params.newAnnouncement.targetRoute || '/explore',
        createdBy: actorAuth.displayName,
        createdAt: nowIso,
      };
      this.platformSettings.activeAnnouncements.unshift(ann);
      NotificationManager.registerPlatformAnnouncement(ann);
    }

    if (params.toggleAnnouncementId) {
      const target = this.platformSettings.activeAnnouncements.find(
        (a) => a.id === params.toggleAnnouncementId
      );
      if (target) {
        target.isActive = !target.isActive;
        if (target.isActive) {
          NotificationManager.registerPlatformAnnouncement(target);
        } else {
          NotificationManager.removePlatformAnnouncement(target.id);
        }
      }
    }

    if (params.deleteAnnouncementId) {
      this.platformSettings.activeAnnouncements =
        this.platformSettings.activeAnnouncements.filter(
          (a) => a.id !== params.deleteAnnouncementId
        );
      NotificationManager.removePlatformAnnouncement(params.deleteAnnouncementId);
    }

    this.platformSettings.updatedAt = nowIso;
    this.platformSettings.updatedBy = actorAuth.displayName;

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'admin',
      category: 'platform_settings',
      actionType: params.smsProvider ? 'update_sms_provider_settings' : 'update_platform_settings',
      actionLabel: params.newAnnouncement
        ? `انتشار اطلاعیه سراسری «${params.newAnnouncement.title}»`
        : params.smsProvider
        ? 'به‌روزرسانی پیکربندی درگاه پیامک احراز هویت'
        : 'به‌روزرسانی تنظیمات و پیکربندی سامانه',
      targetType: 'settings',
      targetId: 'platform_settings',
      targetName: 'تنظیمات کلان لایبروم',
      reason: params.reason || 'مدیریت پیکربندی و اطلاعیه‌های سامانه',
    });

    return { success: true, settings: this.getSanitizedPlatformSettings() };
  }

  public static getPublicAnnouncements(): PlatformAnnouncement[] {
    this.init();
    return this.platformSettings.activeAnnouncements.filter((a) => a.isActive);
  }

  // ============================================================================
  // 8. ADMIN DASHBOARD OVERVIEW & AUDIT LOGS
  // ============================================================================

  public static getAuditLogs(filters?: {
    category?: string;
    adminId?: string;
    search?: string;
  }): AdminAuditLogEntry[] {
    this.init();
    let logs = [...this.auditLogs];

    if (filters?.category && filters.category !== 'all') {
      logs = logs.filter((l) => l.category === filters.category);
    }
    if (filters?.adminId && filters.adminId !== 'all') {
      logs = logs.filter((l) => l.adminId === filters.adminId);
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      logs = logs.filter(
        (l) =>
          l.actionLabel.toLowerCase().includes(q) ||
          l.targetName.toLowerCase().includes(q) ||
          l.adminName.toLowerCase().includes(q) ||
          l.reason.toLowerCase().includes(q)
      );
    }

    return logs;
  }

  public static getDashboardOverview(
    range: AdminDashboardDateRange = '7d'
  ): AdminDashboardOverview {
    this.init();
    const allUsers = Array.from(this.users.values());
    const allRooms = this.getAdminRooms();
    const allReports = Array.from(this.reports.values());
    const settlements = MonetizationManager.getAllSettlementsList();
    const transactions = MonetizationManager.getAllTransactionsList();
    const submissions = MonetizationManager.getAllAudioSubmissions();

    const liveRooms = allRooms.filter((r) => r.status === 'live');
    const scheduledRooms = allRooms.filter((r) => r.status === 'scheduled');
    const completedRooms = allRooms.filter((r) => r.status === 'completed');

    const totalParticipantsActive = liveRooms.reduce(
      (sum, r) => sum + r.participantsCount,
      0
    );

    const totalRevenueConfirmed = transactions
      .filter(
        (t) =>
          (t.type === 'upload_reward' || t.type === 'listening_reward') &&
          t.status !== 'cancelled'
      )
      .reduce((sum, t) => sum + t.amount, 0);

    const pendingSettlements = settlements.filter((s) => s.payoutStatus !== 'paid');
    const pendingSettlementsAmount = pendingSettlements.reduce(
      (sum, s) => sum + s.totalConfirmedAmount,
      0
    );

    const pendingMonetizationApps = Array.from(this.monetizationApplications.values()).filter(
      (a) => a.status === 'pending'
    ).length;
    const pendingAudioReviews = submissions.filter(
      (s) => s.status === 'pending_review'
    ).length;

    const pendingReports = allReports.filter((r) => r.status === 'pending');
    const highSeverityAlertsCount = pendingReports.filter(
      (r) => r.severity === 'high' || r.severity === 'critical'
    ).length;

    const allSessions = AudioRoomManager.getAllSessions();
    const nowMs = Date.now();
    const rangeStartMs =
      range === 'today'
        ? nowMs - 24 * 60 * 60 * 1000
        : range === '7d'
          ? nowMs - 7 * 24 * 60 * 60 * 1000
          : nowMs - 30 * 24 * 60 * 60 * 1000;

    const newRegistrationsInPeriod = allUsers.filter((u) => {
      const ts = new Date(u.registeredAt || 0).getTime();
      return !Number.isNaN(ts) && ts >= rangeStartMs;
    }).length;

    const activeUsersInPeriod = allUsers.filter((u) => {
      const ts = new Date(u.lastActiveAt || u.registeredAt || 0).getTime();
      return !Number.isNaN(ts) && ts >= rangeStartMs;
    }).length;

    const nonCancelledSessions = allSessions.filter((s) => s.status !== 'cancelled');
    const sessionsInRange = nonCancelledSessions.filter((s) => {
      const ts = new Date(s.startedAt || s.scheduledStartTime || s.endedAt || 0).getTime();
      return !Number.isNaN(ts) && ts >= rangeStartMs;
    });
    const durationPool = sessionsInRange.length > 0 ? sessionsInRange : nonCancelledSessions;
    const avgEngagementMinutes =
      durationPool.length > 0
        ? Math.round(
            durationPool.reduce((sum, s) => sum + (s.durationMinutes || 45), 0) /
              durationPool.length
          )
        : 0;

    const revenueTransactions = transactions.filter(
      (t) =>
        (t.type === 'upload_reward' || t.type === 'listening_reward') &&
        t.status !== 'cancelled'
    );

    const buildBuckets = (): { label: string; startMs: number; endMs: number }[] => {
      if (range === 'today') {
        const stepMs = (24 * 60 * 60 * 1000) / 5;
        return Array.from({ length: 5 }, (_, idx) => {
          const startMs = rangeStartMs + idx * stepMs;
          const endMs = idx === 4 ? nowMs : rangeStartMs + (idx + 1) * stepMs;
          const label =
            idx === 4
              ? 'اکنون'
              : new Date(endMs).toLocaleTimeString('fa-IR', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
          return { label, startMs, endMs };
        });
      }
      if (range === '7d') {
        const dayMs = 24 * 60 * 60 * 1000;
        return Array.from({ length: 7 }, (_, idx) => {
          const startMs = rangeStartMs + idx * dayMs;
          const endMs = idx === 6 ? nowMs : rangeStartMs + (idx + 1) * dayMs;
          const label = new Date(endMs).toLocaleDateString('fa-IR', {
            weekday: 'short',
          });
          return { label, startMs, endMs };
        });
      }
      const weekMs = (30 * 24 * 60 * 60 * 1000) / 4;
      return Array.from({ length: 4 }, (_, idx) => {
        const startMs = rangeStartMs + idx * weekMs;
        const endMs = idx === 3 ? nowMs : rangeStartMs + (idx + 1) * weekMs;
        return { label: `هفته ${(idx + 1).toLocaleString('fa-IR')}`, startMs, endMs };
      });
    };

    const buckets = buildBuckets();
    const trends: AdminTrendPoint[] = buckets.map((bucket, idx) => {
      const isLast = idx === buckets.length - 1;
      const bucketActiveUsers = allUsers.filter((u) => {
        const ts = new Date(u.lastActiveAt || u.registeredAt || 0).getTime();
        return ts >= bucket.startMs && ts <= bucket.endMs;
      }).length;

      const bucketRooms = allRooms.filter((r) => {
        const ts = new Date(r.startedAt || r.scheduledStartTime || r.endedAt || 0).getTime();
        return ts >= bucket.startMs && ts <= bucket.endMs;
      });
      const roomsInBucket =
        isLast && bucketRooms.length === 0 && liveRooms.length > 0 ? liveRooms : bucketRooms;
      const bucketParticipants = roomsInBucket.reduce((sum, r) => sum + r.participantsCount, 0);

      const bucketRevenue = revenueTransactions
        .filter((t) => {
          const ts = new Date(t.createdAt || 0).getTime();
          return ts >= bucket.startMs && ts <= bucket.endMs;
        })
        .reduce((sum, t) => sum + t.amount, 0);

      return {
        label: bucket.label,
        activeUsers: bucketActiveUsers,
        roomsCount: roomsInBucket.length,
        participantsCount: bucketParticipants,
        revenueAmount: bucketRevenue,
      };
    });

    const liveCatalogBooks = this.computeLiveCatalogBooks();
    const popularBooks = liveCatalogBooks
      .filter((b) => b.isVisible !== false && b.approvalStatus === 'approved')
      .map((b) => {
        const matchedRooms = allRooms.filter(
          (r) =>
            r.status !== 'cancelled' &&
            (r.bookId === b.id || (r.bookTitle && r.bookTitle.trim() === b.title.trim()))
        );
        const participantsCount = matchedRooms.reduce((sum, r) => sum + r.participantsCount, 0);
        return {
          id: b.id,
          title: b.title,
          author: b.author,
          coverUrl: b.coverUrl || b.coverImageUrl || '/covers/white-nights.jpg',
          roomsCount: matchedRooms.length,
          participantsCount,
        };
      })
      .sort((a, b) => b.roomsCount - a.roomsCount || b.participantsCount - a.participantsCount)
      .slice(0, 4);

    const popularTopics = this.computeLiveCatalogTopics()
      .filter((t) => t.isVisible !== false)
      .sort((a, b) => b.activeRoomsCount - a.activeRoomsCount || b.followersCount - a.followersCount)
      .slice(0, 5)
      .map((t) => ({
        id: t.id,
        name: t.name,
        followersCount: t.followersCount,
        activeRoomsCount: t.activeRoomsCount,
      }));

    const popularRooms = allRooms
      .filter((r) => r.status !== 'cancelled')
      .sort((a, b) => {
        const aLive = a.status === 'live' ? 0 : 1;
        const bLive = b.status === 'live' ? 0 : 1;
        if (aLive !== bLive) return aLive - bLive;
        return b.participantsCount - a.participantsCount;
      })
      .slice(0, 4)
      .map((r) => ({
        roomId: r.roomId,
        title: r.title,
        hostName: r.hostName,
        bookTitle: r.bookTitle,
        participantsCount: r.participantsCount,
        status: r.status,
      }));

    return {
      range,
      kpis: {
        totalUsers: allUsers.length,
        newRegistrationsInPeriod,
        activeUsersInPeriod,
        suspendedOrBannedUsers: allUsers.filter(
          (u) => u.accountStatus === 'suspended' || u.accountStatus === 'banned'
        ).length,
        liveRoomsCount: liveRooms.length,
        scheduledRoomsCount: scheduledRooms.length,
        completedRoomsCount: completedRooms.length,
        totalParticipantsActive,
        avgEngagementMinutes,
        totalRevenueConfirmed,
        pendingSettlementsAmount,
        pendingSettlementsCount: pendingSettlements.length,
        pendingMonetizationApps: pendingMonetizationApps + pendingAudioReviews,
        pendingReportsCount: pendingReports.length,
        highSeverityAlertsCount,
      },
      trends,
      popularBooks,
      popularTopics,
      popularRooms,
      recentEvents: this.auditLogs.slice(0, 8),
    };
  }

  public static getSeedDataStatus(): SeedDataStatusResponse {
    this.init();
    const allSessions = AudioRoomManager.getAllSessions();
    const seedRoomsCount = allSessions.filter((s) => s.isSeed).length;
    const customRoomsCount = allSessions.filter((s) => !s.isSeed).length;
    const seedUsersCount = Array.from(this.users.values()).filter(
      (u) => u.isSeed === true && !this.userAdminRoles.has(u.id)
    ).length;
    const seedReportsCount = Array.from(this.reports.values()).filter((r) =>
      r.id.startsWith('rep_seed_')
    ).length;

    return {
      seedPurged: AudioRoomManager.isSeedPurged(),
      seedRoomsCount,
      seedUsersCount,
      seedReportsCount,
      customRoomsCount,
    };
  }

  public static purgeSeedData(params: {
    actorUserId: string;
    actorEmail?: string;
  }): {
    success: boolean;
    removedRoomsCount?: number;
    removedUsersCount?: number;
    removedReportsCount?: number;
    error?: string;
  } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (
      !actorAuth.isAuthorized ||
      (actorAuth.adminRole !== 'super_admin' && !actorAuth.permissions.canManageContentAndSettings)
    ) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر ارشد یا مدیر محتوا مجاز به پاک‌سازی داده‌های اولیه است.',
      };
    }

    const removedRoomsCount = AudioRoomManager.purgeSeedSessions();

    let removedReportsCount = 0;
    for (const reportId of Array.from(this.reports.keys())) {
      if (reportId.startsWith('rep_seed_')) {
        this.reports.delete(reportId);
        removedReportsCount += 1;
      }
    }

    let removedUsersCount = 0;
    for (const [uid, u] of Array.from(this.users.entries())) {
      if (u.isSeed === true && !this.userAdminRoles.has(uid)) {
        this.users.delete(uid);
        removedUsersCount += 1;
      }
    }

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'super_admin',
      category: 'platform_settings',
      actionType: 'purge_seed_data',
      actionLabel: 'پاک‌سازی داده‌های نمایشی اولیه',
      targetType: 'system',
      targetId: 'seed_data',
      targetName: 'داده‌های نمونه اولیه',
      reason: `حذف ${removedRoomsCount} اتاق، ${removedUsersCount} کاربر و ${removedReportsCount} گزارش نمونه`,
    });

    return {
      success: true,
      removedRoomsCount,
      removedUsersCount,
      removedReportsCount,
    };
  }

  public static restoreSeedData(params: {
    actorUserId: string;
    actorEmail?: string;
  }): {
    success: boolean;
    restoredRoomsCount?: number;
    error?: string;
  } {
    this.init();
    const actorAuth = this.verifyAdminAccess(params.actorUserId, params.actorEmail);
    if (
      !actorAuth.isAuthorized ||
      (actorAuth.adminRole !== 'super_admin' && !actorAuth.permissions.canManageContentAndSettings)
    ) {
      return {
        success: false,
        error: 'دسترسی غیرمجاز: فقط مدیر ارشد یا مدیر محتوا مجاز به بازیابی داده‌های اولیه است.',
      };
    }

    const restoredRoomsCount = AudioRoomManager.restoreSeedSessions();
    this.seedUsers();
    this.seedRoomMetadata();
    this.seedModerationReports();

    this.recordAuditLog({
      adminId: actorAuth.userId,
      adminName: actorAuth.displayName,
      adminRole: actorAuth.adminRole || 'super_admin',
      category: 'platform_settings',
      actionType: 'restore_seed_data',
      actionLabel: 'بازیابی داده‌های نمایشی اولیه',
      targetType: 'system',
      targetId: 'seed_data',
      targetName: 'داده‌های نمونه اولیه',
      reason: `بازیابی ${restoredRoomsCount} اتاق و اطلاعات پایه لایبروم`,
    });

    return {
      success: true,
      restoredRoomsCount,
    };
  }

  // ============================================================================
  // INTERNAL HELPERS & SEED DATA
  // ============================================================================

  private static ensureRoomMeta(roomId: string) {
    let meta = this.roomMetadata.get(roomId);
    if (!meta) {
      meta = {
        visibility: 'public',
        isFeatured: roomId === 'room-1-white-nights',
        reportsCount: 0,
        moderationHistory: [],
      };
      this.roomMetadata.set(roomId, meta);
    }
    return meta;
  }

  private static recordAuditLog(params: {
    adminId: string;
    adminName: string;
    adminRole: AdminRole;
    category: AdminActionCategory;
    actionType: string;
    actionLabel: string;
    targetType: 'user' | 'room' | 'report' | 'book' | 'topic' | 'settlement' | 'rate' | 'settings' | 'system' | 'monetization';
    targetId: string;
    targetName: string;
    reason: string;
    metadata?: Record<string, string | number | boolean>;
  }): AdminAuditLogEntry {
    const entry: AdminAuditLogEntry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...params,
      timestamp: new Date().toISOString(),
    };
    this.auditLogs.unshift(entry);
    return entry;
  }

  private static seedUsers(): void {
    const seeded: AdminUserRecord[] = [
      {
        id: 'user_sara_ahmadi',
        displayName: 'سارا احمدی',
        username: 'sara_reads',
        email: 'metalsut93@gmail.com',
        photoURL: '/avatars/avatar-06.png',
        city: 'تهران',
        bio: 'منتقد ادبی، میزبان روم‌های داستایفسکی و مدیر ارشد پلتفرم لایبروم',
        registeredAt: '2026-08-01T09:00:00.000Z',
        lastActiveAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'host',
        adminRole: 'super_admin',
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 18,
        attendedRoomsCount: 42,
        speakingMinutes: 890,
        violationsCount: 0,
        violationHistory: [],
      },
      {
        id: 'user_ali_rezaei',
        displayName: 'علی رضایی',
        username: 'ali_rezaei',
        email: 'ali.rezaei@ketabgap.ir',
        photoURL: '/avatars/avatar-02.png',
        city: 'اصفهان',
        bio: 'پژوهشگر فلسفه قاره‌ای و تسهیل‌گر روم‌های اگزیستانسیالیسم',
        registeredAt: '2026-08-05T11:30:00.000Z',
        lastActiveAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'facilitator',
        adminRole: 'admin',
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 12,
        attendedRoomsCount: 35,
        speakingMinutes: 640,
        violationsCount: 0,
        violationHistory: [],
      },
      {
        id: 'user_maryam_tehrani',
        displayName: 'مریم تهرانی',
        username: 'maryam_t',
        email: 'maryam.tehrani@ketabgap.ir',
        photoURL: '/avatars/avatar-11.png',
        city: 'تهران',
        bio: 'روان‌شناس بالینی، منتقد ادبیات کلاسیک و ناظر ارشد محتوای لایبروم',
        registeredAt: '2026-08-12T14:20:00.000Z',
        lastActiveAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'host',
        adminRole: 'content_moderator',
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 9,
        attendedRoomsCount: 29,
        speakingMinutes: 510,
        violationsCount: 0,
        violationHistory: [],
      },
      {
        id: 'user_babak',
        displayName: 'بابک نوری',
        username: 'babak_n',
        email: 'babak.nouri@ketabgap.ir',
        photoURL: '/avatars/avatar-01.png',
        city: 'شیراز',
        bio: 'ممیز مالی، تحلیلگر بازار نشر و اپراتور تسویه‌های لایبروم',
        registeredAt: '2026-08-20T10:00:00.000Z',
        lastActiveAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'publisher',
        adminRole: 'financial_operator',
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 4,
        attendedRoomsCount: 19,
        speakingMinutes: 275,
        violationsCount: 0,
        violationHistory: [],
      },
      {
        id: 'user_reza_moradi',
        displayName: 'رضا مرادی',
        username: 'reza_m',
        email: 'reza.moradi@example.com',
        photoURL: '/avatars/avatar-03.png',
        city: 'تبریز',
        bio: 'علاقه‌مند به تاریخ معاصر ایران و متون مشروطه',
        registeredAt: '2026-09-02T16:40:00.000Z',
        lastActiveAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        accountStatus: 'warned',
        statusReason: 'خروج از موضوع کتاب و مباحث حاشیه‌ای در اتاق تاریخ مشروطه',
        accountType: 'host',
        adminRole: null,
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 6,
        attendedRoomsCount: 22,
        speakingMinutes: 320,
        violationsCount: 1,
        isSeed: true,
        violationHistory: [
          {
            id: 'viol_seed_1',
            userId: 'user_reza_moradi',
            type: 'warning',
            category: 'disruption',
            reason: 'خروج از محور ادبی کتاب و ایجاد تنش کلامی در اتاق گفت‌وگو',
            issuedByAdminId: 'user_maryam_tehrani',
            issuedByAdminName: 'مریم تهرانی',
            createdAt: '2026-10-18T19:30:00.000Z',
            isActive: true,
          },
        ],
      },
      {
        id: 'user_mina',
        displayName: 'مینا کریمی',
        username: 'mina_k',
        email: 'mina.karimi@example.com',
        photoURL: '/avatars/avatar-08.png',
        city: 'تهران',
        bio: 'مترجم ادبیات آمریکای لاتین و مدیر باشگاه کتاب‌خوانی رئالیسم جادویی',
        registeredAt: '2026-09-10T12:00:00.000Z',
        lastActiveAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'publisher',
        adminRole: null,
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 7,
        attendedRoomsCount: 31,
        speakingMinutes: 410,
        violationsCount: 0,
        isSeed: true,
        violationHistory: [],
      },
      {
        id: 'user_negar',
        displayName: 'نگار صبوری',
        username: 'negar_s',
        email: 'negar.sabouri@example.com',
        photoURL: '/avatars/avatar-14.png',
        city: 'مشهد',
        bio: 'راوی پادکست‌های ادبی و علاقه‌مند به شعر کلاسیک فارسی',
        registeredAt: '2026-09-14T18:10:00.000Z',
        lastActiveAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'voice_actor',
        adminRole: null,
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 3,
        attendedRoomsCount: 18,
        speakingMinutes: 230,
        violationsCount: 0,
        isSeed: true,
        violationHistory: [],
      },
      {
        id: 'user_farhad',
        displayName: 'فرهاد اصلانی',
        username: 'farhad_a',
        email: 'farhad.aslani@example.com',
        photoURL: '/avatars/avatar-15.png',
        city: 'رشت',
        bio: 'خواننده رمان‌های مدرن و داستان کوتاه',
        registeredAt: '2026-09-22T09:15:00.000Z',
        lastActiveAt: new Date(Date.now() - 28 * 60 * 60 * 1000).toISOString(),
        accountStatus: 'suspended',
        statusReason: 'ارسال مکرر پیام‌های تبلیغاتی (اسپم) در بخش گفت‌وگوی متنی اتاق‌ها',
        suspendedUntil: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        accountType: 'regular',
        adminRole: null,
        capabilities: { canCreateRooms: false, canMonetize: false, canSpeakInRooms: false },
        hostedRoomsCount: 1,
        attendedRoomsCount: 11,
        speakingMinutes: 45,
        violationsCount: 2,
        isSeed: true,
        violationHistory: [
          {
            id: 'viol_seed_2',
            userId: 'user_farhad',
            type: 'suspension',
            category: 'spam',
            reason: 'ارسال لینک‌های تبلیغاتی غیرمرتبط در اتاق شب‌های روشن (تعلیق ۷ روزه)',
            issuedByAdminId: 'user_maryam_tehrani',
            issuedByAdminName: 'مریم تهرانی',
            createdAt: '2026-10-21T21:15:00.000Z',
            expiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
            isActive: true,
          },
        ],
      },
      {
        id: 'user_parisa',
        displayName: 'پریسا کمالی',
        username: 'parisa_k',
        email: 'parisa.kamali@example.com',
        photoURL: '/avatars/avatar-16.png',
        city: 'کرج',
        bio: 'پژوهشگر تاریخ هنر و زیبایی‌شناسی',
        registeredAt: '2026-10-01T15:00:00.000Z',
        lastActiveAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'facilitator',
        adminRole: null,
        capabilities: { canCreateRooms: true, canMonetize: true, canSpeakInRooms: true },
        hostedRoomsCount: 2,
        attendedRoomsCount: 14,
        speakingMinutes: 160,
        violationsCount: 0,
        isSeed: true,
        violationHistory: [],
      },
      {
        id: 'user_arash',
        displayName: 'آرش سپهری',
        username: 'arash_s',
        email: 'arash.sepehri@example.com',
        photoURL: '/avatars/avatar-09.png',
        city: 'اهواز',
        bio: 'علاقه‌مند به ادبیات داستانی معاصر ایران',
        registeredAt: '2026-10-05T20:00:00.000Z',
        lastActiveAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
        accountStatus: 'active',
        accountType: 'regular',
        adminRole: null,
        capabilities: { canCreateRooms: false, canMonetize: false, canSpeakInRooms: true },
        hostedRoomsCount: 1,
        attendedRoomsCount: 9,
        speakingMinutes: 70,
        violationsCount: 1,
        isSeed: true,
        violationHistory: [
          {
            id: 'viol_seed_3',
            userId: 'user_arash',
            type: 'restriction',
            category: 'copyright',
            reason: 'محدودیت ایجاد اتاق به دلیل روخوانی کامل کتاب بدون تحلیل و نقض حقوق ناشر',
            issuedByAdminId: 'user_ali_rezaei',
            issuedByAdminName: 'علی رضایی',
            createdAt: '2026-10-19T14:00:00.000Z',
            isActive: true,
          },
        ],
      },
    ];

    for (const u of seeded) {
      this.users.set(u.id, u);
    }
  }

  private static seedRoomMetadata(): void {
    this.roomMetadata.set('room-1-white-nights', {
      visibility: 'public',
      isFeatured: true,
      reportsCount: 1,
      moderationHistory: [
        {
          id: 'rmod_seed_1',
          action: 'بررسی سلامت محتوا و تایید نمایش در ویترین اصلی',
          reason: 'رعایت کامل استانداردهای گفت‌وگوی ادبی',
          adminName: 'مریم تهرانی',
          timestamp: '2026-10-22T20:45:00.000Z',
        },
      ],
    });

    this.roomMetadata.set('room-2-the-stranger', {
      visibility: 'public',
      isFeatured: true,
      reportsCount: 0,
      moderationHistory: [],
    });

    this.roomMetadata.set('room-3-crime-and-punishment', {
      visibility: 'public',
      isFeatured: false,
      reportsCount: 0,
      moderationHistory: [],
    });
  }

  private static seedNotificationTemplates(): void {
    const templates: SystemNotificationTemplate[] = [
      {
        id: 'tpl_room_closed_guideline',
        code: 'ROOM_CLOSED_GUIDELINE',
        label: 'بسته شدن اتاق به دلیل نقض قوانین لایبروم',
        actionType: 'close_room',
        violationCategory: 'guideline_violation',
        titleTemplate: 'بستن اتاق گفت‌وگو به دلیل نقض مقررات سامانه',
        bodyTemplate:
          'کاربر گرامی {{userName}}، اتاق گفت‌وگوی «{{roomTitle}}» به دلیل «{{reason}}» و مغایرت با دستورالعمل‌های جامعه لایبروم توسط مدیریت بسته شد.',
      },
      {
        id: 'tpl_user_warning_behavior',
        code: 'USER_WARNING_BEHAVIOR',
        label: 'اخطار رسمی درباره رفتار نامناسب در روم‌ها',
        actionType: 'warn_user',
        violationCategory: 'harassment',
        titleTemplate: 'اخطار رسمی رعایت اخلاق گفت‌وگو در لایبروم',
        bodyTemplate:
          '{{userName}} عزیز، گزارش‌هایی مبنی بر «{{reason}}» در فعالیت‌های اخیر شما ثبت و تأیید شده است. لطفاً در روم‌های ادبی احترام متقابل و چارچوب‌های لایبروم را رعایت فرمایید.',
      },
      {
        id: 'tpl_account_suspended_temp',
        code: 'ACCOUNT_SUSPENDED_TEMP',
        label: 'تعلیق موقت حساب کاربری',
        actionType: 'suspend_user',
        violationCategory: 'disruption',
        titleTemplate: 'تعلیق موقت حساب کاربری در لایبروم',
        bodyTemplate:
          'حساب کاربری شما به دلیل «{{reason}}» به صورت موقت تعلیق شد. در طول دوره تعلیق امکان میزبانی اتاق و سخنرانی غیرفعال خواهد بود.',
      },
      {
        id: 'tpl_account_banned_perm',
        code: 'ACCOUNT_BANNED_PERM',
        label: 'مسدودسازی دائم حساب کاربری',
        actionType: 'ban_user',
        violationCategory: 'hate_speech',
        titleTemplate: 'مسدودسازی دائم حساب کاربری',
        bodyTemplate:
          'حساب کاربری شما به دلیل تخلف جدی «{{reason}}» و نقض مکرر قوانین ایمنی لایبروم به صورت دائم مسدود گردید.',
      },
      {
        id: 'tpl_restrict_room_creation',
        code: 'RESTRICT_ROOM_CREATION',
        label: 'محدودیت قابلیت میزبانی و ایجاد اتاق',
        actionType: 'restrict_room_creation',
        violationCategory: 'guideline_violation',
        titleTemplate: 'محدودیت دسترسی ایجاد اتاق گفت‌وگو',
        bodyTemplate:
          '{{userName}} گرامی، قابلیت ایجاد و میزبانی اتاق گفت‌وگو برای حساب شما به دلیل «{{reason}}» محدود شده است. شما همچنان می‌توانید به عنوان شنونده در روم‌ها حضور یابید.',
      },
      {
        id: 'tpl_monetization_restricted',
        code: 'MONETIZATION_RESTRICTED',
        label: 'تعلیق امتیاز مشارکت در سیستم درآمدزایی',
        actionType: 'restrict_monetization',
        violationCategory: 'copyright',
        titleTemplate: 'تعلیق دسترسی به سیستم درآمدزایی محتوای صوتی',
        bodyTemplate:
          'دسترسی حساب شما به بخش درآمدزایی لایبروم به دلیل «{{reason}}» (از جمله عدم رعایت شرط محتوای تفسیری اصیل یا روخوانی صرف کتاب) به حالت تعلیق درآمد.',
      },
      {
        id: 'tpl_account_restored',
        code: 'ACCOUNT_RESTORED',
        label: 'رفع محدودیت و فعال‌سازی مجدد حساب',
        actionType: 'restore_user',
        violationCategory: 'other',
        titleTemplate: 'رفع محدودیت و بازگردانی دسترسی‌های حساب کاربری',
        bodyTemplate:
          '{{userName}} عزیز، پس از بررسی مجدد توسط مدیریت لایبروم، محدودیت‌های حساب شما برطرف گردید ({{reason}}). از همراهی سازنده شما سپاسگزاریم.',
      },
    ];

    for (const tpl of templates) {
      this.notificationTemplates.set(tpl.id, tpl);
    }
  }

  private static seedModerationReports(): void {
    const seededReports: AdminModerationReport[] = [
      {
        id: 'rep_seed_101',
        reporterId: 'user_mina',
        reporterName: 'مینا کریمی',
        targetType: 'user',
        targetId: 'user_reza_moradi',
        targetName: 'رضا مرادی',
        roomId: 'room-1-white-nights',
        roomTitle: 'شب‌های روشن',
        category: 'disruption',
        severity: 'medium',
        description:
          'ایشان در حین بحث پیرامون شخصیت‌پردازی داستایفسکی، چندین بار صحبت سخنرانان دیگر را قطع کرده و بحث را به مجادله شخصی کشاندند.',
        status: 'pending',
        createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      },
      {
        id: 'rep_seed_102',
        reporterId: 'user_negar',
        reporterName: 'نگار صبوری',
        targetType: 'content',
        targetId: 'user_arash',
        targetName: 'آرش سپهری (فایل صوتی روخوانی بدون مجوز)',
        category: 'copyright',
        severity: 'high',
        description:
          'کاربر به جای تحلیل و نقد ادبی، متن کامل فصل اول کتاب را بدون کسب مجوز از ناشر و مترجم روخوانی و منتشر کرده است.',
        status: 'pending',
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'rep_seed_103',
        reporterId: 'user_ali_rezaei',
        reporterName: 'علی رضایی',
        targetType: 'room',
        targetId: 'room-1-white-nights',
        targetName: 'اتاق شب‌های روشن (گزارش پیام اسپم در چت)',
        roomId: 'room-1-white-nights',
        roomTitle: 'شب‌های روشن',
        category: 'spam',
        severity: 'low',
        description: 'ارسال پیام‌های تبلیغاتی کانال‌های متفرقه در بخش چت متنی اتاق توسط یکی از شنوندگان.',
        status: 'approved',
        reviewedByAdminId: 'user_maryam_tehrani',
        reviewedByAdminName: 'مریم تهرانی',
        decisionReason: 'پیام اسپم تأیید و حساب ارسال‌کننده (فرهاد اصلانی) به مدت ۷ روز تعلیق شد.',
        actionTaken: 'تعلیق موقت حساب کاربری (۷ روز)',
        createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
        resolvedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      },
    ];

    for (const r of seededReports) {
      this.reports.set(r.id, r);
    }
  }

  private static seedMonetizationApplications(): void {
    const apps: MonetizationApplicationRecord[] = [
      {
        id: 'mapp_1',
        userId: 'user_mina',
        userDisplayName: 'مینا کریمی',
        username: 'mina_k',
        photoURL: '/avatars/avatar-08.png',
        accountType: 'publisher',
        specialty: 'ترجمه و نقد ادبیات آمریکای لاتین (نشر نیلوفر)',
        portfolioSummary:
          'مترجم ۴ عنوان کتاب داستانی و برگزارکننده ۷ روم تخصصی پیرامون آثار گابریل گارسیا مارکز و خورخه لوئیس بورخس در لایبروم.',
        shabaNumber: 'IR640190000000102938475601',
        status: 'pending',
        appliedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'mapp_2',
        userId: 'user_negar',
        userDisplayName: 'نگار صبوری',
        username: 'negar_s',
        photoURL: '/avatars/avatar-14.png',
        accountType: 'voice_actor',
        specialty: 'گویندگی تحلیلی و شرح متون کلاسیک فارسی',
        portfolioSummary:
          'تولیدکننده پادکست‌های شرح غزلیات حافظ و سعدی با رویکرد زیبایی‌شناختی و بلاغی.',
        shabaNumber: 'IR310560081180002299114400',
        status: 'pending',
        appliedAt: new Date(Date.now() - 14 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'mapp_3',
        userId: 'user_sara_ahmadi',
        userDisplayName: 'سارا احمدی',
        username: 'sara_reads',
        photoURL: '/avatars/avatar-06.png',
        accountType: 'host',
        specialty: 'نقد روان‌شناختی ادبیات روسیه',
        portfolioSummary: 'میزبان ۱۸ روم زنده و تولیدکننده گفتارهای تحلیلی داستایفسکی و هدایت.',
        shabaNumber: 'IR820540102680020817909002',
        status: 'approved',
        appliedAt: '2026-09-01T08:00:00.000Z',
        reviewedBy: 'بابک نوری',
        reviewedAt: '2026-09-01T10:00:00.000Z',
        reviewNotes: 'تأیید صلاحیت کامل به عنوان منتقد ادبی و میزبان ممتاز.',
      },
    ];

    for (const app of apps) {
      this.monetizationApplications.set(app.id, app);
    }
  }

  private static seedCatalogContent(): void {
    const books: AdminCatalogBookItem[] = [
      {
        id: 'book-1',
        title: 'شب‌های روشن',
        author: 'فئودور داستایفسکی',
        authors: ['فئودور داستایفسکی'],
        translator: 'سروش حبیبی',
        publisher: 'نشر ماهی',
        coverUrl: '/covers/white-nights.jpg',
        coverImageUrl: '/covers/white-nights.jpg',
        categoryName: 'روان‌شناسی و رمان کلاسیک',
        topicIds: ['topic-novel', 'topic-psychology'],
        isFeatured: true,
        isVisible: true,
        approvalStatus: 'approved',
        activeRoomsCount: 2,
        reportsCount: 0,
      },
      {
        id: 'book-2',
        title: 'بیگانه',
        author: 'آلبر کامو',
        authors: ['آلبر کامو'],
        translator: 'جلال آل‌احمد',
        publisher: 'نشر جامی',
        coverUrl: '/covers/the-stranger.jpg',
        coverImageUrl: '/covers/the-stranger.jpg',
        categoryName: 'فلسفه و اگزیستانسیالیسم',
        topicIds: ['topic-philosophy', 'topic-novel'],
        isFeatured: true,
        isVisible: true,
        approvalStatus: 'approved',
        activeRoomsCount: 1,
        reportsCount: 0,
      },
      {
        id: 'book-3',
        title: 'بوف کور',
        author: 'صادق هدایت',
        authors: ['صادق هدایت'],
        publisher: 'نشر امیرکبیر',
        coverUrl: '/covers/the-blind-owl.jpg',
        coverImageUrl: '/covers/the-blind-owl.jpg',
        categoryName: 'ادبیات مدرن ایران',
        topicIds: ['topic-novel', 'topic-psychology'],
        isFeatured: true,
        isVisible: true,
        approvalStatus: 'approved',
        activeRoomsCount: 1,
        reportsCount: 0,
      },
      {
        id: 'book-4',
        title: 'جنایت و مکافات',
        author: 'فئودور داستایفسکی',
        authors: ['فئودور داستایفسکی'],
        translator: 'مهری آهی',
        publisher: 'نشر خوارزمی',
        coverUrl: '/covers/crime-and-punishment.jpg',
        coverImageUrl: '/covers/crime-and-punishment.jpg',
        categoryName: 'روان‌شناسی و فلسفه اخلاق',
        topicIds: ['topic-novel', 'topic-psychology', 'topic-philosophy'],
        isFeatured: false,
        isVisible: true,
        approvalStatus: 'approved',
        activeRoomsCount: 1,
        reportsCount: 0,
      },
      {
        id: 'book-5',
        title: 'صد سال تنهایی',
        author: 'گابریل گارسیا مارکز',
        authors: ['گابریل گارسیا مارکز'],
        translator: 'بهمن فرزانه',
        publisher: 'نشر امیرکبیر',
        coverUrl: '/covers/hundred-years-of-solitude.jpg',
        coverImageUrl: '/covers/hundred-years-of-solitude.jpg',
        categoryName: 'رمان جهان',
        topicIds: ['topic-novel'],
        isFeatured: true,
        isVisible: true,
        approvalStatus: 'approved',
        activeRoomsCount: 1,
        reportsCount: 0,
      },
      {
        id: 'book-6',
        title: 'انسان در جست‌وجوی معنا',
        author: 'ویکتور فرانکل',
        authors: ['ویکتور فرانکل'],
        translator: 'نهضت صالحیان',
        publisher: 'نشر درسا',
        coverUrl: '/covers/mans-search-for-meaning.jpg',
        coverImageUrl: '/covers/mans-search-for-meaning.jpg',
        categoryName: 'روان‌شناسی',
        topicIds: ['topic-psychology', 'topic-philosophy'],
        isFeatured: false,
        isVisible: true,
        approvalStatus: 'approved',
        activeRoomsCount: 0,
        reportsCount: 0,
      },
    ];

    for (const b of books) {
      this.books.set(b.id, b);
    }

    const topics: AdminCatalogTopicItem[] = [
      {
        id: 'topic-philosophy',
        name: 'فلسفه',
        slug: 'philosophy',
        description: 'گفت‌وگوهای تحلیلی پیرامون متون فلسفه کلاسیک، قاره‌ای و فلسفه اخلاق',
        followersCount: 1420,
        activeRoomsCount: 3,
        booksCount: 18,
        isFeatured: true,
        isVisible: true,
      },
      {
        id: 'topic-psychology',
        name: 'روان‌شناسی',
        slug: 'psychology',
        description: 'واکاوی روان‌شناختی شخصیت‌های ادبی، خودشناسی و روان‌درمانی اگزیستانسیال',
        followersCount: 1890,
        activeRoomsCount: 4,
        booksCount: 24,
        isFeatured: true,
        isVisible: true,
      },
      {
        id: 'topic-novel',
        name: 'رمان و داستان',
        slug: 'novel',
        description: 'نقد و بررسی شاهکارهای داستانی ایران و جهان',
        followersCount: 2340,
        activeRoomsCount: 5,
        booksCount: 42,
        isFeatured: true,
        isVisible: true,
      },
      {
        id: 'topic-history',
        name: 'تاریخ',
        slug: 'history',
        description: 'مرور تاریخ معاصر ایران، تاریخ مشروطه و تمدن‌های کهن',
        followersCount: 980,
        activeRoomsCount: 2,
        booksCount: 15,
        isFeatured: false,
        isVisible: true,
      },
      {
        id: 'topic-poetry',
        name: 'شعر و ادب پارسی',
        slug: 'poetry',
        description: 'خوانش و شرح متون کهن (حافظ، سعدی، مولانا و فردوسی) و شعر نو',
        followersCount: 1650,
        activeRoomsCount: 3,
        booksCount: 21,
        isFeatured: true,
        isVisible: true,
      },
    ];

    for (const t of topics) {
      this.topics.set(t.id, t);
    }
  }

  private static seedPlatformSettings(): void {
    this.platformSettings.activeAnnouncements = [
      {
        id: 'ann_seed_1',
        title: 'آغاز فصل جدید هم‌نشینی‌های ادبی پاییز لایبروم',
        message:
          'میزبانان، ناشران و منتقدان ادبی می‌توانند گفتارهای تحلیلی خود را در بخش درآمدزایی ثبت کرده و روم‌های زنده هفته کتاب را زمان‌بندی کنند.',
        severity: 'info',
        isActive: true,
        targetRoute: '/monetization',
        createdBy: 'سارا احمدی (مدیر ارشد)',
        createdAt: '2026-10-20T10:00:00.000Z',
      },
    ];
    for (const ann of this.platformSettings.activeAnnouncements) {
      if (ann.isActive) {
        NotificationManager.registerPlatformAnnouncement(ann);
      }
    }
  }

  private static seedAuditLogs(): void {
    this.auditLogs = [
      {
        id: 'audit_seed_1',
        adminId: 'user_maryam_tehrani',
        adminName: 'مریم تهرانی',
        adminRole: 'content_moderator',
        category: 'user_moderation',
        actionType: 'suspend',
        actionLabel: 'تعلیق موقت حساب کاربری (۷ روز)',
        targetType: 'user',
        targetId: 'user_farhad',
        targetName: 'فرهاد اصلانی',
        reason: 'ارسال پیام‌های تبلیغاتی (اسپم) در بخش گفت‌وگوی متنی اتاق شب‌های روشن',
        timestamp: '2026-10-21T21:15:00.000Z',
      },
      {
        id: 'audit_seed_2',
        adminId: 'user_ali_rezaei',
        adminName: 'علی رضایی',
        adminRole: 'admin',
        category: 'user_moderation',
        actionType: 'restrict_room_creation',
        actionLabel: 'محدودسازی قابلیت ایجاد اتاق گفت‌وگو',
        targetType: 'user',
        targetId: 'user_arash',
        targetName: 'آرش سپهری',
        reason: 'روخوانی کامل کتاب بدون تحلیل و نقض حقوق ناشر',
        timestamp: '2026-10-19T14:00:00.000Z',
      },
      {
        id: 'audit_seed_3',
        adminId: 'user_babak',
        adminName: 'بابک نوری',
        adminRole: 'financial_operator',
        category: 'monetization',
        actionType: 'payout_completed',
        actionLabel: 'تأیید و پرداخت تسویه ماهانه دوره 2026-09',
        targetType: 'settlement',
        targetId: '2026-09_user_sara_ahmadi',
        targetName: 'سارا احمدی (۴۰,۰۰۰ تومان)',
        reason: 'واریز پایا به شماره شبای ثبت‌شده با شناسه مرجع PAY-KG-140506-99812',
        timestamp: '2026-10-02T10:30:00.000Z',
      },
      {
        id: 'audit_seed_4',
        adminId: 'user_sara_ahmadi',
        adminName: 'سارا احمدی',
        adminRole: 'super_admin',
        category: 'platform_settings',
        actionType: 'update_rate_config',
        actionLabel: 'تصویب نرخ پایه درآمدزایی محتوای صوتی (۵۰,۰۰۰ تومان/ساعت)',
        targetType: 'rate',
        targetId: 'rate_cfg_initial_2026',
        targetName: 'نرخ پایه مصوب ۱۴۰۵',
        reason: 'تنظیم نرخ پایه انتشار و شنیدن معتبر با حداقل زمان ۳ دقیقه',
        timestamp: '2026-09-01T09:00:00.000Z',
      },
    ];
  }
}
