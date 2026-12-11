/**
 * KetabGap - Dual Push Delivery Engine
 * Sends real Web Push notifications (VAPID via web-push) and Android Push notifications
 * (Firebase Cloud Messaging HTTP v1 API via GoogleAuth), with truthful status/error reporting
 * and automatic stale/unregistered token detection.
 */

import fs from 'fs';
import path from 'path';
import * as webpushNamespace from 'web-push';
import type * as WebPushTypes from 'web-push';
import { GoogleAuth } from 'google-auth-library';

const webpush = (
  (webpushNamespace as unknown as { default?: typeof WebPushTypes }).default || webpushNamespace
) as typeof WebPushTypes;
import {
  AppNotification,
  DevicePushToken,
  NotificationDeliveryChannel,
  NotificationDeliveryStatus,
} from '../types/notification';

export interface PushDispatchResult {
  channel: NotificationDeliveryChannel;
  status: NotificationDeliveryStatus;
  shouldDeactivate?: boolean;
  errorCode?: string;
  errorMessage?: string;
}

interface StoredVapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

const VAPID_CACHE_FILE = path.resolve('.ketabgap-vapid.json');

class PushDeliveryEngineClass {
  private vapidKeys: StoredVapidKeys | null = null;
  private vapidReady = false;
  private fcmProjectId: string = '';
  private fcmAuthClient: GoogleAuth | null = null;
  private fcmCredentialsAvailable: boolean | null = null;

  constructor() {
    this.initVapid();
    this.initFcmConfig();
  }

  private initVapid(): void {
    try {
      const envPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
      const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
      const subject = (process.env.VAPID_SUBJECT || 'mailto:notifications@ketabgap.ir').trim();

      if (envPublic && envPrivate) {
        this.vapidKeys = { publicKey: envPublic, privateKey: envPrivate, subject };
      } else if (fs.existsSync(VAPID_CACHE_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(VAPID_CACHE_FILE, 'utf-8')) as StoredVapidKeys;
        if (parsed?.publicKey && parsed?.privateKey) {
          this.vapidKeys = {
            publicKey: parsed.publicKey,
            privateKey: parsed.privateKey,
            subject: parsed.subject || subject,
          };
        }
      }

      if (!this.vapidKeys) {
        const generated = webpush.generateVAPIDKeys();
        this.vapidKeys = {
          publicKey: generated.publicKey,
          privateKey: generated.privateKey,
          subject,
        };
        try {
          fs.writeFileSync(VAPID_CACHE_FILE, JSON.stringify(this.vapidKeys, null, 2), 'utf-8');
        } catch {
          // Non-fatal in read-only filesystem
        }
      }

      webpush.setVapidDetails(
        this.vapidKeys.subject,
        this.vapidKeys.publicKey,
        this.vapidKeys.privateKey
      );
      this.vapidReady = true;
    } catch (err) {
      console.warn('[PushDeliveryEngine] Failed to initialize VAPID details:', err);
      this.vapidReady = false;
    }
  }

