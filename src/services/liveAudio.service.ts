/**
 * KetabGap - Live Audio Gathering Service
 * Synchronizes multi-user audio sessions, speaking permissions, and LiveKit WebRTC tokens
 * through server-authoritative WebSockets and secure REST fallback.
 */

import {
  LiveAudioSession,
  AudioParticipant,
  SpeakingRequest,
  InRoomChatMessage,
  RoomReaction,
} from '../types/audio';
import { UserSnapshot } from '../types';
import { logger } from '../core/logger/logger';
import { resolveApiUrl, resolveWsUrl } from '../core/config/app.config';
import type { FeedRoomData } from './mock/mockFeedData';

type SessionCallback = (session: LiveAudioSession) => void;
type EventCallback = (event: { type: string; [key: string]: unknown }) => void;

export class LiveAudioService {
  private static socket: WebSocket | null = null;
  private static activeRoomId: string | null = null;
  private static currentUser: UserSnapshot | null = null;
  private static sessions: Map<string, LiveAudioSession> = new Map();
  private static sessionListeners: Map<string, Set<SessionCallback>> = new Map();
  private static eventListeners: Map<string, Set<EventCallback>> = new Map();
  private static reconnectTimer: number | null = null;
  private static fallbackSessionTimer: number | null = null;
  private static isConnecting: boolean = false;
  private static serverClockOffsetMs: number = 0;
  private static hasServerTimeSync: boolean = false;
  private static pendingRoomCreations: Map<string, Promise<unknown>> = new Map();
  private static outboundQueue: Array<{ type?: string; roomId?: string; [key: string]: unknown }> = [];
  private static lastJoinedKeyOnSocket: string | null = null;
  private static joinGeneration: number = 0;
  private static roomLoader: ((roomId: string) => Promise<FeedRoomData | null>) | null = null;

  public static registerRoomLoader(loader: (roomId: string) => Promise<FeedRoomData | null>): void {
    this.roomLoader = loader;
  }

  /**
   * Registers an in-flight POST /api/rooms creation request so getSession/joinRoom
   * never race ahead of room registration on the server.
   */
  public static registerPendingRoomCreation(roomId: string, promise: Promise<unknown>): void {
    this.pendingRoomCreations.set(roomId, promise);
    promise.finally(() => {
      if (this.pendingRoomCreations.get(roomId) === promise) {
        this.pendingRoomCreations.delete(roomId);
      }
    });
  }

  public static cacheSession(session: LiveAudioSession): void {
    if (session?.roomId) {
      this.sessions.set(session.roomId, session);
    }
  }

  public static removeCachedSession(roomId: string): void {
    if (roomId) {
      this.sessions.delete(roomId);
    }
  }

  public static updateServerTimeOffset(serverTimeMs?: number, rttMs: number = 0): void {
    if (typeof serverTimeMs !== 'number' || !Number.isFinite(serverTimeMs) || serverTimeMs <= 0) {
      return;
    }
    const adjustedServerNow = serverTimeMs + Math.round(Math.max(0, rttMs) / 2);
    this.serverClockOffsetMs = adjustedServerNow - Date.now();
    this.hasServerTimeSync = true;
  }

  public static getServerNowMs(): number {
    return Date.now() + this.serverClockOffsetMs;
  }

  public static hasSyncedServerTime(): boolean {
    return this.hasServerTimeSync;
  }

  public static async syncServerTime(): Promise<number> {
    if (typeof window === 'undefined') return Date.now();
    try {
      const t0 = Date.now();
      const res = await fetch(resolveApiUrl('/api/server-time'));
      const t1 = Date.now();
      if (res.ok) {
        const data = await res.json();
        this.updateServerTimeOffset(data?.serverTime, t1 - t0);
      }
    } catch {}
    return this.getServerNowMs();
  }

