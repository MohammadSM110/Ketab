/**
 * KetabGap - Authoritative Live Audio Room Server Manager
 * Maintains real-time room sessions, speaking permissions, host moderation, and multi-user WebSockets.
 */

import fs from 'fs';
import path from 'path';
import { WebSocket } from 'ws';
import {
  LiveAudioSession,
  AudioParticipant,
  SpeakingRequest,
  InRoomChatMessage,
  RoomReaction,
  RoomSessionStatus,
} from '../types/audio';
import { UserSnapshot } from '../types';
import { MOCK_ROOMS } from '../services/mock/mockFeedData';
import { resolvePredefinedAvatar } from '../core/config/avatars';

const getRoomsPersistenceFile = () =>
  path.resolve(process.env.KETABGAP_ROOMS_FILE || '.ketabgap-rooms.json');

function isValidIsoString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length >= 10 && !Number.isNaN(new Date(val).getTime());
}

interface ClientConnection {
  socket: WebSocket;
  userId: string;
  roomId: string;
  requestedRoomId?: string;
  userName: string;
}

export class AudioRoomManager {
  private static sessions: Map<string, LiveAudioSession> = new Map();
  private static connections: Set<ClientConnection> = new Set();
  private static seedPurged = false;
  private static deletedRoomIds: Set<string> = new Set();
  private static onSessionStartedCallback: ((roomId: string) => void) | null = null;
  private static onSessionCompletedCallback: ((roomId: string) => void) | null = null;
  private static onSessionCancelledCallback: ((roomId: string, reason?: string) => void) | null = null;
  private static userAccessChecker:
    | ((userId: string) => { allowed: boolean; reason?: string })
    | null = null;

  public static setOnSessionStartedCallback(cb: ((roomId: string) => void) | null): void {
    this.onSessionStartedCallback = cb;
  }

  public static setOnSessionCompletedCallback(cb: ((roomId: string) => void) | null): void {
    this.onSessionCompletedCallback = cb;
  }

  public static setOnSessionCancelledCallback(
    cb: ((roomId: string, reason?: string) => void) | null
  ): void {
    this.onSessionCancelledCallback = cb;
  }

  public static setUserAccessChecker(
    cb: ((userId: string) => { allowed: boolean; reason?: string }) | null
  ): void {
    this.userAccessChecker = cb;
  }

  static {
    // Pre-populate initial authoritative completed sessions matching the 21 seed rooms,
    // then overlay persisted rooms and lifecycle timestamps from disk.
    this.initDefaultSessions();
    this.loadFromDisk();
  }

  public static reloadFromDisk(): void {
    this.sessions.clear();
    this.seedPurged = false;
    this.deletedRoomIds.clear();
    this.initDefaultSessions();
    this.loadFromDisk();
  }

  private static loadFromDisk(): void {
    try {
      const filePath = getRoomsPersistenceFile();
      if (!fs.existsSync(filePath)) return;
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (raw && typeof raw === 'object') {
        if (Array.isArray(raw.deletedRoomIds)) {
          for (const delId of raw.deletedRoomIds) {
            if (typeof delId === 'string' && delId.trim()) {
              this.deletedRoomIds.add(delId);
              this.sessions.delete(delId);
            }
          }
        }
        if (raw.seedPurged === true) {
          this.seedPurged = true;
          for (const [id, session] of this.sessions.entries()) {
            if (session.isSeed) {
              this.sessions.delete(id);
            }
          }
        }
        const list = Array.isArray(raw.sessions) ? raw.sessions : [];
        for (const item of list) {
          if (!item || !item.roomId || !item.hostId) continue;
          if (this.seedPurged && item.isSeed) continue;
          if (this.deletedRoomIds.has(item.roomId)) continue;
          const normalizedStatus: RoomSessionStatus =
            item.status === 'ended' ? 'completed' : (item.status || 'scheduled');
          const cleanSpeakers: AudioParticipant[] = Array.isArray(item.speakers)
            ? item.speakers.map((sp: AudioParticipant) => ({
                ...sp,
                photoURL: resolvePredefinedAvatar(sp.photoURL, sp.id),
                isSpeaking: false,
                audioLevel: 0,
                isMuted: true,
              }))
            : [];
          let durationSeconds =
            typeof item.durationSeconds === 'number' ? item.durationSeconds : undefined;
          let durationMinutes =
            typeof item.durationMinutes === 'number' ? item.durationMinutes : undefined;
          if (
            normalizedStatus === 'completed' &&
            durationSeconds === undefined &&
            isValidIsoString(item.startedAt) &&
            isValidIsoString(item.endedAt)
          ) {
            const diffSec = Math.max(
              0,
              Math.floor(
                (new Date(item.endedAt).getTime() - new Date(item.startedAt).getTime()) / 1000
              )
            );
            durationSeconds = diffSec;
            if (durationMinutes === undefined) {
              durationMinutes = diffSec > 0 ? Math.max(1, Math.round(diffSec / 60)) : 0;
            }
          }

          const hydrated: LiveAudioSession = {
            ...item,
            status: normalizedStatus,
            startedAt:
              normalizedStatus === 'scheduled'
                ? undefined
                : isValidIsoString(item.startedAt)
                ? item.startedAt
                : undefined,
            endedAt:
              normalizedStatus === 'completed' || normalizedStatus === 'cancelled'
                ? isValidIsoString(item.endedAt)
                  ? item.endedAt
                  : undefined
                : undefined,
            durationSeconds,
            durationMinutes,
            speakers: cleanSpeakers,
            listeners: [],
            speakingRequests: [],
            chatMessages: Array.isArray(item.chatMessages) ? item.chatMessages : [],
          };
          this.sessions.set(hydrated.roomId, hydrated);
        }
      }
    } catch {
      // Ignore corrupted disk cache
    }
  }

  private static saveToDisk(): void {
    try {
      const filePath = getRoomsPersistenceFile();
      const tempPath = `${filePath}.tmp`;
      const payload = JSON.stringify(
        {
          seedPurged: this.seedPurged,
          deletedRoomIds: Array.from(this.deletedRoomIds),
          sessions: Array.from(this.sessions.values()).map((s) => ({
            ...s,
            listeners: [],
            speakingRequests: [],
            speakers: s.speakers.map((sp) => ({
              ...sp,
              isSpeaking: false,
              audioLevel: 0,
            })),
          })),
        },
        null,
        2
      );
      fs.writeFileSync(tempPath, payload, 'utf-8');
      fs.renameSync(tempPath, filePath);
    } catch {
      // Ignore write errors on read-only FS
    }
  }

