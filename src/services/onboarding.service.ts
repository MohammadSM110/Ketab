/**
 * KetabGap - First-Launch Intro Onboarding Persistence Service
 * Ensures the 3-screen onboarding experience is displayed strictly once on first launch,
 * persisting completion or skip status independently across Web (localStorage) and
 * Android (Capacitor Preferences).
 */

import { PlatformDetector } from '../core/platform/PlatformDetector';
import { storageAdapter } from '../core/platform/StorageAdapter';

const INTRO_ONBOARDING_STORAGE_KEY = 'ketabgap_intro_onboarding_v1';

export type IntroOnboardingOutcome = 'completed' | 'skipped';

interface StoredIntroState {
  status: IntroOnboardingOutcome;
  completedAt: string;
  version: 1;
}

export class OnboardingService {
  /**
   * Synchronous fast-path check for Web/PWA to avoid any render flash.
   * Returns `null` on native Capacitor Android where Preferences must be awaited asynchronously.
   */
  public static hasCompletedIntroSync(): boolean | null {
    if (typeof window === 'undefined') return true;
    if (PlatformDetector.isCapacitor()) {
      try {
        // If localStorage already mirrors completion, we can still verify Capacitor Preferences async,
        // or return null on first render to hydrate safely from Preferences.
        return null;
      } catch {
        return null;
      }
    }
    try {
      const raw = window.localStorage.getItem(INTRO_ONBOARDING_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Partial<StoredIntroState>;
      return parsed?.status === 'completed' || parsed?.status === 'skipped';
    } catch {
      return false;
    }
  }

  /**
   * Authoritative cross-platform check (Capacitor Preferences on Android + localStorage on Web).
   */
  public static async hasCompletedIntro(): Promise<boolean> {
    if (typeof window === 'undefined') return true;
    try {
      const raw = await storageAdapter.getItem(INTRO_ONBOARDING_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Partial<StoredIntroState>;
      const done = parsed?.status === 'completed' || parsed?.status === 'skipped';
      if (done) {
        // Ensure localStorage mirror is kept in sync on native as well
        try {
          window.localStorage.setItem(INTRO_ONBOARDING_STORAGE_KEY, raw);
        } catch {
          // Ignore mirror write failure
        }
      }
      return done;
    } catch {
      return false;
    }
  }

  /**
   * Persistently stores onboarding completion/skip state across Web and Android.
   */
  public static async markIntroCompleted(
    outcome: IntroOnboardingOutcome = 'completed'
  ): Promise<void> {
    const payload: StoredIntroState = {
      status: outcome,
      completedAt: new Date().toISOString(),
      version: 1,
    };
    const serialized = JSON.stringify(payload);
    await storageAdapter.setItem(INTRO_ONBOARDING_STORAGE_KEY, serialized);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(INTRO_ONBOARDING_STORAGE_KEY, serialized);
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
    }
  }

  /**
   * Media query matching phone-sized Web viewports (< 768px).
   * Desktop Web viewports (>= 768px) bypass the splash/onboarding screen.
   */
  public static readonly PHONE_WEB_MEDIA_QUERY = '(max-width: 767px)';

  /**
   * Returns true when running in a phone-sized Web viewport (< 768px).
   */
  public static isPhoneWebViewport(): boolean {
    if (typeof window === 'undefined') return false;
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia(this.PHONE_WEB_MEDIA_QUERY).matches;
    }
    return window.innerWidth < 768;
  }

  /**
   * Routes that bypass first-launch intro onboarding (e.g., standalone admin tools and /web desktop layout).
   */
  public static isOnboardingExemptPath(pathname: string): boolean {
    if (!pathname) return false;
    return (
      pathname === '/landing' ||
      pathname.startsWith('/landing/') ||
      pathname.startsWith('/admin') ||
      pathname === '/web' ||
      pathname.startsWith('/web/')
    );
  }

  /**
   * Determines whether the current platform/viewport is eligible to display the
   * first-launch splash & onboarding flow:
   * - Android (Capacitor): eligible on first launch
   * - Web at phone viewport (< 768px, excluding /web & /admin): eligible on first launch
   * - Web at desktop/tablet viewport (>= 768px) or /web/*: bypassed completely
   */
  public static shouldShowOnboardingForPlatform(pathname: string): boolean {
    if (this.isOnboardingExemptPath(pathname)) {
      return false;
    }
    if (PlatformDetector.isCapacitor()) {
      return true;
    }
    return this.isPhoneWebViewport();
  }
}
