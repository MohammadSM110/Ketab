/**
 * KetabGap - Authoritative Public User Profile Manager
 * Aggregates strictly PII-stripped public user profiles, real completed hosted gatherings,
 * actual hosting minutes, and approved/published voice recordings.
 * Never exposes private PII, emails, moderation history, or subscriber lists/counts.
 */

import fs from 'fs';
import path from 'path';
import {
  PublicHostedGatheringItem,
  PublicUserProfile,
  PublicUserSummary,
  PublicVoiceRecordingItem,
} from '../types/user';
import { LiveAudioSession } from '../types/audio';
import { AdminManager } from './adminManager';
import { AudioRoomManager } from './audioRoomManager';
import { MonetizationManager } from './monetizationManager';
import { NotificationManager } from './notificationManager';
import { resolvePredefinedAvatar } from '../core/config/avatars';

interface StoredPublicUser {
  id: string;
  displayName: string;
  username: string;
  bio?: string;
  photoURL: string | null;
  status: 'active' | 'suspended' | 'deactivated';
  createdAt: string;
  updatedAt: string;
}

const PUBLIC_USERS_CACHE_FILE = path.resolve('.ketabgap-public-users.json');

export class PublicProfileManager {
  private static syncedUsers: Map<string, StoredPublicUser> = new Map();
  private static initialized = false;

  private static init(): void {
    if (this.initialized) return;
    this.initialized = true;
    try {
      if (fs.existsSync(PUBLIC_USERS_CACHE_FILE)) {
        const raw = JSON.parse(fs.readFileSync(PUBLIC_USERS_CACHE_FILE, 'utf-8'));
        if (Array.isArray(raw)) {
          for (const item of raw) {
            if (item?.id && item?.displayName && item?.username) {
              this.syncedUsers.set(item.id, {
                ...item,
                photoURL: resolvePredefinedAvatar(item.photoURL, item.id),
              });
            }
          }
        }
      }
    } catch {
      // Ignore cache read error
    }
  }

  private static saveCache(): void {
    try {
      fs.writeFileSync(
        PUBLIC_USERS_CACHE_FILE,
        JSON.stringify(Array.from(this.syncedUsers.values()), null, 2),
        'utf-8'
      );
    } catch {
      // Ignore on read-only FS
    }
  }

