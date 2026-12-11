/**
 * KetabGap - Moderation & Safety Service
 * Manages user reporting, room reporting, and user blocking.
 */

import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { auth, db, isFirestoreReachable } from './firebase/client';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { ModerationReport, ModerationReason, ModerationTargetType, UserBlock } from '../types/room';
import { logger } from '../core/logger/logger';

// Local storage keys for offline/fast resilience
const BLOCKED_USERS_KEY = 'ketabgap_blocked_users';
const FILED_REPORTS_KEY = 'ketabgap_filed_reports';

export class ModerationService {
  private static inMemoryBlockedUsers: Set<string> = new Set();
  private static inMemoryReports: ModerationReport[] = [];

  static {
    // Initialize from localStorage if in browser
    if (typeof window !== 'undefined') {
      try {
        const storedBlocked = localStorage.getItem(BLOCKED_USERS_KEY);
        if (storedBlocked) {
          const parsed = JSON.parse(storedBlocked);
          if (Array.isArray(parsed)) {
            parsed.forEach((id) => this.inMemoryBlockedUsers.add(id));
          }
        }

        const storedReports = localStorage.getItem(FILED_REPORTS_KEY);
        if (storedReports) {
          const parsed = JSON.parse(storedReports);
          if (Array.isArray(parsed)) {
            this.inMemoryReports = parsed;
          }
        }
      } catch (err) {
        logger.warn('ModerationService', 'Failed to load local moderation cache', err);
      }
    }
  }

  /**
   * Submit an abuse or violation report against a room or a user
   */
  public static async submitReport(reportData: {
    targetType: ModerationTargetType;
    targetId: string;
    targetTitle?: string;
    roomId?: string;
    reporterId: string;
    reporterName: string;
    reason: ModerationReason;
    details?: string;
  }): Promise<ModerationReport> {
    const reasonLabels: Record<ModerationReason, string> = {
      inappropriate_content: 'محتوای نامناسب یا غیراخلاقی',
      harassment: 'آزار، اذیت یا مزاحمت برای دیگران',
      hate_speech: 'توهین، فحاشی یا نفرت‌پراکنی',
      disruption: 'اخلال در نظم و روند گفت‌وگو',
      copyright: 'نقض حقوق مؤلف یا مالکیت معنوی',
      spam: 'هرزنامه، پیام مکرر یا تبلیغات ناخواسته',
      other: 'سایر موارد و گزارش‌های عمومی',
    };

    const report: ModerationReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      targetType: reportData.targetType,
      targetId: reportData.targetId,
      targetTitle: reportData.targetTitle,
      roomId: reportData.roomId,
      reporterId: reportData.reporterId,
      reporterName: reportData.reporterName,
      reason: reportData.reason,
      reasonLabel: reasonLabels[reportData.reason] || 'گزارش تخلف',
      details: reportData.details?.trim() || undefined,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };

    // Save in memory
    this.inMemoryReports.unshift(report);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(FILED_REPORTS_KEY, JSON.stringify(this.inMemoryReports.slice(0, 50)));
      } catch {}
    }

    // Persist to Server backend & Firestore
    if (typeof window !== 'undefined') {
      fetch(resolveApiUrl('/api/moderation/reports'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      }).catch((err) => {
        logger.warn('ModerationService', 'Failed to push report to server endpoint', err);
      });
    }

    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser &&
      auth.currentUser.uid === report.reporterId
    ) {
      try {
        const reportDocRef = doc(db, 'moderation_reports', report.id);
        await setDoc(reportDocRef, report);
      } catch (err) {
        logger.warn('ModerationService', 'Firestore report write failed', err);
      }
    }

    return report;
  }

  /**
   * Block a user
   */
  public static async blockUser(userId: string, blockedUserId: string, blockedUserName?: string): Promise<boolean> {
    if (!userId || !blockedUserId || userId === blockedUserId) return false;

    this.inMemoryBlockedUsers.add(blockedUserId);
    this.persistBlockedUsers();

    // Call server to enforce in live sessions
    if (typeof window !== 'undefined') {
      fetch(resolveApiUrl('/api/moderation/block'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, blockedUserId, blockedUserName }),
      }).catch(() => {});
    }

    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser &&
      auth.currentUser.uid === userId
    ) {
      try {
        const blockDocRef = doc(db, 'users', userId, 'blocked_users', blockedUserId);
        const blockRecord: UserBlock = {
          id: `${userId}_${blockedUserId}`,
          userId,
          blockedUserId,
          blockedUserName,
          createdAt: new Date().toISOString(),
        };
        await setDoc(blockDocRef, blockRecord);
      } catch (err) {
        logger.warn('ModerationService', 'Firestore block user write failed', err);
      }
    }

    return true;
  }

  /**
   * Unblock a user
   */
  public static async unblockUser(userId: string, blockedUserId: string): Promise<boolean> {
    this.inMemoryBlockedUsers.delete(blockedUserId);
    this.persistBlockedUsers();

    if (typeof window !== 'undefined') {
      fetch(resolveApiUrl('/api/moderation/unblock'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, blockedUserId }),
      }).catch(() => {});
    }

    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser &&
      auth.currentUser.uid === userId
    ) {
      try {
        const blockDocRef = doc(db, 'users', userId, 'blocked_users', blockedUserId);
        await deleteDoc(blockDocRef);
      } catch (err) {
        logger.warn('ModerationService', 'Firestore unblock user failed', err);
      }
    }

    return true;
  }

  /**
   * Check if a target user is blocked by current user
   */
  public static isUserBlocked(targetUserId: string): boolean {
    return this.inMemoryBlockedUsers.has(targetUserId);
  }

  /**
   * Get all blocked user IDs
   */
  public static getBlockedUserIds(): string[] {
    return Array.from(this.inMemoryBlockedUsers);
  }

  /**
   * Get reports filed by this user
   */
  public static getReports(): ModerationReport[] {
    return [...this.inMemoryReports];
  }

  private static persistBlockedUsers() {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(Array.from(this.inMemoryBlockedUsers)));
      } catch {}
    }
  }
}
