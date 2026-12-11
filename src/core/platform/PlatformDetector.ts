/**
 * Platform Detection Utility
 * Determines whether the app is executing inside a web browser, PWA standalone, or Android Capacitor.
 */

export type PlatformTarget = 'web' | 'pwa' | 'android' | 'ios';

export class PlatformDetector {
  public static isCapacitor(): boolean {
    if (typeof window === 'undefined') return false;
    return !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })?.Capacitor?.isNativePlatform?.();
  }

  public static isAndroid(): boolean {
    if (typeof window === 'undefined') return false;
    const isCap = this.isCapacitor();
    const ua = navigator.userAgent.toLowerCase();
    return (isCap && ua.includes('android')) || (!isCap && ua.includes('android'));
  }

  public static isPWA(): boolean {
    if (typeof window === 'undefined') return false;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    return isStandalone && !this.isCapacitor();
  }

  public static isWeb(): boolean {
    return !this.isCapacitor();
  }

  public static getPlatform(): PlatformTarget {
    if (this.isCapacitor()) {
      return this.isAndroid() ? 'android' : 'ios';
    }
    if (this.isPWA()) {
      return 'pwa';
    }
    return 'web';
  }
}
