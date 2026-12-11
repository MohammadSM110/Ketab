/**
 * KetabGap - Authoritative Server Scheduled Notification Engine
 * Manages scheduled gathering jobs with persistent recovery, UTC/IANA timezone handling,
 * versioned rescheduling, cancellation handling, and modular trigger dispatch.
 *
 * CRITICAL INVARIANT:
 * Reaching scheduledStartTime sends start notifications to Creator + eligible followers,
 * while keeping the room's status as 'scheduled' until the creator starts it manually.
 */

import fs from 'fs';
import path from 'path';
import { ScheduledNotificationJob } from '../types/notification';
import { AudioRoomManager } from './audioRoomManager';
import { NotificationManager } from './notificationManager';
import { NotificationTriggerEngine } from './notificationTriggers';

interface PersistedSchedulerState {
  jobs: ScheduledNotificationJob[];
  permanentDedupKeys: string[];
  updatedAt: string;
}

const DEFAULT_STATE_FILE = path.resolve('.ketabgap-scheduler-state.json');

class ScheduledNotificationEngineClass {
  private jobs: Map<string, ScheduledNotificationJob> = new Map();
  private tickInterval: NodeJS.Timeout | null = null;
  private isRunning = false;
  private lastTickAt: string | undefined;
  private stateFilePath = DEFAULT_STATE_FILE;
  private persistenceEnabled = true;

  public configurePersistence(options: { enabled?: boolean; stateFilePath?: string }): void {
    if (options.enabled !== undefined) {
      this.persistenceEnabled = options.enabled;
    }
    if (options.stateFilePath) {
      this.stateFilePath = options.stateFilePath;
    }
  }

  public start(intervalMs = 5000): void {
    this.loadState();
    this.reconcileSessionsFromAudioRoomManager();

    if (this.tickInterval) {
      clearInterval(this.tickInterval);
    }

    this.isRunning = true;
    // Run an immediate evaluation to recover any jobs missed during downtime
    this.evaluateNow();

    this.tickInterval = setInterval(() => {
      this.evaluateNow();
    }, intervalMs);

    if (typeof this.tickInterval.unref === 'function') {
      this.tickInterval.unref();
    }
  }

