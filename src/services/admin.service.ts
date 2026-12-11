/**
 * KetabGap - Admin Control Center Frontend Service
 * Communicates with authoritative /api/admin/* backend endpoints,
 * enforces Cryptographic Username/Password Session Tokens,
 * and enforces 4-tier RBAC (Super Admin, Administrator, Content Moderator, Financial Operator).
 */

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, isFirestoreReachable, withFirestoreTimeout } from './firebase/client';
import { handleFirestoreError, OperationType } from './firebase/errorHandler';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { resolvePredefinedAvatar } from '../core/config/avatars';
import { MOCK_ROOMS, MOCK_TOPICS } from './mock/mockFeedData';
import { BookService } from './book.service';
import { RoomService } from './room.service';
import {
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
  AdminNotificationObservabilityResponse,
  AdminRole,
  AdminRoomRecord,
  AdminUserRecord,
  MonetizationApplicationRecord,
  PlatformAnnouncement,
  PlatformSettingsConfig,
  ReportResolutionStatus,
  RoomVisibilityStatus,
  SeedDataStatusResponse,
  SystemNotificationTemplate,
  UserAccountType,
  ViolationCategory,
} from '../types/admin';
import {
  AudioContentSubmission,
  CreatorProfile,
  MonetizationRateConfig,
  MonthlySettlementRecord,
  SettlementRequest,
  SettlementRequestStatus,
  UserWallet,
  WalletTransaction,
} from '../types/monetization';

const ADMIN_TEST_IDENTITY_KEY = 'ketabgap_admin_active_account_id';
const ADMIN_SESSION_TOKEN_KEY = 'ketabgap_admin_session_token';

export function getAdminSessionToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sessionStorage.getItem(ADMIN_SESSION_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminSessionToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      sessionStorage.setItem(ADMIN_SESSION_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_TOKEN_KEY);
    }
  } catch {}
}

export function clearAdminSessionToken(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(ADMIN_SESSION_TOKEN_KEY);
  } catch {}
}

export function getActiveAdminIdentity(explicitUserId?: string, explicitEmail?: string): {
  userId: string;
  email: string;
} {
  let userId = explicitUserId || '';
  let email = explicitEmail || '';

  if (typeof window !== 'undefined' && !userId) {
    try {
      const savedTestAdmin = sessionStorage.getItem(ADMIN_TEST_IDENTITY_KEY);
      if (savedTestAdmin) {
        userId = savedTestAdmin;
      }
    } catch {}
  }

  if (!userId && auth?.currentUser?.uid) {
    userId = auth.currentUser.uid;
  }
  if (!email && auth?.currentUser?.email) {
    email = auth.currentUser.email;
  }

  if (typeof window !== 'undefined') {
    try {
      const localAuth = localStorage.getItem('ketabgap_auth_session');
      if (localAuth) {
        const parsed = JSON.parse(localAuth);
        if (!userId && parsed?.user?.id) userId = parsed.user.id;
        if (!email && parsed?.email) email = parsed.email;
      }
      const sessionUser = sessionStorage.getItem('ketabgap_user');
      if (!userId && sessionUser) {
        const parsed = JSON.parse(sessionUser);
        if (parsed?.id) userId = parsed.id;
      }
    } catch {}
  }

  return {
    userId: userId || 'user_sara_ahmadi',
    email: email || '',
  };
}

export function setActiveAdminTestAccount(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(ADMIN_TEST_IDENTITY_KEY, userId);
  } catch {}
}

function buildAdminHeaders(explicitUserId?: string, explicitEmail?: string): Record<string, string> {
  const { userId, email } = getActiveAdminIdentity(explicitUserId, explicitEmail);
  const token = getAdminSessionToken();
  return {
    'Content-Type': 'application/json',
    'x-user-id': userId,
    'x-user-email': email,
    ...(token ? { 'x-admin-token': token } : {}),
  };
}