  /**
   * Computes elapsed/frozen room duration strictly from authoritative server timestamps.
   */
  public static computeSessionDurationSeconds(
    session: LiveAudioSession | null | undefined,
    serverNowMs?: number
  ): number {
    if (!session) return 0;
    if (session.status === 'scheduled') return 0;

    if (session.status === 'completed' || session.status === 'cancelled') {
      if (
        typeof session.durationSeconds === 'number' &&
        Number.isFinite(session.durationSeconds) &&
        session.durationSeconds >= 0
      ) {
        return Math.floor(session.durationSeconds);
      }
      if (session.startedAt && session.endedAt) {
        const startMs = new Date(session.startedAt).getTime();
        const endMs = new Date(session.endedAt).getTime();
        if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
          return Math.max(0, Math.floor((endMs - startMs) / 1000));
        }
      }
      if (
        typeof session.durationMinutes === 'number' &&
        Number.isFinite(session.durationMinutes) &&
        session.durationMinutes > 0
      ) {
        return Math.round(session.durationMinutes * 60);
      }
      return 0;
    }

    if (session.status === 'live') {
      if (!session.startedAt) return 0;
      const startMs = new Date(session.startedAt).getTime();
      if (Number.isNaN(startMs)) return 0;
      const currentServerMs =
        typeof serverNowMs === 'number' ? serverNowMs : this.getServerNowMs();
      return Math.max(0, Math.floor((currentServerMs - startMs) / 1000));
    }

