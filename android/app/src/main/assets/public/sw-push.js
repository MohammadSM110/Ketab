/**
 * KetabGap - Web Push & Notification Handler Service Worker
 * Handles background VAPID Web Push delivery and notification tap deep-linking
 * even when the browser tab/app is closed.
 */

self.addEventListener('push', function (event) {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const title = payload.title || 'لایبروم (LibRoom)';
    const actionUrl =
      payload.actionUrl || (payload.roomId ? `/room/${payload.roomId}` : '/notifications');

    const options = {
      body: payload.body || '',
      icon: '/pwa-192x192.png',
      badge: '/icon.svg',
      dir: 'rtl',
      lang: 'fa',
      data: {
        ...payload,
        actionUrl,
      },
      tag: payload.tag || payload.id || 'ketabgap-notification',
      renotify: true,
      requireInteraction: payload.type === 'creator_room_start' || payload.type === 'room_scheduled_start',
      vibrate: [200, 100, 200],
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (e) {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('لایبروم', {
        body: text,
        icon: '/pwa-192x192.png',
        badge: '/icon.svg',
        dir: 'rtl',
        lang: 'fa',
        data: { actionUrl: '/notifications' },
      })
    );
  }
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.actionUrl || (data.roomId ? `/room/${data.roomId}` : '/notifications');
  const fullTargetUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.postMessage({ type: 'ketabgap:navigate', url: targetUrl });
          if ('navigate' in client) {
            client.navigate(fullTargetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(fullTargetUrl);
      }
    })
  );
});