  private static initDefaultSessions() {
    MOCK_ROOMS.forEach((room) => {
      const hostParticipant: AudioParticipant = {
        id: room.creatorId,
        displayName: room.hostUser.displayName,
        username: room.hostUser.username || room.creatorId,
        photoURL: resolvePredefinedAvatar(room.hostUser.photoURL, room.creatorId),
        role: 'host',
        isMuted: true,
        isSpeaking: false,
        audioLevel: 0,
        hasHandRaised: false,
        joinedAt: room.actualStartTime || room.scheduledStartTime,
      };

      const session: LiveAudioSession = {
        roomId: room.id,
        status: 'completed',
        hostId: room.creatorId,
        title: room.title,
        subtitle: room.subtitle,
        description: room.description,
        bookTitle: room.bookSnapshot?.title || room.title,
        bookAuthor: room.bookSnapshot?.authors?.[0] || 'نویسنده',
        bookId: room.bookId,
        coverImageUrl: room.coverImageUrl,
        categoryName: room.categoryName,
        topicIds: room.topicIds,
        capacity: room.capacity || 100,
        visibility: 'public',
        bannedUserIds: [],
        scheduledStartTime: room.scheduledStartTime,
        startedAt: room.actualStartTime || room.scheduledStartTime,
        endedAt: room.endTime || new Date(new Date(room.scheduledStartTime).getTime() + (room.durationMinutes || 80) * 60 * 1000).toISOString(),
        durationMinutes: room.durationMinutes || 80,
        durationSeconds: (room.durationMinutes || 80) * 60,
        sessionSummary: room.sessionSummary,
        isSeed: true,
        speakers: [hostParticipant],
        listeners: [],
        speakingRequests: [],
        chatMessages: room.sessionSummary
          ? [
              {
                id: `msg-summary-${room.id}`,
                roomId: room.id,
                senderId: room.creatorId,
                senderName: room.hostUser.displayName,
                senderAvatar: room.hostUser.photoURL || '',
                text: `خلاصه روم برگزارشده: ${room.sessionSummary}`,
                time: 'پایان روم',
                isHost: true,
                timestamp: new Date(room.endTime || room.scheduledStartTime).getTime(),
              },
            ]
          : [],
      };

      this.sessions.set(session.roomId, session);
    });
  }

  public static isSeedPurged(): boolean {
    return this.seedPurged;
  }

  public static purgeSeedSessions(): number {
    let removed = 0;
    for (const [id, session] of this.sessions.entries()) {
      if (session.isSeed) {
        this.sessions.delete(id);
        removed++;
      }
    }
    this.seedPurged = true;
    this.saveToDisk();
    return removed;
  }

  public static restoreSeedSessions(): number {
    this.seedPurged = false;
    MOCK_ROOMS.forEach((r) => this.deletedRoomIds.delete(r.id));
    this.initDefaultSessions();
    this.saveToDisk();
    return MOCK_ROOMS.length;
  }

  public static getDeletedRoomIds(): string[] {
    return Array.from(this.deletedRoomIds);
  }

  /**
   * Retrieves or creates a room session
   */
  public static getSession(roomId: string): LiveAudioSession | null {
    if (this.deletedRoomIds.has(roomId)) return null;
    const session = this.sessions.get(roomId);
    if (session) return session;
    if (roomId === 'live' || roomId === 'room-live' || roomId === 'room_1') {
      if (this.deletedRoomIds.has('room-1-white-nights')) return null;
      return this.sessions.get('room-1-white-nights') || null;
    }
    return null;
  }

  public static getAllSessions(): LiveAudioSession[] {
    const unique = new Map<string, LiveAudioSession>();
    this.sessions.forEach((session) => {
      if (this.seedPurged && session.isSeed) return;
      if (this.deletedRoomIds.has(session.roomId)) return;
      unique.set(session.roomId, session);
    });
    return Array.from(unique.values());
  }

  /**
   * Creates or registers a new room session from host creation
   */
  public static createSession(
    roomData: Partial<LiveAudioSession> & { roomId: string; hostId: string; hostUser: UserSnapshot }
  ): LiveAudioSession {
    const existing = this.sessions.get(roomData.roomId);
    if (existing) return existing;

    const rawStatus = roomData.status as string | undefined;
    const resolvedStatus: RoomSessionStatus =
      rawStatus === 'ended' ? 'completed' : ((rawStatus as RoomSessionStatus) || 'scheduled');

    const isPrivatePaid = Boolean(roomData.isPrivatePaid || roomData.visibility === 'private');
    const resolvedEntryFee = isPrivatePaid ? Math.round(Number(roomData.entryFee) || 0) : 0;

    let startedAt: string | undefined;
    if (resolvedStatus === 'scheduled') {
      startedAt = undefined;
    } else if (resolvedStatus === 'live') {
      startedAt = isValidIsoString(roomData.startedAt)
        ? roomData.startedAt
        : new Date().toISOString();
    } else if (isValidIsoString(roomData.startedAt)) {
      startedAt = roomData.startedAt;
    }

    const endedAt =
      (resolvedStatus === 'completed' || resolvedStatus === 'cancelled') &&
      isValidIsoString(roomData.endedAt)
        ? roomData.endedAt
        : undefined;

    let durationSeconds =
      typeof roomData.durationSeconds === 'number' ? roomData.durationSeconds : undefined;
    let durationMinutes =
      typeof roomData.durationMinutes === 'number' ? roomData.durationMinutes : undefined;
    if (resolvedStatus === 'completed' && startedAt && endedAt && durationSeconds === undefined) {
      const startMs = new Date(startedAt).getTime();
      const endMs = new Date(endedAt).getTime();
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
        durationSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
        if (durationMinutes === undefined) {
          durationMinutes = durationSeconds > 0 ? Math.max(1, Math.round(durationSeconds / 60)) : 0;
        }
      }
    }

    const newSession: LiveAudioSession = {
      roomId: roomData.roomId,
      status: resolvedStatus,
      hostId: roomData.hostId,
      title: roomData.title || 'هم‌نشینی لایبروم',
      subtitle: roomData.subtitle || '',
      description: roomData.description || '',
      bookTitle: roomData.bookTitle || '',
      bookAuthor: roomData.bookAuthor || '',
      bookId: roomData.bookId || '',
      coverImageUrl: roomData.coverImageUrl || '/covers/white-nights.jpg',
      categoryName: roomData.categoryName || 'ادبیات',
      topicIds: Array.isArray(roomData.topicIds) ? [...roomData.topicIds] : [],
      capacity: typeof roomData.capacity === 'number' ? roomData.capacity : 0,
      visibility: isPrivatePaid ? 'private' : (roomData.visibility || 'public'),
      isPrivatePaid,
      entryFee: resolvedEntryFee,
      commissionRate: 0,
      paidParticipantIds: Array.isArray(roomData.paidParticipantIds) ? [...roomData.paidParticipantIds] : [],
      moderationPolicyAcceptedAt: roomData.moderationPolicyAcceptedAt,
      bannedUserIds: Array.isArray(roomData.bannedUserIds) ? [...roomData.bannedUserIds] : [],
      scheduledStartTime: roomData.scheduledStartTime || new Date().toISOString(),
      timeZone: roomData.timeZone || 'Asia/Tehran',
      startedAt,
      endedAt,
      durationMinutes,
      durationSeconds,
      updatedAt: new Date().toISOString(),
      speakers: [
        {
          ...roomData.hostUser,
          photoURL: resolvePredefinedAvatar(roomData.hostUser.photoURL, roomData.hostUser.id || roomData.hostId),
          role: 'host',
          isMuted: false,
          isSpeaking: false,
          audioLevel: 0,
          hasHandRaised: false,
          joinedAt: new Date().toISOString(),
        },
      ],
      listeners: [],
      speakingRequests: [],
      chatMessages: [],
    };