export class AdminService {
  /**
   * 0.A Authenticate with Username & Password to obtain Cryptographic Admin Session Token
   */
  public static async login(username: string, password: string): Promise<AdminLoginResult> {
    const res = await fetch(resolveApiUrl('/api/admin/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data: AdminLoginResult = await res.json();
    if (res.ok && data.success && data.token) {
      setAdminSessionToken(data.token);
      if (data.auth?.userId) {
        setActiveAdminTestAccount(data.auth.userId);
      }
    }
    return data;
  }

  /**
   * 0.A2 Authenticate with Verified Firebase Account (Super Admin / Admin SSO)
   */
  public static async loginWithFirebase(): Promise<AdminLoginResult> {
    if (!auth?.currentUser) {
      return {
        success: false,
        error: 'ابتدا با حساب گوگل یا ایمیل مدیر ارشد وارد لایبروم شوید.',
      };
    }

    const idToken = await auth.currentUser.getIdToken(true);
    const res = await fetch(resolveApiUrl('/api/admin/login-firebase'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const data: AdminLoginResult = await res.json();
    if (res.ok && data.success && data.token) {
      setAdminSessionToken(data.token);
      if (data.auth?.userId) {
        setActiveAdminTestAccount(data.auth.userId);
      }
    }
    return data;
  }

  /**
   * 0.B Logout & Revoke Admin Session Token
   */
  public static async logout(): Promise<void> {
    const headers = buildAdminHeaders();
    try {
      await fetch(resolveApiUrl('/api/admin/logout'), {
        method: 'POST',
        headers,
      });
    } catch {}
    clearAdminSessionToken();
  }

  /**
   * 0.C Fetch Admin Security Overview (Credentials Metadata & Active Sessions)
   */
  public static async getSecurityOverview(
    userId?: string,
    email?: string
  ): Promise<{
    credentials: AdminCredentialMetadata[];
    activeSessions: AdminActiveSession[];
  }> {
    const headers = buildAdminHeaders(userId, email);
    const res = await fetch(resolveApiUrl('/api/admin/security'), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت وضعیت امنیتی مدیران.');
    }
    return data;
  }

  /**
   * 0.D Update Admin Username & Password or Unlock Locked Account
   */
  public static async updateCredentials(
    payload: {
      targetUserId: string;
      newUsername: string;
      newPassword?: string;
      unlockAccount?: boolean;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminCredentialMetadata> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/credentials'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در به‌روزرسانی اطلاعات امنیتی ورود مدیر.');
    }
    return data.credential;
  }

  /**
   * 0.E Revoke an Active Admin Session
   */
  public static async revokeSession(
    tokenId: string,
    actorUserId?: string,
    actorEmail?: string
  ): Promise<void> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl(`/api/admin/sessions/${encodeURIComponent(tokenId)}/revoke`), {
      method: 'POST',
      headers,
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در خاتمه نشست امنیتی.');
    }
  }

  /**
   * 1. Check caller's Authenticated Admin Session & 4-tier RBAC permissions
   */
  public static async verifyAccess(
    userId?: string,
    email?: string
  ): Promise<AdminAuthCheckResponse> {
    const token = getAdminSessionToken();
    if (!token) {
      return {
        userId: 'guest',
        displayName: 'مهمان',
        adminRole: null,
        isAuthorized: false,
        isAuthenticatedSession: false,
        permissions: {
          canViewDashboard: false,
          canManageUsers: false,
          canManageLiveRooms: false,
          canModerateReports: false,
          canSendSystemNotifications: false,
          canManageMonetization: false,
          canManageContentAndSettings: false,
          canManageAdminRoles: false,
          canViewAuditLogs: false,
        },
      };
    }

    const headers = buildAdminHeaders(userId, email);
    const res = await fetch(resolveApiUrl('/api/admin/auth'), { headers });
    const data = await res.json();
    if (!res.ok || !data.isAuthorized || !data.isAuthenticatedSession) {
      clearAdminSessionToken();
      return {
        userId: 'guest',
        displayName: 'مهمان',
        adminRole: null,
        isAuthorized: false,
        isAuthenticatedSession: false,
        permissions: {
          canViewDashboard: false,
          canManageUsers: false,
          canManageLiveRooms: false,
          canModerateReports: false,
          canSendSystemNotifications: false,
          canManageMonetization: false,
          canManageContentAndSettings: false,
          canManageAdminRoles: false,
          canViewAuditLogs: false,
        },
      };
    }
    return data;
  }

  /**
   * 2. Fetch Admin Dashboard real-time KPIs, trends, popular books/topics/rooms & events
   */
  public static async getDashboardOverview(
    range: AdminDashboardDateRange = '7d',
    userId?: string,
    email?: string
  ): Promise<AdminDashboardOverview> {
    const headers = buildAdminHeaders(userId, email);
    const res = await fetch(resolveApiUrl(`/api/admin/dashboard?range=${encodeURIComponent(range)}`), {
      headers,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت اطلاعات داشبورد مدیریت.');
    }
    return data.overview;
  }

  /**
   * 3. User Management: Fetch searchable user directory
   */
  public static async getUsers(
    filters?: {
      search?: string;
      accountStatus?: string;
      accountType?: string;
      adminRole?: string;
    },
    userId?: string,
    email?: string
  ): Promise<AdminUserRecord[]> {
    const headers = buildAdminHeaders(userId, email);
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.accountStatus) params.set('accountStatus', filters.accountStatus);
    if (filters?.accountType) params.set('accountType', filters.accountType);
    if (filters?.adminRole) params.set('adminRole', filters.adminRole);

    const res = await fetch(resolveApiUrl(`/api/admin/users?${params.toString()}`), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت فهرست کاربران.');
    }
    const serverUsers: AdminUserRecord[] = data.users || [];

    // Merge real users from Firestore /users collection only when verified Firebase Admin auth is active
    const isVerifiedFirebaseAdmin = Boolean(
      auth?.currentUser?.email &&
        auth.currentUser.emailVerified &&
        auth.currentUser.email.toLowerCase() === appConfig.superAdminEmail.toLowerCase()
    );
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && isVerifiedFirebaseAdmin) {
      try {
        const snap = await withFirestoreTimeout(getDocs(collection(db, 'users')), 2500);
        const byId = new Map<string, AdminUserRecord>();
        serverUsers.forEach((u) => byId.set(u.id, u));

        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const uid = docSnap.id;
          const existing = byId.get(uid);
          const isSuperEmail =
            (typeof d.email === 'string' &&
              d.email.toLowerCase() === appConfig.superAdminEmail.toLowerCase()) ||
            (typeof existing?.email === 'string' &&
              existing.email.toLowerCase() === appConfig.superAdminEmail.toLowerCase()) ||
            (uid === auth?.currentUser?.uid &&
              auth.currentUser.email?.toLowerCase() === appConfig.superAdminEmail.toLowerCase());

          const merged: AdminUserRecord = {
            id: uid,
            displayName: d.displayName || existing?.displayName || 'کاربر لایبروم',
            username: d.username || existing?.username || uid.slice(0, 10),
            email: d.email || existing?.email || '',
            photoURL: resolvePredefinedAvatar(d.photoURL || existing?.photoURL, uid),
            city: d.city || existing?.city,
            bio: d.bio || existing?.bio,
            registeredAt:
              d.createdAt?.toDate?.()?.toISOString?.() ||
              d.registeredAt ||
              existing?.registeredAt ||
              new Date().toISOString(),
            lastActiveAt:
              d.updatedAt?.toDate?.()?.toISOString?.() ||
              existing?.lastActiveAt ||
              new Date().toISOString(),
            accountStatus: d.accountStatus || existing?.accountStatus || 'active',
            statusReason: d.statusReason || existing?.statusReason,
            suspendedUntil: d.suspendedUntil || existing?.suspendedUntil,
            accountType: d.accountType || existing?.accountType || 'regular',
            adminRole: isSuperEmail
              ? 'super_admin'
              : d.adminRole !== undefined
                ? d.adminRole
                : existing?.adminRole || null,
            capabilities: d.capabilities ||
              existing?.capabilities || {
                canCreateRooms: true,
                canMonetize: true,
                canSpeakInRooms: true,
              },
            hostedRoomsCount: d.hostedRoomsCount ?? existing?.hostedRoomsCount ?? 0,
            attendedRoomsCount: d.attendedRoomsCount ?? existing?.attendedRoomsCount ?? 0,
            speakingMinutes: d.speakingMinutes ?? existing?.speakingMinutes ?? 0,
            violationsCount: d.violationsCount ?? existing?.violationsCount ?? 0,
            violationHistory: d.violationHistory || existing?.violationHistory || [],
            isSeed: Boolean(d.isSeed ?? existing?.isSeed),
          };
          byId.set(uid, merged);
        });

        let combined = Array.from(byId.values());
        if (filters?.search && filters.search.trim()) {
          const q = filters.search.trim().toLowerCase();
          combined = combined.filter(
            (u) =>
              u.displayName.toLowerCase().includes(q) ||
              u.username.toLowerCase().includes(q) ||
              u.email.toLowerCase().includes(q)
          );
        }
        if (filters?.accountStatus && filters.accountStatus !== 'all') {
          combined = combined.filter((u) => u.accountStatus === filters.accountStatus);
        }
        if (filters?.accountType && filters.accountType !== 'all') {
          combined = combined.filter((u) => u.accountType === filters.accountType);
        }
        if (filters?.adminRole && filters.adminRole !== 'all') {
          if (filters.adminRole === 'any_admin') {
            combined = combined.filter((u) => u.adminRole !== null);
          } else {
            combined = combined.filter((u) => u.adminRole === filters.adminRole);
          }
        }
        return combined;
      } catch {
        // Fallback to server users if Firestore read fails
      }
    }

