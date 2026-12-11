/**
 * KetabGap - Push Notification Adapter
 * Unified cross-platform push notifications engine for Web (VAPID Web Push + PWA)
 * and Android (Capacitor FCM HTTP v1), including cold-start deep link buffering.
 */

import { Capacitor } from '@capacitor/core';
import { PushNotifications, Token, ActionPerformed, PushNotificationSchema } from '@capacitor/push-notifications';
import { logger } from '../logger/logger';
import { resolveApiUrl } from '../config/app.config';
import { WebPushSubscriptionJSON } from '../../types/notification';

export interface PushNotificationPayload {
  title: string;
  body: string;
  id?: string;
  actionUrl?: string;
  data?: Record<string, unknown>;
}

export interface PushRegistrationPayload {
  token: string;
  webPushSubscription?: WebPushSubscriptionJSON;
  timeZone: string;
  userAgent?: string;
}

export interface IPushNotificationAdapter {
  isSupported(): boolean;
  getPermissionStatus(): Promise<'granted' | 'denied' | 'default'>;
  requestPermission(): Promise<boolean>;
  getRegistrationToken(): Promise<string | null>;
  showLocalNotification(payload: PushNotificationPayload): Promise<void>;
  onNotificationReceived(callback: (notification: PushNotificationPayload) => void): () => void;
  onNotificationActionPerformed(callback: (notification: PushNotificationPayload) => void): () => void;
}

class CrossPlatformPushAdapterClass implements IPushNotificationAdapter {
  private cachedToken: string | null = null;
  private cachedWebPushSub: WebPushSubscriptionJSON | null = null;
  private isNative: boolean = false;
  private receivedListeners: Set<(n: PushNotificationPayload) => void> = new Set();
  private actionListeners: Set<(n: PushNotificationPayload) => void> = new Set();
  private tokenResolvers: Array<(token: string | null) => void> = [];
  private pendingActionUrl: string | null = null;
  private isInitialized = false;

  constructor() {
    this.isNative = typeof window !== 'undefined' && Capacitor.isNativePlatform();
    if (typeof window !== 'undefined') {
      this.initNativeListeners();
      this.initServiceWorkerMessageBridge();
    }
  }