    return 0;
  }

  private static emitSessionLifecycle(type: string, session: LiveAudioSession): void {
    if (typeof window === 'undefined' || !session?.roomId) return;
    window.dispatchEvent(
      new CustomEvent('ketabgap:session-lifecycle', {
        detail: { type, session },
      })
    );
  }

  /**
   * Sends `join_room` at most once per (roomId, userId) on the active open socket,
   * waiting on any in-flight POST /api/rooms creation first.
   */
  private static async dispatchJoinForActiveRoom(expectedGen?: number): Promise<void> {
    const targetRoomId = this.activeRoomId;
    const targetUser = this.currentUser;
    const gen = expectedGen ?? this.joinGeneration;

    if (!targetRoomId || !targetUser) return;

    const pending = this.pendingRoomCreations.get(targetRoomId);
    if (pending) {
      await pending.catch(() => {});
    }

    if (
      this.joinGeneration !== gen ||
      this.activeRoomId !== targetRoomId ||
      this.currentUser?.id !== targetUser.id
    ) {
      return;
    }

    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }

    const joinKey = `${targetRoomId}::${targetUser.id}`;
    if (this.lastJoinedKeyOnSocket === joinKey) {
      return;
    }

    this.lastJoinedKeyOnSocket = joinKey;
    this.socket.send(
      JSON.stringify({
        type: 'join_room',
        roomId: targetRoomId,
        user: targetUser,
      })
    );
  }

  private static flushOutboundQueue(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.outboundQueue.length === 0) {
      return;
    }

    const pending = this.outboundQueue.splice(0, this.outboundQueue.length);
    for (const payload of pending) {
      if (payload.roomId && this.activeRoomId && payload.roomId !== this.activeRoomId) {
        continue;
      }
      try {
        this.socket.send(JSON.stringify(payload));
      } catch {
        // Ignore write failures; reconnect will handle subsequent sends
      }
    }
  }

  /**
   * Initializes or returns WebSocket connection
   */
  public static initSocket(): WebSocket | null {
    if (typeof window === 'undefined') return null;

    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return this.socket;
    }

    if (this.isConnecting) return null;
    this.isConnecting = true;

    try {
      const wsUrl = resolveWsUrl('/ws/audio');

      const ws = new WebSocket(wsUrl);
      this.socket = ws;

      ws.onopen = async () => {
        this.isConnecting = false;
        this.lastJoinedKeyOnSocket = null;
        logger.info('LiveAudioService', 'WebSocket connected to /ws/audio');

        await this.dispatchJoinForActiveRoom(this.joinGeneration);
        if (this.socket === ws && ws.readyState === WebSocket.OPEN) {
          this.flushOutboundQueue();
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleSocketEvent(data);
        } catch (e) {
          logger.warn('LiveAudioService', 'Failed to parse incoming WS message', e);
        }
      };

      ws.onclose = () => {
        this.isConnecting = false;
        this.lastJoinedKeyOnSocket = null;
        if (this.socket === ws) {
          this.socket = null;
        }
        if (this.activeRoomId) {
          logger.info('LiveAudioService', 'WebSocket disconnected, scheduling reconnect...');
          this.scheduleReconnect();
        }
      };

      ws.onerror = (err) => {
        this.isConnecting = false;
        logger.warn('LiveAudioService', 'WebSocket error', err);
      };

      return ws;
    } catch (err) {
      this.isConnecting = false;
      logger.error('LiveAudioService', 'Failed to initialize WebSocket', err);
      if (this.activeRoomId) {
        this.scheduleReconnect();
      }
      return null;
    }
  }

  private static scheduleReconnect() {
    if (this.reconnectTimer || !this.activeRoomId) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.activeRoomId) {
        this.initSocket();
      }
    }, 2500);
  }

  private static sendSocketMessage(payload: { type?: string; roomId?: string; [key: string]: unknown }) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(payload));
      return;
    }

    if (
      payload.type !== 'leave_room' &&
      payload.type !== 'audio_level' &&
      payload.type !== 'join_room'
    ) {
      if (payload.type === 'chat_message') {
        const msgId = (payload.message as { id?: string } | undefined)?.id;
        if (
          msgId &&
          this.outboundQueue.some(
            (q) => q.type === 'chat_message' && (q.message as { id?: string } | undefined)?.id === msgId
          )
        ) {
          this.initSocket();
          return;
        }
      }
      this.outboundQueue.push(payload);
      if (this.outboundQueue.length > 30) {
        this.outboundQueue.shift();
      }
      this.initSocket();
    }
  }

  private static deduplicateSession(session: LiveAudioSession): LiveAudioSession {
    if (!Array.isArray(session.chatMessages) || session.chatMessages.length <= 1) {
      return session;
    }
    const seen = new Set<string>();
    const uniqueMessages: InRoomChatMessage[] = [];
    for (const msg of session.chatMessages) {
      if (msg?.id && !seen.has(msg.id)) {
        seen.add(msg.id);
        uniqueMessages.push(msg);
      }
    }
    return uniqueMessages.length === session.chatMessages.length
      ? session
      : { ...session, chatMessages: uniqueMessages };
  }

  private static handleSocketEvent(data: {
    type: string;
    roomId?: string;
    canonicalRoomId?: string;
    session?: LiveAudioSession;
    serverTime?: number;
    [key: string]: unknown;
  }) {
    const { type, roomId, canonicalRoomId, session, serverTime } = data;

    if (typeof serverTime === 'number') {
      this.updateServerTimeOffset(serverTime, 0);
    }

    if (type === 'new_chat_message' && data.message && (roomId || canonicalRoomId)) {
      const incomingMsg = data.message as InRoomChatMessage;
      const targetKeys = new Set<string>();
      if (roomId) targetKeys.add(roomId);
      if (canonicalRoomId) targetKeys.add(canonicalRoomId);
      targetKeys.forEach((key) => {
        const cached = this.sessions.get(key);
        if (cached) {
          const existingList = cached.chatMessages || [];
          if (!existingList.some((m) => m.id === incomingMsg.id)) {
            this.sessions.set(key, {
              ...cached,
              chatMessages: [...existingList, incomingMsg].slice(-100),
            });
          }
        }
      });
    }

    if (session && roomId) {
      const cleanSession = this.deduplicateSession(session);
      this.sessions.set(roomId, cleanSession);
      if (cleanSession.roomId && cleanSession.roomId !== roomId) {
        this.sessions.set(cleanSession.roomId, cleanSession);
      }
      this.notifySessionListeners(roomId, cleanSession);

      if (
        type === 'session_started' ||
        type === 'session_ended' ||
        type === 'room_cancelled' ||
        type === 'room_updated'
      ) {
        this.emitSessionLifecycle(type, cleanSession);
      }
    }

    if (roomId) {
      const callbacks = this.eventListeners.get(roomId);
      if (callbacks) {
        callbacks.forEach((cb) => {
          try {
            cb(data);
          } catch (err) {
            logger.warn('LiveAudioService', 'Event listener error', err);
          }
        });
      }
    }
  }

  private static notifySessionListeners(roomId: string, session: LiveAudioSession) {
    const callbacks = this.sessionListeners.get(roomId);
    if (callbacks) {
      callbacks.forEach((cb) => {
        try {
          cb({ ...session });
        } catch (err) {
          logger.warn('LiveAudioService', 'Session listener error', err);
        }
      });
    }
  }

  /**
   * Fetches the current session state via REST or cache (and rehydrates from Firestore/local store if needed)
   */
  public static async getSession(roomId: string): Promise<LiveAudioSession | null> {
    const pendingCreation = this.pendingRoomCreations.get(roomId);
    if (pendingCreation) {
      await pendingCreation.catch(() => {});
    }

    try {
      const t0 = Date.now();
      const res = await fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/session`));
      const t1 = Date.now();
      if (res.ok) {
        const data = await res.json();
        this.updateServerTimeOffset(data?.serverTime, t1 - t0);
        if (data.session) {
          this.sessions.set(roomId, data.session);
          return data.session;
        }
        if (data.exists === false) {
          // Rehydrate server session from Firestore / local persistence without resetting startedAt
          try {
            const persistedRoom = this.roomLoader ? await this.roomLoader(roomId) : null;
            if (persistedRoom) {
              const normalizedStatus =
                persistedRoom.status === 'ended' ? 'completed' : persistedRoom.status || 'scheduled';
              const rehydrateRes = await fetch(resolveApiUrl('/api/rooms'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  roomId: persistedRoom.id,
                  hostId: persistedRoom.creatorId,
                  hostUser: persistedRoom.hostUser,
                  title: persistedRoom.title,
                  subtitle: persistedRoom.subtitle,
                  description: persistedRoom.description,
                  bookId: persistedRoom.bookId,
                  bookTitle: persistedRoom.bookSnapshot?.title || persistedRoom.title,
                  bookAuthor: persistedRoom.bookSnapshot?.authors?.[0] || '',
                  coverImageUrl: persistedRoom.coverImageUrl,
                  categoryName: persistedRoom.categoryName,
                  capacity: persistedRoom.capacity,
                  visibility: persistedRoom.visibility,
                  isPrivatePaid: persistedRoom.isPrivatePaid,
                  entryFee: persistedRoom.entryFee,
                  topicIds: persistedRoom.topicIds,
                  scheduledStartTime: persistedRoom.scheduledStartTime,
                  timeZone: persistedRoom.timeZone,
                  status: normalizedStatus,
                  startedAt: persistedRoom.startedAt || persistedRoom.actualStartTime || undefined,
                  endedAt: persistedRoom.endedAt || persistedRoom.endTime || undefined,
                  durationSeconds: persistedRoom.durationSeconds,
                  durationMinutes: persistedRoom.durationMinutes,
                }),
              });
              if (rehydrateRes.ok) {
                const rehydratedData = await rehydrateRes.json();
                this.updateServerTimeOffset(rehydratedData?.serverTime);
                if (rehydratedData?.session) {
                  this.sessions.set(roomId, rehydratedData.session);
                  return rehydratedData.session;
                }
              }
            }
          } catch {}
        }
      }
    } catch {
      // Fallback to cache
    }
    return this.sessions.get(roomId) || null;
  }

  /**
   * Joins a live audio room as participant
   */
  public static joinRoom(roomId: string, user: UserSnapshot): void {
    const gen = ++this.joinGeneration;
    this.activeRoomId = roomId;
    this.currentUser = user;
    this.lastJoinedKeyOnSocket = null;
    this.outboundQueue = this.outboundQueue.filter((q) => !q.roomId || q.roomId === roomId);

    if (this.fallbackSessionTimer) {
      clearTimeout(this.fallbackSessionTimer);
      this.fallbackSessionTimer = null;
    }

    this.initSocket();

    // If socket is already OPEN, join directly; otherwise ws.onopen handles the single join
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      void this.dispatchJoinForActiveRoom(gen);
    }

    // Fallback REST fetch only if WebSocket hasn't pushed initial state within 600ms
    this.fallbackSessionTimer = window.setTimeout(() => {
      this.fallbackSessionTimer = null;
      if (this.activeRoomId === roomId && !this.sessions.has(roomId)) {
        this.getSession(roomId).then((session) => {
          if (session && this.activeRoomId === roomId) {
            this.notifySessionListeners(roomId, session);
          }
        });
      }
    }, 600);
  }

  /**
   * Leaves a room
   */
  public static leaveRoom(roomId: string, userId: string): void {
    this.joinGeneration++;
    if (this.fallbackSessionTimer) {
      clearTimeout(this.fallbackSessionTimer);
      this.fallbackSessionTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.lastJoinedKeyOnSocket = null;
    this.outboundQueue = this.outboundQueue.filter((q) => q.roomId && q.roomId !== roomId);

    if (this.activeRoomId === roomId) {
      this.activeRoomId = null;
    }

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(
        JSON.stringify({
          type: 'leave_room',
          roomId,
          userId,
        })
      );
    }
  }

  /**
   * Host: Start the live session
   */
  public static startSession(roomId: string, userId: string): void {
    this.sendSocketMessage({
      type: 'start_session',
      roomId,
      userId,
    });

    // REST redundancy + clock sync & lifecycle persistence
    const t0 = Date.now();
    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/start`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    })
      .then(async (res) => {
        const t1 = Date.now();
        if (!res.ok) return;
        const data = await res.json();
        this.updateServerTimeOffset(data?.serverTime, t1 - t0);
        if (data?.session) {
          this.sessions.set(roomId, data.session);
          this.notifySessionListeners(roomId, data.session);
          this.emitSessionLifecycle('session_started', data.session);
        }
      })
      .catch(() => {});
  }

  /**
   * Host: End the live session
   */
  public static endSession(roomId: string, userId: string): void {
    this.sendSocketMessage({
      type: 'end_session',
      roomId,
      userId,
    });

    // REST redundancy + clock sync & frozen duration persistence
    const t0 = Date.now();
    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/end`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    })
      .then(async (res) => {
        const t1 = Date.now();
        if (!res.ok) return;
        const data = await res.json();
        this.updateServerTimeOffset(data?.serverTime, t1 - t0);
        if (data?.session) {
          this.sessions.set(roomId, data.session);
          this.notifySessionListeners(roomId, data.session);
          this.emitSessionLifecycle('session_ended', data.session);
        }
      })
      .catch(() => {});
  }

  /**
   * Listener: Raise hand to request speaking
   */
  public static raiseHand(roomId: string, user: UserSnapshot): void {
    this.sendSocketMessage({
      type: 'raise_hand',
      roomId,
      user,
    });
  }

  /**
   * Listener: Cancel speaking request
   */
  public static cancelHandRaise(roomId: string, userId: string): void {
    this.sendSocketMessage({
      type: 'cancel_hand_raise',
      roomId,
      userId,
    });
  }

  /**
   * Host: Approve a speaking request
   */
  public static approveSpeakingRequest(roomId: string, hostId: string, targetUserId: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendSocketMessage({
        type: 'approve_speaker',
        roomId,
        hostId,
        targetUserId,
      });
      return;
    }

    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/requests/approve`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostId, targetUserId }),
    }).catch(() => {});
  }

  /**
   * Host: Reject a speaking request
   */
  public static rejectSpeakingRequest(roomId: string, hostId: string, targetUserId: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendSocketMessage({
        type: 'reject_speaker',
        roomId,
        hostId,
        targetUserId,
      });
      return;
    }

    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/requests/reject`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostId, targetUserId }),
    }).catch(() => {});
  }

  /**
   * Host or Speaker: Demote speaker back to listener
   */
  public static demoteSpeaker(roomId: string, requesterId: string, targetUserId: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendSocketMessage({
        type: 'demote_speaker',
        roomId,
        requesterId,
        targetUserId,
      });
      return;
    }

    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/speakers/demote`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requesterId, targetUserId }),
    }).catch(() => {});
  }

  /**
   * Host: Invite a listener directly to stage
   */
  public static inviteSpeaker(roomId: string, hostId: string, targetUserId: string): void {
    this.sendSocketMessage({
      type: 'invite_speaker',
      roomId,
      hostId,
      targetUserId,
    });
  }

  /**
   * Host: Kick participant from room
   */
  public static kickParticipant(roomId: string, hostId: string, targetUserId: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendSocketMessage({
        type: 'kick_participant',
        roomId,
        hostId,
        targetUserId,
      });
      return;
    }
    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/kick`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostId, targetUserId }),
    }).catch(() => {});
  }

  /**
   * Host: Ban participant from room (prevents re-entry)
   */
  public static banParticipant(roomId: string, hostId: string, targetUserId: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendSocketMessage({
        type: 'ban_participant',
        roomId,
        hostId,
        targetUserId,
      });
      return;
    }
    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/ban`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostId, targetUserId }),
    }).catch(() => {});
  }

  /**
   * Host: Force mute participant
   */
  public static forceMuteParticipant(roomId: string, hostId: string, targetUserId: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendSocketMessage({
        type: 'force_mute',
        roomId,
        hostId,
        targetUserId,
      });
      return;
    }
    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/mute`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hostId, targetUserId }),
    }).catch(() => {});
  }

  /**
   * Host: Transfer host role to another participant
   */
  public static transferHost(roomId: string, currentHostId: string, newHostId: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.sendSocketMessage({
        type: 'transfer_host',
        roomId,
        hostId: currentHostId,
        newHostId,
      });
      return;
    }
    fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/transfer`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentHostId, newHostId }),
    }).catch(() => {});
  }

  /**
   * Host: Edit room metadata
   */
  public static async editRoom(roomId: string, hostId: string, updates: Partial<LiveAudioSession>): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/edit`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId, updates }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * Host: Cancel scheduled room
   */
  public static async cancelRoom(roomId: string, hostId: string): Promise<boolean> {
    try {
      const res = await fetch(resolveApiUrl(`/api/rooms/${encodeURIComponent(roomId)}/cancel`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * Toggle mute status
   */
  public static setParticipantMute(roomId: string, userId: string, isMuted: boolean): void {
    this.sendSocketMessage({
      type: 'toggle_mute',
      roomId,
      userId,
      isMuted,
    });
  }

  /**
   * Real-time audio speaking metrics for ripples
   */
  public static updateSpeakingMetrics(
    roomId: string,
    userId: string,
    isSpeaking: boolean,
    audioLevel: number
  ): void {
    this.sendSocketMessage({
      type: 'audio_level',
      roomId,
      userId,
      isSpeaking,
      audioLevel,
    });
  }

  /**
   * Send in-room chat message
   */
  public static sendChatMessage(
    roomId: string,
    message: { id?: string; senderId: string; senderName: string; senderAvatar: string; text: string }
  ): void {
    const cleanText = message.text.trim();
    if (!cleanText) return;
    const messageId =
      message.id || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    this.sendSocketMessage({
      type: 'chat_message',
      roomId,
      message: {
        ...message,
        id: messageId,
        text: cleanText,
      },
    });
  }

  /**
   * Send floating reaction
   */
  public static sendReaction(
    roomId: string,
    emoji: string,
    senderId: string,
    senderName: string
  ): void {
    this.sendSocketMessage({
      type: 'reaction',
      roomId,
      reaction: {
        id: `rx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        emoji,
        senderId,
        senderName,
      },
    });
  }

  /**
   * Subscribes to real-time session state changes
   */
  public static subscribeToSession(
    roomId: string,
    callback: SessionCallback
  ): () => void {
    if (!this.sessionListeners.has(roomId)) {
      this.sessionListeners.set(roomId, new Set());
    }
    this.sessionListeners.get(roomId)!.add(callback);

    // Initial dispatch if available
    const current = this.sessions.get(roomId);
    if (current) {
      callback({ ...current });
    }

    return () => {
      const set = this.sessionListeners.get(roomId);
      if (set) {
        set.delete(callback);
        if (set.size === 0) {
          this.sessionListeners.delete(roomId);
        }
      }
    };
  }

  /**
   * Subscribes to room events (reactions, chat, joins, leaves)
   */
  public static subscribeToEvents(
    roomId: string,
    callback: EventCallback
  ): () => void {
    if (!this.eventListeners.has(roomId)) {
      this.eventListeners.set(roomId, new Set());
    }
    this.eventListeners.get(roomId)!.add(callback);

    return () => {
      const set = this.eventListeners.get(roomId);
      if (set) {
        set.delete(callback);
        if (set.size === 0) {
          this.eventListeners.delete(roomId);
        }
      }
    };
  }

  /**
   * Requests an authorized LiveKit token from the backend
   */
  public static async fetchLiveKitToken(
    roomName: string,
    identity: string,
    name: string
  ): Promise<{ configured: boolean; token?: string; livekitUrl?: string; canPublish?: boolean }> {
    try {
      const res = await fetch(resolveApiUrl('/api/livekit/token'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomName,
          identity,
          name,
        }),
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch LiveKit token: ${res.statusText}`);
      }

      return await res.json();
    } catch (err) {
      logger.warn('LiveAudioService', 'Could not obtain LiveKit token, using local Web Audio fallback', err);
      return { configured: false };
    }
  }
}
