/**
 * KetabGap - Topic Service
 * Manages topic browsing, topic stories, subscriptions, and topic metrics.
 * Persists followed topics in localStorage and syncs with Firestore and backend.
 */

import { collection, getDocs, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { auth, db, isFirestoreReachable, withFirestoreTimeout } from './firebase/client';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { MOCK_TOPICS } from './mock/mockFeedData';
import { Topic } from '../types';
import { ActivityService } from './activity.service';

const FOLLOWED_TOPICS_KEY = 'ketabgap_followed_topics';

function loadFollowedTopics(): Set<string> {
  if (typeof window === 'undefined') return new Set<string>(['psychology', 'literature']);
  try {
    const raw = localStorage.getItem(FOLLOWED_TOPICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set<string>(parsed);
    }
  } catch {}
  return new Set<string>(['psychology', 'literature']);
}

function saveFollowedTopics(set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FOLLOWED_TOPICS_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

function getActiveUserId(explicitUserId?: string): string {
  if (explicitUserId) return explicitUserId;
  if (auth?.currentUser?.uid) return auth.currentUser.uid;
  if (typeof window !== 'undefined') {
    try {
      const authSession = localStorage.getItem('ketabgap_auth_session');
      if (authSession) {
        const parsed = JSON.parse(authSession);
        if (parsed?.user?.id) return parsed.user.id;
      }
    } catch {}
  }
  return 'user_sara_ahmadi';
}

let memoryTopics = [...MOCK_TOPICS];
const followedTopicsStore = loadFollowedTopics();

export class TopicService {
  /**
   * Returns list of topics for topic stories and discovery
   */
  public static async getTopics(): Promise<(Topic & { iconKey: string; isFollowed: boolean })[]> {
    const mergedById = new Map<string, Topic & { iconKey: string; isFollowed: boolean }>();
    const seenNames = new Map<string, string>();

    const registerTopic = (raw: {
      id: string;
      name: string;
      slug?: string;
      description?: string;
      followerCount?: number;
      roomCount?: number;
      createdAt?: string;
      iconKey?: string;
    }) => {
      const slugKey = (raw.slug || raw.id || '').trim().toLowerCase();
      const nameKey = (raw.name || '').trim().toLowerCase();
      if (!raw.id || !raw.name) return;

      if (mergedById.has(raw.id)) return;
      if (seenNames.has(nameKey) || (slugKey && seenNames.has(`slug:${slugKey}`))) return;

      const isFollowed = followedTopicsStore.has(raw.id);
      const baseCount = raw.followerCount || 0;
      const normalized: Topic & { iconKey: string; isFollowed: boolean } = {
        id: raw.id,
        name: raw.name,
        slug: raw.slug || raw.id,
        description: raw.description || '',
        followerCount: isFollowed ? baseCount + 1 : baseCount,
        roomCount: raw.roomCount || 0,
        createdAt: raw.createdAt || '2026-09-01T00:00:00Z',
        iconKey: raw.iconKey || 'BookOpen',
        isFollowed,
      };
      mergedById.set(raw.id, normalized);
      seenNames.set(nameKey, raw.id);
      if (slugKey) seenNames.set(`slug:${slugKey}`, raw.id);
    };

    // 1. Seed all 10 built-in literary topics
    for (const t of memoryTopics) {
      registerTopic(t);
    }

    // 2. Merge admin-created public topics from backend
    if (typeof window !== 'undefined') {
      try {
        const res = await fetch(resolveApiUrl('/api/topics'));
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.topics)) {
            for (const t of data.topics) {
              registerTopic({
                id: t.id,
                name: t.name,
                slug: t.slug,
                description: t.description,
                followerCount: t.followersCount,
                roomCount: t.activeRoomsCount,
                iconKey: 'BookOpen',
              });
            }
          }
        }
      } catch {}
    }

    // 3. Merge Firestore topics if configured and reachable
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable) {
      try {
        const topicsRef = collection(db, 'topics');
        const snapshot = await withFirestoreTimeout(getDocs(topicsRef), 2500);
        if (!snapshot.empty) {
          snapshot.docs.forEach((d) => {
            const data = d.data();
            registerTopic({
              id: d.id,
              name: String(data.name || ''),
              slug: typeof data.slug === 'string' ? data.slug : d.id,
              description: typeof data.description === 'string' ? data.description : '',
              followerCount: typeof data.followerCount === 'number' ? data.followerCount : (data.followersCount as number) || 0,
              roomCount: typeof data.roomCount === 'number' ? data.roomCount : (data.activeRoomsCount as number) || 0,
              createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
              iconKey: typeof data.iconKey === 'string' ? data.iconKey : 'BookOpen',
            });
          });
        }
      } catch {
        // Fallback already populated
      }
    }

    return Array.from(mergedById.values());
  }

  /**
   * Get single topic by ID or Slug
   */
  public static async getTopicById(
    topicId: string
  ): Promise<(Topic & { iconKey: string; isFollowed: boolean }) | null> {
    const allTopics = await this.getTopics();
    const found = allTopics.find((t) => t.id === topicId || t.slug === topicId);
    return found || null;
  }

  /**
   * Toggle topic follow status with localStorage, Firestore, and backend sync
   */
  public static toggleFollowTopic(topicId: string, userId?: string): boolean {
    const resolvedUserId = getActiveUserId(userId);
    const wasFollowed = followedTopicsStore.has(topicId);

    if (wasFollowed) {
      followedTopicsStore.delete(topicId);
    } else {
      followedTopicsStore.add(topicId);
    }
    saveFollowedTopics(followedTopicsStore);

    const isNowFollowed = !wasFollowed;

    // Persist to Firestore if authenticated and reachable
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser) {
      const uid = auth.currentUser.uid;
      const userTopicId = `${uid}_${topicId}`;
      const docRef = doc(db, 'user_topics', userTopicId);
      if (isNowFollowed) {
        setDoc(docRef, {
          id: userTopicId,
          userId: uid,
          topicId,
          createdAt: new Date().toISOString(),
        }).catch(() => {});
      } else {
        deleteDoc(docRef).catch(() => {});
      }
    }

    if (isNowFollowed) {
      const targetTopic = memoryTopics.find((t) => t.id === topicId);
      if (targetTopic) {
        ActivityService.logActivity({
          userId: resolvedUserId,
          type: 'followed_topic',
          targetId: topicId,
          targetTitle: targetTopic.name,
        }).catch(() => {});
      }
    }

    // Sync with server notification engine
    if (typeof window !== 'undefined') {
      const endpoint = isNowFollowed ? `/api/topics/${topicId}/follow` : `/api/topics/${topicId}/unfollow`;
      fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: resolvedUserId }),
      }).catch(() => {});
    }

    return isNowFollowed;
  }

  /**
   * Follow a specific topic
   */
  public static async followTopic(topicId: string, userId?: string): Promise<boolean> {
    if (!followedTopicsStore.has(topicId)) {
      this.toggleFollowTopic(topicId, userId);
    }
    return true;
  }

  /**
   * Check if topic is followed
   */
  public static isTopicFollowed(topicId: string): boolean {
    return followedTopicsStore.has(topicId);
  }
}