    this.sessions.set(newSession.roomId, newSession);
    this.saveToDisk();
    return newSession;
  }

  /**
   * Authoritative, idempotent Host Start Session transition.
   * Sets permanent `startedAt` using server clock exactly once when transitioning into `live`.
   */
  public static startSession(
    roomId: string,
    userId: string
  ): {
    success: boolean;
    alreadyStarted?: boolean;
    session?: LiveAudioSession;
    serverTime: number;
    statusCode?: number;
    error?: string;
  } {
    const serverTime = Date.now();
    const session = this.getSession(roomId);
    if (!session) {
      return { success: false, statusCode: 404, serverTime, error: 'Room not found' };
    }
    if (session.hostId !== userId) {
      return {
        success: false,
        statusCode: 403,
        serverTime,
        error: 'Unauthorized: Only the host can start this session',
      };
    }
    if (session.status === 'completed' || session.status === 'cancelled') {
      return {
        success: false,
        statusCode: 400,
        serverTime,
        error: 'امکان آغاز مجدد روم پایان‌یافته یا لغوشده وجود ندارد.',
      };
    }

    // Idempotent guard: never overwrite original startedAt once live
    if (session.status === 'live' && isValidIsoString(session.startedAt)) {
      return {
        success: true,
        alreadyStarted: true,
        session,
        serverTime,
      };
    }

    const nowIso = new Date(serverTime).toISOString();
    session.status = 'live';
    if (!isValidIsoString(session.startedAt)) {
      session.startedAt = nowIso;
    }
    session.updatedAt = nowIso;
    this.saveToDisk();

    if (this.onSessionStartedCallback) {
      try {
        this.onSessionStartedCallback(session.roomId);
      } catch {}
    }

    this.broadcastToRoom(session.roomId, {
      type: 'session_started',
      roomId: session.roomId,
      session,
      serverTime,
    });

    return {
      success: true,
      alreadyStarted: false,
      session,
      serverTime,
    };
  }

  /**
   * Authoritative, idempotent Host End Session transition.
   * Sets `endedAt` and freezes `durationSeconds` and `durationMinutes`.
   */
  public static endSession(
    roomId: string,
    userId: string
  ): {
    success: boolean;
    alreadyEnded?: boolean;
    session?: LiveAudioSession;
    serverTime: number;
    statusCode?: number;
    error?: string;
  } {
    const serverTime = Date.now();
    const session = this.getSession(roomId);
    if (!session) {
      return { success: false, statusCode: 404, serverTime, error: 'Room not found' };
    }
    if (session.hostId !== userId) {
      return {
        success: false,
        statusCode: 403,
        serverTime,
        error: 'Unauthorized: Only the host can end this session',
      };
    }

    // Idempotent guard: never overwrite original endedAt or frozen duration
    if (session.status === 'completed' && isValidIsoString(session.endedAt)) {
      return {
        success: true,
        alreadyEnded: true,
        session,
        serverTime,
      };
    }

    const nowIso = new Date(serverTime).toISOString();
    session.status = 'completed';
    if (!isValidIsoString(session.endedAt)) {
      session.endedAt = nowIso;
    }
    session.updatedAt = nowIso;

    if (isValidIsoString(session.startedAt)) {
      const startMs = new Date(session.startedAt).getTime();
      const endMs = new Date(session.endedAt).getTime();
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
        const totalSeconds = Math.max(0, Math.floor((endMs - startMs) / 1000));
        session.durationSeconds = totalSeconds;
        session.durationMinutes =
          totalSeconds > 0 ? Math.max(1, Math.round(totalSeconds / 60)) : 0;
      }
    } else {
      session.durationSeconds = 0;
      session.durationMinutes = 0;
    }

    session.speakers.forEach((s) => {
      s.isSpeaking = false;
      s.audioLevel = 0;
      s.isMuted = true;
    });
    session.speakingRequests = [];

    this.saveToDisk();

    if (this.onSessionCompletedCallback) {
      try {
        this.onSessionCompletedCallback(session.roomId);
      } catch {}
    }

    this.broadcastToRoom(session.roomId, {
      type: 'session_ended',
      roomId: session.roomId,
      session,
      serverTime,
    });

    return {
      success: true,
      alreadyEnded: false,
      session,
      serverTime,
    };
  }

  public static addPaidParticipant(roomId: string, userId: string): LiveAudioSession | null {
    const session = this.getSession(roomId);
    if (!session) return null;
    if (!session.paidParticipantIds) {
      session.paidParticipantIds = [];
    }
    if (!session.paidParticipantIds.includes(userId)) {
      session.paidParticipantIds.push(userId);
      this.saveToDisk();
    }
    this.broadcastToRoom(session.roomId, {
      type: 'room_updated',
      roomId: session.roomId,
      session,
    });
    return session;
  }

  public static acknowledgeModerationPolicy(
    roomId: string,
    hostId: string
  ): { success: boolean; session?: LiveAudioSession; error?: string } {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'Room not found' };
    if (session.hostId !== hostId) {
      return { success: false, error: 'Unauthorized: Only host can acknowledge policy' };
    }
    session.moderationPolicyAcceptedAt = new Date().toISOString();
    this.saveToDisk();
    this.broadcastToRoom(session.roomId, {
      type: 'room_updated',
      roomId: session.roomId,
      session,
    });
    return { success: true, session };
  }

  private static hasOtherConnection(
    roomId: string,
    userId: string,
    excludeSocket?: WebSocket
  ): boolean {
    const canonicalRoomId = this.getSession(roomId)?.roomId || roomId;
    for (const conn of this.connections) {
      if (
        conn.socket !== excludeSocket &&
        conn.userId === userId &&
        conn.roomId === canonicalRoomId &&
        conn.socket.readyState === WebSocket.OPEN
      ) {
        return true;
      }
    }
    return false;
  }

  private static detachSocketFromRoom(
    socket: WebSocket,
    roomId?: string,
    userId?: string
  ): ClientConnection[] {
    const canonicalTarget = roomId ? this.getSession(roomId)?.roomId || roomId : undefined;
    const removed: ClientConnection[] = [];
    for (const conn of Array.from(this.connections)) {
      if (conn.socket !== socket) continue;
      if (
        canonicalTarget &&
        conn.roomId !== canonicalTarget &&
        conn.requestedRoomId !== roomId
      ) {
        continue;
      }
      if (userId && conn.userId !== userId) continue;
      this.connections.delete(conn);
      removed.push(conn);
    }
    return removed;
  }

  /**
   * Broadcasts a JSON message to all unique client sockets connected to a specific roomId
   */
  public static broadcastToRoom(roomId: string, payload: unknown, excludeSocket?: WebSocket) {
    const canonicalRoomId = this.getSession(roomId)?.roomId || roomId;
    const isObjectPayload =
      Boolean(payload) && typeof payload === 'object' && !Array.isArray(payload);
    const enrichedPayload = isObjectPayload
      ? { serverTime: Date.now(), ...(payload as Record<string, unknown>) }
      : payload;
    let canonicalMessage: string | null = null;
    const sentSockets = new Set<WebSocket>();

    for (const conn of Array.from(this.connections)) {
      if (
        conn.socket.readyState === WebSocket.CLOSING ||
        conn.socket.readyState === WebSocket.CLOSED
      ) {
        this.connections.delete(conn);
        continue;
      }

      if (
        (conn.roomId === canonicalRoomId ||
          conn.roomId === roomId ||
          conn.requestedRoomId === roomId) &&
        conn.socket !== excludeSocket &&
        !sentSockets.has(conn.socket)
      ) {
        sentSockets.add(conn.socket);
        if (conn.socket.readyState === WebSocket.OPEN) {
          try {
            if (isObjectPayload && conn.requestedRoomId && conn.requestedRoomId !== canonicalRoomId) {
              conn.socket.send(
                JSON.stringify({
                  ...(enrichedPayload as Record<string, unknown>),
                  roomId: conn.requestedRoomId,
                  canonicalRoomId,
                })
              );
            } else {
              if (canonicalMessage === null) {
                canonicalMessage = JSON.stringify(enrichedPayload);
              }
              conn.socket.send(canonicalMessage);
            }
          } catch {
            // Socket write error handled on close
          }
        }
      }
    }
  }

  /**
   * Sends a targeted message to a specific user connected in a room
   */
  public static sendToUser(roomId: string, userId: string, payload: unknown) {
    const canonicalRoomId = this.getSession(roomId)?.roomId || roomId;
    const isObjectPayload =
      Boolean(payload) && typeof payload === 'object' && !Array.isArray(payload);
    let canonicalMessage: string | null = null;
    const sentSockets = new Set<WebSocket>();

    for (const conn of Array.from(this.connections)) {
      if (
        conn.socket.readyState === WebSocket.CLOSING ||
        conn.socket.readyState === WebSocket.CLOSED
      ) {
        this.connections.delete(conn);
        continue;
      }

      if (
        (conn.roomId === canonicalRoomId ||
          conn.roomId === roomId ||
          conn.requestedRoomId === roomId) &&
        conn.userId === userId &&
        !sentSockets.has(conn.socket)
      ) {
        sentSockets.add(conn.socket);
        if (conn.socket.readyState === WebSocket.OPEN) {
          try {
            if (isObjectPayload && conn.requestedRoomId && conn.requestedRoomId !== canonicalRoomId) {
              conn.socket.send(
                JSON.stringify({
                  ...(payload as Record<string, unknown>),
                  roomId: conn.requestedRoomId,
                  canonicalRoomId,
                })
              );
            } else {
              if (canonicalMessage === null) {
                canonicalMessage = JSON.stringify(payload);
              }
              conn.socket.send(canonicalMessage);
            }
          } catch {}
        }
      }
    }
  }

  // ==========================================
  // AUTHORITATIVE HOST MANAGEMENT CONTROLS
  // ==========================================

  /**
   * Kick participant from room (Host authority)
   */
  public static kickParticipant(roomId: string, hostId: string, targetUserId: string) {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'Room not found' };
    if (session.hostId !== hostId) return { success: false, error: 'Unauthorized: Only host can kick participants' };
    if (targetUserId === hostId) return { success: false, error: 'Cannot kick the room host' };

    // Remove from speakers or listeners
    session.speakers = session.speakers.filter((s) => s.id !== targetUserId);
    session.listeners = session.listeners.filter((l) => l.id !== targetUserId);
    session.speakingRequests = session.speakingRequests.filter((r) => r.user.id !== targetUserId);

    // Notify kicked client
    this.sendToUser(session.roomId, targetUserId, {
      type: 'kicked_from_room',
      roomId: session.roomId,
      message: 'شما توسط میزبان از هم‌نشینی خارج شدید.',
    });

    // Broadcast update to the room
    this.broadcastToRoom(session.roomId, {
      type: 'participant_kicked',
      roomId: session.roomId,
      targetUserId,
      session,
    });

    return { success: true, session };
  }

  /**
   * Ban participant from room (Host authority)
   */
  public static banParticipant(roomId: string, hostId: string, targetUserId: string) {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'Room not found' };
    if (session.hostId !== hostId) return { success: false, error: 'Unauthorized: Only host can ban participants' };
    if (targetUserId === hostId) return { success: false, error: 'Cannot ban the room host' };

    if (!session.bannedUserIds) session.bannedUserIds = [];
    if (!session.bannedUserIds.includes(targetUserId)) {
      session.bannedUserIds.push(targetUserId);
      this.saveToDisk();
    }

    // Remove from participants
    session.speakers = session.speakers.filter((s) => s.id !== targetUserId);
    session.listeners = session.listeners.filter((l) => l.id !== targetUserId);
    session.speakingRequests = session.speakingRequests.filter((r) => r.user.id !== targetUserId);

    // Send banned notice to target client
    this.sendToUser(session.roomId, targetUserId, {
      type: 'kicked_from_room',
      roomId: session.roomId,
      reason: 'banned',
      message: 'شما توسط میزبان از این هم‌نشینی مسدود شدید و امکان ورود مجدد ندارید.',
    });

    // Broadcast to room
    this.broadcastToRoom(session.roomId, {
      type: 'participant_banned',
      roomId: session.roomId,
      targetUserId,
      session,
    });

    return { success: true, session };
  }

  /**
   * Force mute participant on stage (Host authority)
   */
  public static forceMuteParticipant(roomId: string, hostId: string, targetUserId: string) {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'Room not found' };
    if (session.hostId !== hostId) return { success: false, error: 'Unauthorized: Only host can force mute' };

    const speaker = session.speakers.find((s) => s.id === targetUserId);
    if (speaker) {
      speaker.isMuted = true;
      speaker.isSpeaking = false;
      speaker.audioLevel = 0;
    }

    this.sendToUser(session.roomId, targetUserId, {
      type: 'force_muted_by_host',
      roomId: session.roomId,
      message: 'میکروفون شما توسط میزبان بسته شد.',
    });

    this.broadcastToRoom(session.roomId, {
      type: 'mute_updated',
      roomId: session.roomId,
      userId: targetUserId,
      isMuted: true,
      session,
    });

    return { success: true, session };
  }

  /**
   * Transfer host role safely to another participant (Host authority)
   */
  public static transferHost(roomId: string, currentHostId: string, newHostId: string) {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'Room not found' };
    if (session.hostId !== currentHostId) return { success: false, error: 'Unauthorized: Only current host can transfer host privileges' };
    if (currentHostId === newHostId) return { success: false, error: 'Target user is already the host' };

    // Find target user in speakers or listeners
    let newHostParticipant: AudioParticipant | undefined = session.speakers.find((s) => s.id === newHostId);
    if (!newHostParticipant) {
      const listenerIdx = session.listeners.findIndex((l) => l.id === newHostId);
      if (listenerIdx !== -1) {
        newHostParticipant = session.listeners[listenerIdx];
        session.listeners.splice(listenerIdx, 1);
        session.speakers.push(newHostParticipant);
      }
    }

    if (!newHostParticipant) {
      return { success: false, error: 'Target user is not currently in this room' };
    }

    // Demote current host to speaker
    const currentHostSpeaker = session.speakers.find((s) => s.id === currentHostId);
    if (currentHostSpeaker) {
      currentHostSpeaker.role = 'speaker';
    }

    // Promote new host
    newHostParticipant.role = 'host';
    session.hostId = newHostId;
    this.saveToDisk();

    this.broadcastToRoom(session.roomId, {
      type: 'host_transferred',
      roomId: session.roomId,
      previousHostId: currentHostId,
      newHostId,
      session,
    });

    return { success: true, session };
  }

  /**
   * Edit scheduled room metadata (Host authority)
   */
  public static editRoom(roomId: string, hostId: string, updates: Partial<LiveAudioSession>) {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'Room not found' };
    if (session.hostId !== hostId) return { success: false, error: 'Unauthorized: Only host can edit room details' };
    if (session.status === 'completed' || session.status === 'cancelled') {
      return { success: false, error: 'Cannot edit ended or cancelled room' };
    }

    if (updates.title) session.title = updates.title.trim();
    if (updates.subtitle !== undefined) session.subtitle = updates.subtitle.trim();
    if (updates.description !== undefined) session.description = updates.description.trim();
    if (updates.scheduledStartTime) session.scheduledStartTime = updates.scheduledStartTime;
    if (updates.timeZone) session.timeZone = updates.timeZone;
    if (updates.capacity !== undefined) session.capacity = updates.capacity;
    if (updates.coverImageUrl) session.coverImageUrl = updates.coverImageUrl;
    if (updates.bookTitle) session.bookTitle = updates.bookTitle;
    if (updates.bookAuthor) session.bookAuthor = updates.bookAuthor;
    if (updates.categoryName) session.categoryName = updates.categoryName;
    session.updatedAt = new Date().toISOString();
    this.saveToDisk();

    this.broadcastToRoom(session.roomId, {
      type: 'room_updated',
      roomId: session.roomId,
      session,
    });

    return { success: true, session };
  }

  /**
   * Cancel room (Host authority) - supports scheduled or non-completed rooms and refunds paid participants
   */
  public static cancelRoom(roomId: string, hostId: string) {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'Room not found' };
    if (session.hostId !== hostId) return { success: false, error: 'Unauthorized: Only host can cancel room' };
    if (session.status === 'completed') {
      return { success: false, error: 'هم‌نشینی به پایان رسیده و امکان لغو آن وجود ندارد.' };
    }

    session.status = 'cancelled';
    session.endedAt = new Date().toISOString();
    session.updatedAt = session.endedAt;
    this.saveToDisk();

    if (this.onSessionCancelledCallback) {
      try {
        this.onSessionCancelledCallback(session.roomId, 'لغو توسط میزبان');
      } catch {}
    }

    this.broadcastToRoom(session.roomId, {
      type: 'room_cancelled',
      roomId: session.roomId,
      session,
    });

    return { success: true, session };
  }

  /**
   * Permanently delete a hosted room (Host authority).
   * Removes the room card/session from timeline & persistence and notifies active clients.
   */
  public static deleteRoom(
    roomId: string,
    hostId: string
  ): { success: boolean; session?: LiveAudioSession; statusCode?: number; error?: string } {
    const session = this.getSession(roomId);
    if (!session) {
      this.deletedRoomIds.add(roomId);
      this.saveToDisk();
      return { success: true };
    }

    if (session.hostId !== hostId) {
      return {
        success: false,
        statusCode: 403,
        error: 'Unauthorized: Only host can delete this room',
      };
    }

    const removedSession: LiveAudioSession = {
      ...session,
      status: session.status === 'completed' ? 'completed' : 'cancelled',
      visibility: 'hidden',
      updatedAt: new Date().toISOString(),
    };

    this.sessions.delete(session.roomId);
    this.deletedRoomIds.add(session.roomId);
    if (roomId !== session.roomId) {
      this.deletedRoomIds.add(roomId);
    }
    this.saveToDisk();

    if (this.onSessionCancelledCallback && session.status !== 'completed') {
      try {
        this.onSessionCancelledCallback(session.roomId, 'حذف توسط میزبان');
      } catch {}
    }

    this.broadcastToRoom(session.roomId, {
      type: 'room_cancelled',
      roomId: session.roomId,
      reason: 'deleted',
      message: 'این هم‌نشینی توسط میزبان حذف شد.',
      session: removedSession,
    });

    for (const conn of Array.from(this.connections)) {
      if (conn.roomId === session.roomId || conn.requestedRoomId === roomId) {
        this.connections.delete(conn);
      }
    }

    return { success: true, session: removedSession };
  }

  /**
   * Authoritative Admin Room Deletion:
   * Permanently removes any room (live, scheduled, completed, cancelled) from sessions,
   * records its ID in deletedRoomIds so it never reappears, and disconnects active sockets.
   */
  public static adminDeleteRoom(
    roomId: string
  ): {
    success: boolean;
    session?: LiveAudioSession;
    affectedParticipantIds?: string[];
    error?: string;
  } {
    const session = this.getSession(roomId);
    if (!session) {
      return { success: false, error: 'اتاق مورد نظر یافت نشد.' };
    }

    const affectedIds = new Set<string>();
    if (session.hostId) affectedIds.add(session.hostId);
    session.speakers.forEach((s) => affectedIds.add(s.id));
    session.listeners.forEach((l) => affectedIds.add(l.id));

    const nowIso = new Date().toISOString();
    const removedSession: LiveAudioSession = {
      ...session,
      status: session.status === 'completed' ? 'completed' : 'cancelled',
      visibility: 'hidden',
      updatedAt: nowIso,
    };

    this.sessions.delete(session.roomId);
    this.deletedRoomIds.add(session.roomId);
    if (roomId !== session.roomId) {
      this.deletedRoomIds.add(roomId);
    }
    this.saveToDisk();

    if (session.status === 'live' || session.status === 'scheduled') {
      const officialMessage = 'این اتاق گفت‌وگو توسط مدیریت لایبروم به طور دائمی حذف شد.';
      this.broadcastToRoom(session.roomId, {
        type: 'room_terminated_by_admin',
        roomId: session.roomId,
        reason: 'حذف توسط مدیریت',
        message: officialMessage,
        session: removedSession,
      });
      this.broadcastToRoom(session.roomId, {
        type: 'room_cancelled',
        roomId: session.roomId,
        reason: 'deleted',
        message: officialMessage,
        session: removedSession,
      });
    }

    for (const conn of Array.from(this.connections)) {
      if (conn.roomId === session.roomId || conn.requestedRoomId === roomId) {
        this.connections.delete(conn);
      }
    }

    return {
      success: true,
      session: removedSession,
      affectedParticipantIds: Array.from(affectedIds),
    };
  }

  /**
   * Authoritative Admin Room Termination:
   * Immediately terminates a live or scheduled room for all participants over WebSockets.
   */
  public static adminTerminateRoom(
    roomId: string,
    adminName: string,
    reason: string
  ): { success: boolean; session?: LiveAudioSession; affectedParticipantIds?: string[]; error?: string } {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'اتاق مورد نظر یافت نشد.' };

    const affectedIds = new Set<string>();
    if (session.hostId) affectedIds.add(session.hostId);
    session.speakers.forEach((s) => affectedIds.add(s.id));
    session.listeners.forEach((l) => affectedIds.add(l.id));

    const nowIso = new Date().toISOString();
    session.status = 'cancelled';
    session.endedAt = nowIso;
    session.terminatedByAdmin = true;
    session.terminationReason = reason;
    session.terminatedAt = nowIso;
    session.terminatedByAdminName = adminName;

    // Mute all speakers & clear active requests
    session.speakers.forEach((s) => {
      s.isMuted = true;
      s.isSpeaking = false;
      s.audioLevel = 0;
    });
    session.speakingRequests = [];
    session.updatedAt = nowIso;
    this.saveToDisk();

    const officialMessage = `این اتاق گفت‌وگو به دلیل نقض قوانین لایبروم (${reason}) توسط مدیریت سامانه بسته شد.`;

    this.broadcastToRoom(session.roomId, {
      type: 'room_terminated_by_admin',
      roomId: session.roomId,
      reason,
      adminName,
      message: officialMessage,
      session,
    });

    this.broadcastToRoom(session.roomId, {
      type: 'room_cancelled',
      roomId: session.roomId,
      message: officialMessage,
      session,
    });

    if (this.onSessionCancelledCallback) {
      try {
        this.onSessionCancelledCallback(session.roomId, reason);
      } catch {}
    }

    return {
      success: true,
      session,
      affectedParticipantIds: Array.from(affectedIds),
    };
  }

  /**
   * Authoritative Admin Room Visibility Control
   */
  public static adminSetVisibility(
    roomId: string,
    visibility: 'public' | 'unlisted' | 'hidden' | 'private'
  ): { success: boolean; session?: LiveAudioSession; error?: string } {
    const session = this.getSession(roomId);
    if (!session) return { success: false, error: 'اتاق مورد نظر یافت نشد.' };

    session.visibility = visibility;
    session.updatedAt = new Date().toISOString();
    this.saveToDisk();
    this.broadcastToRoom(session.roomId, {
      type: 'room_updated',
      roomId: session.roomId,
      session,
    });

    return { success: true, session };
  }

  /**
   * Register a new WebSocket client connection
   */
  public static handleConnection(socket: WebSocket) {
    socket.on('message', (data: string | Buffer) => {
      try {
        const parsed = JSON.parse(data.toString());
        const { type } = parsed;

        switch (type) {
          case 'join_room': {
            const { roomId, user } = parsed;
            if (!roomId || !user?.id) return;

            if (this.deletedRoomIds.has(roomId)) {
              socket.send(
                JSON.stringify({
                  type: 'join_rejected',
                  roomId,
                  reason: 'room_deleted',
                  message: 'این هم‌نشینی توسط میزبان حذف شده است.',
                })
              );
              return;
            }

            const session = this.getOrCreateSession(roomId, user);
            const canonicalRoomId = session.roomId;

            // 0. Check global platform user moderation status (suspended / banned)
            if (this.userAccessChecker) {
              const accessCheck = this.userAccessChecker(user.id);
              if (!accessCheck.allowed) {
                socket.send(
                  JSON.stringify({
                    type: 'join_rejected',
                    roomId,
                    reason: 'account_restricted',
                    message:
                      accessCheck.reason ||
                      'حساب کاربری شما در وضعیت تعلیق یا مسدودیت قرار دارد.',
                  })
                );
                return;
              }
            }

            // 1. Check if user is banned from this room
            if (session.bannedUserIds?.includes(user.id)) {
              socket.send(
                JSON.stringify({
                  type: 'join_rejected',
                  roomId,
                  reason: 'banned',
                  message: 'شما توسط میزبان از ورود به این هم‌نشینی منع شده‌اید.',
                })
              );
              return;
            }

            // 2. Check if room is cancelled or terminated by admin
            if (session.status === 'cancelled') {
              const cancelMsg = session.terminatedByAdmin
                ? `این اتاق گفت‌وگو به دلیل نقض قوانین لایبروم (${session.terminationReason || 'تخلف از مقررات'}) توسط مدیریت سامانه بسته شده است.`
                : 'این هم‌نشینی توسط میزبان لغو شده است.';
              socket.send(
                JSON.stringify({
                  type: 'room_cancelled_state',
                  roomId,
                  message: cancelMsg,
                  session,
                })
              );
              return;
            }

            // 3. Enforce paid private room entry payment for non-host participants
            const isHost = session.hostId === user.id;
            if (session.isPrivatePaid && (session.entryFee || 0) > 0 && !isHost) {
              const hasPaid = session.paidParticipantIds?.includes(user.id);
              if (!hasPaid) {
                socket.send(
                  JSON.stringify({
                    type: 'join_rejected',
                    reason: 'payment_required',
                    entryFee: session.entryFee,
                    roomId,
                    canonicalRoomId,
                    message: `ورود به این هم‌نشینی خصوصی نیازمند پرداخت ${session.entryFee?.toLocaleString('fa-IR')} تومان از کیف پول است.`,
                  })
                );
                return;
              }
            }

            // 4. Check capacity limit
            const existingSpeaker = session.speakers.find((s) => s.id === user.id);
            const existingListener = session.listeners.find((l) => l.id === user.id);
            const currentTotal = session.speakers.length + session.listeners.length;

            if (
              !isHost &&
              !existingSpeaker &&
              !existingListener &&
              session.capacity &&
              session.capacity > 0 &&
              currentTotal >= session.capacity
            ) {
              socket.send(
                JSON.stringify({
                  type: 'join_rejected',
                  roomId,
                  reason: 'capacity_full',
                  message: 'ظرفیت شرکت‌کنندگان در این هم‌نشینی تکمیل شده است.',
                })
              );
              return;
            }

            // Deduplicate prior connections on this same WebSocket before registering
            const previousConns = this.detachSocketFromRoom(socket);
            for (const prev of previousConns) {
              if (
                (prev.roomId !== canonicalRoomId || prev.userId !== user.id) &&
                !this.hasOtherConnection(prev.roomId, prev.userId, socket)
              ) {
                this.handleParticipantLeave(prev.roomId, prev.userId);
              }
            }

            // Register exactly 1 ClientConnection for this socket
            const clientConn: ClientConnection = {
              socket,
              userId: user.id,
              roomId: canonicalRoomId,
              requestedRoomId: roomId,
              userName: user.displayName || user.username || 'کاربر',
            };
            this.connections.add(clientConn);

            const normalizedJoinPhoto = resolvePredefinedAvatar(user.photoURL, user.id);

            if (isHost) {
              if (!existingSpeaker) {
                session.speakers.unshift({
                  ...user,
                  photoURL: normalizedJoinPhoto,
                  role: 'host',
                  isMuted: false,
                  isSpeaking: false,
                  audioLevel: 0,
                  hasHandRaised: false,
                  joinedAt: new Date().toISOString(),
                });
              } else {
                existingSpeaker.photoURL = normalizedJoinPhoto;
                if (user.displayName) existingSpeaker.displayName = user.displayName;
              }
            } else if (!existingSpeaker && !existingListener) {
              session.listeners.push({
                ...user,
                photoURL: normalizedJoinPhoto,
                role: 'listener',
                isMuted: true,
                isSpeaking: false,
                audioLevel: 0,
                hasHandRaised: false,
                joinedAt: new Date().toISOString(),
              });
            } else if (existingSpeaker) {
              existingSpeaker.photoURL = normalizedJoinPhoto;
              if (user.displayName) existingSpeaker.displayName = user.displayName;
            } else if (existingListener) {
              existingListener.photoURL = normalizedJoinPhoto;
              if (user.displayName) existingListener.displayName = user.displayName;
            }

            // Send initial room state to joining client with authoritative serverTime
            socket.send(
              JSON.stringify({
                type: 'room_state',
                roomId,
                canonicalRoomId,
                session,
                serverTime: Date.now(),
                isHost,
                isSpeaker: Boolean(isHost || session.speakers.some((s) => s.id === user.id)),
              })
            );

            // Broadcast updated state to other connected clients in the room
            this.broadcastToRoom(
              canonicalRoomId,
              {
                type: 'participant_joined',
                roomId: canonicalRoomId,
                session,
                user,
              },
              socket
            );
            break;
          }

          case 'leave_room': {
            const { roomId, userId } = parsed;
            if (!roomId || !userId) break;
            const canonicalRoomId = this.getSession(roomId)?.roomId || roomId;
            this.detachSocketFromRoom(socket, roomId, userId);
            if (!this.hasOtherConnection(canonicalRoomId, userId, socket)) {
              this.handleParticipantLeave(canonicalRoomId, userId);
            }
            break;
          }

          case 'start_session': {
            const { roomId, userId } = parsed;
            const result = this.startSession(roomId, userId);
            if (!result.success) {
              socket.send(
                JSON.stringify({
                  type: 'error',
                  message: result.error || 'تنها میزبان اتاق مجاز به آغاز روم است.',
                })
              );
            }
            break;
          }

          case 'end_session': {
            const { roomId, userId } = parsed;
            const result = this.endSession(roomId, userId);
            if (!result.success) {
              socket.send(
                JSON.stringify({
                  type: 'error',
                  message: result.error || 'تنها میزبان اتاق مجاز به پایان دادن روم است.',
                })
              );
            }
            break;
          }

          case 'raise_hand': {
            const { roomId, user } = parsed;
            const session = this.getSession(roomId);
            if (!session || !user?.id) return;

            // Cannot raise hand if room is ended or cancelled
            if (session.status === 'completed' || session.status === 'cancelled') return;

            if (this.userAccessChecker) {
              const accessCheck = this.userAccessChecker(user.id);
              if (!accessCheck.allowed) {
                socket.send(
                  JSON.stringify({
                    type: 'error',
                    message:
                      accessCheck.reason ||
                      'حساب کاربری شما مجاز به درخواست سخنرانی نیست.',
                  })
                );
                return;
              }
            }

            // Ensure not already in requests
            if (!session.speakingRequests.some((r) => r.user.id === user.id)) {
              session.speakingRequests.push({
                user,
                requestedAt: new Date().toISOString(),
              });
            }

            const listener = session.listeners.find((l) => l.id === user.id);
            if (listener) {
              listener.hasHandRaised = true;
            }

            this.broadcastToRoom(session.roomId, {
              type: 'speaking_requests_updated',
              roomId: session.roomId,
              speakingRequests: session.speakingRequests,
              session,
            });
            break;
          }

          case 'cancel_hand_raise': {
            const { roomId, userId } = parsed;
            const session = this.getSession(roomId);
            if (!session) return;

            session.speakingRequests = session.speakingRequests.filter((r) => r.user.id !== userId);
            const listener = session.listeners.find((l) => l.id === userId);
            if (listener) {
              listener.hasHandRaised = false;
            }

            this.broadcastToRoom(session.roomId, {
              type: 'speaking_requests_updated',
              roomId: session.roomId,
              speakingRequests: session.speakingRequests,
              session,
            });
            break;
          }

          case 'approve_speaker': {
            const { roomId, hostId, targetUserId } = parsed;
            const session = this.getSession(roomId);
            if (!session) return;

            if (session.hostId !== hostId) {
              socket.send(
                JSON.stringify({
                  type: 'error',
                  message: 'تنها میزبان مجاز به تایید دسترسی سخنران است.',
                })
              );
              return;
            }

            if (this.userAccessChecker) {
              const accessCheck = this.userAccessChecker(targetUserId);
              if (!accessCheck.allowed) {
                session.speakingRequests = session.speakingRequests.filter(
                  (r) => r.user.id !== targetUserId
                );
                socket.send(
                  JSON.stringify({
                    type: 'error',
                    message:
                      accessCheck.reason ||
                      'این کاربر به دلیل محدودیت مدیریتی مجاز به سخنرانی نیست.',
                  })
                );
                return;
              }
            }

            session.speakingRequests = session.speakingRequests.filter((r) => r.user.id !== targetUserId);

            const listenerIdx = session.listeners.findIndex((l) => l.id === targetUserId);
            let userToPromote: AudioParticipant | null = null;

            if (listenerIdx !== -1) {
              userToPromote = session.listeners[listenerIdx];
              session.listeners.splice(listenerIdx, 1);
            }

            if (userToPromote && !session.speakers.some((s) => s.id === targetUserId)) {
              session.speakers.push({
                ...userToPromote,
                role: 'speaker',
                isMuted: false,
                isSpeaking: false,
                audioLevel: 0,
                hasHandRaised: false,
              });
            }

            this.broadcastToRoom(session.roomId, {
              type: 'speaker_approved',
              roomId: session.roomId,
              targetUserId,
              session,
            });
            break;
          }

          case 'reject_speaker': {
            const { roomId, hostId, targetUserId } = parsed;
            const session = this.getSession(roomId);
            if (!session) return;

            if (session.hostId !== hostId) return;

            session.speakingRequests = session.speakingRequests.filter((r) => r.user.id !== targetUserId);
            const listener = session.listeners.find((l) => l.id === targetUserId);
            if (listener) {
              listener.hasHandRaised = false;
            }

            this.broadcastToRoom(session.roomId, {
              type: 'speaker_rejected',
              roomId: session.roomId,
              targetUserId,
              session,
            });
            break;
          }

          case 'demote_speaker': {
            const { roomId, requesterId, targetUserId } = parsed;
            const session = this.getSession(roomId);
            if (!session) return;

            const isHost = session.hostId === requesterId;
            const isSelf = requesterId === targetUserId;

            if (!isHost && !isSelf) {
              socket.send(
                JSON.stringify({
                  type: 'error',
                  message: 'شما مجاز به تغییر نقش این کاربر نیستید.',
                })
              );
              return;
            }

            if (targetUserId === session.hostId) return;

            const speakerIdx = session.speakers.findIndex((s) => s.id === targetUserId);
            if (speakerIdx !== -1) {
              const speaker = session.speakers[speakerIdx];
              session.speakers.splice(speakerIdx, 1);

              if (!session.listeners.some((l) => l.id === targetUserId)) {
                session.listeners.push({
                  ...speaker,
                  role: 'listener',
                  isMuted: true,
                  isSpeaking: false,
                  audioLevel: 0,
                  hasHandRaised: false,
                });
              }
            }

            this.broadcastToRoom(session.roomId, {
              type: 'speaker_demoted',
              roomId: session.roomId,
              targetUserId,
              session,
            });
            break;
          }

          case 'invite_speaker': {
            const { roomId, hostId, targetUserId } = parsed;
            const session = this.getSession(roomId);
            if (!session) return;

            if (session.hostId !== hostId) return;

            if (this.userAccessChecker) {
              const accessCheck = this.userAccessChecker(targetUserId);
              if (!accessCheck.allowed) {
                socket.send(
                  JSON.stringify({
                    type: 'error',
                    message:
                      accessCheck.reason ||
                      'این کاربر به دلیل محدودیت مدیریتی مجاز به سخنرانی نیست.',
                  })
                );
                return;
              }
            }

            const listenerIdx = session.listeners.findIndex((l) => l.id === targetUserId);
            if (listenerIdx !== -1) {
              const listener = session.listeners[listenerIdx];
              session.listeners.splice(listenerIdx, 1);

              if (!session.speakers.some((s) => s.id === targetUserId)) {
                session.speakers.push({
                  ...listener,
                  role: 'speaker',
                  isMuted: false,
                  isSpeaking: false,
                  audioLevel: 0,
                  hasHandRaised: false,
                });
              }
            }

            this.broadcastToRoom(session.roomId, {
              type: 'speaker_approved',
              roomId: session.roomId,
              targetUserId,
              session,
            });
            break;
          }

          case 'kick_participant': {
            const { roomId, hostId, targetUserId } = parsed;
            this.kickParticipant(roomId, hostId, targetUserId);
            break;
          }

          case 'ban_participant': {
            const { roomId, hostId, targetUserId } = parsed;
            this.banParticipant(roomId, hostId, targetUserId);
            break;
          }

          case 'force_mute': {
            const { roomId, hostId, targetUserId } = parsed;
            this.forceMuteParticipant(roomId, hostId, targetUserId);
            break;
          }

          case 'transfer_host': {
            const { roomId, hostId, newHostId } = parsed;
            this.transferHost(roomId, hostId, newHostId);
            break;
          }

          case 'toggle_mute': {
            const { roomId, userId, isMuted } = parsed;
            const session = this.getSession(roomId);
            if (!session) return;

            const speaker = session.speakers.find((s) => s.id === userId);
            if (speaker) {
              speaker.isMuted = Boolean(isMuted);
              if (isMuted) {
                speaker.isSpeaking = false;
                speaker.audioLevel = 0;
              }
            }

            this.broadcastToRoom(session.roomId, {
              type: 'mute_updated',
              roomId: session.roomId,
              userId,
              isMuted: Boolean(isMuted),
              session,
            });
            break;
          }

          case 'audio_level': {
            const { roomId, userId, audioLevel, isSpeaking } = parsed;
            const session = this.getSession(roomId);
            if (!session) return;

            const speaker = session.speakers.find((s) => s.id === userId);
            if (!speaker) return;

            speaker.audioLevel = typeof audioLevel === 'number' ? audioLevel : 0;
            speaker.isSpeaking = Boolean(isSpeaking && !speaker.isMuted);

            this.broadcastToRoom(
              session.roomId,
              {
                type: 'speaking_metrics',
                roomId: session.roomId,
                userId,
                audioLevel: speaker.audioLevel,
                isSpeaking: speaker.isSpeaking,
              },
              socket
            );
            break;
          }

          case 'chat_message': {
            const { roomId, message } = parsed;
            const session = this.getSession(roomId);
            const cleanText = typeof message?.text === 'string' ? message.text.trim() : '';
            if (!session || !cleanText || !message?.senderId) return;

            if (!session.chatMessages) {
              session.chatMessages = [];
            }

            const incomingId =
              typeof message.id === 'string' && message.id.trim().length > 0
                ? message.id.trim()
                : '';

            // Server-side idempotency: ignore duplicate client retries with the same message ID
            if (incomingId && session.chatMessages.some((m) => m.id === incomingId)) {
              return;
            }

            // Guard rapid accidental double-submit (< 500ms exact duplicate from same sender)
            const now = Date.now();
            const lastMsg = session.chatMessages[session.chatMessages.length - 1];
            if (
              lastMsg &&
              lastMsg.senderId === message.senderId &&
              lastMsg.text === cleanText &&
              now - lastMsg.timestamp < 500
            ) {
              return;
            }

            const chatMsg: InRoomChatMessage = {
              id: incomingId || `msg_${now}_${Math.random().toString(36).substring(2, 7)}`,
              roomId: session.roomId,
              senderId: message.senderId,
              senderName: message.senderName || 'کاربر',
              senderAvatar: resolvePredefinedAvatar(message.senderAvatar, message.senderId),
              text: cleanText.slice(0, 1000),
              time:
                message.time ||
                new Date(now).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
              isHost: message.senderId === session.hostId,
              timestamp: now,
            };

            session.chatMessages.push(chatMsg);
            if (session.chatMessages.length > 100) {
              session.chatMessages.shift();
            }
            this.saveToDisk();

            this.broadcastToRoom(session.roomId, {
              type: 'new_chat_message',
              roomId: session.roomId,
              message: chatMsg,
            });
            break;
          }

          case 'reaction': {
            const { roomId, reaction } = parsed;
            if (!roomId || !reaction?.emoji) return;
            const canonicalRoomId = this.getSession(roomId)?.roomId || roomId;

            const rx: RoomReaction = {
              id:
                typeof reaction.id === 'string' && reaction.id.trim()
                  ? reaction.id.trim()
                  : `rx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              roomId: canonicalRoomId,
              emoji: reaction.emoji,
              senderId: reaction.senderId,
              senderName: reaction.senderName || 'کاربر',
              timestamp: Date.now(),
            };

            this.broadcastToRoom(canonicalRoomId, {
              type: 'new_reaction',
              roomId: canonicalRoomId,
              reaction: rx,
            });
            break;
          }
        }
      } catch (err) {
        console.warn('Ignored malformed WebSocket message:', err instanceof Error ? err.message : String(err));
      }
    });

    const cleanupSocket = (triggerLeave: boolean) => {
      const removed = this.detachSocketFromRoom(socket);
      if (!triggerLeave) return;
      for (const conn of removed) {
        if (!this.hasOtherConnection(conn.roomId, conn.userId, socket)) {
          this.handleParticipantLeave(conn.roomId, conn.userId);
        }
      }
    };

    socket.on('close', () => cleanupSocket(true));
    socket.on('error', () => cleanupSocket(false));
  }

  private static handleParticipantLeave(roomId: string, userId: string) {
    const session = this.getSession(roomId);
    if (!session) return;

    if (session.hostId !== userId) {
      session.speakers = session.speakers.filter((s) => s.id !== userId);
      session.listeners = session.listeners.filter((l) => l.id !== userId);
      session.speakingRequests = session.speakingRequests.filter((r) => r.user.id !== userId);
    }

    this.broadcastToRoom(session.roomId, {
      type: 'participant_left',
      roomId: session.roomId,
      userId,
      session,
    });
  }

  private static getOrCreateSession(roomId: string, user: UserSnapshot): LiveAudioSession {
    let session = this.getSession(roomId);
    if (!session) {
      session = this.createSession({
        roomId,
        hostId: user.id,
        hostUser: user,
        status: 'scheduled',
      });
    }
    return session;
  }

  /**
   * Immediately enforce admin user sanctions (suspended / banned) across all live/scheduled audio sessions.
   */
  public static handleUserSanction(
    userId: string,
    accountStatus: 'active' | 'warned' | 'suspended' | 'banned',
    reason?: string
  ): void {
    if (!userId || (accountStatus !== 'suspended' && accountStatus !== 'banned')) {
      return;
    }

    const sanctionMsg =
      reason ||
      (accountStatus === 'banned'
        ? 'حساب کاربری شما توسط مدیریت لایبروم مسدود شد.'
        : 'حساب کاربری شما توسط مدیریت لایبروم به حالت تعلیق درآمد.');

    for (const session of this.sessions.values()) {
      if (session.status !== 'live' && session.status !== 'scheduled') continue;

      const wasSpeaker = session.speakers.some((s) => s.id === userId);
      const wasListener = session.listeners.some((l) => l.id === userId);
      const hadRequest = session.speakingRequests.some((r) => r.user.id === userId);

      if (!wasSpeaker && !wasListener && !hadRequest) continue;

      if (session.hostId === userId) {
        const hostSpeaker = session.speakers.find((s) => s.id === userId);
        if (hostSpeaker) {
          hostSpeaker.isMuted = true;
          hostSpeaker.isSpeaking = false;
          hostSpeaker.audioLevel = 0;
        }
        this.broadcastToRoom(session.roomId, {
          type: 'mute_updated',
          roomId: session.roomId,
          userId,
          isMuted: true,
          session,
        });
      } else {
        session.speakers = session.speakers.filter((s) => s.id !== userId);
        session.listeners = session.listeners.filter((l) => l.id !== userId);
        session.speakingRequests = session.speakingRequests.filter((r) => r.user.id !== userId);

        this.broadcastToRoom(session.roomId, {
          type: 'participant_kicked',
          roomId: session.roomId,
          targetUserId: userId,
          message: sanctionMsg,
          session,
        });
      }
    }

    for (const conn of Array.from(this.connections)) {
      if (conn.userId === userId) {
        if (conn.socket.readyState === WebSocket.OPEN) {
          try {
            conn.socket.send(
              JSON.stringify({
                type: 'join_rejected',
                reason: 'account_restricted',
                message: sanctionMsg,
              })
            );
          } catch {}
        }
        this.connections.delete(conn);
      }
    }
  }

  /**
   * Propagates a user's updated avatar or display name across all active/scheduled sessions
   */
  public static syncUserAvatar(
    userId: string,
    photoURL: string | null,
    displayName?: string
  ): void {
    if (!userId) return;
    const normalizedPhoto = resolvePredefinedAvatar(photoURL, userId);
    for (const session of this.sessions.values()) {
      let modified = false;
      for (const sp of session.speakers) {
        if (sp.id === userId) {
          sp.photoURL = normalizedPhoto;
          if (displayName) sp.displayName = displayName;
          modified = true;
        }
      }
      for (const l of session.listeners) {
        if (l.id === userId) {
          l.photoURL = normalizedPhoto;
          if (displayName) l.displayName = displayName;
          modified = true;
        }
      }
      for (const req of session.speakingRequests) {
        if (req.user.id === userId) {
          req.user.photoURL = normalizedPhoto;
          if (displayName) req.user.displayName = displayName;
          modified = true;
        }
      }
      if (modified && session.status === 'live') {
        this.broadcastToRoom(session.roomId, {
          type: 'session_state',
          roomId: session.roomId,
          session,
        });
      }
    }
  }
}
