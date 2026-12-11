/**
 * KetabGap - Android Lifecycle, Back Navigation, Deep Linking, Keyboard & StatusBar Bridge
 * Isolated strictly inside src/core/platform/ so UI and domain layers remain 100% platform-agnostic.
 */

import { App as CapApp, URLOpenListenerEvent } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';
import { StatusBar, Style } from '@capacitor/status-bar';
import { PlatformDetector } from './PlatformDetector';
import { logger } from '../logger/logger';

let isBridgeInitialized = false;

/**
 * Parses ketabgap:// and https://ketabgap.ir deep links into SPA routes
 */
export function parseDeepLinkToRoute(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    if (rawUrl.startsWith('ketabgap://')) {
      const trimmed = rawUrl.replace(/^ketabgap:\/\//, '');
      const [hostOrSegment, ...rest] = trimmed.split('/').filter(Boolean);
      if (!hostOrSegment) return '/';
      const joined = [hostOrSegment, ...rest].join('/');
      return `/${joined}`;
    }

    const parsed = new URL(rawUrl);
    if (parsed.pathname && parsed.pathname !== '/') {
      return `${parsed.pathname}${parsed.search || ''}`;
    }
    return '/';
  } catch {
    return null;
  }
}

/**
 * Synchronizes native Android StatusBar color and icon brightness with the active theme
 */
export async function syncAndroidStatusBar(theme: 'light' | 'dark'): Promise<void> {
  if (!PlatformDetector.isCapacitor()) return;
  try {
    if (theme === 'dark') {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#141B24' });
    } else {
      await StatusBar.setStyle({ style: Style.Light });
      await StatusBar.setBackgroundColor({ color: '#F2EEE5' });
    }
  } catch (err) {
    logger.debug('AndroidLifecycleBridge', 'StatusBar sync skipped or unsupported', err);
  }
}

/**
 * Initializes Capacitor Android native listeners once at app startup.
 * Safe no-op on Web and PWA runtimes.
 */
export function initAndroidLifecycleBridge(): void {
  if (typeof window === 'undefined' || !PlatformDetector.isCapacitor() || isBridgeInitialized) {
    return;
  }
  isBridgeInitialized = true;

  try {
    // 1. Hardware Back Button Handling
    CapApp.addListener('backButton', ({ canGoBack }) => {
      // Allow active modals/drawers to intercept back first
      const backEvent = new CustomEvent('ketabgap:android-back', { cancelable: true });
      const notCancelled = window.dispatchEvent(backEvent);
      if (!notCancelled) {
        return;
      }

      // Close open Escape-dismissable dialog backdrops if present
      const openDialogCloseBtn = document.querySelector<HTMLElement>(
        '[data-android-back-close="true"], [aria-label="بستن"], [aria-label="Close"], [aria-label="إغلاق"]'
      );
      if (openDialogCloseBtn) {
        openDialogCloseBtn.click();
        return;
      }

      const path = window.location.pathname;
      if (canGoBack && path !== '/' && path !== '/home') {
        window.history.back();
      } else {
        CapApp.minimizeApp().catch(() => {});
      }
    });

    // 2. Deep Linking & App Links (ketabgap://room/:id, https://ketabgap.ir/...)
    CapApp.addListener('appUrlOpen', (event: URLOpenListenerEvent) => {
      const targetRoute = parseDeepLinkToRoute(event.url);
      if (targetRoute) {
        logger.info('AndroidLifecycleBridge', `Deep link opened -> ${targetRoute}`);
        window.dispatchEvent(new CustomEvent('ketabgap:navigate', { detail: { url: targetRoute } }));
      }
    });

    // Check cold-start launch URL
    CapApp.getLaunchUrl()
      .then((launch) => {
        if (launch?.url) {
          const targetRoute = parseDeepLinkToRoute(launch.url);
          if (targetRoute && targetRoute !== '/') {
            window.dispatchEvent(new CustomEvent('ketabgap:navigate', { detail: { url: targetRoute } }));
          }
        }
      })
      .catch(() => {});

    // 3. App Foreground / Background Lifecycle
    CapApp.addListener('appStateChange', ({ isActive }) => {
      window.dispatchEvent(new CustomEvent('ketabgap:app-state', { detail: { isActive } }));
    });

    // 4. Soft Keyboard Ergonomics (prevent fixed bottom docks from overlapping inputs)
    Keyboard.addListener('keyboardWillShow', () => {
      document.body.classList.add('android-keyboard-open');
    }).catch(() => {});

    Keyboard.addListener('keyboardDidShow', () => {
      document.body.classList.add('android-keyboard-open');
    }).catch(() => {});

    Keyboard.addListener('keyboardWillHide', () => {
      document.body.classList.remove('android-keyboard-open');
    }).catch(() => {});

    Keyboard.addListener('keyboardDidHide', () => {
      document.body.classList.remove('android-keyboard-open');
    }).catch(() => {});

    // 5. Initial StatusBar Sync
    const isDark = document.documentElement.classList.contains('dark');
    syncAndroidStatusBar(isDark ? 'dark' : 'light');

    logger.info('AndroidLifecycleBridge', 'Capacitor Android lifecycle hooks initialized');
  } catch (err) {
    logger.warn('AndroidLifecycleBridge', 'Failed to initialize some Android lifecycle listeners', err);
  }
}
