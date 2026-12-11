/**
 * KetabGap - Modular Entity-Separated Notification Trigger Engine
 * Isolates eligibility rules, Persian copy, and idempotency keys per entity type:
 * - Creator (gathering host start prompt)
 * - Room (followed/joined room start, reschedule, cancellation)
 * - Topic (new/upcoming gathering in followed topic)
 * - Book (extensible module for book followers)
 */

import { NotificationEntityType } from '../types/notification';
import { NotificationManager } from './notificationManager';

export type NotificationTriggerEvent =
  | 'gathering_created'
  | 'gathering_started'
  | 'scheduled_start_due'
  | 'gathering_updated'
  | 'gathering_cancelled';

export interface NotificationTriggerContext {
  event: NotificationTriggerEvent;
  roomId: string;
  roomTitle: string;
  bookId?: string;
  bookTitle?: string;
  topicIds: string[];
  categoryName?: string;
  creatorId: string;
  creatorName?: string;
  creatorAvatar?: string;
  scheduledStartTime?: string;
  timeZone?: string;
  status?: 'scheduled' | 'live' | 'completed' | 'cancelled';
  jobId?: string;
  scheduleVersion?: number;
}

export interface TriggerEvaluationResult {
  entityType: NotificationEntityType;
  recipientCount: number;
  dispatchedCount: number;
  recipientIds: string[];
}

export interface NotificationEntityTrigger {
  readonly entityType: NotificationEntityType;
  readonly supportedEvents: NotificationTriggerEvent[];
  evaluate(ctx: NotificationTriggerContext): TriggerEvaluationResult;
}

export function formatScheduledTimeInTimeZone(isoTime?: string, timeZone?: string): string {
  if (!isoTime) return '';
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) return '';

  const tz = (timeZone && timeZone.trim()) || 'Asia/Tehran';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      timeZone: tz,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
}

function resolveUserPreferredTimeZone(userId: string, fallbackTimeZone?: string): string {
  const tokens = NotificationManager.getUserDeviceTokens(userId);
  const activeWithTz = tokens.find((t) => t.isActive && t.timeZone);
  return activeWithTz?.timeZone || fallbackTimeZone || 'Asia/Tehran';
}

/**
 * 1. Creator Start Trigger (Notifies gathering creator at scheduled start time)
 */