  public stop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    this.isRunning = false;
  }

  public resetForTests(): void {
    this.stop();
    this.jobs.clear();
    this.lastTickAt = undefined;
  }

  private loadState(): void {
    if (!this.persistenceEnabled) return;
    try {
      if (!fs.existsSync(this.stateFilePath)) return;
      const raw = fs.readFileSync(this.stateFilePath, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedSchedulerState;

      if (Array.isArray(parsed?.permanentDedupKeys)) {
        NotificationManager.restorePermanentDedupKeys(parsed.permanentDedupKeys);
      }
      if (Array.isArray(parsed?.jobs)) {
        for (const job of parsed.jobs) {
          if (job?.roomId) {
            // If server stopped mid-processing, recover to pending so it can be safely re-evaluated with idempotent dedup
            if (job.status === 'processing') {
              job.status = 'pending';
            }
            this.jobs.set(job.roomId, job);
          }
        }
      }
    } catch (err) {
      console.warn('[ScheduledNotificationEngine] Failed to load persisted state:', err);
    }
  }

  private persistState(): void {
    if (!this.persistenceEnabled) return;
    try {
      const state: PersistedSchedulerState = {
        jobs: Array.from(this.jobs.values()),
        permanentDedupKeys: NotificationManager.getPermanentDedupKeys().slice(-2000),
        updatedAt: new Date().toISOString(),
      };
      fs.writeFileSync(this.stateFilePath, JSON.stringify(state, null, 2), 'utf-8');
    } catch {
      // Non-fatal in read-only environments
    }
  }

  private reconcileSessionsFromAudioRoomManager(): void {
    const sessions = AudioRoomManager.getAllSessions();
    for (const session of sessions) {
      if (session.status === 'scheduled' && session.scheduledStartTime && !session.isSeed) {
        if (!this.jobs.has(session.roomId)) {
          this.upsertRoomSchedule({
            roomId: session.roomId,
            roomTitle: session.title || 'هم‌نشینی لایبروم',
            bookId: session.bookId,
            bookTitle: session.bookTitle,
            topicIds: session.topicIds || [],
            categoryName: session.categoryName,
            creatorId: session.hostId,
            creatorName: session.speakers?.[0]?.displayName,
            scheduledStartTime: session.scheduledStartTime,
            creatorTimeZone: session.timeZone,
            status: 'scheduled',
          });
        }
      }
    }
  }

  /**
   * Register or update a scheduled room job.
   * Changing scheduledStartTime increments scheduleVersion and re-arms the pending job.
   */
  public upsertRoomSchedule(params: {
    roomId: string;
    roomTitle: string;
    bookId?: string;
    bookTitle?: string;
    topicIds?: string[];
    categoryName?: string;
    creatorId: string;
    creatorName?: string;
    scheduledStartTime?: string;
    creatorTimeZone?: string;
    status?: string;
  }): ScheduledNotificationJob | null {
    const roomStatus = params.status || 'scheduled';
    if (roomStatus === 'live') {
      this.markRoomStartedEarly(params.roomId);
      return null;
    }
    if (roomStatus === 'cancelled' || roomStatus === 'completed') {
      this.cancelRoomSchedule(params.roomId);
      return null;
    }
    if (!params.scheduledStartTime) {
      return null;
    }

    const parsedDate = new Date(params.scheduledStartTime);
    if (Number.isNaN(parsedDate.getTime())) {
      return null;
    }
    const canonicalIso = parsedDate.toISOString();
    const nowIso = new Date().toISOString();
    const existing = this.jobs.get(params.roomId);

    if (existing) {
      const timeChanged = existing.scheduledStartTime !== canonicalIso;
      const nextVersion = timeChanged ? existing.scheduleVersion + 1 : existing.scheduleVersion;

      const updated: ScheduledNotificationJob = {
        ...existing,
        jobId: timeChanged ? `job_${params.roomId}_v${nextVersion}` : existing.jobId,
        roomTitle: params.roomTitle || existing.roomTitle,
        bookId: params.bookId !== undefined ? params.bookId : existing.bookId,
        bookTitle: params.bookTitle !== undefined ? params.bookTitle : existing.bookTitle,
        topicIds: params.topicIds && params.topicIds.length > 0 ? params.topicIds : existing.topicIds,
        categoryName: params.categoryName || existing.categoryName,
        creatorId: params.creatorId || existing.creatorId,
        creatorName: params.creatorName || existing.creatorName,
        scheduledStartTime: canonicalIso,
        creatorTimeZone: params.creatorTimeZone || existing.creatorTimeZone || 'Asia/Tehran',
        scheduleVersion: nextVersion,
        status: timeChanged ? 'pending' : existing.status,
        updatedAt: nowIso,
      };
      this.jobs.set(params.roomId, updated);
      this.persistState();
      return updated;
    }

    const fresh: ScheduledNotificationJob = {
      jobId: `job_${params.roomId}_v1`,
      roomId: params.roomId,
      roomTitle: params.roomTitle,
      bookId: params.bookId,
      bookTitle: params.bookTitle,
      topicIds: params.topicIds || [],
      categoryName: params.categoryName,
      creatorId: params.creatorId,
      creatorName: params.creatorName,
      scheduledStartTime: canonicalIso,
      creatorTimeZone: params.creatorTimeZone || 'Asia/Tehran',
      scheduleVersion: 1,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.jobs.set(params.roomId, fresh);
    this.persistState();
    return fresh;
  }

  public cancelRoomSchedule(roomId: string): boolean {
    const job = this.jobs.get(roomId);
    if (!job) return false;
    if (job.status === 'pending' || job.status === 'processing') {
      job.status = 'cancelled';
      job.updatedAt = new Date().toISOString();
      this.persistState();
      return true;
    }
    return false;
  }

  public markRoomStartedEarly(roomId: string): boolean {
    const job = this.jobs.get(roomId);
    if (!job) return false;
    if (job.status === 'pending' || job.status === 'processing') {
      job.status = 'skipped_already_live';
      job.processedAt = new Date().toISOString();
      job.updatedAt = job.processedAt;
      this.persistState();
      return true;
    }
    return false;
  }

  /**
   * Authoritative scheduler tick: evaluates all pending jobs whose scheduledStartTime <= nowMs.
   * Never mutates room.status from 'scheduled' to 'live' — creator starts the room manually.
   */
  public evaluateNow(nowMs = Date.now()): {
    evaluatedCount: number;
    dispatchedJobs: ScheduledNotificationJob[];
  } {
    this.lastTickAt = new Date(nowMs).toISOString();
    const dispatchedJobs: ScheduledNotificationJob[] = [];
    let evaluatedCount = 0;

    for (const job of this.jobs.values()) {
      if (job.status !== 'pending') continue;

      const dueMs = Date.parse(job.scheduledStartTime);
      if (Number.isNaN(dueMs) || dueMs > nowMs) continue;

      evaluatedCount++;
      job.status = 'processing';
      job.updatedAt = new Date(nowMs).toISOString();

      const session = AudioRoomManager.getSession(job.roomId);
      if (!session) {
        job.status = 'cancelled';
        job.lastError = 'Room session no longer exists';
        job.updatedAt = new Date(nowMs).toISOString();
        continue;
      }

      if (session.status === 'live') {
        job.status = 'skipped_already_live';
        job.processedAt = new Date(nowMs).toISOString();
        job.updatedAt = job.processedAt;
        continue;
      }

      if (session.status === 'cancelled' || session.status === 'completed') {
        job.status = 'cancelled';
        job.processedAt = new Date(nowMs).toISOString();
        job.updatedAt = job.processedAt;
        continue;
      }

      try {
        const triggerResults = NotificationTriggerEngine.evaluate({
          event: 'scheduled_start_due',
          roomId: session.roomId,
          roomTitle: session.title || job.roomTitle,
          bookId: session.bookId || job.bookId,
          bookTitle: session.bookTitle || job.bookTitle,
          topicIds: session.topicIds || job.topicIds || [],
          categoryName: session.categoryName || job.categoryName,
          creatorId: session.hostId || job.creatorId,
          creatorName: session.speakers?.[0]?.displayName || job.creatorName,
          creatorAvatar: session.speakers?.[0]?.photoURL || undefined,
          scheduledStartTime: session.scheduledStartTime || job.scheduledStartTime,
          timeZone: session.timeZone || job.creatorTimeZone,
          status: session.status,
          jobId: job.jobId,
          scheduleVersion: job.scheduleVersion,
        });

        job.dispatchedCounts = {
          creator: triggerResults.creator?.dispatchedCount || 0,
          room: triggerResults.room?.dispatchedCount || 0,
          topic: triggerResults.topic?.dispatchedCount || 0,
          book: triggerResults.book?.dispatchedCount || 0,
        };
        job.status = 'dispatched';
        job.processedAt = new Date(nowMs).toISOString();
        job.updatedAt = job.processedAt;
        job.lastError = undefined;
        dispatchedJobs.push({ ...job });
      } catch (err: any) {
        job.status = 'pending';
        job.lastError = err?.message || 'Unknown scheduler dispatch error';
        job.updatedAt = new Date(nowMs).toISOString();
      }
    }

    if (evaluatedCount > 0) {
      this.persistState();
    }

    return { evaluatedCount, dispatchedJobs };
  }

  public getJobs(): ScheduledNotificationJob[] {
    return Array.from(this.jobs.values()).sort(
      (a, b) => Date.parse(b.scheduledStartTime) - Date.parse(a.scheduledStartTime)
    );
  }

  public getJob(roomId: string): ScheduledNotificationJob | null {
    return this.jobs.get(roomId) || null;
  }

  public getStats(): {
    pendingJobs: number;
    dispatchedJobs: number;
    cancelledJobs: number;
    isRunning: boolean;
    lastTickAt?: string;
  } {
    let pendingJobs = 0;
    let dispatchedJobs = 0;
    let cancelledJobs = 0;

    for (const job of this.jobs.values()) {
      if (job.status === 'pending' || job.status === 'processing') pendingJobs++;
      else if (job.status === 'dispatched') dispatchedJobs++;
      else if (job.status === 'cancelled' || job.status === 'skipped_already_live') cancelledJobs++;
    }

    return {
      pendingJobs,
      dispatchedJobs,
      cancelledJobs,
      isRunning: this.isRunning,
      lastTickAt: this.lastTickAt,
    };
  }
}

export const ScheduledNotificationEngine = new ScheduledNotificationEngineClass();