  /**
   * Register or update a user's public-safe fields (never stores PII)
   */
  public static syncPublicUser(input: {
    id: string;
    displayName: string;
    username: string;
    bio?: string | null;
    photoURL?: string | null;
    status?: 'active' | 'suspended' | 'deactivated';
    createdAt?: string;
  }): StoredPublicUser | null {
    this.init();
    const id = String(input.id || '').trim();
    const displayName = String(input.displayName || '').trim();
    const username = String(input.username || '')
      .trim()
      .toLowerCase();

    if (!id || !displayName || id === 'guest') return null;

    const existing = this.syncedUsers.get(id);
    const nowIso = new Date().toISOString();
    const normalizedPhotoURL = resolvePredefinedAvatar(
      input.photoURL !== undefined ? input.photoURL : existing?.photoURL,
      id
    );
    const record: StoredPublicUser = {
      id,
      displayName: displayName.slice(0, 60),
      username: (username || `user_${id.slice(0, 8)}`).slice(0, 32),
      bio: typeof input.bio === 'string' ? input.bio.trim().slice(0, 500) : existing?.bio,
      photoURL: normalizedPhotoURL,
      status: input.status || existing?.status || 'active',
      createdAt: input.createdAt || existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    this.syncedUsers.set(id, record);
    this.saveCache();
    AudioRoomManager.syncUserAvatar(id, record.photoURL, record.displayName);
    return record;
  }

  /**
   * Collect all active, non-suspended, non-deactivated public user records
   * by merging AdminManager directory (excluding suspended/banned/purged seeds)
   * with synced registered users and real room hosts.
   */
  private static getAllActivePublicUsers(): StoredPublicUser[] {
    this.init();
    const userMap = new Map<string, StoredPublicUser>();
    const seedPurged = AudioRoomManager.isSeedPurged();

    // 1. Pull non-suspended users from AdminManager directory (strip all PII & admin fields)
    const adminUsers = AdminManager.getUsers();
    for (const u of adminUsers) {
      if (!u.id || u.id === 'admin_ketabgap') continue;
      if (u.accountStatus === 'suspended' || u.accountStatus === 'banned') continue;
      if (seedPurged && u.id.startsWith('user_') && !this.syncedUsers.has(u.id)) {
        // Respect seed purge if user is purely a seed user
        const isSeedAccount = [
          'user_sara_ahmadi',
          'user_ali_rezaei',
          'user_maryam_tehrani',
          'user_babak',
          'user_reza_moradi',
          'user_mina',
          'user_negar',
          'user_farhad',
          'user_parisa',
          'user_arash',
          'user_niloufar',
        ].includes(u.id);
        if (isSeedAccount) continue;
      }

      userMap.set(u.id, {
        id: u.id,
        displayName: u.displayName,
        username: u.username,
        bio: u.bio,
        photoURL: resolvePredefinedAvatar(u.photoURL, u.id),
        status: 'active',
        createdAt: u.registeredAt,
        updatedAt: u.lastActiveAt || u.registeredAt,
      });
    }

    // 2. Overlay synced users (newly registered or edited profiles take precedence)
    for (const u of this.syncedUsers.values()) {
      if (u.status === 'suspended' || u.status === 'deactivated') {
        userMap.delete(u.id);
        continue;
      }
      const prev = userMap.get(u.id);
      const rawPhoto = u.photoURL !== undefined ? u.photoURL : prev?.photoURL;
      userMap.set(u.id, {
        ...prev,
        ...u,
        bio: u.bio !== undefined ? u.bio : prev?.bio,
        photoURL: resolvePredefinedAvatar(rawPhoto, u.id),
      });
    }

    // 3. Ensure any real non-seed host in AudioRoomManager is discoverable even if not in AdminManager
    for (const session of AudioRoomManager.getAllSessions()) {
      if (!session.hostId || session.visibility === 'hidden') continue;
      if (userMap.has(session.hostId)) continue;
      const hostSpeaker = session.speakers.find((s) => s.id === session.hostId);
      if (hostSpeaker) {
        userMap.set(session.hostId, {
          id: hostSpeaker.id,
          displayName: hostSpeaker.displayName,
          username: hostSpeaker.username || hostSpeaker.id,
          photoURL: resolvePredefinedAvatar(hostSpeaker.photoURL, hostSpeaker.id),
          status: 'active',
          createdAt: session.startedAt || session.scheduledStartTime || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    return Array.from(userMap.values());
  }

  /**
   * Compute actual duration in minutes for a genuinely completed room session.
   * Returns null for cancelled, live, scheduled, or incomplete gatherings.
   */
  private static resolveCompletedDurationMinutes(session: LiveAudioSession): number | null {
    // Strictly exclude cancelled, live, scheduled, hidden, or admin-terminated rooms
    const normalizedStatus = session.status as string;
    if (normalizedStatus !== 'completed' && normalizedStatus !== 'ended') {
      return null;
    }
    if (session.terminatedByAdmin || session.visibility === 'hidden') {
      return null;
    }

    const startIso = session.startedAt;
    const endIso = session.endedAt;
    const startMs = startIso ? new Date(startIso).getTime() : NaN;
    const endMs = endIso ? new Date(endIso).getTime() : NaN;

    // Require completion proof: either valid start+end timestamps or explicit positive durationMinutes with completion timestamp
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
      const diffMin = Math.round((endMs - startMs) / 60000);
      if (diffMin > 0) {
        return diffMin;
      }
      // If a real room was started and ended within < 30s, count 1 minute only if it was genuinely started and ended
      if (endMs > startMs) {
        return 1;
      }
    }

    if (
      typeof session.durationMinutes === 'number' &&
      session.durationMinutes > 0 &&
      (Boolean(endIso) || session.isSeed)
    ) {
      return Math.round(session.durationMinutes);
    }

    // Incomplete session (never properly started/completed) -> exclude
    return null;
  }

  /**
   * Compute real completed hosted gatherings for a user (excludes cancelled & incomplete)
   */
  private static getCompletedGatheringsForUser(userId: string): PublicHostedGatheringItem[] {
    const sessions = AudioRoomManager.getAllSessions();
    const items: PublicHostedGatheringItem[] = [];

    for (const session of sessions) {
      if (session.hostId !== userId) continue;
      const durationMinutes = this.resolveCompletedDurationMinutes(session);
      if (durationMinutes === null) continue;

      const eventDate =
        session.endedAt ||
        session.startedAt ||
        session.scheduledStartTime ||
        new Date().toISOString();

      items.push({
        roomId: session.roomId,
        title: session.title || 'هم‌نشینی لایبروم',
        bookId: session.bookId,
        bookTitle: session.bookTitle || session.title || 'لایبروم',
        bookAuthor: session.bookAuthor,
        bookCoverUrl: session.coverImageUrl,
        categoryName: session.categoryName,
        date: eventDate,
        durationMinutes,
      });
    }

    // Sort newest first
    items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return items;
  }

  /**
   * Compute real approved & published voice recordings for a user (excludes drafts & pending)
   */
  private static getPublishedRecordingsForUser(userId: string): PublicVoiceRecordingItem[] {
    MonetizationManager.init();
    const approved = MonetizationManager.getPublishedAudioContents({ creatorId: userId }).filter(
      (item) => item.status === 'approved'
    );

    return approved
      .map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        bookId: item.bookId,
        bookTitle: item.bookTitle,
        bookAuthor: item.bookAuthor,
        bookCoverUrl: item.bookCoverUrl,
        commentaryType: item.commentaryType,
        durationSeconds: item.durationSeconds,
        audioUrl: `/api/monetization/audio-stream/${encodeURIComponent(item.id)}`,
        publishedAt: item.publishedAt || item.reviewedAt || item.createdAt,
      }))
      .sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
  }

  /**
   * Build compact summary for Explore People Discovery & Search
   */
  private static buildSummary(user: StoredPublicUser): PublicUserSummary {
    const gatherings = this.getCompletedGatheringsForUser(user.id);
    const recordings = this.getPublishedRecordingsForUser(user.id);
    const totalHostingMinutes = gatherings.reduce((sum, g) => sum + g.durationMinutes, 0);

    return {
      id: user.id,
      displayName: user.displayName,
      username: user.username,
      bio: user.bio,
      photoURL: user.photoURL,
      publishedRecordingsCount: recordings.length,
      completedGatheringsCount: gatherings.length,
      totalHostingMinutes,
    };
  }

  /**
   * List or search public users by displayName and username
   */
  public static searchPublicUsers(query?: string, limit = 50): PublicUserSummary[] {
    const allUsers = this.getAllActivePublicUsers();
    const q = (query || '').trim().toLowerCase().replace(/^@/, '');

    const filtered = q
      ? allUsers.filter(
          (u) =>
            u.displayName.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q)
        )
      : allUsers;

    const summaries = filtered.map((u) => this.buildSummary(u));

    // Sort contributors with more completed gatherings / published recordings first, then alphabetically
    summaries.sort((a, b) => {
      const scoreA = a.completedGatheringsCount * 3 + a.publishedRecordingsCount * 4;
      const scoreB = b.completedGatheringsCount * 3 + b.publishedRecordingsCount * 4;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.displayName.localeCompare(b.displayName, 'fa');
    });

    return summaries.slice(0, Math.max(1, Math.min(limit, 100)));
  }