  private getLocalTimeZone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tehran';
    } catch {
      return 'Asia/Tehran';
    }
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  private initServiceWorkerMessageBridge() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    try {
      navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
        const data = event.data;
        if (data?.type === 'ketabgap:navigate' && typeof data.url === 'string' && data.url.startsWith('/')) {
          this.pendingActionUrl = data.url;
          window.dispatchEvent(new CustomEvent('ketabgap:navigate', { detail: { url: data.url } }));
        }
      });
    } catch {}
  }

  private initNativeListeners() {
    if (!this.isNative || this.isInitialized) return;
    this.isInitialized = true;

    try {
      // Ensure Android 8+ default notification channel exists
      PushNotifications.createChannel({
        id: 'ketabgap_default',
        name: 'اعلان‌های لایبروم',
        description: 'اطلاع‌رسانی آغاز هم‌نشینی‌ها، تریبون و موضوعات لایبروم',
        importance: 4,
        visibility: 1,
        sound: 'default',
        vibration: true,
      }).catch(() => {});

      PushNotifications.addListener('registration', (token: Token) => {
        logger.info('PushAdapter:Android', `FCM Registration Success: ${token.value.substring(0, 15)}...`);
        this.cachedToken = token.value;
        const resolvers = this.tokenResolvers.splice(0, this.tokenResolvers.length);
        resolvers.forEach((resolve) => resolve(token.value));
      });

      PushNotifications.addListener('registrationError', (err) => {
        logger.error('PushAdapter:Android', 'FCM Registration Error', err);
        const resolvers = this.tokenResolvers.splice(0, this.tokenResolvers.length);
        resolvers.forEach((resolve) => resolve(null));
      });

      PushNotifications.addListener('pushNotificationReceived', (notification: PushNotificationSchema) => {
        logger.info('PushAdapter:Android', `Push received in foreground: ${notification.title}`);
        const roomId = notification.data?.roomId as string | undefined;
        const rawUrl =
          ((notification.data?.actionUrl || notification.data?.url) as string | undefined) ||
          (roomId ? `/room/${roomId}` : undefined);
        const payload: PushNotificationPayload = {
          title: notification.title || '',
          body: notification.body || '',
          id: notification.id,
          data: notification.data,
          actionUrl: rawUrl,
        };
        this.receivedListeners.forEach((cb) => {
          try {
            cb(payload);
          } catch (e) {
            logger.error('PushAdapter', 'Listener error', e);
          }
        });
      });

      PushNotifications.addListener('pushNotificationActionPerformed', (action: ActionPerformed) => {
        logger.info('PushAdapter:Android', `Push tapped by user: ${action.notification.title}`);
        const roomId = action.notification.data?.roomId as string | undefined;
        const rawUrl =
          ((action.notification.data?.actionUrl || action.notification.data?.url) as string | undefined) ||
          (roomId ? `/room/${roomId}` : undefined);
        const payload: PushNotificationPayload = {
          title: action.notification.title || '',
          body: action.notification.body || '',
          id: action.notification.id,
          data: action.notification.data,
          actionUrl: rawUrl,
        };
        if (rawUrl && rawUrl.startsWith('/')) {
          this.pendingActionUrl = rawUrl;
          window.dispatchEvent(new CustomEvent('ketabgap:navigate', { detail: { url: rawUrl } }));
        }
        this.actionListeners.forEach((cb) => {
          try {
            cb(payload);
          } catch (e) {
            logger.error('PushAdapter', 'Action listener error', e);
          }
        });
      });
    } catch (err) {
      logger.warn('PushAdapter', 'Capacitor push setup deferred or unsupported in browser preview', err);
    }
  }

  public consumePendingActionUrl(): string | null {
    const url = this.pendingActionUrl;
    this.pendingActionUrl = null;
    return url;
  }

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.isNative) return true;
    return 'Notification' in window;
  }

  public async getPermissionStatus(): Promise<'granted' | 'denied' | 'default'> {
    if (typeof window === 'undefined') return 'default';

    if (this.isNative) {
      try {
        const check = await PushNotifications.checkPermissions();
        if (check.receive === 'granted') return 'granted';
        if (check.receive === 'denied') return 'denied';
        return 'default';
      } catch {
        return 'default';
      }
    }

    if ('Notification' in window) {
      return Notification.permission as 'granted' | 'denied' | 'default';
    }

    return 'default';
  }

  public async requestPermission(): Promise<boolean> {
    if (typeof window === 'undefined') return false;

    if (this.isNative) {
      try {
        const permStatus = await PushNotifications.requestPermissions();
        if (permStatus.receive === 'granted') {
          await PushNotifications.register();
          return true;
        }
        return false;
      } catch (err) {
        logger.error('PushAdapter:Android', 'Failed to request native push permissions', err);
        return false;
      }
    }

    if ('Notification' in window) {
      try {
        const result = await Notification.requestPermission();
        if (result === 'granted' && 'serviceWorker' in navigator) {
          try {
            await navigator.serviceWorker.register('/sw.js', { scope: '/' });
          } catch (e) {
            logger.warn('PushAdapter:Web', 'Root service worker registration deferred', e);
          }
        }
        return result === 'granted';
      } catch (err) {
        logger.warn('PushAdapter:Web', 'Notification permission request rejected or failed', err);
        return false;
      }
    }

    return false;
  }

  public async getRegistrationPayload(): Promise<PushRegistrationPayload | null> {
    const timeZone = this.getLocalTimeZone();
    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : undefined;

    if (this.isNative) {
      if (this.cachedToken) {
        return { token: this.cachedToken, timeZone, userAgent };
      }
      try {
        await PushNotifications.register();
        const nativeToken = await new Promise<string | null>((resolve) => {
          if (this.cachedToken) return resolve(this.cachedToken);
          this.tokenResolvers.push(resolve);
          setTimeout(() => resolve(this.cachedToken), 2500);
        });
        if (nativeToken) {
          return { token: nativeToken, timeZone, userAgent };
        }
      } catch {
        return null;
      }
      return null;
    }

    // Web Push VAPID Subscription via root Service Worker
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        let reg = await navigator.serviceWorker.getRegistration('/');
        if (!reg) {
          reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        }
        const readyReg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<ServiceWorkerRegistration>((_, reject) =>
            setTimeout(() => reject(new Error('Service worker ready timeout')), 3000)
          ),
        ]);
        const targetReg = readyReg || reg;

        let sub = await targetReg.pushManager.getSubscription();
        if (!sub) {
          const vapidRes = await fetch(resolveApiUrl('/api/notifications/vapid-public-key'));
          if (vapidRes.ok) {
            const vapidData = await vapidRes.json();
            if (vapidData?.publicKey) {
              sub = await targetReg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: this.urlBase64ToUint8Array(vapidData.publicKey) as unknown as BufferSource,
              });
            }
          }
        }

        if (sub) {
          const rawJson = sub.toJSON();
          if (rawJson.endpoint && rawJson.keys?.p256dh && rawJson.keys?.auth) {
            const subJson: WebPushSubscriptionJSON = {
              endpoint: rawJson.endpoint,
              expirationTime: rawJson.expirationTime ?? null,
              keys: {
                p256dh: rawJson.keys.p256dh,
                auth: rawJson.keys.auth,
              },
            };
            this.cachedToken = subJson.endpoint;
            this.cachedWebPushSub = subJson;
            return {
              token: subJson.endpoint,
              webPushSubscription: subJson,
              timeZone,
              userAgent,
            };
          }
        }
      } catch (err) {
        logger.debug('PushAdapter:Web', 'Web Push VAPID subscription unavailable in current context', err);
      }
    }

    if (typeof window !== 'undefined') {
      if (this.cachedWebPushSub && this.cachedToken) {
        return {
          token: this.cachedToken,
          webPushSubscription: this.cachedWebPushSub,
          timeZone,
          userAgent,
        };
      }
      let webToken = localStorage.getItem('ketabgap_web_push_token');
      if (!webToken) {
        webToken = `web_fcm_${Math.random().toString(36).substring(2)}${Date.now().toString(36)}`;
        localStorage.setItem('ketabgap_web_push_token', webToken);
      }
      this.cachedToken = webToken;
      return { token: webToken, timeZone, userAgent };
    }

    return null;
  }

  public async getRegistrationToken(): Promise<string | null> {
    const payload = await this.getRegistrationPayload();
    return payload?.token || null;
  }

  public async showLocalNotification(payload: PushNotificationPayload): Promise<void> {
    if (typeof window === 'undefined') return;

    this.receivedListeners.forEach((cb) => {
      try {
        cb(payload);
      } catch {}
    });

    const status = await this.getPermissionStatus();
    if (status !== 'granted') return;

    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(payload.title, {
            body: payload.body,
            icon: '/pwa-192x192.png',
            badge: '/icon.svg',
            dir: 'rtl',
            lang: 'fa',
            data: payload,
          });
          return;
        }
      } catch (err) {
        logger.debug('PushAdapter:Web', 'SW notification fallback to Notification constructor', err);
      }
    }

    if ('Notification' in window) {
      try {
        const notif = new Notification(payload.title, {
          body: payload.body,
          icon: '/pwa-192x192.png',
          dir: 'rtl',
          lang: 'fa',
          data: payload.data,
        });

        notif.onclick = () => {
          window.focus();
          if (payload.actionUrl) {
            if (payload.actionUrl.startsWith('/')) {
              this.pendingActionUrl = payload.actionUrl;
              window.dispatchEvent(
                new CustomEvent('ketabgap:navigate', { detail: { url: payload.actionUrl } })
              );
            } else {
              window.location.href = payload.actionUrl;
            }
          }
          this.actionListeners.forEach((cb) => {
            try {
              cb(payload);
            } catch {}
          });
        };
      } catch (e) {
        logger.warn('PushAdapter:Web', 'Could not show system notification directly', e);
      }
    }
  }

  public isNativeAndroid(): boolean {
    return this.isNative;
  }

  public onNotificationReceived(callback: (notification: PushNotificationPayload) => void): () => void {
    this.receivedListeners.add(callback);
    return () => {
      this.receivedListeners.delete(callback);
    };
  }

  public onNotificationActionPerformed(callback: (notification: PushNotificationPayload) => void): () => void {
    this.actionListeners.add(callback);
    return () => {
      this.actionListeners.delete(callback);
    };
  }
}

export const CrossPlatformPushAdapter = new CrossPlatformPushAdapterClass();
export const pushAdapter: IPushNotificationAdapter = CrossPlatformPushAdapter;
export default CrossPlatformPushAdapter;
