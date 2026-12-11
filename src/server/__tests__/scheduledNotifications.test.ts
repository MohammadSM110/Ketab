import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AudioRoomManager } from '../audioRoomManager';
import { NotificationManager } from '../notificationManager';
import { NotificationTriggerEngine, formatScheduledTimeInTimeZone } from '../notificationTriggers';
import { ScheduledNotificationEngine } from '../scheduledNotificationEngine';

describe('Scheduled Book Gathering Notifications System', () => {
  beforeEach(() => {
    ScheduledNotificationEngine.configurePersistence({ enabled: false });
    ScheduledNotificationEngine.resetForTests();
  });

  afterEach(() => {
    ScheduledNotificationEngine.resetForTests();
  });

  it('keeps scheduled gathering in scheduled state at start time and sends creator + room/book notifications', () => {
    const roomId = `test_room_${Date.now()}_1`;
    const creatorId = `test_creator_${Date.now()}_1`;
    const roomFollowerId = `test_room_follower_${Date.now()}_1`;
    const bookFollowerId = `test_book_follower_${Date.now()}_1`;
    const bookId = `test_book_${Date.now()}_1`;
    const scheduledIso = new Date(Date.now() + 60_000).toISOString();

    AudioRoomManager.createSession({
      roomId,
      bookId,
      bookTitle: 'شب‌های روشن',
      title: 'تحلیل هم‌نشینی شب‌های روشن',
      topicIds: ['topic_novels'],
      categoryName: 'رمان و داستان',
      hostId: creatorId,
      hostUser: {
        id: creatorId,
        displayName: 'میزبان آزمایشی',
        username: 'test_creator_1',
        photoURL: '',
      },
      status: 'scheduled',
      scheduledStartTime: scheduledIso,
      timeZone: 'Asia/Tehran',
    });

    ScheduledNotificationEngine.upsertRoomSchedule({
      roomId,
      roomTitle: 'تحلیل هم‌نشینی شب‌های روشن',
      bookId,
      bookTitle: 'شب‌های روشن',
      topicIds: ['topic_novels'],
      categoryName: 'رمان و داستان',
      creatorId,
      creatorName: 'میزبان آزمایشی',
      scheduledStartTime: scheduledIso,
      creatorTimeZone: 'Asia/Tehran',
    });

    // Follow room & book AFTER scheduling; eligibility must resolve dynamically at trigger time
    NotificationManager.followRoom(roomId, roomFollowerId);
    NotificationManager.followBook(bookId, bookFollowerId);

    // Before scheduled time -> 0 processed
    const beforeTick = ScheduledNotificationEngine.evaluateNow(new Date(scheduledIso).getTime() - 10_000);
    assert.equal(beforeTick.evaluatedCount, 0);

    // At exact scheduled start time -> dispatches to creator, room follower, and book follower
    const dueTick = ScheduledNotificationEngine.evaluateNow(new Date(scheduledIso).getTime());
    assert.equal(dueTick.evaluatedCount, 1);

    // Critical invariant: room MUST stay 'scheduled' until creator starts it manually
    const session = AudioRoomManager.getSession(roomId);
    assert.ok(session);
    assert.equal(session.status, 'scheduled');

    const creatorNotifs = NotificationManager.getNotifications({ userId: creatorId }).items;
    const creatorStartNotif = creatorNotifs.find(
      (n) => n.roomId === roomId && n.type === 'creator_room_start'
    );
    assert.ok(creatorStartNotif, 'Creator should receive creator_room_start notification');
    assert.equal(creatorStartNotif.actionUrl, `/room/${roomId}`);
    assert.equal(creatorStartNotif.entityType, 'creator');

    const roomFollowerNotifs = NotificationManager.getNotifications({ userId: roomFollowerId }).items;
    const roomStartNotif = roomFollowerNotifs.find(
      (n) => n.roomId === roomId && n.type === 'room_scheduled_start'
    );
    assert.ok(roomStartNotif, 'Room follower should receive room_scheduled_start notification');
    assert.equal(roomStartNotif.title, 'رومی که دنبال کردی قراره شروع بشه');
    assert.equal(roomStartNotif.actionUrl, `/room/${roomId}`);
    assert.equal(roomStartNotif.entityType, 'room');

    const bookFollowerNotifs = NotificationManager.getNotifications({ userId: bookFollowerId }).items;
    const bookStartNotif = bookFollowerNotifs.find(
      (n) => n.roomId === roomId && n.type === 'book_room_starting'
    );
    assert.ok(bookStartNotif, 'Book follower should receive book_room_starting notification');
    assert.equal(bookStartNotif.actionUrl, `/room/${roomId}`);
    assert.equal(bookStartNotif.entityType, 'book');

    // Repeated evaluation produces zero duplicates
    const secondTick = ScheduledNotificationEngine.evaluateNow(new Date(scheduledIso).getTime() + 5000);
    assert.equal(secondTick.evaluatedCount, 0);
    assert.equal(
      NotificationManager.getNotifications({ userId: creatorId }).items.filter(
        (n) => n.roomId === roomId && n.type === 'creator_room_start'
      ).length,
      1
    );
  });

  it('keeps Topics, Rooms, and Books triggers separated by entity type with required Persian copy', () => {
    const roomId = `test_room_${Date.now()}_2`;
    const creatorId = `test_creator_${Date.now()}_2`;
    const topicFollowerId = `test_topic_follower_${Date.now()}_2`;
    const topicId = `topic_philosophy_${Date.now()}`;
    const scheduledIso = new Date(Date.now() + 120_000).toISOString();

    NotificationManager.followTopic(topicId, topicFollowerId);

    const results = NotificationTriggerEngine.evaluate({
      event: 'gathering_created',
      roomId,
      roomTitle: 'گفت‌وگوی فلسفه و معنا',
      bookId: `book_${Date.now()}`,
      bookTitle: 'انسان در جستجوی معنا',
      topicIds: [topicId],
      categoryName: 'فلسفه',
      creatorId,
      creatorName: 'دکتر امینی',
      scheduledStartTime: scheduledIso,
      timeZone: 'Asia/Tehran',
      status: 'scheduled',
    });

    assert.equal(results.topic?.dispatchedCount, 1);
    const topicNotifs = NotificationManager.getNotifications({ userId: topicFollowerId }).items;
    const matched = topicNotifs.find((n) => n.roomId === roomId && n.entityType === 'topic');
    assert.ok(matched);
    assert.equal(matched.title, 'در مورد موضوع مورد علاقه‌ت یک روم می‌خواد صورت بگیره');
    assert.equal(matched.actionUrl, `/room/${roomId}`);
  });

  it('handles unfollow before start time, rescheduling versions, cancellations, and early starts', () => {
    const roomId = `test_room_${Date.now()}_3`;
    const creatorId = `test_creator_${Date.now()}_3`;
    const followerKeepId = `test_follower_keep_${Date.now()}_3`;
    const followerDropId = `test_follower_drop_${Date.now()}_3`;
    const initialIso = new Date(Date.now() + 300_000).toISOString();
    const rescheduledIso = new Date(Date.now() + 600_000).toISOString();

    AudioRoomManager.createSession({
      roomId,
      bookTitle: 'بوف کور',
      title: 'نشست بوف کور',
      topicIds: ['topic_novels'],
      hostId: creatorId,
      hostUser: {
        id: creatorId,
        displayName: 'میزبان',
        username: 'test_creator_3',
        photoURL: '',
      },
      status: 'scheduled',
      scheduledStartTime: initialIso,
      timeZone: 'Europe/Berlin',
    });

    ScheduledNotificationEngine.upsertRoomSchedule({
      roomId,
      roomTitle: 'نشست بوف کور',
      bookTitle: 'بوف کور',
      topicIds: ['topic_novels'],
      creatorId,
      creatorName: 'میزبان',
      scheduledStartTime: initialIso,
      creatorTimeZone: 'Europe/Berlin',
    });

    NotificationManager.followRoom(roomId, followerKeepId);
    NotificationManager.followRoom(roomId, followerDropId);
    // Drop before due time
    NotificationManager.unfollowRoom(roomId, followerDropId);

    // Reschedule pushes scheduleVersion from 1 -> 2
    const updatedJob = ScheduledNotificationEngine.upsertRoomSchedule({
      roomId,
      roomTitle: 'نشست بوف کور',
      bookTitle: 'بوف کور',
      topicIds: ['topic_novels'],
      creatorId,
      creatorName: 'میزبان',
      scheduledStartTime: rescheduledIso,
      creatorTimeZone: 'Europe/Berlin',
    });
    assert.ok(updatedJob);
    assert.equal(updatedJob.scheduleVersion, 2);

    // Old time must NOT trigger anymore
    assert.equal(ScheduledNotificationEngine.evaluateNow(new Date(initialIso).getTime()).evaluatedCount, 0);
    // New time triggers cleanly
    assert.equal(ScheduledNotificationEngine.evaluateNow(new Date(rescheduledIso).getTime()).evaluatedCount, 1);

    // Dropped follower must NOT have received scheduled_start notification
    const droppedNotifs = NotificationManager.getNotifications({ userId: followerDropId }).items;
    assert.equal(
      droppedNotifs.filter((n) => n.roomId === roomId && n.type === 'room_scheduled_start').length,
      0
    );
    const keptNotifs = NotificationManager.getNotifications({ userId: followerKeepId }).items;
    assert.equal(
      keptNotifs.filter((n) => n.roomId === roomId && n.type === 'room_scheduled_start').length,
      1
    );

    // Early start cancels pending future job
    const roomEarlyId = `test_room_${Date.now()}_4`;
    const futureIso = new Date(Date.now() + 900_000).toISOString();
    AudioRoomManager.createSession({
      roomId: roomEarlyId,
      bookTitle: 'شازده کوچولو',
      title: 'شروع زودهنگام',
      topicIds: [],
      hostId: creatorId,
      hostUser: {
        id: creatorId,
        displayName: 'میزبان',
        username: 'test_creator_4',
        photoURL: '',
      },
      status: 'scheduled',
      scheduledStartTime: futureIso,
    });
    ScheduledNotificationEngine.upsertRoomSchedule({
      roomId: roomEarlyId,
      roomTitle: 'شروع زودهنگام',
      topicIds: [],
      creatorId,
      scheduledStartTime: futureIso,
    });
    ScheduledNotificationEngine.markRoomStartedEarly(roomEarlyId);
    assert.equal(ScheduledNotificationEngine.evaluateNow(new Date(futureIso).getTime() + 1000).evaluatedCount, 0);

    const jobEarly = ScheduledNotificationEngine.getJob(roomEarlyId);
    assert.equal(jobEarly?.status, 'skipped_already_live');
  });

  it('respects user notification preferences, records delivery audit logs, and formats timezones', async () => {
    const roomId = `test_room_${Date.now()}_5`;
    const creatorId = `test_creator_${Date.now()}_5`;
    const optedOutUserId = `test_optout_${Date.now()}_5`;
    const unconfiguredPushUserId = `test_push_user_${Date.now()}_5`;
    const scheduledIso = '2026-12-01T15:30:00.000Z';

    // Check timezone formatting differs across Tehran vs London
    const tehranStr = formatScheduledTimeInTimeZone(scheduledIso, 'Asia/Tehran');
    const londonStr = formatScheduledTimeInTimeZone(scheduledIso, 'Europe/London');
    assert.ok(tehranStr.length > 0 && londonStr.length > 0);
    assert.notEqual(tehranStr, londonStr);

    // Opt out of room start alerts
    NotificationManager.updateUserPreferences(optedOutUserId, {
      notifyRoomStart: false,
      pushEnabled: true,
    });
    NotificationManager.followRoom(roomId, optedOutUserId);

    // Register a web token without subscription to verify provider_unconfigured status ledger
    NotificationManager.followRoom(roomId, unconfiguredPushUserId);
    NotificationManager.registerDeviceToken({
      userId: unconfiguredPushUserId,
      token: 'web_fcm_unconfigured_sub_test',
      platform: 'web',
      timeZone: 'Asia/Tehran',
    });

    AudioRoomManager.createSession({
      roomId,
      bookTitle: 'سمفونی مردگان',
      title: 'بررسی ترجیحات اعلان',
      topicIds: [],
      hostId: creatorId,
      hostUser: {
        id: creatorId,
        displayName: 'میزبان',
        username: 'test_creator_5',
        photoURL: '',
      },
      status: 'scheduled',
      scheduledStartTime: scheduledIso,
    });

    ScheduledNotificationEngine.upsertRoomSchedule({
      roomId,
      roomTitle: 'بررسی ترجیحات اعلان',
      topicIds: [],
      creatorId,
      scheduledStartTime: scheduledIso,
    });

    ScheduledNotificationEngine.evaluateNow(new Date(scheduledIso).getTime());
    await new Promise((resolve) => setTimeout(resolve, 25));

    // Opted-out user must NOT receive in-app notification & should appear in ledger as filtered_by_preference
    const optedOutItems = NotificationManager.getNotifications({ userId: optedOutUserId }).items;
    assert.equal(
      optedOutItems.filter((n) => n.roomId === roomId && n.type === 'room_scheduled_start').length,
      0
    );

    const filteredLogs = NotificationManager.getDeliveryLogs({ status: 'filtered_by_preference' });
    assert.ok(
      filteredLogs.some((l) => l.userId === optedOutUserId && l.type === 'room_scheduled_start'),
      'Filtered notification should be recorded in audit ledger'
    );

    const metrics = NotificationManager.getDeliveryMetrics(ScheduledNotificationEngine.getStats());
    assert.ok(metrics.filteredByPreference >= 1);
    assert.ok(metrics.providerUnconfigured >= 1);
    assert.ok(metrics.totalAttempted >= 1);
  });
});
