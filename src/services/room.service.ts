/**
 * KetabGap - Room Service
 * Manages feed rooms, room creation, room following, bookmarking, likes, and live gathering presence.
 * Persists state across Firestore, backend server, and localStorage cache.
 */

import {
  collection,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  increment,
} from 'firebase/firestore';
import { auth, db, isFirestoreReachable, ensureFirestoreReachable, withFirestoreTimeout } from './firebase/client';
import { appConfig, resolveApiUrl } from '../core/config/app.config';
import { resolvePredefinedAvatar } from '../core/config/avatars';
import { handleFirestoreError, OperationType } from './firebase/errorHandler';
import { FeedRoomData, MOCK_ROOMS } from './mock/mockFeedData';
import { logger } from '../core/logger/logger';
import { ActivityService } from './activity.service';
import { LiveAudioService } from './liveAudio.service';
import { LiveAudioSession } from '../types/audio';

function normalizeRoomAvatars(room: FeedRoomData): FeedRoomData {
  const hostId = room.hostUser?.id || room.creatorId;
  const normalizedHostPhoto = resolvePredefinedAvatar(room.hostUser?.photoURL, hostId);
  const normalizedFriends = Array.isArray(room.friendsAvatars)
    ? room.friendsAvatars.map((avatar, idx) =>
        resolvePredefinedAvatar(avatar, `${room.id}_friend_${idx}`)
      )
    : [];

  return {
    ...room,
    hostUser: room.hostUser
      ? {
          ...room.hostUser,
          photoURL: normalizedHostPhoto,
        }
      : room.hostUser,
    creatorSnapshot: room.creatorSnapshot
      ? {
          ...room.creatorSnapshot,
          photoURL: resolvePredefinedAvatar(
            room.creatorSnapshot.photoURL,
            room.creatorSnapshot.id || room.creatorId
          ),
        }
      : room.creatorSnapshot,
    friendsAvatars: normalizedFriends,
  };
}

const STORAGE_KEYS = {
  CREATED_ROOMS: 'ketabgap_created_rooms',
  DELETED_ROOMS: 'ketabgap_deleted_rooms',
  FOLLOWED_ROOMS: 'ketabgap_followed_rooms',
  BOOKMARKED_ROOMS: 'ketabgap_bookmarked_rooms',
  LIKED_ROOMS: 'ketabgap_liked_rooms',
  JOINED_ROOMS: 'ketabgap_joined_rooms',
  SEED_REMOVED: 'ketabgap_seed_data_removed_v1',
};

function isLocalSeedDataRemoved(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(STORAGE_KEYS.SEED_REMOVED) === 'true';
  } catch {
    return false;
  }
}

function setLocalSeedDataRemoved(removed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (removed) {
      localStorage.setItem(STORAGE_KEYS.SEED_REMOVED, 'true');
    } else {
      localStorage.removeItem(STORAGE_KEYS.SEED_REMOVED);
    }
  } catch {}
}

function loadSetFromStorage(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set<string>();
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set<string>(parsed);
    }
  } catch {}
  return new Set<string>();
}

function saveSetToStorage(key: string, set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {}
}

function loadCreatedRoomsFromStorage(): FeedRoomData[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CREATED_ROOMS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(normalizeRoomAvatars);
    }
  } catch {}
  return [];
}

function saveCreatedRoomsToStorage(rooms: FeedRoomData[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.CREATED_ROOMS, JSON.stringify(rooms));
  } catch {}
}

function getActiveUserId(explicitUserId?: string): string {
  if (explicitUserId && explicitUserId !== 'user-current' && explicitUserId !== 'current_user') {
    return explicitUserId;
  }
  if (auth?.currentUser?.uid) {
    return auth.currentUser.uid;
  }
  if (typeof window !== 'undefined') {
    try {
      const authSession = localStorage.getItem('ketabgap_auth_session');
      if (authSession) {
        const parsed = JSON.parse(authSession);
        if (parsed?.user?.id) return parsed.user.id;
      }
      const sessionUser = sessionStorage.getItem('ketabgap_user');
      if (sessionUser) {
        const parsed = JSON.parse(sessionUser);
        if (parsed?.id) return parsed.id;
      }
    } catch {}
  }
  return 'user_sara_ahmadi';
}

// Reactive stores initialized from localStorage
let createdRoomsCache: FeedRoomData[] = loadCreatedRoomsFromStorage();
const deletedRoomsStore = loadSetFromStorage(STORAGE_KEYS.DELETED_ROOMS);
const followedRoomsStore = loadSetFromStorage(STORAGE_KEYS.FOLLOWED_ROOMS);
const bookmarkedRoomsStore = loadSetFromStorage(STORAGE_KEYS.BOOKMARKED_ROOMS);
const likedRoomsStore = loadSetFromStorage(STORAGE_KEYS.LIKED_ROOMS);
const joinedRoomsStore = loadSetFromStorage(STORAGE_KEYS.JOINED_ROOMS);
const firestoreRoomIds = new Set<string>();

