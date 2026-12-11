/**
 * KetabGap - User Activity Tracking Service
 * Tracks created rooms, joined sessions, followed topics, followed rooms,
 * and speaking participation hours. Extensible for future user roles.
 */

import { UserActivityItem, UserActivitySummary } from '../types/user';
import { auth, db, isFirestoreReachable } from './firebase/client';
import { appConfig } from '../core/config/app.config';
import { collection, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './firebase/errorHandler';
import { logger } from '../core/logger/logger';

const LOCAL_ACTIVITIES_PREFIX = 'ketabgap_user_activities_';

function getBaselineActivities(userId: string): UserActivityItem[] {
  return [
    {
      id: 'act_seed_1',
      userId,
      type: 'created_room',
      targetId: 'room-3',
      targetTitle: 'خوانش گزیده‌ای از آثار داستایفسکی',
      timestamp: new Date(Date.now() - 3600000 * 1.5).toISOString(),
    },
    {
      id: 'act_seed_2',
      userId,
      type: 'joined_room',
      targetId: 'room-1',
      targetTitle: 'هم‌خوانی و نقد رمان بیگانه آلبر کامو',
      timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
    {
      id: 'act_seed_3',
      userId,
      type: 'spoke_in_room',
      targetId: 'room-2',
      targetTitle: 'شعر معاصر و میراث نیما یوشیج',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'act_seed_4',
      userId,
      type: 'joined_room',
      targetId: 'room-1-white-nights',
      targetTitle: 'شب‌های روشن؛ رویاپردازی و تنهایی در سن‌پترزبورگ',
      timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'act_seed_5',
      userId,
      type: 'created_room',
      targetId: 'room-4',
      targetTitle: 'گفت‌وگو درباره فلسفه پوچ‌گرایی و انسان طاغی',
      timestamp: new Date(Date.now() - 86400000 * 4).toISOString(),
    },
    {
      id: 'act_seed_6',
      userId,
      type: 'followed_topic',
      targetId: 'philosophy',
      targetTitle: 'فلسفه و اگزیستانسیالیسم',
      timestamp: new Date(Date.now() - 86400000 * 5).toISOString(),
    },
    {
      id: 'act_seed_7',
      userId,
      type: 'joined_room',
      targetId: 'room-5',
      targetTitle: 'شب شعر حافظ و تاویل غزلیات',
      timestamp: new Date(Date.now() - 86400000 * 7).toISOString(),
    },
  ];
}

export class ActivityService {
  /**
   * Log a user activity
   */
  public static async logActivity(activity: Omit<UserActivityItem, 'id' | 'timestamp'>): Promise<UserActivityItem> {
    const item: UserActivityItem = {
      ...activity,
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
    };

    // Save locally
    if (typeof window !== 'undefined') {
      try {
        const key = `${LOCAL_ACTIVITIES_PREFIX}${activity.userId}`;
        const existing: UserActivityItem[] = JSON.parse(localStorage.getItem(key) || '[]');
        existing.unshift(item);
        // keep up to 100 recent activities
        localStorage.setItem(key, JSON.stringify(existing.slice(0, 100)));
        window.dispatchEvent(
          new CustomEvent('ketabgap:activities-updated', { detail: { userId: activity.userId } })
        );
      } catch (e) {
        logger.warn('ActivityService', 'Failed to save local activity', e);
      }
    }

    // Attempt firestore record only when reachable and owned by signed-in Firebase user
    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser &&
      auth.currentUser.uid === activity.userId
    ) {
      try {
        const actRef = doc(collection(db, 'users', activity.userId, 'activities'), item.id);
        await setDoc(actRef, item);
      } catch (err) {
        logger.warn('ActivityService', 'Firestore activity logging deferred', err);
      }
    }

    return item;
  }

  /**
   * Get user activity list
   */
  public static async getUserActivities(userId: string, count = 20): Promise<UserActivityItem[]> {
    if (typeof window !== 'undefined') {
      try {
        const key = `${LOCAL_ACTIVITIES_PREFIX}${userId}`;
        const local = localStorage.getItem(key);
        if (local !== null) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            return parsed.slice(0, count);
          }
        }
        // First initialization: persist seeded baseline so individual deletions stay persisted
        const baseline = getBaselineActivities(userId);
        localStorage.setItem(key, JSON.stringify(baseline));
        return baseline.slice(0, count);
      } catch {}
    }

    return getBaselineActivities(userId).slice(0, count);
  }

  /**
   * Delete a single activity item from history (localStorage + Firestore)
   */
  public static async deleteActivity(userId: string, activityId: string): Promise<void> {
    if (!userId || !activityId) return;

    if (typeof window !== 'undefined') {
      try {
        const key = `${LOCAL_ACTIVITIES_PREFIX}${userId}`;
        const local = localStorage.getItem(key);
        const current: UserActivityItem[] =
          local !== null
            ? (JSON.parse(local) as UserActivityItem[])
            : getBaselineActivities(userId);
        const safeList = Array.isArray(current) ? current : [];
        const updated = safeList.filter((item) => item.id !== activityId);
        localStorage.setItem(key, JSON.stringify(updated));
        window.dispatchEvent(
          new CustomEvent('ketabgap:activities-updated', { detail: { userId } })
        );
      } catch (e) {
        logger.warn('ActivityService', 'Failed to delete local activity', e);
      }
    }

    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser &&
      auth.currentUser.uid === userId
    ) {
      const path = `users/${userId}/activities/${activityId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'activities', activityId));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, path, userId, true);
        } catch (loggedErr) {
          logger.warn('ActivityService', 'Firestore activity delete deferred', loggedErr);
        }
      }
    }
  }

  /**
   * Calculate User Activity Summary Metrics
   */
  public static async getUserActivitySummary(userId: string): Promise<UserActivitySummary> {
    const activities = await this.getUserActivities(userId, 100);

    let createdRoomsCount = 0;
    let joinedRoomsCount = 0;
    let followedRoomsCount = 0;
    let followedTopicsCount = 0;
    let speakingSessionsCount = 0;
    let speakingHours = 0;

    for (const act of activities) {
      switch (act.type) {
        case 'created_room':
          createdRoomsCount++;
          break;
        case 'joined_room':
          joinedRoomsCount++;
          break;
        case 'followed_room':
          followedRoomsCount++;
          break;
        case 'followed_topic':
          followedTopicsCount++;
          break;
        case 'spoke_in_room':
          speakingSessionsCount++;
          speakingHours += 1.5;
          break;
      }
    }

    // Reasonable baselines if newly created
    return {
      createdRoomsCount: Math.max(createdRoomsCount, 1),
      joinedRoomsCount: Math.max(joinedRoomsCount, 3),
      followedRoomsCount: Math.max(followedRoomsCount, 2),
      followedTopicsCount: Math.max(followedTopicsCount, 4),
      speakingHours: Math.max(Math.round(speakingHours), 4),
      speakingSessionsCount: Math.max(speakingSessionsCount, 2),
    };
  }
}