  /**
   * Get full public profile for a specific user (by ID or username)
   * Includes real stats, approved voice recordings, completed gatherings history,
   * and viewer's own Notify Me boolean state (never subscriber counts or lists).
   */
  public static getPublicProfile(
    userIdOrUsername: string,
    viewerId?: string
  ): PublicUserProfile | null {
    const lookup = String(userIdOrUsername || '').trim();
    if (!lookup) return null;

    const cleanLookup = lookup.toLowerCase().replace(/^@/, '');
    const allUsers = this.getAllActivePublicUsers();
    const user = allUsers.find(
      (u) => u.id === lookup || u.username.toLowerCase() === cleanLookup
    );
    if (!user) return null;

    const hostedGatherings = this.getCompletedGatheringsForUser(user.id);
    const publishedRecordings = this.getPublishedRecordingsForUser(user.id);
    const totalHostingMinutes = hostedGatherings.reduce((sum, g) => sum + g.durationMinutes, 0);

    const viewerNotifyMeEnabled =
      viewerId && viewerId !== 'guest' && viewerId !== user.id
        ? NotificationManager.isSubscribedToHostAlerts(viewerId, user.id)
        : false;

    return {
      id: user.id,
      displayName: user.displayName,
      username: user.username,
      bio: user.bio,
      photoURL: user.photoURL,
      createdAt: user.createdAt,
      stats: {
        publishedRecordingsCount: publishedRecordings.length,
        completedGatheringsCount: hostedGatherings.length,
        totalHostingMinutes,
      },
      publishedRecordings,
      hostedGatherings,
      viewerNotifyMeEnabled,
    };
  }
}