export const CreatorStartTrigger: NotificationEntityTrigger = {
  entityType: 'creator',
  supportedEvents: ['scheduled_start_due'],
  evaluate(ctx) {
    if (ctx.event !== 'scheduled_start_due' || !ctx.creatorId) {
      return { entityType: 'creator', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const version = ctx.scheduleVersion || 1;
    const tz = resolveUserPreferredTimeZone(ctx.creatorId, ctx.timeZone);
    const localTime = formatScheduledTimeInTimeZone(ctx.scheduledStartTime, tz);
    const timeNote = localTime ? ` (ساعت ${localTime})` : '';

    const notif = NotificationManager.dispatch({
      recipientId: ctx.creatorId,
      entityType: 'creator',
      type: 'creator_room_start',
      title: `زمان شروع هم‌نشینی «${ctx.roomTitle}» فرا رسید`,
      body: `زمان مقرر آغاز گفت‌وگو پیرامون «${ctx.bookTitle || ctx.roomTitle}»${timeNote} رسیده است. برای شروع روم و باز شدن استیج وارد اتاق شوید.`,
      actionUrl: `/room/${ctx.roomId}`,
      roomId: ctx.roomId,
      roomTitle: ctx.roomTitle,
      bookId: ctx.bookId,
      bookTitle: ctx.bookTitle,
      jobId: ctx.jobId,
      scheduledStartTime: ctx.scheduledStartTime,
      timeZone: tz,
      dedupKey: `sched_v${version}_creator_${ctx.roomId}_${ctx.creatorId}`,
      permanentDedup: true,
    });

    return {
      entityType: 'creator',
      recipientCount: 1,
      dispatchedCount: notif ? 1 : 0,
      recipientIds: [ctx.creatorId],
    };
  },
};

/**
 * 2. Room Follow Trigger (Notifies room followers & pre-joined members)
 */
export const RoomFollowTrigger: NotificationEntityTrigger = {
  entityType: 'room',
  supportedEvents: ['scheduled_start_due', 'gathering_updated', 'gathering_cancelled'],
  evaluate(ctx) {
    const followers = NotificationManager.getRoomFollowers(ctx.roomId);
    const members = NotificationManager.getRoomMembers(ctx.roomId);
    const recipientIds = Array.from(new Set([...followers, ...members])).filter(
      (uid) => uid && uid !== ctx.creatorId
    );

    if (recipientIds.length === 0) {
      return { entityType: 'room', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const version = ctx.scheduleVersion || 1;
    let dispatchedCount = 0;

    if (ctx.event === 'scheduled_start_due') {
      for (const uid of recipientIds) {
        const tz = resolveUserPreferredTimeZone(uid, ctx.timeZone);
        const localTime = formatScheduledTimeInTimeZone(ctx.scheduledStartTime, tz);
        const timeNote = localTime ? ` (${localTime})` : '';

        const delivered = NotificationManager.dispatch({
          recipientId: uid,
          entityType: 'room',
          type: 'room_scheduled_start',
          title: 'رومی که دنبال کردی قراره شروع بشه',
          body: `هم‌نشینی «${ctx.roomTitle}» پیرامون کتاب «${ctx.bookTitle || ctx.roomTitle}»${timeNote} در آستانه آغاز است.`,
          actionUrl: `/room/${ctx.roomId}`,
          roomId: ctx.roomId,
          roomTitle: ctx.roomTitle,
          bookId: ctx.bookId,
          bookTitle: ctx.bookTitle,
          jobId: ctx.jobId,
          scheduledStartTime: ctx.scheduledStartTime,
          timeZone: tz,
          dedupKey: `sched_v${version}_room_${ctx.roomId}_${uid}`,
          permanentDedup: true,
          actor: ctx.creatorName
            ? {
                id: ctx.creatorId,
                displayName: ctx.creatorName,
                photoURL: ctx.creatorAvatar,
              }
            : undefined,
        });
        if (delivered) dispatchedCount++;
      }
    } else if (ctx.event === 'gathering_updated') {
      for (const uid of recipientIds) {
        const tz = resolveUserPreferredTimeZone(uid, ctx.timeZone);
        const localTime = formatScheduledTimeInTimeZone(ctx.scheduledStartTime, tz);
        const body = localTime
          ? `زمان برگزاری روم «${ctx.roomTitle}» به ${localTime} تغییر یافت.`
          : `زمان برگزاری هم‌نشینی «${ctx.roomTitle}» توسط میزبان به‌روزرسانی شد.`;

        const delivered = NotificationManager.dispatch({
          recipientId: uid,
          entityType: 'room',
          type: 'room_updated',
          title: `تغییر زمان هم‌نشینی «${ctx.roomTitle}»`,
          body,
          actionUrl: `/room/${ctx.roomId}`,
          roomId: ctx.roomId,
          roomTitle: ctx.roomTitle,
          bookId: ctx.bookId,
          bookTitle: ctx.bookTitle,
          scheduledStartTime: ctx.scheduledStartTime,
          timeZone: tz,
          dedupKey: `room_updated_v${version}_${ctx.roomId}_${uid}`,
        });
        if (delivered) dispatchedCount++;
      }
    } else if (ctx.event === 'gathering_cancelled') {
      for (const uid of recipientIds) {
        const delivered = NotificationManager.dispatch({
          recipientId: uid,
          entityType: 'room',
          type: 'room_cancelled',
          title: `لغو هم‌نشینی «${ctx.roomTitle}»`,
          body: `برگزاری روم «${ctx.roomTitle}» توسط میزبان لغو گردید.`,
          actionUrl: '/rooms',
          roomId: ctx.roomId,
          roomTitle: ctx.roomTitle,
          bookId: ctx.bookId,
          bookTitle: ctx.bookTitle,
          dedupKey: `room_cancelled_${ctx.roomId}_${uid}`,
          permanentDedup: true,
        });
        if (delivered) dispatchedCount++;
      }
    }

    return {
      entityType: 'room',
      recipientCount: recipientIds.length,
      dispatchedCount,
      recipientIds,
    };
  },
};

/**
 * 3. Topic Follow Trigger (Notifies followers of topics when a gathering is created/scheduled)
 */
export const TopicFollowTrigger: NotificationEntityTrigger = {
  entityType: 'topic',
  supportedEvents: ['gathering_created'],
  evaluate(ctx) {
    if (ctx.event !== 'gathering_created') {
      return { entityType: 'topic', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const topicList =
      ctx.topicIds && ctx.topicIds.length > 0
        ? ctx.topicIds
        : [ctx.categoryName?.toLowerCase() || 'literature'];

    const uniqueRecipients = new Map<string, string>(); // userId -> matched topicId
    for (const topicId of topicList) {
      const followers = NotificationManager.getTopicFollowers(topicId);
      for (const uid of followers) {
        if (uid && uid !== ctx.creatorId && !uniqueRecipients.has(uid)) {
          uniqueRecipients.set(uid, topicId);
        }
      }
    }

    const recipientIds = Array.from(uniqueRecipients.keys());
    if (recipientIds.length === 0) {
      return { entityType: 'topic', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const isScheduled = (ctx.status || 'scheduled') === 'scheduled';
    let dispatchedCount = 0;

    for (const uid of recipientIds) {
      const matchedTopicId = uniqueRecipients.get(uid)!;
      const tz = resolveUserPreferredTimeZone(uid, ctx.timeZone);
      const localTime = isScheduled
        ? formatScheduledTimeInTimeZone(ctx.scheduledStartTime, tz)
        : '';
      const timeSuffix = localTime ? ` در تاریخ ${localTime}` : '';

      const delivered = NotificationManager.dispatch({
        recipientId: uid,
        entityType: 'topic',
        type: isScheduled ? 'topic_upcoming_room' : 'topic_new_room',
        title: 'در مورد موضوع مورد علاقه‌ت یک روم می‌خواد صورت بگیره',
        body: `هم‌نشینی «${ctx.roomTitle}» پیرامون «${ctx.bookTitle || ctx.roomTitle}» توسط ${
          ctx.creatorName || 'میزبان'
        }${timeSuffix} تشکیل شد.`,
        actionUrl: `/room/${ctx.roomId}`,
        roomId: ctx.roomId,
        roomTitle: ctx.roomTitle,
        topicId: matchedTopicId,
        topicName: ctx.categoryName || 'موضوعات ادبی',
        bookId: ctx.bookId,
        bookTitle: ctx.bookTitle,
        scheduledStartTime: ctx.scheduledStartTime,
        timeZone: tz,
        dedupKey: `topic_created_${ctx.roomId}_${uid}`,
        permanentDedup: true,
        actor: ctx.creatorName
          ? {
              id: ctx.creatorId,
              displayName: ctx.creatorName,
              avatarUrl: ctx.creatorAvatar,
            }
          : undefined,
      });
      if (delivered) dispatchedCount++;
    }

    return {
      entityType: 'topic',
      recipientCount: recipientIds.length,
      dispatchedCount,
      recipientIds,
    };
  },
};

/**
 * 4. Book Follow Trigger (Modular & extensible entity trigger for book followers)
 */
export const BookFollowTrigger: NotificationEntityTrigger = {
  entityType: 'book',
  supportedEvents: ['gathering_created', 'scheduled_start_due'],
  evaluate(ctx) {
    if (!ctx.bookId) {
      return { entityType: 'book', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const followers = NotificationManager.getBookFollowers(ctx.bookId).filter(
      (uid) => uid && uid !== ctx.creatorId
    );
    if (followers.length === 0) {
      return { entityType: 'book', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const version = ctx.scheduleVersion || 1;
    let dispatchedCount = 0;

    if (ctx.event === 'gathering_created') {
      const isScheduled = (ctx.status || 'scheduled') === 'scheduled';
      for (const uid of followers) {
        const tz = resolveUserPreferredTimeZone(uid, ctx.timeZone);
        const localTime = isScheduled
          ? formatScheduledTimeInTimeZone(ctx.scheduledStartTime, tz)
          : '';
        const delivered = NotificationManager.dispatch({
          recipientId: uid,
          entityType: 'book',
          type: 'book_new_room',
          title: `هم‌نشینی تازه برای کتاب «${ctx.bookTitle || ctx.roomTitle}»`,
          body: localTime
            ? `روم «${ctx.roomTitle}» برای زمان ${localTime} برنامه‌ریزی شد.`
            : `روم «${ctx.roomTitle}» هم‌اکنون آغاز شد.`,
          actionUrl: `/room/${ctx.roomId}`,
          roomId: ctx.roomId,
          roomTitle: ctx.roomTitle,
          bookId: ctx.bookId,
          bookTitle: ctx.bookTitle,
          scheduledStartTime: ctx.scheduledStartTime,
          timeZone: tz,
          dedupKey: `book_created_${ctx.roomId}_${uid}`,
          permanentDedup: true,
        });
        if (delivered) dispatchedCount++;
      }
    } else if (ctx.event === 'scheduled_start_due') {
      for (const uid of followers) {
        const tz = resolveUserPreferredTimeZone(uid, ctx.timeZone);
        const localTime = formatScheduledTimeInTimeZone(ctx.scheduledStartTime, tz);
        const delivered = NotificationManager.dispatch({
          recipientId: uid,
          entityType: 'book',
          type: 'book_room_starting',
          title: `هم‌نشینی کتاب «${ctx.bookTitle || ctx.roomTitle}» در آستانه شروع است`,
          body: localTime
            ? `روم «${ctx.roomTitle}» (${localTime}) پیرامون کتاب دنبال‌شده شما آماده برگزاری است.`
            : `روم «${ctx.roomTitle}» پیرامون کتاب دنبال‌شده شما در حال آغاز شدن است.`,
          actionUrl: `/room/${ctx.roomId}`,
          roomId: ctx.roomId,
          roomTitle: ctx.roomTitle,
          bookId: ctx.bookId,
          bookTitle: ctx.bookTitle,
          jobId: ctx.jobId,
          scheduledStartTime: ctx.scheduledStartTime,
          timeZone: tz,
          dedupKey: `sched_v${version}_book_${ctx.roomId}_${uid}`,
          permanentDedup: true,
        });
        if (delivered) dispatchedCount++;
      }
    }

    return {
      entityType: 'book',
      recipientCount: followers.length,
      dispatchedCount,
      recipientIds: followers,
    };
  },
};

/**
 * 5. Host Alert Trigger ("Notify Me" subscribers when a user goes live / starts a gathering)
 * Fires ONLY when the host starts or goes live with a gathering.
 * Never notifies the host and uses permanent per-room deduplication.
 */
export const HostAlertTrigger: NotificationEntityTrigger = {
  entityType: 'host_alert',
  supportedEvents: ['gathering_started'],
  evaluate(ctx) {
    if (ctx.event !== 'gathering_started' || !ctx.creatorId || !ctx.roomId) {
      return { entityType: 'host_alert', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const subscribers = NotificationManager.getHostAlertSubscribers(ctx.creatorId).filter(
      (uid) => uid && uid !== ctx.creatorId
    );
    if (subscribers.length === 0) {
      return { entityType: 'host_alert', recipientCount: 0, dispatchedCount: 0, recipientIds: [] };
    }

    const hostDisplayName = ctx.creatorName || 'میزبان لایبروم';
    let dispatchedCount = 0;

    for (const uid of subscribers) {
      const delivered = NotificationManager.dispatch({
        recipientId: uid,
        entityType: 'host_alert',
        type: 'host_gathering_live',
        title: `هم‌نشینی زنده از ${hostDisplayName} آغاز شد`,
        body: `گفت‌وگوی زنده «${ctx.roomTitle}» پیرامون «${ctx.bookTitle || ctx.roomTitle}» هم‌اکنون توسط ${hostDisplayName} شروع شد.`,
        actionUrl: `/room/${ctx.roomId}`,
        roomId: ctx.roomId,
        roomTitle: ctx.roomTitle,
        bookId: ctx.bookId,
        bookTitle: ctx.bookTitle,
        dedupKey: `host_live_${ctx.roomId}_${uid}`,
        permanentDedup: true,
        actor: {
          id: ctx.creatorId,
          displayName: hostDisplayName,
          avatarUrl: ctx.creatorAvatar,
        },
      });
      if (delivered) dispatchedCount++;
    }

    return {
      entityType: 'host_alert',
      recipientCount: subscribers.length,
      dispatchedCount,
      recipientIds: subscribers,
    };
  },
};

class NotificationTriggerEngineClass {
  private triggers: NotificationEntityTrigger[] = [
    CreatorStartTrigger,
    HostAlertTrigger,
    RoomFollowTrigger,
    TopicFollowTrigger,
    BookFollowTrigger,
  ];

  public registerTrigger(trigger: NotificationEntityTrigger): void {
    const idx = this.triggers.findIndex((t) => t.entityType === trigger.entityType);
    if (idx !== -1) {
      this.triggers[idx] = trigger;
    } else {
      this.triggers.push(trigger);
    }
  }

  public evaluate(ctx: NotificationTriggerContext): Record<string, TriggerEvaluationResult> {
    const results: Record<string, TriggerEvaluationResult> = {};
    for (const trigger of this.triggers) {
      if (!trigger.supportedEvents.includes(ctx.event)) continue;
      results[trigger.entityType] = trigger.evaluate(ctx);
    }
    return results;
  }
}

export const NotificationTriggerEngine = new NotificationTriggerEngineClass();

