/**
 * KetabGap - Native Google Auth Bridge Adapter
 * Provides Capacitor / Android Credential Manager readiness for Firebase signInWithCredential
 * without introducing build-breaking native plugin assumptions on Web/PWA.
 */

import { Capacitor } from '@capacitor/core';
import { logger } from '../logger/logger';

export interface NativeGoogleSignInResult {
  idToken: string;
  accessToken?: string;
  email?: string;
}

interface CapacitorPluginsRegistry {
  GoogleAuth?: {
    initialize?: (options?: Record<string, unknown>) => Promise<void>;
    signIn: () => Promise<{ authentication?: { idToken?: string; accessToken?: string }; email?: string }>;
  };
  FirebaseAuthentication?: {
    signInWithGoogle: () => Promise<{ credential?: { idToken?: string; accessToken?: string } }>;
  };
}

export class GoogleAuthAdapter {
  private static initialized = false;

  public static isNativeBridgeAvailable(): boolean {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return false;
    const plugins = (window as unknown as { Capacitor?: { Plugins?: CapacitorPluginsRegistry } })?.Capacitor?.Plugins;
    return Boolean(plugins?.FirebaseAuthentication?.signInWithGoogle || plugins?.GoogleAuth?.signIn);
  }

  /**
   * Attempts native Google Sign-In on Android when a native plugin bridge is registered.
   * Returns an OAuth ID token suitable for Firebase GoogleAuthProvider.credential(idToken).
   */
  public static async signInNative(webClientId?: string): Promise<NativeGoogleSignInResult | null> {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
      return null;
    }

    const plugins = (window as unknown as { Capacitor?: { Plugins?: CapacitorPluginsRegistry } })?.Capacitor?.Plugins;
    if (!plugins) return null;

    try {
      if (plugins.FirebaseAuthentication?.signInWithGoogle) {
        const res = await plugins.FirebaseAuthentication.signInWithGoogle();
        const idToken = res?.credential?.idToken;
        if (idToken) {
          return {
            idToken,
            accessToken: res?.credential?.accessToken,
          };
        }
      }

      if (plugins.GoogleAuth?.signIn) {
        if (!this.initialized && plugins.GoogleAuth.initialize) {
          await plugins.GoogleAuth.initialize({
            clientId: webClientId,
            scopes: ['profile', 'email'],
            grantOfflineAccess: true,
          });
          this.initialized = true;
        }
        const user = await plugins.GoogleAuth.signIn();
        const idToken = user?.authentication?.idToken;
        if (idToken) {
          return {
            idToken,
            accessToken: user.authentication?.accessToken,
            email: user.email,
          };
        }
      }
    } catch (err) {
      logger.warn('GoogleAuthAdapter', 'Native Google Sign-In bridge attempt failed', err);
      throw err;
    }

    return null;
  }
}