function getMergedBaseRooms(firestoreRooms: FeedRoomData[] = []): FeedRoomData[] {
  const roomMap = new Map<string, FeedRoomData>();
  const seedRemoved = isLocalSeedDataRemoved();

  // 1. Seed baseline rooms if seed data has not been removed by admin
  if (!seedRemoved) {
    for (const r of MOCK_ROOMS) {
      if (deletedRoomsStore.has(r.id)) continue;
      roomMap.set(r.id, r);
    }
  }

  // 2. Overlay locally created rooms
  for (const r of createdRoomsCache) {
    if (seedRemoved && r.isSeed) continue;
    if (deletedRoomsStore.has(r.id)) continue;
    roomMap.set(r.id, r);
  }

  // 3. Overlay authoritative Firestore rooms
  for (const r of firestoreRooms) {
    if (r && r.id && r.title && r.hostUser) {
      if (seedRemoved && r.isSeed) continue;
      if (deletedRoomsStore.has(r.id)) continue;
      roomMap.set(r.id, r);
    }
  }

  return Array.from(roomMap.values());
}

export interface FeedQueryOptions {
  topicId?: string | null;
  status?: 'all' | 'live' | 'scheduled' | 'ended' | 'completed';
}

export class RoomService {
  public static isSeedDataRemoved(): boolean {
    return isLocalSeedDataRemoved();
  }

  public static setSeedDataRemoved(removed: boolean): void {
    setLocalSeedDataRemoved(removed);
  }

  /**
   * Fetches a single room by ID from local cache or Firestore (for server cold-boot rehydration)
   */
  public static async getRoomById(roomId: string): Promise<FeedRoomData | null> {
    if (deletedRoomsStore.has(roomId)) return null;
    const localMatch = getMergedBaseRooms().find((r) => r.id === roomId) || null;
    if (appConfig.isFirebaseConfigured && db && (await ensureFirestoreReachable())) {
      try {
        const snap = await withFirestoreTimeout(getDoc(doc(db, 'rooms', roomId)), 2500);
        if (snap.exists()) {
          if (deletedRoomsStore.has(snap.id)) return null;
          firestoreRoomIds.add(snap.id);
          return normalizeRoomAvatars({
            id: snap.id,
            ...snap.data(),
          } as unknown as FeedRoomData);
        }
      } catch {}
    }
    return localMatch;
  }

