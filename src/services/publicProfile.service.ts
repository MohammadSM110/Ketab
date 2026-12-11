/**
 * KetabGap - Public User Profile & People Discovery Client Service
 * Handles PII-safe public user search, real public profile hydration,
 * non-PII profile syncing, and private "Notify Me" host alert subscriptions
 * across Web, PWA, and Capacitor Android.
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query as fsQuery,
  setDoc,
  where,
} from 'firebase/firestore';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { resolvePredefinedAvatar } from '../core/config/avatars';
import { logger } from '../core/logger/logger';
import { CrossPlatformPushAdapter } from '../core/platform/PushAdapter';
import {
  PublicUserProfile,
  PublicUserSummary,
  PublicVoiceRecordingItem,
  User,
} from '../types/user';
import { auth, db, isFirestoreReachable, withFirestoreTimeout } from './firebase/client';
import { NotificationClient } from './notification.service';

const HOST_ALERTS_STORAGE_PREFIX = 'ketabgap_host_alerts_';

function getLocalHostAlerts(subscriberId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(`${HOST_ALERTS_STORAGE_PREFIX}${subscriberId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveLocalHostAlerts(subscriberId: string, set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      `${HOST_ALERTS_STORAGE_PREFIX}${subscriberId}`,
      JSON.stringify(Array.from(set))
    );
  } catch {
    // Ignore storage quota issues
  }
}

export interface SetHostAlertResult {
  isSubscribed: boolean;
  permissionStatus: 'granted' | 'denied' | 'default';
}

export class PublicProfileService {
  /**
   * Non-blocking sync of strictly non-PII public profile fields to the backend directory
   */
  public static async syncPublicUser(
    user: Pick<User, 'id' | 'displayName' | 'username'> & {
      bio?: string;
      photoURL?: string | null;
      status?: 'active' | 'suspended' | 'deactivated';
      createdAt?: string;
    }
  ): Promise<void> {
    if (!user?.id || !user?.displayName || user.id === 'guest') return;
    try {
      await fetch(resolveApiUrl('/api/users/public/sync'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: user.id,
          displayName: user.displayName,
          username: user.username || user.id,
          bio: user.bio,
          photoURL: user.photoURL ?? null,
          status: user.status === 'deactivated' || user.status === 'suspended' ? user.status : 'active',
          createdAt: user.createdAt,
        }),
      });
    } catch (err) {
      logger.debug('PublicProfileService', 'Background public profile sync skipped', err);
    }
  }

  /**
   * Search or list active public users by name and username
   */
  public static async getPublicUsers(queryText = '', limit = 50): Promise<PublicUserSummary[]> {
    const trimmed = queryText.trim();
    const merged = new Map<string, PublicUserSummary>();

    try {
      const params = new URLSearchParams();
      if (trimmed) params.set('q', trimmed);
      params.set('limit', String(limit));

      const res = await fetch(resolveApiUrl(`/api/users/public?${params.toString()}`));
      if (res.ok) {
        const data = await res.json();
        const serverUsers: PublicUserSummary[] = Array.isArray(data?.users) ? data.users : [];
        for (const u of serverUsers) {
          if (u?.id && u?.displayName) {
            merged.set(u.id, {
              ...u,
              photoURL: resolvePredefinedAvatar(u.photoURL, u.id),
            });
          }
        }
      }
    } catch (err) {
      logger.warn('PublicProfileService', 'Failed to fetch public users from backend', err);
    }

    // Merge Firestore-only active users when configured (strictly stripping any PII)
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable) {
      try {
        const q = fsQuery(collection(db, 'users'), where('status', '==', 'active'));
        const snap = await withFirestoreTimeout(getDocs(q), 2000);
        const searchLower = trimmed.toLowerCase().replace(/^@/, '');

        snap.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, any>;
          const id = docSnap.id;
          if (!id || !data?.displayName || merged.has(id)) return;

          const displayName = String(data.displayName).trim();
          const username = String(data.username || id).trim().toLowerCase();

          if (
            searchLower &&
            !displayName.toLowerCase().includes(searchLower) &&
            !username.includes(searchLower)
          ) {
            return;
          }

          merged.set(id, {
            id,
            displayName,
            username,
            bio: typeof data.bio === 'string' ? data.bio : undefined,
            photoURL: resolvePredefinedAvatar(
              typeof data.photoURL === 'string' ? data.photoURL : null,
              id
            ),
            publishedRecordingsCount: 0,
            completedGatheringsCount: 0,
            totalHostingMinutes: 0,
          });
        });
      } catch {
        // Ignore Firestore fallback timeouts
      }
    }

    const list = Array.from(merged.values());
    list.sort((a, b) => {
      const scoreA = a.completedGatheringsCount * 3 + a.publishedRecordingsCount * 4;
      const scoreB = b.completedGatheringsCount * 3 + b.publishedRecordingsCount * 4;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.displayName.localeCompare(b.displayName, 'fa');
    });

    return list.slice(0, limit);
  }

  /**
   * Fetch complete PII-safe public profile for a user (including real recordings & completed gatherings)
   */
  public static async getPublicProfile(
    userIdOrUsername: string,
    viewerId?: string
  ): Promise<PublicUserProfile | null> {
    const cleanTarget = (userIdOrUsername || '').trim();
    if (!cleanTarget) return null;

    const resolvedViewer = viewerId && viewerId !== 'guest' ? viewerId : NotificationClient.resolveUserId();

    try {
      const params = new URLSearchParams();
      if (resolvedViewer) {
        params.set('viewerId', resolvedViewer);
      }
      const res = await fetch(
        resolveApiUrl(`/api/users/${encodeURIComponent(cleanTarget)}/public-profile?${params.toString()}`)
      );

      if (res.ok) {
        const data = await res.json();
        if (data?.profile) {
          const profile = data.profile as PublicUserProfile;
          profile.photoURL = resolvePredefinedAvatar(profile.photoURL, profile.id);
          if (resolvedViewer && resolvedViewer !== profile.id && !profile.viewerNotifyMeEnabled) {
            const localAlerts = getLocalHostAlerts(resolvedViewer);
            if (localAlerts.has(profile.id)) {
              profile.viewerNotifyMeEnabled = true;
            }
          }
          return profile;
        }
      }
    } catch (err) {
      logger.warn('PublicProfileService', 'Backend public profile lookup failed', err);
    }

    // Firestore direct fallback for newly registered Firestore-only users
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable) {
      try {
        const userSnap = await withFirestoreTimeout(getDoc(doc(db, 'users', cleanTarget)), 2000);
        if (userSnap.exists()) {
          const data = userSnap.data() as Record<string, any>;
          if (data.status === 'active') {
            let publishedRecordings: PublicVoiceRecordingItem[] = [];
            try {
              const recQuery = fsQuery(
                collection(db, 'audio_contents'),
                where('creatorId', '==', userSnap.id),
                where('reviewStatus', '==', 'approved')
              );
              const recSnap = await withFirestoreTimeout(getDocs(recQuery), 2000);
              publishedRecordings = recSnap.docs
                .filter((d) => (d.data() as Record<string, any>)?.isPublished !== false)
                .map((d) => {
                const r = d.data() as Record<string, any>;
                return {
                  id: d.id,
                  title: String(r.title || ''),
                  description: typeof r.description === 'string' ? r.description : undefined,
                  bookId: String(r.bookId || ''),
                  bookTitle: String(r.bookTitle || ''),
                  bookAuthor: typeof r.bookAuthor === 'string' ? r.bookAuthor : undefined,
                  bookCoverUrl: typeof r.bookCoverUrl === 'string' ? r.bookCoverUrl : undefined,
                  commentaryType: r.commentaryType || 'analysis',
                  durationSeconds: Number(r.durationSeconds || 0),
                  audioUrl: `/api/monetization/audio-stream/${encodeURIComponent(d.id)}`,
                  publishedAt: String(r.publishedAt || r.createdAt || new Date().toISOString()),
                };
              });
            } catch {
              publishedRecordings = [];
            }

            const viewerNotifyMeEnabled =
              resolvedViewer && resolvedViewer !== userSnap.id
                ? await this.getHostAlertStatus(userSnap.id, resolvedViewer)
                : false;

            return {
              id: userSnap.id,
              displayName: String(data.displayName || 'کاربر لایبروم'),
              username: String(data.username || userSnap.id),
              bio: typeof data.bio === 'string' ? data.bio : undefined,
              photoURL: resolvePredefinedAvatar(
                typeof data.photoURL === 'string' ? data.photoURL : null,
                userSnap.id
              ),
              createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
              stats: {
                publishedRecordingsCount: publishedRecordings.length,
                completedGatheringsCount: 0,
                totalHostingMinutes: 0,
              },
              publishedRecordings,
              hostedGatherings: [],
              viewerNotifyMeEnabled,
            };
          }
        }
      } catch {
        // Ignore fallback failure
      }
    }

    return null;
  }

  /**
   * Check whether the current visitor has enabled "Notify Me" for a target host
   */
  public static async getHostAlertStatus(
    targetUserId: string,
    subscriberId?: string
  ): Promise<boolean> {
    const resolvedSubscriber = NotificationClient.resolveUserId(subscriberId);
    if (!targetUserId || !resolvedSubscriber || resolvedSubscriber === targetUserId) {
      return false;
    }

    try {
      const res = await fetch(
        resolveApiUrl(
          `/api/host-alerts/${encodeURIComponent(targetUserId)}/status?subscriberId=${encodeURIComponent(
            resolvedSubscriber
          )}`
        )
      );
      if (res.ok) {
        const data = await res.json();
        const isSubscribed = Boolean(data?.isSubscribed);
        const local = getLocalHostAlerts(resolvedSubscriber);
        if (isSubscribed) local.add(targetUserId);
        else local.delete(targetUserId);
        saveLocalHostAlerts(resolvedSubscriber, local);
        return isSubscribed;
      }
    } catch {
      // Fallback below
    }

    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser?.uid === resolvedSubscriber
    ) {
      try {
        const snap = await withFirestoreTimeout(
          getDoc(doc(db, 'users', resolvedSubscriber, 'host_alerts', targetUserId)),
          1800
        );
        if (snap.exists()) return true;
      } catch {
        // Ignore Firestore read error
      }
    }

    return getLocalHostAlerts(resolvedSubscriber).has(targetUserId);
  }

  /**
   * Enable or disable "Notify Me" for a specific host.
   * Respects Web Push / Android notification permissions and syncs server + Firestore + local state.
   */
  public static async setHostAlert(
    targetUserId: string,
    enable: boolean,
    subscriberId?: string
  ): Promise<SetHostAlertResult> {
    const resolvedSubscriber = NotificationClient.resolveUserId(subscriberId);
    let permissionStatus = await CrossPlatformPushAdapter.getPermissionStatus();

    if (!targetUserId || !resolvedSubscriber || resolvedSubscriber === targetUserId) {
      return { isSubscribed: false, permissionStatus };
    }

    if (enable) {
      if (permissionStatus === 'default') {
        await NotificationClient.setupPushNotifications(resolvedSubscriber).catch(() => false);
        permissionStatus = await CrossPlatformPushAdapter.getPermissionStatus();
      } else if (permissionStatus === 'granted') {
        // Refresh registration token in background so server has the latest Web Push / FCM token
        NotificationClient.setupPushNotifications(resolvedSubscriber).catch(() => false);
      }
    }

    let serverSucceeded = false;
    try {
      const res = await fetch(
        resolveApiUrl(
          `/api/host-alerts/${encodeURIComponent(targetUserId)}${
            !enable ? `?subscriberId=${encodeURIComponent(resolvedSubscriber)}` : ''
          }`
        ),
        {
          method: enable ? 'POST' : 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscriberId: resolvedSubscriber }),
        }
      );
      serverSucceeded = res.ok;
    } catch (err) {
      logger.warn('PublicProfileService', 'Failed to sync host alert on backend', err);
    }

    // Persist privately under the visitor's own Firestore subcollection (never visible to targetUserId)
    if (
      appConfig.isFirebaseConfigured &&
      db &&
      isFirestoreReachable &&
      auth?.currentUser?.uid === resolvedSubscriber
    ) {
      try {
        const alertRef = doc(db, 'users', resolvedSubscriber, 'host_alerts', targetUserId);
        if (enable) {
          await withFirestoreTimeout(
            setDoc(alertRef, {
              userId: resolvedSubscriber,
              targetUserId,
              createdAt: new Date().toISOString(),
            }),
            2000
          );
        } else {
          await withFirestoreTimeout(deleteDoc(alertRef), 2000);
        }
      } catch {
        // Ignore Firestore write error in standby/offline mode
      }
    }

    const local = getLocalHostAlerts(resolvedSubscriber);
    if (enable) local.add(targetUserId);
    else local.delete(targetUserId);
    saveLocalHostAlerts(resolvedSubscriber, local);

    return {
      isSubscribed: serverSucceeded ? enable : local.has(targetUserId),
      permissionStatus,
    };
  }
}