  private initFcmConfig(): void {
    this.fcmProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
    if (!this.fcmProjectId) {
      try {
        const cfgPath = path.resolve('firebase-applet-config.json');
        if (fs.existsSync(cfgPath)) {
          const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
          if (typeof parsed.projectId === 'string') {
            this.fcmProjectId = parsed.projectId.trim();
          }
        }
      } catch {
        // Ignore
      }
    }

    const serviceAccountJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
    const googleAppCreds = (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim();
    const adcEnabled = process.env.FCM_V1_ENABLED === 'true';

    try {
      if (serviceAccountJson) {
        const credentials = JSON.parse(serviceAccountJson);
        if (!this.fcmProjectId && credentials.project_id) {
          this.fcmProjectId = credentials.project_id;
        }
        this.fcmAuthClient = new GoogleAuth({
          credentials,
          scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
        });
        this.fcmCredentialsAvailable = Boolean(this.fcmProjectId);
      } else if (googleAppCreds || adcEnabled) {
        this.fcmAuthClient = new GoogleAuth({
          scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
        });
        this.fcmCredentialsAvailable = Boolean(this.fcmProjectId);
      } else {
        this.fcmAuthClient = null;
        this.fcmCredentialsAvailable = false;
      }
    } catch (err) {
      console.warn('[PushDeliveryEngine] Failed to initialize FCM HTTP v1 auth:', err);
      this.fcmAuthClient = null;
      this.fcmCredentialsAvailable = false;
    }
  }

  public getVapidPublicKey(): string | null {
    return this.vapidReady && this.vapidKeys ? this.vapidKeys.publicKey : null;
  }

  public getProviderStatus(): {
    webPushVapidConfigured: boolean;
    fcmV1Configured: boolean;
    fcmProjectId: string;
  } {
    return {
      webPushVapidConfigured: this.vapidReady && Boolean(this.vapidKeys?.publicKey),
      fcmV1Configured: Boolean(this.fcmCredentialsAvailable && this.fcmAuthClient && this.fcmProjectId),
      fcmProjectId: this.fcmProjectId,
    };
  }

  /**
   * Deliver push notification to a single device token/subscription
   */
  public async deliverToDevice(
    tokenRecord: DevicePushToken,
    notification: AppNotification
  ): Promise<PushDispatchResult> {
    if (!tokenRecord.isActive) {
      return {
        channel: tokenRecord.platform === 'android' ? 'fcm_v1' : 'web_push',
        status: 'invalid_token',
        shouldDeactivate: false,
        errorCode: 'TOKEN_INACTIVE',
        errorMessage: 'توکن دستگاه پیش‌تر غیرفعال شده است.',
      };
    }

    if (tokenRecord.platform === 'web') {
      if (tokenRecord.webPushSubscription?.endpoint && tokenRecord.webPushSubscription?.keys?.p256dh) {
        return this.sendWebPushVapid(tokenRecord, notification);
      }
      // If web client registered a real FCM web token (not synthetic web_fcm_ placeholder), try FCM v1
      if (
        tokenRecord.token &&
        !tokenRecord.token.startsWith('web_fcm_') &&
        !tokenRecord.token.startsWith('test_') &&
        !tokenRecord.token.startsWith('expired_')
      ) {
        return this.sendFcmHttpV1(tokenRecord, notification);
      }
      return {
        channel: 'web_push',
        status: 'provider_unconfigured',
        errorCode: 'NO_WEB_PUSH_SUBSCRIPTION',
        errorMessage: 'اشتراک Web Push (PushSubscription) برای این مرورگر ثبت نشده است.',
      };
    }

    // Android / iOS native tokens go through FCM HTTP v1
    return this.sendFcmHttpV1(tokenRecord, notification);
  }

  private async sendWebPushVapid(
    tokenRecord: DevicePushToken,
    notification: AppNotification
  ): Promise<PushDispatchResult> {
    if (!this.vapidReady || !this.vapidKeys) {
      return {
        channel: 'web_push',
        status: 'provider_unconfigured',
        errorCode: 'VAPID_NOT_CONFIGURED',
        errorMessage: 'کلیدهای VAPID در سرور تنظیم نشده‌اند.',
      };
    }

    const sub = tokenRecord.webPushSubscription!;
    const payload = JSON.stringify({
      id: notification.id,
      notificationId: notification.id,
      type: notification.type,
      entityType: notification.entityType || 'room',
      title: notification.title,
      body: notification.body,
      actionUrl: notification.actionUrl || (notification.roomId ? `/room/${notification.roomId}` : '/notifications'),
      roomId: notification.roomId || '',
      roomTitle: notification.roomTitle || '',
      bookId: notification.bookId || '',
      topicId: notification.topicId || '',
      jobId: notification.jobId || '',
      tag: notification.jobId
        ? `${notification.jobId}_${notification.entityType || notification.type}`
        : `notif_${notification.id}`,
      createdAt: notification.createdAt,
    });

    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          expirationTime: sub.expirationTime ?? null,
          keys: {
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth,
          },
        },
        payload,
        {
          TTL: 3600,
          urgency: 'high',
        }
      );