  /**
   * Fetches gathering rooms for the home feed with ranking:
   * Prioritizes: 1. Live rooms, 2. Scheduled rooms, 3. Completed rooms by date
   */
  public static async getFeedRooms(options?: FeedQueryOptions): Promise<FeedRoomData[]> {
    let firestoreRooms: FeedRoomData[] = [];

    if (appConfig.isFirebaseConfigured && db && (await ensureFirestoreReachable())) {
      try {
        const roomsRef = collection(db, 'rooms');
        const q = query(roomsRef, where('visibility', 'in', ['public', 'unlisted', 'private']));
        const snapshot = await withFirestoreTimeout(getDocs(q), 2500);
        firestoreRooms = snapshot.docs.map((docSnap) => {
          firestoreRoomIds.add(docSnap.id);
          const data = docSnap.data();
          return normalizeRoomAvatars({
            id: docSnap.id,
            ...data,
          } as unknown as FeedRoomData);
        });
      } catch (error) {
        logger.warn('RoomService', 'Firestore query failed, using merged local/fallback repository', error);
      }
    }

    // Sync with authoritative backend room sessions (respecting admin termination, visibility & seed status)
    let backendMap = new Map<string, any>();
    if (typeof window !== 'undefined') {
      try {
        const t0 = Date.now();
        const res = await fetch(resolveApiUrl('/api/rooms?includeHidden=true'));
        const t1 = Date.now();
        if (res.ok) {
          const data = await res.json();
          LiveAudioService.updateServerTimeOffset(data?.serverTime, t1 - t0);
          if (typeof data.seedPurged === 'boolean') {
            setLocalSeedDataRemoved(data.seedPurged);
          }
          if (Array.isArray(data.deletedRoomIds)) {
            let added = false;
            for (const delId of data.deletedRoomIds) {
              if (typeof delId === 'string' && delId && !deletedRoomsStore.has(delId)) {
                deletedRoomsStore.add(delId);
                added = true;
              }
            }
            if (added) {
              saveSetToStorage(STORAGE_KEYS.DELETED_ROOMS, deletedRoomsStore);
            }
          }
          if (Array.isArray(data.rooms)) {
            for (const s of data.rooms) {
              if (!deletedRoomsStore.has(s.roomId)) {
                backendMap.set(s.roomId, s);
              }
            }
          }
        }
      } catch {}
    }

    let rooms = getMergedBaseRooms(firestoreRooms);
    const seedRemoved = isLocalSeedDataRemoved();

    if (backendMap.size > 0) {
      const existingIds = new Set(rooms.map((r) => r.id));
      rooms = rooms
        .map((r) => {
          const bSession = backendMap.get(r.id);
          if (!bSession) return r;
          const normalizedStatus =
            bSession.status === 'completed' ? 'ended' : bSession.status || r.status;
          return {
            ...r,
            status: normalizedStatus,
            visibility: bSession.visibility || r.visibility || 'public',
            capacity: typeof bSession.capacity === 'number' ? bSession.capacity : r.capacity,
            scheduledStartTime: bSession.scheduledStartTime || r.scheduledStartTime,
            startedAt: bSession.startedAt || r.startedAt || r.actualStartTime || null,
            actualStartTime: bSession.startedAt || r.actualStartTime || r.startedAt || null,
            endedAt: bSession.endedAt || r.endedAt || r.endTime || null,
            endTime: bSession.endedAt || r.endTime || r.endedAt || null,
            durationMinutes:
              typeof bSession.durationMinutes === 'number'
                ? bSession.durationMinutes
                : r.durationMinutes,
            durationSeconds:
              typeof bSession.durationSeconds === 'number'
                ? bSession.durationSeconds
                : r.durationSeconds,
            updatedAt: bSession.updatedAt || r.updatedAt,
            isPrivatePaid: Boolean(bSession.isPrivatePaid ?? r.isPrivatePaid),
            entryFee: typeof bSession.entryFee === 'number' ? bSession.entryFee : r.entryFee,
            commissionRate: typeof bSession.commissionRate === 'number' ? bSession.commissionRate : (r.commissionRate ?? 0),
            paidParticipantIds: Array.isArray(bSession.paidParticipantIds) ? bSession.paidParticipantIds : r.paidParticipantIds,
            moderationPolicyAcceptedAt: bSession.moderationPolicyAcceptedAt || r.moderationPolicyAcceptedAt,
          };
        })
        .filter((r) => r.visibility !== 'hidden' && r.status !== 'cancelled' && !deletedRoomsStore.has(r.id));

      // Include backend-created rooms (e.g. paid private rooms created in another browser tab) not yet in local/Firestore cache
      for (const bSession of backendMap.values()) {
        if (existingIds.has(bSession.roomId)) continue;
        if (seedRemoved && bSession.isSeed) continue;
        if (deletedRoomsStore.has(bSession.roomId)) continue;
        if (bSession.visibility === 'hidden' || bSession.status === 'cancelled') continue;
        const hostSpeaker = Array.isArray(bSession.speakers) && bSession.speakers.length > 0 ? bSession.speakers[0] : null;
        const hostId = bSession.hostId || hostSpeaker?.id || 'user_host';
        const hostUser = {
          id: hostId,
          displayName: hostSpeaker?.displayName || 'میزبان لایبروم',
          username: hostSpeaker?.username || 'libroom_host',
          photoURL: resolvePredefinedAvatar(hostSpeaker?.photoURL, hostId),
        };
        const normalizedStatus =
          bSession.status === 'completed' ? 'ended' : bSession.status || 'scheduled';
        rooms.push({
          id: bSession.roomId,
          creatorId: bSession.hostId || hostUser.id,
          creatorSnapshot: hostUser,
          hostUser,
          bookId: bSession.bookId || 'book-custom',
          bookSnapshot: {
            title: bSession.bookTitle || bSession.title || 'کتاب',
            authors: bSession.bookAuthor ? [bSession.bookAuthor] : [],
            coverImage: bSession.coverImageUrl || '/covers/white-nights.jpg',
          },
          topicIds: Array.isArray(bSession.topicIds) && bSession.topicIds.length > 0 ? bSession.topicIds : ['literature'],
          categoryName: bSession.categoryName || 'ادبیات',
          title: bSession.title || 'هم‌نشینی لایبروم',
          subtitle: bSession.subtitle || '',
          description: bSession.description || '',
          status: normalizedStatus,
          visibility: bSession.visibility || 'public',
          capacity: typeof bSession.capacity === 'number' ? bSession.capacity : 0,
          memberCount: (bSession.speakers?.length || 1) + (bSession.listeners?.length || 0),
          followerCount: 0,
          likesCount: 0,
          scheduledStartTime: bSession.scheduledStartTime || bSession.createdAt || new Date().toISOString(),
          timeZone: bSession.timeZone,
          startedAt: bSession.startedAt || null,
          actualStartTime: bSession.startedAt || null,
          endedAt: bSession.endedAt || null,
          endTime: bSession.endedAt || null,
          durationMinutes: typeof bSession.durationMinutes === 'number' ? bSession.durationMinutes : undefined,
          durationSeconds: typeof bSession.durationSeconds === 'number' ? bSession.durationSeconds : undefined,
          coverImageUrl: bSession.coverImageUrl || '/covers/white-nights.jpg',
          isPrivatePaid: Boolean(bSession.isPrivatePaid),
          entryFee: typeof bSession.entryFee === 'number' ? bSession.entryFee : 0,
          commissionRate: typeof bSession.commissionRate === 'number' ? bSession.commissionRate : 0,
          paidParticipantIds: Array.isArray(bSession.paidParticipantIds) ? bSession.paidParticipantIds : [],
          moderationPolicyAcceptedAt: bSession.moderationPolicyAcceptedAt,
          activityText: '',
          friendsText: '',
          friendsAvatars: [],
          createdAt: bSession.createdAt || new Date().toISOString(),
          updatedAt: bSession.updatedAt,
        });
      }
    } else {
      rooms = rooms.filter((r) => r.visibility !== 'hidden' && r.status !== 'cancelled');
    }

    if (options?.topicId) {
      rooms = rooms.filter((r) => r.topicIds?.includes(options.topicId!));
    }

    if (options?.status && options.status !== 'all') {
      if (options.status === 'ended' || options.status === 'completed') {
        rooms = rooms.filter((r) => r.status === 'ended' || r.status === 'completed');
      } else {
        rooms = rooms.filter((r) => r.status === options.status);
      }
    }

    // Attach user reactive state (followed, bookmarked, liked)
    rooms = rooms.map((room) => {
      const isFollowed = followedRoomsStore.has(room.id) || Boolean(room.isFollowed);
      const isBookmarked = bookmarkedRoomsStore.has(room.id) || Boolean(room.isBookmarked);
      const isLiked = likedRoomsStore.has(room.id) || Boolean(room.isLiked);
      return normalizeRoomAvatars({
        ...room,
        isFollowed,
        isBookmarked,
        isLiked,
        followerCount:
          followedRoomsStore.has(room.id) && !room.isFollowed
            ? (room.followerCount || 0) + 1
            : room.followerCount || 0,
        likesCount:
          likedRoomsStore.has(room.id) && !room.isLiked
            ? (room.likesCount || 0) + 1
            : room.likesCount || 0,
        memberCount: joinedRoomsStore.has(room.id) ? (room.memberCount || 0) + 1 : room.memberCount || 0,
      });
    });

    return this.rankRooms(rooms);
  }

