import { useState, useEffect, useRef, useCallback } from 'react';
import { LiveAudioService } from '../services/liveAudio.service';
import { AudioEngine } from '../core/audio/AudioEngine';
import {
  LiveAudioSession,
  AudioParticipant,
  SpeakingRequest,
  InRoomChatMessage,
  RoomReaction,
} from '../types/audio';
import { UserSnapshot } from '../types';
import { logger } from '../core/logger/logger';
import { RoomService } from '../services/room.service';

export interface PaidRoomGateInfo {
  required: boolean;
  entryFee: number;
  roomTitle: string;
  hostId: string;
}

function deduplicateById<T extends { id?: string }>(items?: T[] | null): T[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (item?.id && !seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

function normalizeSessionLists(raw: LiveAudioSession): LiveAudioSession {
  return {
    ...raw,
    speakers: deduplicateById(raw.speakers),
    listeners: deduplicateById(raw.listeners),
    chatMessages: deduplicateById(raw.chatMessages),
    speakingRequests: Array.isArray(raw.speakingRequests)
      ? raw.speakingRequests.filter((req, idx, arr) => {
          const uid = req?.user?.id;
          return Boolean(uid) && arr.findIndex((r) => r?.user?.id === uid) === idx;
        })
      : [],
  };
}

export function useLiveAudioRoom(
  roomId: string,
  currentUser: UserSnapshot,
  isOpen: boolean = true
) {
  const [session, setSession] = useState<LiveAudioSession | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [hasMicPermission, setHasMicPermission] = useState(false);
  const [micErrorMessage, setMicErrorMessage] = useState<string | null>(null);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [isLiveKitConnected, setIsLiveKitConnected] = useState(false);
  const [chatMessages, setChatMessages] = useState<InRoomChatMessage[]>([]);
  const [activeReactions, setActiveReactions] = useState<RoomReaction[]>([]);
  const [isRoomEndedModalOpen, setIsRoomEndedModalOpen] = useState(false);
  const [isKickedModalOpen, setIsKickedModalOpen] = useState(false);
  const [kickMessage, setKickMessage] = useState<string | null>(null);
  const [isRoomCancelledModalOpen, setIsRoomCancelledModalOpen] = useState(false);
  const [paymentRequiredInfo, setPaymentRequiredInfo] = useState<PaidRoomGateInfo | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const audioEngineRef = useRef<AudioEngine | null>(null);
  const durationTimerRef = useRef<number | null>(null);
  const reactionTimersRef = useRef<Set<number>>(new Set());
  const lastAudioEmitRef = useRef<{ time: number; speaking: boolean }>({
    time: 0,
    speaking: false,
  });

  // Determine user roles dynamically from server-authoritative session
  const isHost = Boolean(session && session.hostId === currentUser.id);
  const isSpeaker = Boolean(session?.speakers.some((s) => s.id === currentUser.id));
  const myListenerRecord = session?.listeners.find((l) => l.id === currentUser.id);
  const hasHandRaised = Boolean(
    myListenerRecord?.hasHandRaised ||
      session?.speakingRequests.some((r) => r.user.id === currentUser.id)
  );

  // Reset transient room UI state when switching to a different roomId
  useEffect(() => {
    setSession(null);
    setChatMessages([]);
    setActiveReactions([]);
    setIsMicMuted(true);
    setIsRoomEndedModalOpen(false);
    setIsKickedModalOpen(false);
    setKickMessage(null);
    setIsRoomCancelledModalOpen(false);
    setPaymentRequiredInfo(null);
  }, [roomId]);

  // 1. Join room and subscribe to real-time WebSocket state
  useEffect(() => {
    if (!isOpen || !roomId) return;

    let isCancelledEffect = false;
    let unsubscribeSession: (() => void) | null = null;
    let unsubscribeEvents: (() => void) | null = null;
    let didJoinRoom = false;

    const connectToRoom = async () => {
      // Check paid private room admission before opening WS or AudioEngine
      try {
        const existingSession = await LiveAudioService.getSession(roomId);
        if (isCancelledEffect) return;
        if (existingSession) {
          const normalized = normalizeSessionLists(existingSession);
          setSession(normalized);
          if (normalized.chatMessages) {
            setChatMessages(normalized.chatMessages);
          }
          const needsPayment =
            Boolean(normalized.isPrivatePaid && normalized.entryFee && normalized.entryFee > 0) &&
            normalized.hostId !== currentUser.id &&
            normalized.status !== 'cancelled' &&
            normalized.status !== 'completed' &&
            !(normalized.paidParticipantIds || []).includes(currentUser.id);

          if (needsPayment) {
            setPaymentRequiredInfo({
              required: true,
              entryFee: normalized.entryFee || 0,
              roomTitle: normalized.title || 'هم‌نشینی خصوصی',
              hostId: normalized.hostId,
            });
            return;
          }
        }
      } catch {}

      if (isCancelledEffect) return;
      setPaymentRequiredInfo(null);
      didJoinRoom = true;

      // Join room authoritatively (WS room_state + REST fallback managed by LiveAudioService)
      LiveAudioService.joinRoom(roomId, currentUser);

      // Subscribe to state updates
      unsubscribeSession = LiveAudioService.subscribeToSession(roomId, (rawSession) => {
        const updatedSession = normalizeSessionLists(rawSession);
        setSession(updatedSession);
        if (updatedSession.chatMessages) {
          setChatMessages(updatedSession.chatMessages);
        }
        if (updatedSession.status === 'completed') {
          setIsRoomEndedModalOpen(true);
        }
        if (updatedSession.status === 'cancelled') {
          if (updatedSession.terminatedByAdmin) {
            setKickMessage(
              `این اتاق گفت‌وگو به دلیل نقض قوانین لایبروم (${updatedSession.terminationReason || 'تخلف از مقررات'}) توسط مدیریت سامانه بسته شد.`
            );
            setIsKickedModalOpen(true);
            if (audioEngineRef.current) {
              audioEngineRef.current.destroy();
              audioEngineRef.current = null;
            }
          } else {
            setIsRoomCancelledModalOpen(true);
          }
        }
      });

      // Subscribe to room events (reactions, chat, kicks, bans, mute, admin termination)
      unsubscribeEvents = LiveAudioService.subscribeToEvents(roomId, (event) => {
        if (event.type === 'new_chat_message' && event.message) {
          const incomingMsg = event.message as InRoomChatMessage;
          if (!incomingMsg?.id) return;
          setChatMessages((prev) =>
            prev.some((m) => m.id === incomingMsg.id) ? prev : [...prev, incomingMsg]
          );
        } else if (event.type === 'new_reaction' && event.reaction) {
          const rx = event.reaction as RoomReaction;
          if (!rx?.id) return;
          setActiveReactions((prev) =>
            prev.some((r) => r.id === rx.id) ? prev : [...prev, rx]
          );
          const timerId = window.setTimeout(() => {
            reactionTimersRef.current.delete(timerId);
            setActiveReactions((prev) => prev.filter((r) => r.id !== rx.id));
          }, 3200);
          reactionTimersRef.current.add(timerId);
        } else if (event.type === 'session_ended') {
          setIsRoomEndedModalOpen(true);
        } else if (event.type === 'room_terminated_by_admin' || event.type === 'room_cancelled_state') {
          setKickMessage(
            (event.message as string) ||
              'این اتاق گفت‌وگو به دلیل نقض قوانین لایبروم توسط مدیریت سامانه بسته شد.'
          );
          setIsKickedModalOpen(true);
          if (audioEngineRef.current) {
            audioEngineRef.current.destroy();
            audioEngineRef.current = null;
          }
        } else if (event.type === 'room_cancelled') {
          setIsRoomCancelledModalOpen(true);
        } else if (event.type === 'kicked_from_room') {
          setKickMessage((event.message as string) || 'شما توسط میزبان از اتاق خارج شدید.');
          setIsKickedModalOpen(true);
          if (audioEngineRef.current) {
            audioEngineRef.current.destroy();
            audioEngineRef.current = null;
          }
        } else if (event.type === 'force_muted_by_host') {
          setIsMicMuted(true);
          if (audioEngineRef.current) {
            audioEngineRef.current.setMuted(true);
          }
        } else if (event.type === 'join_rejected') {
          if (event.reason === 'payment_required') {
            setPaymentRequiredInfo({
              required: true,
              entryFee: Number(event.entryFee || 0),
              roomTitle: String(event.roomTitle || 'هم‌نشینی خصوصی'),
              hostId: '',
            });
            return;
          }
          setKickMessage((event.message as string) || 'امکان ورود به این هم‌نشینی وجود ندارد.');
          setIsKickedModalOpen(true);
        }
      });
    };

    connectToRoom();

    return () => {
      isCancelledEffect = true;
      unsubscribeSession?.();
      unsubscribeEvents?.();
      reactionTimersRef.current.forEach((timerId) => clearTimeout(timerId));
      reactionTimersRef.current.clear();
      if (didJoinRoom) {
        LiveAudioService.leaveRoom(roomId, currentUser.id);
      }
    };
  }, [isOpen, roomId, currentUser.id, retryToken]);

  // 2. Authoritative Server-Synced Room Duration Timer
  useEffect(() => {
    if (durationTimerRef.current) {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }

    if (!isOpen || !session) {
      setDurationSeconds(0);
      return;
    }

    const updateDuration = () => {
      setDurationSeconds(LiveAudioService.computeSessionDurationSeconds(session));
    };

    if (session.status !== 'live') {
      // Scheduled -> 0, Completed/Cancelled -> frozen final duration
      updateDuration();
      return;
    }

    if (!LiveAudioService.hasSyncedServerTime()) {
      LiveAudioService.syncServerTime()
        .then(() => {
          updateDuration();
        })
        .catch(() => {});
    }

    updateDuration();
    durationTimerRef.current = window.setInterval(updateDuration, 1000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        LiveAudioService.syncServerTime()
          .then(() => {
            updateDuration();
          })
          .catch(() => {});
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (durationTimerRef.current) {
        clearInterval(durationTimerRef.current);
        durationTimerRef.current = null;
      }
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [
    isOpen,
    session?.status,
    session?.startedAt,
    session?.endedAt,
    session?.durationSeconds,
    session?.durationMinutes,
  ]);

  // 3. Audio Engine & LiveKit lifecycle (Activated for LiveKit remote audio + Mic capture for Host/Speaker)
  useEffect(() => {
    if (!isOpen || !roomId || !session || session.roomId !== roomId || paymentRequiredInfo?.required) {
      if (audioEngineRef.current) {
        audioEngineRef.current.destroy();
        audioEngineRef.current = null;
        setAudioLevel(0);
        setIsSpeaking(false);
        setIsLiveKitConnected(false);
      }
      return;
    }

    const canPublishAudio = isHost || isSpeaker;

    if (!audioEngineRef.current) {
      const engine = new AudioEngine({
        onAudioLevel: (level) => {
          setAudioLevel(level);
          if (!roomId) return;

          const speaking = level > 0.08;
          const now = Date.now();
          const prev = lastAudioEmitRef.current;
          const speakingChanged = speaking !== prev.speaking;

          // Only emit on speaking transition or at most ~5.5Hz while actively speaking
          if (speakingChanged || (speaking && now - prev.time >= 180)) {
            lastAudioEmitRef.current = { time: now, speaking };
            LiveAudioService.updateSpeakingMetrics(
              roomId,
              currentUser.id,
              speaking,
              speaking ? level : 0
            );
          }
        },
        onSpeakingChange: (speaking) => {
          setIsSpeaking(speaking);
        },
        onConnectionStateChanged: (state) => {
          setIsLiveKitConnected(state === 'connected');
        },
        onError: (err) => {
          setMicErrorMessage(err ? String(err.message || err) : 'خطا در سیستم صوتی');
        },
      });

      audioEngineRef.current = engine;

      // Connect LiveKit WebRTC room when server credentials are configured
      LiveAudioService.fetchLiveKitToken(roomId, currentUser.id, currentUser.displayName)
        .then(async (lk) => {
          if (lk.configured && lk.token && lk.livekitUrl && audioEngineRef.current === engine) {
            const connected = await engine.connectLiveKit(lk.livekitUrl, lk.token);
            setIsLiveKitConnected(connected);
          }
        })
        .catch(() => {});
    }

    if (!canPublishAudio) {
      setAudioLevel(0);
      setIsSpeaking(false);
      setHasMicPermission(false);
    }
  }, [isOpen, isHost, isSpeaker, roomId, session?.roomId, currentUser.id, currentUser.displayName, paymentRequiredInfo?.required]);

  // Ensure AudioEngine is destroyed on unmount or room exit
  useEffect(() => {
    return () => {
      if (audioEngineRef.current) {
        audioEngineRef.current.destroy();
        audioEngineRef.current = null;
      }
      setIsLiveKitConnected(false);
      setHasMicPermission(false);
    };
  }, [roomId, isOpen]);

  // Microphone toggle (gesture-gated mic & AudioContext initialization)
  const toggleMicrophone = useCallback(async () => {
    if (!isSpeaker && !isHost) return;

    if (!audioEngineRef.current) {
      audioEngineRef.current = new AudioEngine({
        onAudioLevel: (level) => setAudioLevel(level),
        onSpeakingChange: (speaking) => setIsSpeaking(speaking),
        onError: (err) => setMicErrorMessage(err ? String(err.message || err) : 'خطا در سیستم صوتی'),
      });
    }

    if (isMicMuted && !hasMicPermission) {
      const granted = await audioEngineRef.current.initMicrophone();
      setHasMicPermission(granted);
      if (!granted) {
        setMicErrorMessage('دسترسی به میکروفون توسط مرورگر یا دستگاه صادر نشد.');
        return;
      }
      setMicErrorMessage(null);
    }

    const nextMuted = !isMicMuted;
    audioEngineRef.current.setMuted(nextMuted);
    setIsMicMuted(nextMuted);
    LiveAudioService.setParticipantMute(roomId, currentUser.id, nextMuted);
  }, [isMicMuted, hasMicPermission, isSpeaker, isHost, roomId, currentUser.id]);

  // Hand raise toggle for listeners
  const toggleHandRaise = useCallback(() => {
    if (!roomId) return;
    if (hasHandRaised) {
      LiveAudioService.cancelHandRaise(roomId, currentUser.id);
    } else {
      LiveAudioService.raiseHand(roomId, currentUser);
    }
  }, [roomId, currentUser, hasHandRaised]);

  // Host: Start session
  const handleStartSession = useCallback(() => {
    if (!roomId || !isHost) return;
    LiveAudioService.startSession(roomId, currentUser.id);
  }, [roomId, currentUser.id, isHost]);

  // Host: End session
  const handleEndSession = useCallback(() => {
    if (!roomId || !isHost) return;
    LiveAudioService.endSession(roomId, currentUser.id);
    RoomService.markLocalRoomEnded(roomId);
  }, [roomId, currentUser.id, isHost]);

  // Host: Approve speaker request
  const handleApproveSpeaker = useCallback(
    (targetUserId: string) => {
      if (!roomId || !isHost) return;
      LiveAudioService.approveSpeakingRequest(roomId, currentUser.id, targetUserId);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host: Reject speaker request
  const handleRejectSpeaker = useCallback(
    (targetUserId: string) => {
      if (!roomId || !isHost) return;
      LiveAudioService.rejectSpeakingRequest(roomId, currentUser.id, targetUserId);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host: Invite listener directly to speak
  const handleInviteSpeaker = useCallback(
    (targetUserId: string) => {
      if (!roomId || !isHost) return;
      LiveAudioService.inviteSpeaker(roomId, currentUser.id, targetUserId);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host or Speaker: Demote speaker to listener
  const handleDemoteSpeaker = useCallback(
    (targetUserId: string) => {
      if (!roomId) return;
      LiveAudioService.demoteSpeaker(roomId, currentUser.id, targetUserId);
    },
    [roomId, currentUser.id]
  );

  // Host: Kick participant
  const handleKickParticipant = useCallback(
    (targetUserId: string) => {
      if (!roomId || !isHost) return;
      LiveAudioService.kickParticipant(roomId, currentUser.id, targetUserId);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host: Ban participant
  const handleBanParticipant = useCallback(
    (targetUserId: string) => {
      if (!roomId || !isHost) return;
      LiveAudioService.banParticipant(roomId, currentUser.id, targetUserId);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host: Force mute participant
  const handleForceMuteParticipant = useCallback(
    (targetUserId: string) => {
      if (!roomId || !isHost) return;
      LiveAudioService.forceMuteParticipant(roomId, currentUser.id, targetUserId);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host: Transfer host
  const handleTransferHost = useCallback(
    (newHostId: string) => {
      if (!roomId || !isHost) return;
      LiveAudioService.transferHost(roomId, currentUser.id, newHostId);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host: Edit room
  const handleEditRoom = useCallback(
    async (updates: Partial<LiveAudioSession>) => {
      if (!roomId || !isHost) return false;
      return await LiveAudioService.editRoom(roomId, currentUser.id, updates);
    },
    [roomId, currentUser.id, isHost]
  );

  // Host: Cancel room
  const handleCancelRoom = useCallback(async () => {
    if (!roomId || !isHost) return false;
    const ok = await LiveAudioService.cancelRoom(roomId, currentUser.id);
    if (ok) {
      RoomService.markLocalRoomCancelled(roomId);
    }
    return ok;
  }, [roomId, currentUser.id, isHost]);

  const retryAfterPayment = useCallback(() => {
    setPaymentRequiredInfo(null);
    setRetryToken((prev) => prev + 1);
  }, []);

  // In-room chat send
  const sendChatMessage = useCallback(
    (text: string) => {
      if (!roomId || !text.trim()) return;
      LiveAudioService.sendChatMessage(roomId, {
        senderId: currentUser.id,
        senderName: currentUser.displayName,
        senderAvatar: currentUser.photoURL || '',
        text: text.trim(),
      });
    },
    [roomId, currentUser]
  );

  // Floating reaction send
  const sendReaction = useCallback(
    (emoji: string) => {
      if (!roomId) return;
      LiveAudioService.sendReaction(roomId, emoji, currentUser.id, currentUser.displayName);
    },
    [roomId, currentUser]
  );

  // Cleanup on exit
  const handleLeaveRoom = useCallback(() => {
    if (roomId) {
      LiveAudioService.leaveRoom(roomId, currentUser.id);
    }
    if (audioEngineRef.current) {
      audioEngineRef.current.destroy();
      audioEngineRef.current = null;
    }
  }, [roomId, currentUser.id]);

  return {
    session,
    isHost,
    isSpeaker,
    isMicMuted,
    isSpeaking,
    audioLevel,
    hasHandRaised,
    hasMicPermission,
    micErrorMessage,
    durationSeconds,
    isLiveKitConnected,
    chatMessages,
    activeReactions,
    isRoomEndedModalOpen,
    isKickedModalOpen,
    kickMessage,
    isRoomCancelledModalOpen,
    paymentRequiredInfo,
    setIsRoomEndedModalOpen,
    setIsKickedModalOpen,
    setIsRoomCancelledModalOpen,
    retryAfterPayment,
    toggleMicrophone,
    toggleHandRaise,
    handleStartSession,
    handleEndSession,
    handleApproveSpeaker,
    handleRejectSpeaker,
    handleInviteSpeaker,
    handleDemoteSpeaker,
    handleKickParticipant,
    handleBanParticipant,
    handleForceMuteParticipant,
    handleTransferHost,
    handleEditRoom,
    handleCancelRoom,
    sendChatMessage,
    sendReaction,
    handleLeaveRoom,
  };
}