    return serverUsers.map((u) => ({
      ...u,
      photoURL: resolvePredefinedAvatar(u.photoURL, u.id),
    }));
  }

  /**
   * 4. User Management: Apply warning, suspension, ban, capability restriction, or restoration
   */
  public static async applyUserAction(
    payload: {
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
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminUserRecord> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/users/${encodeURIComponent(payload.targetUserId)}/action`),
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در اعمال اقدام مدیریتی بر روی کاربر.');
    }

    // Persist moderation state to Firestore /users/{targetUserId}
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.user) {
      const topLevelStatus =
        data.user.accountStatus === 'suspended' || data.user.accountStatus === 'banned'
          ? 'suspended'
          : 'active';
      setDoc(
        doc(db, 'users', payload.targetUserId),
        {
          status: topLevelStatus,
          accountStatus: data.user.accountStatus,
          statusReason: data.user.statusReason || null,
          suspendedUntil: data.user.suspendedUntil || null,
          accountType: data.user.accountType,
          capabilities: data.user.capabilities,
          violationsCount: data.user.violationsCount,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }

    return data.user;
  }

  /**
   * 5. Admin Role Management: Assign or revoke 4-tier admin roles on any user
   */
  public static async assignAdminRole(
    payload: {
      targetUserId: string;
      newAdminRole: AdminRole | null;
      adminUsername?: string;
      adminPassword?: string;
      reason?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminUserRecord> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/roles/assign'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در تغییر سطح دسترسی ادمین.');
    }

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.user) {
      setDoc(
        doc(db, 'users', payload.targetUserId),
        {
          adminRole: payload.newAdminRole || null,
          role: payload.newAdminRole === 'super_admin' || payload.newAdminRole === 'admin' ? 'admin' : 'user',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }

    return data.user;
  }

  /**
   * 6. Live Room Management: Fetch all rooms
   */
  public static async getRooms(
    filters?: {
      status?: string;
      visibility?: string;
      search?: string;
    },
    userId?: string,
    email?: string
  ): Promise<AdminRoomRecord[]> {
    const headers = buildAdminHeaders(userId, email);
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.visibility) params.set('visibility', filters.visibility);
    if (filters?.search) params.set('search', filters.search);

    const res = await fetch(resolveApiUrl(`/api/admin/rooms?${params.toString()}`), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت فهرست اتاق‌ها.');
    }
    return data.rooms || [];
  }

  /**
   * 7. Live Room Management: Terminate room immediately over WebSockets for all participants
   */
  public static async terminateRoom(
    payload: {
      roomId: string;
      reason: string;
      category?: ViolationCategory;
      restrictHostRoomCreation?: boolean;
      suspendHostDays?: number;
      hideFromDiscovery?: boolean;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminRoomRecord> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/rooms/${encodeURIComponent(payload.roomId)}/terminate`),
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در بستن اضطراری اتاق گفت‌وگو.');
    }

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.room) {
      setDoc(
        doc(db, 'rooms', payload.roomId),
        {
          status: 'ended',
          terminatedByAdmin: true,
          terminationReason: payload.reason,
          visibility: payload.hideFromDiscovery ? 'hidden' : data.room.visibility,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }

    return data.room;
  }

  /**
   * 8. Live Room Management: Change room public visibility or featured status
   */
  public static async updateRoomVisibility(
    payload: {
      roomId: string;
      visibility: RoomVisibilityStatus;
      isFeatured?: boolean;
      reason?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminRoomRecord> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/rooms/${encodeURIComponent(payload.roomId)}/visibility`),
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در تغییر وضعیت نمایش اتاق.');
    }

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.room) {
      setDoc(
        doc(db, 'rooms', payload.roomId),
        {
          visibility: payload.visibility,
          isFeatured: payload.isFeatured ?? data.room.isFeatured,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }

    return data.room;
  }

  /**
   * 8b. Live Room Management: Permanently delete room from database, info & timeline cards
   */
  public static async deleteRoom(
    payload: {
      roomId: string;
      reason?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<void> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/rooms/${encodeURIComponent(payload.roomId)}`),
      {
        method: 'DELETE',
        headers,
        body: JSON.stringify({ reason: payload.reason }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در حذف دائمی اتاق گفت‌وگو.');
    }

    RoomService.purgeDeletedRoomLocally(payload.roomId);

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser) {
      const roomPath = `rooms/${payload.roomId}`;
      try {
        const membersSnap = await withFirestoreTimeout(
          getDocs(collection(db, 'rooms', payload.roomId, 'members')),
          2500
        );
        for (const memberDoc of membersSnap.docs) {
          await deleteDoc(doc(db, 'rooms', payload.roomId, 'members', memberDoc.id));
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `${roomPath}/members`, auth.currentUser.uid, true);
        } catch {}
      }

      try {
        await deleteDoc(doc(db, 'rooms', payload.roomId));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, roomPath, auth.currentUser.uid, true);
        } catch {}
      }
    }
  }

  /**
   * 9. Moderation & Reports: Fetch user-submitted reports
   */
  public static async getReports(
    filters?: {
      status?: string;
      category?: string;
      targetType?: string;
    },
    userId?: string,
    email?: string
  ): Promise<AdminModerationReport[]> {
    const headers = buildAdminHeaders(userId, email);
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.category) params.set('category', filters.category);
    if (filters?.targetType) params.set('targetType', filters.targetType);

    const res = await fetch(resolveApiUrl(`/api/admin/reports?${params.toString()}`), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت گزارش‌های تخلف.');
    }
    return data.reports || [];
  }

  /**
   * 10. Moderation & Reports: Approve, reject, or escalate report + linked action
   */
  public static async adjudicateReport(
    payload: {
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
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminModerationReport> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/reports/${encodeURIComponent(payload.reportId)}/adjudicate`),
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در ثبت تصمیم نظارتی گزارش.');
    }

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.report) {
      const firestoreStatus =
        payload.status === 'approved'
          ? 'resolved'
          : payload.status === 'rejected'
            ? 'dismissed'
            : payload.status === 'escalated'
              ? 'reviewed'
              : 'pending';
      setDoc(
        doc(db, 'moderation_reports', payload.reportId),
        {
          status: firestoreStatus,
          adminStatus: payload.status,
          decisionReason: payload.decisionReason,
          resolvedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch(() => {});
    }

    return data.report;
  }

  /**
   * 11. System Notifications: Predefined templates & one-way dispatch
   */
  public static async getNotificationTemplates(
    userId?: string,
    email?: string
  ): Promise<SystemNotificationTemplate[]> {
    const headers = buildAdminHeaders(userId, email);
    const res = await fetch(resolveApiUrl('/api/admin/notifications/templates'), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت قالب‌های اعلان سیستمی.');
    }
    return data.templates || [];
  }

  public static async dispatchSystemNotification(
    payload: {
      recipientUserId: string | 'all_users' | 'all_hosts';
      templateId: string;
      reason: string;
      roomTitle?: string;
      targetRoute?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<{ deliveredCount: number }> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/notifications/dispatch'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در ارسال اعلان سیستمی.');
    }
    return { deliveredCount: data.deliveredCount || 1 };
  }

  public static async getNotificationObservability(
    filters?: {
      platform?: string;
      status?: string;
      limit?: number;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminNotificationObservabilityResponse> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const params = new URLSearchParams();
    if (filters?.platform && filters.platform !== 'all') {
      params.set('platform', filters.platform);
    }
    if (filters?.status && filters.status !== 'all') {
      params.set('status', filters.status);
    }
    if (filters?.limit) {
      params.set('limit', String(filters.limit));
    }
    const qs = params.toString();
    const res = await fetch(
      resolveApiUrl(`/api/admin/notifications/observability${qs ? `?${qs}` : ''}`),
      { headers }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت گزارش وضعیت تحویل اعلان‌ها.');
    }
    return {
      metrics: data.metrics,
      logs: data.logs || [],
      jobs: data.jobs || [],
    };
  }

  public static async triggerNotificationSchedulerTick(
    actorUserId?: string,
    actorEmail?: string
  ): Promise<
    AdminNotificationObservabilityResponse & {
      evaluated: number;
    }
  > {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/notifications/scheduler/tick'), {
      method: 'POST',
      headers,
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در اجرای دستی زمان‌بند اعلان‌ها.');
    }
    return {
      evaluated: data.evaluated || 0,
      metrics: data.metrics,
      logs: data.logs || [],
      jobs: data.jobs || [],
    };
  }

  /**
   * 12. Monetization Management: Full financial data, applications, eligibility, rates & settlements
   */
  public static async getMonetizationControlData(
    userId?: string,
    email?: string
  ): Promise<{
    activeRate: MonetizationRateConfig;
    rateHistory: MonetizationRateConfig[];
    settlements: MonthlySettlementRecord[];
    recentTransactions: WalletTransaction[];
    metrics: {
      totalApprovedContents: number;
      totalPendingReviews: number;
      totalValidatedListeningMinutes: number;
      totalConfirmedCreatorEarnings: number;
      totalPaidSettlements: number;
    };
    creatorProfiles: CreatorProfile[];
    wallets: UserWallet[];
    audioSubmissions: AudioContentSubmission[];
    applications: MonetizationApplicationRecord[];
    settlementRequests: SettlementRequest[];
  }> {
    const headers = buildAdminHeaders(userId, email);
    const res = await fetch(resolveApiUrl('/api/admin/monetization'), { headers });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در دریافت اطلاعات مدیریت مالی و درآمدزایی.');
    }
    return {
      ...data,
      settlementRequests: Array.isArray(data.settlementRequests) ? data.settlementRequests : [],
    };
  }

  public static async reviewSettlementRequest(
    payload: {
      requestId: string;
      decision: Extract<SettlementRequestStatus, 'approved' | 'paid' | 'rejected'>;
      payoutReference?: string;
      reviewNotes?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<SettlementRequest> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/monetization/settlement-requests/${encodeURIComponent(payload.requestId)}/review`),
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در بررسی درخواست تسویه حساب.');
    }
    return data.request;
  }

  public static async reviewMonetizationApplication(
    payload: {
      applicationId: string;
      decision: 'approved' | 'rejected' | 'suspended';
      reviewNotes: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<MonetizationApplicationRecord> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/monetization/applications/${encodeURIComponent(payload.applicationId)}/review`),
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در ثبت نتیجه بررسی درخواست درآمدزایی.');
    }
    return data.application;
  }

  /**
   * 13. Content & Platform Management
   */
  public static async getContentAndSettings(
    userId?: string,
    email?: string
  ): Promise<{
    books: AdminCatalogBookItem[];
    topics: AdminCatalogTopicItem[];
    settings: PlatformSettingsConfig;
  }> {
    const headers = buildAdminHeaders(userId, email);
    const res = await fetch(resolveApiUrl('/api/admin/content'), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت اطلاعات محتوا و تنظیمات سامانه.');
    }
    return data;
  }

  public static async updateBook(
    payload: {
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
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminCatalogBookItem> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/content/books'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در به‌روزرسانی کتاب.');
    }
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.book) {
      setDoc(doc(db, 'books', payload.bookId), data.book, { merge: true }).catch(() => {});
    }
    return data.book;
  }

  public static async reviewBookForExplore(
    payload: {
      bookId: string;
      decision: 'approved' | 'rejected';
      reviewNotes?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminCatalogBookItem> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(
      resolveApiUrl(`/api/admin/content/books/${encodeURIComponent(payload.bookId)}/review`),
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          decision: payload.decision,
          reviewNotes: payload.reviewNotes,
        }),
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در ثبت نتیجه بررسی کتاب.');
    }
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.book) {
      setDoc(
        doc(db, 'books', payload.bookId),
        {
          id: data.book.id,
          title: data.book.title,
          authors: data.book.authors || [data.book.author || 'نویسنده'],
          coverImage: data.book.coverUrl || data.book.coverImageUrl || '/covers/white-nights.jpg',
          coverImageUrl: data.book.coverImageUrl || data.book.coverUrl || '/covers/white-nights.jpg',
          description: data.book.description || '',
          categoryName: data.book.categoryName || 'ادبیات',
          topicIds: data.book.topicIds || ['literature'],
          approvalStatus: data.book.approvalStatus,
          isVisible: data.book.isVisible,
          reviewedByAdminId: data.book.reviewedByAdminId || '',
          reviewedAt: data.book.reviewedAt || new Date().toISOString(),
          reviewNotes: data.book.reviewNotes || '',
        },
        { merge: true }
      ).catch(() => {});
    }
    return data.book;
  }

  public static async updateTopic(
    payload: {
      topicId: string;
      name?: string;
      description?: string;
      isFeatured?: boolean;
      isVisible?: boolean;
      reason?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<AdminCatalogTopicItem> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/content/topics'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در به‌روزرسانی موضوع.');
    }
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.topic) {
      setDoc(doc(db, 'topics', payload.topicId), data.topic, { merge: true }).catch(() => {});
    }
    return data.topic;
  }

  public static async updatePlatformSettings(
    payload: {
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
      reason?: string;
    },
    actorUserId?: string,
    actorEmail?: string
  ): Promise<PlatformSettingsConfig> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/settings'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در ذخیره تنظیمات سامانه.');
    }

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && data.settings) {
      setDoc(doc(db, 'platform_settings', 'global'), data.settings).catch(() => {});
    }

    return data.settings;
  }

  public static async getPublicAnnouncements(): Promise<PlatformAnnouncement[]> {
    try {
      const res = await fetch(resolveApiUrl('/api/platform/announcements'));
      if (res.ok) {
        const data = await res.json();
        return data.announcements || [];
      }
    } catch {}
    return [];
  }

  /**
   * 14. Admin Audit Logs
   */
  public static async getAuditLogs(
    filters?: {
      category?: string;
      adminId?: string;
      search?: string;
    },
    userId?: string,
    email?: string
  ): Promise<AdminAuditLogEntry[]> {
    const headers = buildAdminHeaders(userId, email);
    const params = new URLSearchParams();
    if (filters?.category) params.set('category', filters.category);
    if (filters?.adminId) params.set('adminId', filters.adminId);
    if (filters?.search) params.set('search', filters.search);

    const res = await fetch(resolveApiUrl(`/api/admin/audit-logs?${params.toString()}`), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت تاریخچه عملیات مدیران.');
    }
    return data.logs || [];
  }

  /**
   * 15. Seed Data & Firestore Database Synchronization (Admin Control)
   */
  public static async getSeedDataStatus(
    userId?: string,
    email?: string
  ): Promise<SeedDataStatusResponse> {
    const headers = buildAdminHeaders(userId, email);
    const res = await fetch(resolveApiUrl('/api/admin/seed/status'), { headers });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'خطا در دریافت وضعیت داده‌های اولیه.');
    }
    return data;
  }

  public static async syncSeedDataToFirestore(): Promise<{
    syncedRooms: number;
    syncedBooks: number;
    syncedTopics: number;
  }> {
    if (!appConfig.isFirebaseConfigured || !db || !isFirestoreReachable || !auth?.currentUser) {
      throw new Error('برای همگام‌سازی با پایگاه داده فایربیس، ابتدا با حساب مدیر فایربیس وارد شوید.');
    }

    let syncedRooms = 0;
    let syncedBooks = 0;
    let syncedTopics = 0;

    for (const room of MOCK_ROOMS) {
      try {
        await setDoc(
          doc(db, 'rooms', room.id),
          {
            id: room.id,
            creatorId: room.creatorId,
            title: room.title,
            subtitle: room.subtitle || '',
            description: room.description || '',
            bookId: room.bookId || 'book-1',
            bookTitle: room.bookSnapshot?.title || room.title,
            bookAuthor: room.bookSnapshot?.authors?.[0] || '',
            coverImageUrl: room.coverImageUrl || '/covers/white-nights.jpg',
            categoryName: room.categoryName || 'ادبیات',
            topicIds: room.topicIds || [],
            hostId: room.creatorId,
            hostName: room.creatorSnapshot?.displayName || 'میزبان لایبروم',
            status: 'ended',
            visibility: 'public',
            isPublic: true,
            isSeed: true,
            memberCount: room.memberCount || 15,
            followerCount: room.followerCount || 20,
            participantsCount: room.memberCount || 15,
            followersCount: room.followerCount || 20,
            durationMinutes: room.durationMinutes || 85,
            sessionSummary: room.sessionSummary || '',
            speakersNames: room.speakersNames || [],
            scheduledStartTime: room.scheduledStartTime || new Date().toISOString(),
            createdAt: room.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        syncedRooms += 1;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `rooms/${room.id}`, auth.currentUser.uid, true);
        } catch {}
      }
    }

    const catalogBooks = await BookService.getBooks();
    for (const b of catalogBooks) {
      try {
        await setDoc(
          doc(db, 'books', b.id),
          {
            id: b.id,
            title: b.title,
            originalTitle: b.originalTitle || '',
            author: b.authors?.[0] || 'نویسنده',
            authors: b.authors,
            translator: b.translator || '',
            publisher: b.publisher || '',
            coverUrl: b.coverImageUrl || '',
            coverImageUrl: b.coverImageUrl || '',
            categoryName: b.categoryName || 'ادبیات',
            description: b.description || '',
            topicIds: b.topicIds || [],
            approvalStatus: 'approved',
            isVisible: true,
            isSeed: true,
            createdAt: b.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        syncedBooks += 1;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `books/${b.id}`, auth.currentUser.uid, true);
        } catch {}
      }
    }

    for (const t of MOCK_TOPICS) {
      try {
        await setDoc(
          doc(db, 'topics', t.id),
          {
            id: t.id,
            name: t.name,
            slug: t.slug,
            description: t.description || '',
            iconName: t.iconKey || 'book',
            followersCount: t.followerCount || 0,
            activeRoomsCount: t.roomCount || 0,
            booksCount: (t as { bookCount?: number }).bookCount ?? t.roomCount ?? 0,
            isSeed: true,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        syncedTopics += 1;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `topics/${t.id}`, auth.currentUser.uid, true);
        } catch {}
      }
    }

    return { syncedRooms, syncedBooks, syncedTopics };
  }

  public static async purgeAllSeedData(
    actorUserId?: string,
    actorEmail?: string
  ): Promise<{
    removedRoomsCount: number;
    removedUsersCount: number;
    removedReportsCount: number;
  }> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/seed/purge'), {
      method: 'POST',
      headers,
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در حذف داده‌های اولیه.');
    }

    RoomService.setSeedDataRemoved(true);

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser) {
      try {
        const seedRoomsSnap = await withFirestoreTimeout(
          getDocs(query(collection(db, 'rooms'), where('isSeed', '==', true))),
          2500
        );
        for (const d of seedRoomsSnap.docs) {
          await deleteDoc(doc(db, 'rooms', d.id));
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, 'rooms?isSeed=true', auth.currentUser.uid, true);
        } catch {}
      }
    }

    return {
      removedRoomsCount: data.removedRoomsCount || 0,
      removedUsersCount: data.removedUsersCount || 0,
      removedReportsCount: data.removedReportsCount || 0,
    };
  }

  public static async restoreSeedData(
    actorUserId?: string,
    actorEmail?: string
  ): Promise<{ restoredRoomsCount: number }> {
    const headers = buildAdminHeaders(actorUserId, actorEmail);
    const res = await fetch(resolveApiUrl('/api/admin/seed/restore'), {
      method: 'POST',
      headers,
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'خطا در بازیابی داده‌های اولیه.');
    }

    RoomService.setSeedDataRemoved(false);
    return { restoredRoomsCount: data.restoredRoomsCount || 21 };
  }
}