  /**
   * Room Ranking Strategy:
   * 1. Live status gets highest priority (immediate engagement)
   * 2. Scheduled upcoming rooms
   * 3. Completed/Ended rooms ordered by most recent first
   */
  private static rankRooms(rooms: FeedRoomData[]): FeedRoomData[] {
    return rooms.sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;

      if (a.status === 'scheduled' && b.status !== 'scheduled') return -1;
      if (b.status === 'scheduled' && a.status !== 'scheduled') return 1;

      const aFollowed = followedRoomsStore.has(a.id);
      const bFollowed = followedRoomsStore.has(b.id);
      if (aFollowed && !bFollowed) return -1;
      if (bFollowed && !aFollowed) return 1;

      // For ended/completed rooms, sort newest first
      if (a.status === 'ended' || a.status === 'completed') {
        return (
          new Date(b.scheduledStartTime || b.createdAt).getTime() -
          new Date(a.scheduledStartTime || a.createdAt).getTime()
        );
      }

      return (
        new Date(a.scheduledStartTime || a.createdAt).getTime() -
        new Date(b.scheduledStartTime || b.createdAt).getTime()
      );
    });
  }

  /**
   * Toggle follow state for a room (Alerts subscription)
   */
  public static toggleFollowRoom(roomId: string, userId?: string): boolean {
    const resolvedUserId = getActiveUserId(userId);
    const isCurrentlyFollowed = followedRoomsStore.has(roomId);

    if (isCurrentlyFollowed) {
      followedRoomsStore.delete(roomId);
    } else {
      followedRoomsStore.add(roomId);
    }
    saveSetToStorage(STORAGE_KEYS.FOLLOWED_ROOMS, followedRoomsStore);

    const isNowFollowed = !isCurrentlyFollowed;

    // Persist to Firestore if authenticated and reachable
    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser) {
      const uid = auth.currentUser.uid;
      const followId = `${uid}_${roomId}`;
      const followRef = doc(db, 'room_follows', followId);
      if (isNowFollowed) {
        setDoc(followRef, {
          id: followId,
          userId: uid,
          roomId,
          createdAt: new Date().toISOString(),
        }).catch((error) => {
          logger.warn('RoomService', 'Firestore room_follows sync deferred', error);
        });
      } else {
        deleteDoc(followRef).catch((error) => {
          logger.warn('RoomService', 'Firestore room_follows delete deferred', error);
        });
      }

      if (firestoreRoomIds.has(roomId)) {
        const roomRef = doc(db, 'rooms', roomId);
        updateDoc(roomRef, {
          followerCount: increment(isNowFollowed ? 1 : -1),
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    }

    if (isNowFollowed) {
      const targetRoom = getMergedBaseRooms().find((r) => r.id === roomId);
      if (targetRoom) {
        ActivityService.logActivity({
          userId: resolvedUserId,
          type: 'followed_room',
          targetId: roomId,
          targetTitle: targetRoom.title,
        }).catch(() => {});
      }
    }

    // Synchronize with server-authoritative notification manager
    if (typeof window !== 'undefined') {
      const endpoint = isNowFollowed ? `/api/rooms/${roomId}/follow` : `/api/rooms/${roomId}/unfollow`;
      fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: resolvedUserId }),
      }).catch(() => {});
    }

    return isNowFollowed;
  }

  /**
   * Toggle bookmark state for a room
   */
  public static toggleBookmarkRoom(roomId: string, userId?: string): boolean {
    const _resolvedUserId = getActiveUserId(userId);
    const isCurrentlyBookmarked = bookmarkedRoomsStore.has(roomId);

    if (isCurrentlyBookmarked) {
      bookmarkedRoomsStore.delete(roomId);
    } else {
      bookmarkedRoomsStore.add(roomId);
    }
    saveSetToStorage(STORAGE_KEYS.BOOKMARKED_ROOMS, bookmarkedRoomsStore);

    const isNowBookmarked = !isCurrentlyBookmarked;

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser) {
      const uid = auth.currentUser.uid;
      const bookmarkId = `room_${roomId}`;
      const bookmarkRef = doc(db, 'users', uid, 'bookmarks', bookmarkId);
      if (isNowBookmarked) {
        setDoc(bookmarkRef, {
          id: bookmarkId,
          userId: uid,
          targetType: 'room',
          targetId: roomId,
          createdAt: new Date().toISOString(),
        }).catch(() => {});
      } else {
        deleteDoc(bookmarkRef).catch(() => {});
      }
    }

    return isNowBookmarked;
  }

  /**
   * Toggle like state for a room
   */
  public static toggleLikeRoom(roomId: string, _userId?: string): boolean {
    const isCurrentlyLiked = likedRoomsStore.has(roomId);
    if (isCurrentlyLiked) {
      likedRoomsStore.delete(roomId);
    } else {
      likedRoomsStore.add(roomId);
    }
    saveSetToStorage(STORAGE_KEYS.LIKED_ROOMS, likedRoomsStore);

    const isNowLiked = !isCurrentlyLiked;

    if (appConfig.isFirebaseConfigured && db && isFirestoreReachable && auth?.currentUser && firestoreRoomIds.has(roomId)) {
      const roomRef = doc(db, 'rooms', roomId);
      updateDoc(roomRef, {
        likesCount: increment(isNowLiked ? 1 : -1),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }

    return isNowLiked;
  }

  /**
   * Check states
   */
  public static isRoomBookmarked(roomId: string): boolean {
    return bookmarkedRoomsStore.has(roomId);
  }

  public static isRoomFollowed(roomId: string): boolean {
    return followedRoomsStore.has(roomId);
  }

  public static isRoomLiked(roomId: string): boolean {
    return likedRoomsStore.has(roomId);
  }

  /**
   * Join an active gathering room as participant
   */
  public static async joinRoom(roomId: string, userId?: string): Promise<boolean> {
    const resolvedUserId = getActiveUserId(userId);
    joinedRoomsStore.add(roomId);
    saveSetToStorage(STORAGE_KEYS.JOINED_ROOMS, joinedRoomsStore);

    if (typeof window !== 'undefined') {
      fetch(resolveApiUrl(`/api/rooms/${roomId}/join`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: resolvedUserId }),
      }).catch(() => {});
    }
    return true;
  }

  /**
   * Leave a gathering room
   */
  public static async leaveRoom(roomId: string, userId?: string): Promise<boolean> {
    const resolvedUserId = getActiveUserId(userId);
    joinedRoomsStore.delete(roomId);
    saveSetToStorage(STORAGE_KEYS.JOINED_ROOMS, joinedRoomsStore);

    if (typeof window !== 'undefined') {
      fetch(resolveApiUrl(`/api/rooms/${roomId}/leave`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: resolvedUserId }),
      }).catch(() => {});
    }
    return true;
  }

  /**
   * Create a new room, persist to localStorage, backend server, and Firestore
   */
  public static createRoom(newRoom: Omit<FeedRoomData, 'id' | 'createdAt'>, userId?: string): FeedRoomData {
    const nowIso = new Date().toISOString();
    const creatorUid = auth?.currentUser?.uid || getActiveUserId(userId || newRoom.creatorId);
    const isPrivatePaid = Boolean(newRoom.isPrivatePaid || newRoom.visibility === 'private');
    const resolvedEntryFee = isPrivatePaid ? Math.round(Number(newRoom.entryFee || 0)) : 0;
    const resolvedTimeZone =
      newRoom.timeZone ||
      (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Asia/Tehran');
    const initialStartedAt = newRoom.status === 'live' ? (newRoom.startedAt || newRoom.actualStartTime || nowIso) : null;

    const created: FeedRoomData = normalizeRoomAvatars({
      ...newRoom,
      id: `room-${Date.now()}`,
      creatorId: creatorUid,
      visibility: isPrivatePaid ? 'private' : (newRoom.visibility || 'public'),
      isPrivatePaid,
      entryFee: resolvedEntryFee,
      commissionRate: 0,
      paidParticipantIds: [],
      timeZone: resolvedTimeZone,
      startedAt: initialStartedAt,
      actualStartTime: initialStartedAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    createdRoomsCache = [created, ...createdRoomsCache];
    saveCreatedRoomsToStorage(createdRoomsCache);

    // Log user activity
    ActivityService.logActivity({
      userId: creatorUid,
      type: 'created_room',
      targetId: created.id,
      targetTitle: created.title,
    }).catch(() => {});

    const persistToFirestore = async (authoritativeStartedAt: string | null) => {
      if (!appConfig.isFirebaseConfigured || !db || !auth?.currentUser) return;
      const reachable = await ensureFirestoreReachable();
      if (!reachable) return;

      const firestorePayload = {
        id: created.id,
        creatorId: auth.currentUser.uid,
        hostUser: created.hostUser,
        bookId: created.bookId || 'book-white-nights',
        bookSnapshot: created.bookSnapshot || { title: created.title, authors: [] },
        topicIds: created.topicIds || ['literature'],
        categoryName: created.categoryName || 'ادبیات',
        title: created.title.slice(0, 120),
        subtitle: (created.subtitle || '').slice(0, 150),
        description: (created.description || '').slice(0, 1000),
        scheduledStartTime: created.scheduledStartTime || nowIso,
        timeZone: resolvedTimeZone,
        actualStartTime: authoritativeStartedAt,
        startedAt: authoritativeStartedAt,
        status: created.status,
        visibility: created.visibility || 'public',
        isPrivatePaid: Boolean(created.isPrivatePaid),
        entryFee: created.entryFee || 0,
        commissionRate: 0,
        paidParticipantIds: [],
        capacity: typeof created.capacity === 'number' ? created.capacity : 0,
        coverImageUrl: created.coverImageUrl || '/covers/white-nights.jpg',
        memberCount: created.memberCount || 1,
        followerCount: created.followerCount || 0,
        likesCount: created.likesCount || 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setDoc(doc(db, 'rooms', created.id), firestorePayload)
        .then(() => {
          firestoreRoomIds.add(created.id);
        })
        .catch((err) => {
          logger.warn('RoomService', 'Firestore room creation deferred', err);
        });
    };

    // Synchronize with server-authoritative AudioRoomManager first so authoritative startedAt & session exist before navigation
    if (typeof window !== 'undefined') {
      const t0 = Date.now();
      const createPromise = fetch(resolveApiUrl('/api/rooms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: created.id,
          hostId: created.creatorId,
          hostUser: created.hostUser,
          title: created.title,
          subtitle: created.subtitle,
          description: created.description,
          bookId: created.bookId,
          bookTitle: created.bookSnapshot?.title || created.title,
          bookAuthor: created.bookSnapshot?.authors?.[0] || '',
          coverImageUrl: created.coverImageUrl,
          categoryName: created.categoryName,
          capacity: created.capacity,
          visibility: created.visibility,
          isPrivatePaid: created.isPrivatePaid,
          entryFee: created.entryFee,
          commissionRate: 0,
          topicIds: created.topicIds,
          scheduledStartTime: created.scheduledStartTime,
          timeZone: resolvedTimeZone,
          status: created.status,
        }),
      })
        .then(async (res) => {
          const t1 = Date.now();
          if (!res.ok) {
            await persistToFirestore(initialStartedAt);
            return;
          }
          const data = await res.json();
          LiveAudioService.updateServerTimeOffset(data?.serverTime, t1 - t0);
          const serverSession = data?.session as LiveAudioSession | undefined;
          if (serverSession) {
            LiveAudioService.cacheSession(serverSession);
            const authoritativeStart =
              serverSession.status === 'live' ? (serverSession.startedAt || initialStartedAt) : null;
            created.startedAt = authoritativeStart;
            created.actualStartTime = authoritativeStart;
            createdRoomsCache = createdRoomsCache.map((r) =>
              r.id === created.id
                ? {
                    ...r,
                    startedAt: authoritativeStart,
                    actualStartTime: authoritativeStart,
                    updatedAt: serverSession.updatedAt || nowIso,
                  }
                : r
            );
            saveCreatedRoomsToStorage(createdRoomsCache);
            await persistToFirestore(authoritativeStart);
          } else {
            await persistToFirestore(initialStartedAt);
          }
        })
        .catch(async () => {
          await persistToFirestore(initialStartedAt);
        });

      LiveAudioService.registerPendingRoomCreation(created.id, createPromise);

      // Dispatch mandatory host responsibility & moderation policy confirmation modal for paid private rooms
      if (created.isPrivatePaid) {
        window.dispatchEvent(
          new CustomEvent('ketabgap:paid-room-created-notice', {
            detail: {
              roomId: created.id,
              roomTitle: created.title,
              hostId: created.creatorId,
              entryFee: created.entryFee || 0,
            },
          })
        );
      }
    } else {
      persistToFirestore(initialStartedAt).catch(() => {});
    }

    return created;
  }

  /**
   * Synchronizes server-authoritative room lifecycle timestamps (startedAt, endedAt, durationSeconds)
   * into localStorage cache and Firestore without resetting existing timestamps.
   */
  public static syncSessionLifecycle(session: LiveAudioSession): void {
    if (!session?.roomId) return;
    const nowIso = session.updatedAt || new Date().toISOString();
    const mappedStatus = session.status === 'completed' ? 'ended' : session.status;

    let touched = false;
    createdRoomsCache = createdRoomsCache.map((r) => {
      if (r.id !== session.roomId) return r;
      touched = true;
      return {
        ...r,
        status: mappedStatus,
        title: session.title || r.title,
        subtitle: session.subtitle !== undefined ? session.subtitle : r.subtitle,
        description: session.description !== undefined ? session.description : r.description,
        scheduledStartTime: session.scheduledStartTime || r.scheduledStartTime,
        startedAt: session.startedAt || r.startedAt || r.actualStartTime || null,
        actualStartTime: session.startedAt || r.actualStartTime || r.startedAt || null,
        endedAt: session.endedAt || r.endedAt || r.endTime || null,
        endTime: session.endedAt || r.endTime || r.endedAt || null,
        durationMinutes:
          typeof session.durationMinutes === 'number'
            ? session.durationMinutes
            : r.durationMinutes,
        durationSeconds:
          typeof session.durationSeconds === 'number'
            ? session.durationSeconds
            : r.durationSeconds,
        updatedAt: nowIso,
      };
    });

    if (touched) {
      saveCreatedRoomsToStorage(createdRoomsCache);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ketabgap:rooms-updated'));
    }

    // Persist lifecycle timestamps to Firestore if current authenticated user is the host
    if (
      appConfig.isFirebaseConfigured &&
      db &&
      auth?.currentUser &&
      auth.currentUser.uid === session.hostId
    ) {
      ensureFirestoreReachable()
        .then((reachable) => {
          if (!reachable || !db || !auth?.currentUser) return;
          const updates: Record<string, unknown> = {
            status: mappedStatus,
            updatedAt: nowIso,
          };
          if (session.startedAt) {
            updates.startedAt = session.startedAt;
            updates.actualStartTime = session.startedAt;
          }
          if (session.endedAt) {
            updates.endedAt = session.endedAt;
            updates.endTime = session.endedAt;
          }
          if (typeof session.durationMinutes === 'number') {
            updates.durationMinutes = session.durationMinutes;
          }
          if (typeof session.durationSeconds === 'number') {
            updates.durationSeconds = session.durationSeconds;
          }
          if (firestoreRoomIds.has(session.roomId)) {
            updateDoc(doc(db, 'rooms', session.roomId), updates).catch(() => {});
          }
        })
        .catch(() => {});
    }
  }

  public static markLocalRoomCancelled(roomId: string): void {
    const nowIso = new Date().toISOString();
    createdRoomsCache = createdRoomsCache.map((r) =>
      r.id === roomId ? { ...r, status: 'cancelled', endedAt: r.endedAt || nowIso, endTime: r.endTime || nowIso, updatedAt: nowIso } : r
    );
    saveCreatedRoomsToStorage(createdRoomsCache);
  }

  public static markLocalRoomEnded(roomId: string): void {
    const nowIso = new Date().toISOString();
    createdRoomsCache = createdRoomsCache.map((r) =>
      r.id === roomId ? { ...r, status: 'ended', endedAt: r.endedAt || nowIso, endTime: r.endTime || nowIso, updatedAt: nowIso } : r
    );
    saveCreatedRoomsToStorage(createdRoomsCache);
  }

  /**
   * Removes a deleted room from all local caches, bookmarks/follows/joins, live session cache,
   * and records it in deletedRoomsStore so its card never reappears on the timeline.
   */
  public static purgeDeletedRoomLocally(roomId: string): void {
    if (!roomId) return;

    deletedRoomsStore.add(roomId);
    saveSetToStorage(STORAGE_KEYS.DELETED_ROOMS, deletedRoomsStore);

    const prevLen = createdRoomsCache.length;
    createdRoomsCache = createdRoomsCache.filter((r) => r.id !== roomId);
    if (createdRoomsCache.length !== prevLen) {
      saveCreatedRoomsToStorage(createdRoomsCache);
    }

    if (followedRoomsStore.delete(roomId)) {
      saveSetToStorage(STORAGE_KEYS.FOLLOWED_ROOMS, followedRoomsStore);
    }
    if (bookmarkedRoomsStore.delete(roomId)) {
      saveSetToStorage(STORAGE_KEYS.BOOKMARKED_ROOMS, bookmarkedRoomsStore);
    }
    if (likedRoomsStore.delete(roomId)) {
      saveSetToStorage(STORAGE_KEYS.LIKED_ROOMS, likedRoomsStore);
    }
    if (joinedRoomsStore.delete(roomId)) {
      saveSetToStorage(STORAGE_KEYS.JOINED_ROOMS, joinedRoomsStore);
    }

    LiveAudioService.removeCachedSession(roomId);
    firestoreRoomIds.delete(roomId);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ketabgap:rooms-updated'));
    }
  }

  /**
   * Permanently deletes a hosted room from timeline/feed, backend AudioRoomManager,
   * local caches, and Firestore so its card no longer appears anywhere.
   */
  public static async deleteHostedRoom(
    roomId: string,
    hostId?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!roomId) return { success: false, error: 'Invalid roomId' };
    const resolvedHostId = getActiveUserId(hostId);

    if (typeof window !== 'undefined') {
      try {
        const res = await fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}`), {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': resolvedHostId,
          },
          body: JSON.stringify({ hostId: resolvedHostId }),
        });
        if (res.status === 403) {
          const data = await res.json().catch(() => ({}));
          return {
            success: false,
            error: data?.error || 'تنها میزبان مجاز به حذف این اتاق است.',
          };
        }
      } catch {
        // Offline or network unreachable — continue cleaning local & Firestore state
      }
    }

    this.purgeDeletedRoomLocally(roomId);

    if (
      appConfig.isFirebaseConfigured &&
      db &&
      auth?.currentUser &&
      (await ensureFirestoreReachable())
    ) {
      const roomPath = `rooms/${roomId}`;
      try {
        const roomRef = doc(db, 'rooms', roomId);
        const snap = await withFirestoreTimeout(getDoc(roomRef), 2500);
        if (snap.exists() && snap.data()?.creatorId === auth.currentUser.uid) {
          await deleteDoc(roomRef);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, roomPath, auth.currentUser.uid, true);
        } catch (loggedErr) {
          logger.warn('RoomService', 'Firestore room deletion deferred', loggedErr);
        }
      }
    }

    return { success: true };
  }

  public static markLocalRoomPolicyAccepted(roomId: string, acceptedAt: string): void {
    createdRoomsCache = createdRoomsCache.map((r) =>
      r.id === roomId ? { ...r, moderationPolicyAcceptedAt: acceptedAt } : r
    );
    saveCreatedRoomsToStorage(createdRoomsCache);
  }

  public static markLocalRoomPaidParticipant(roomId: string, participantId: string): void {
    createdRoomsCache = createdRoomsCache.map((r) => {
      if (r.id !== roomId) return r;
      const existing = Array.isArray(r.paidParticipantIds) ? r.paidParticipantIds : [];
      if (existing.includes(participantId)) return r;
      return { ...r, paidParticipantIds: [...existing, participantId] };
    });
    saveCreatedRoomsToStorage(createdRoomsCache);
  }

  /**
   * Get rooms discussing a specific book
   */
  public static async getRoomsByBookId(bookId: string): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms();
    return all.filter(
      (r) => r.bookId === bookId || r.bookSnapshot?.title.toLowerCase().includes(bookId.toLowerCase())
    );
  }

  /**
   * Get rooms belonging to a topic
   */
  public static async getRoomsByTopicId(topicId: string): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms({ topicId });
    return all;
  }

  /**
   * Get currently active live rooms
   */
  public static async getLiveRooms(): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms({ status: 'live' });
    return all.filter((r) => r.status === 'live');
  }

  /**
   * Get upcoming scheduled rooms
   */
  public static async getScheduledRooms(): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms({ status: 'scheduled' });
    return all.filter((r) => r.status === 'scheduled');
  }

  /**
   * Get completed / ended rooms
   */
  public static async getCompletedRooms(): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms({ status: 'ended' });
    return all.filter((r) => r.status === 'ended' || r.status === 'completed');
  }

  /**
   * Get bookmarked rooms
   */
  public static async getBookmarkedRooms(): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms();
    return all.filter((r) => r.isBookmarked);
  }

  /**
   * Get followed rooms
   */
  public static async getFollowedRooms(): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms();
    return all.filter((r) => r.isFollowed);
  }

  /**
   * Get popular rooms by followers and likes
   */
  public static async getPopularRooms(): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms();
    return [...all].sort((a, b) => b.followerCount + b.likesCount - (a.followerCount + a.likesCount));
  }

  /**
   * Get recently created rooms
   */
  public static async getRecentRooms(): Promise<FeedRoomData[]> {
    const all = await this.getFeedRooms();
    return [...all].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Search rooms by query
   */
  public static async searchRooms(searchQuery: string): Promise<FeedRoomData[]> {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.trim().toLowerCase();
    const all = await this.getFeedRooms();
    return all.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q)) ||
        (r.bookSnapshot?.title && r.bookSnapshot.title.toLowerCase().includes(q)) ||
        (r.bookSnapshot?.authors && r.bookSnapshot.authors.some((a) => a.toLowerCase().includes(q))) ||
        (r.categoryName && r.categoryName.toLowerCase().includes(q)) ||
        (r.hostUser && r.hostUser.displayName.toLowerCase().includes(q))
    );
  }

  /**
   * Synchronizes host avatar/displayName in locally cached created rooms after profile edits
   */
  public static syncHostAvatar(userId: string, photoURL: string | null, displayName?: string): void {
    if (!userId) return;
    let changed = false;
    createdRoomsCache = createdRoomsCache.map((room) => {
      if (room.creatorId !== userId && room.hostUser?.id !== userId) return room;
      changed = true;
      return {
        ...room,
        hostUser: {
          ...room.hostUser,
          photoURL,
          displayName: displayName || room.hostUser.displayName,
        },
        creatorSnapshot: room.creatorSnapshot
          ? {
              ...room.creatorSnapshot,
              photoURL,
              displayName: displayName || room.creatorSnapshot.displayName,
            }
          : room.creatorSnapshot,
      };
    });
    if (changed) {
      saveCreatedRoomsToStorage(createdRoomsCache);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ketabgap:rooms-updated'));
      }
    }
  }
}

LiveAudioService.registerRoomLoader((roomId) => RoomService.getRoomById(roomId));

if (typeof window !== 'undefined') {
  window.addEventListener('ketabgap:user-profile-updated', (e: Event) => {
    const detail = (e as CustomEvent<{ id?: string; photoURL?: string | null; displayName?: string }>).detail;
    if (detail?.id) {
      RoomService.syncHostAvatar(detail.id, detail.photoURL ?? null, detail.displayName);
    }
  });

  window.addEventListener('ketabgap:session-lifecycle', (e: Event) => {
    const detail = (e as CustomEvent<{ type?: string; session?: LiveAudioSession }>).detail;
    if (detail?.session) {
      RoomService.syncSessionLifecycle(detail.session);
    }
  });
}
