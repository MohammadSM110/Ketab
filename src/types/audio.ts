/**
 * KetabGap - Live Audio Gathering Types
 * Authoritative types for Clubhouse-style live book gathering rooms.
 */

import { UserSnapshot } from './common';

export type RoomRole = 'host' | 'moderator' | 'speaker' | 'listener';
export type RoomSessionStatus = 'scheduled' | 'live' | 'completed' | 'cancelled';

export interface AudioParticipant extends UserSnapshot {
  role: RoomRole;
  isMuted: boolean;
  isSpeaking: boolean;
  audioLevel: number; // 0.0 to 1.0
  hasHandRaised: boolean;
  joinedAt: string;
}

export interface SpeakingRequest {
  user: UserSnapshot;
  requestedAt: string;
}

export interface InRoomChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  time: string;
  isHost?: boolean;
  timestamp: number;
}

export interface RoomReaction {
  id: string;
  roomId: string;
  emoji: string;
  senderId: string;
  senderName: string;
  timestamp: number;
}

export interface LiveAudioSession {
  roomId: string;
  status: RoomSessionStatus;
  hostId: string;
  title?: string;
  subtitle?: string;
  description?: string;
  bookTitle?: string;
  bookAuthor?: string;
  bookId?: string;
  coverImageUrl?: string;
  categoryName?: string;
  topicIds?: string[];
  capacity?: number; // 0 or undefined for unlimited
  bannedUserIds?: string[];
  scheduledStartTime?: string;
  timeZone?: string;
  startedAt?: string;
  endedAt?: string;
  durationMinutes?: number;
  durationSeconds?: number;
  updatedAt?: string;
  sessionSummary?: string;
  isSeed?: boolean;
  visibility?: 'public' | 'unlisted' | 'private' | 'hidden';
  isPrivatePaid?: boolean;
  entryFee?: number;
  commissionRate?: number;
  paidParticipantIds?: string[];
  moderationPolicyAcceptedAt?: string;
  terminatedByAdmin?: boolean;
  terminationReason?: string;
  terminatedAt?: string;
  terminatedByAdminName?: string;
  speakers: AudioParticipant[];
  listeners: AudioParticipant[];
  speakingRequests: SpeakingRequest[];
  chatMessages?: InRoomChatMessage[];
}