      return {
        channel: 'web_push',
        status: 'delivered',
      };
    } catch (err: any) {
      const statusCode = Number(err?.statusCode || 0);
      const message = err?.body || err?.message || 'Web Push delivery error';

      if (statusCode === 404 || statusCode === 410) {
        return {
          channel: 'web_push',
          status: 'invalid_token',
          shouldDeactivate: true,
          errorCode: `HTTP_${statusCode}`,
          errorMessage: `اشتراک مرورگر منقضی یا لغو شده است (${statusCode}).`,
        };
      }

      return {
        channel: 'web_push',
        status: 'failed',
        errorCode: statusCode ? `HTTP_${statusCode}` : 'WEB_PUSH_ERROR',
        errorMessage: String(message).slice(0, 240),
      };
    }
  }

  private async sendFcmHttpV1(
    tokenRecord: DevicePushToken,
    notification: AppNotification
  ): Promise<PushDispatchResult> {
    if (!this.fcmCredentialsAvailable || !this.fcmAuthClient || !this.fcmProjectId) {
      return {
        channel: 'fcm_v1',
        status: 'provider_unconfigured',
        errorCode: 'FCM_CREDENTIALS_MISSING',
        errorMessage:
          'اعتبارنامه سرویس‌اکانت Firebase (FIREBASE_SERVICE_ACCOUNT_JSON) برای ارسال FCM HTTP v1 تنظیم نشده است.',
      };
    }

    try {
      const client = await this.fcmAuthClient.getClient();
      const tokenResponse = await Promise.race([
        client.getAccessToken(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('FCM OAuth token request timed out')), 3000)
        ),
      ]);
      const accessToken = typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token;
      if (!accessToken) {
        return {
          channel: 'fcm_v1',
          status: 'failed',
          errorCode: 'FCM_AUTH_FAILED',
          errorMessage: 'دریافت توکن احراز هویت گوگل برای FCM ناموفق بود.',
        };
      }

      const actionUrl =
        notification.actionUrl || (notification.roomId ? `/room/${notification.roomId}` : '/notifications');

      const fcmPayload = {
        message: {
          token: tokenRecord.token,
          notification: {
            title: notification.title,
            body: notification.body,
          },
          data: {
            notificationId: String(notification.id),
            type: String(notification.type),
            entityType: String(notification.entityType || 'room'),
            actionUrl: String(actionUrl),
            url: String(actionUrl),
            roomId: String(notification.roomId || ''),
            roomTitle: String(notification.roomTitle || ''),
            bookId: String(notification.bookId || ''),
            topicId: String(notification.topicId || ''),
            jobId: String(notification.jobId || ''),
          },
          android: {
            priority: 'HIGH',
            ttl: '3600s',
            notification: {
              channel_id: 'ketabgap_default',
              sound: 'default',
              click_action: 'FCM_PLUGIN_ACTIVITY',
              tag: notification.jobId
                ? `${notification.jobId}_${notification.entityType || notification.type}`
                : String(notification.id),
            },
          },
          webpush: {
            headers: {
              Urgency: 'high',
            },
            fcm_options: {
              link: actionUrl,
            },
          },
        },
      };

      const res = await fetch(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(this.fcmProjectId)}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(fcmPayload),
        }
      );

      if (res.ok) {
        return {
          channel: 'fcm_v1',
          status: 'delivered',
        };
      }

      const errBody: any = await res.json().catch(() => ({}));
      const fcmErrorCode =
        errBody?.error?.details?.find((d: any) => d?.errorCode)?.errorCode ||
        errBody?.error?.status ||
        `HTTP_${res.status}`;
      const fcmMessage = errBody?.error?.message || res.statusText || 'FCM HTTP v1 error';

      if (
        fcmErrorCode === 'UNREGISTERED' ||
        fcmErrorCode === 'SENDER_ID_MISMATCH' ||
        fcmErrorCode === 'INVALID_ARGUMENT' ||
        res.status === 404
      ) {
        return {
          channel: 'fcm_v1',
          status: 'invalid_token',
          shouldDeactivate: true,
          errorCode: String(fcmErrorCode),
          errorMessage: String(fcmMessage).slice(0, 240),
        };
      }

      return {
        channel: 'fcm_v1',
        status: 'failed',
        errorCode: String(fcmErrorCode),
        errorMessage: String(fcmMessage).slice(0, 240),
      };
    } catch (err: any) {
      return {
        channel: 'fcm_v1',
        status: 'failed',
        errorCode: 'FCM_NETWORK_ERROR',
        errorMessage: String(err?.message || err).slice(0, 240),
      };
    }
  }
}

export const PushDeliveryEngine = new PushDeliveryEngineClass();
