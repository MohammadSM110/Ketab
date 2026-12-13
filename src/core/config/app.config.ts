/**
 * Centralized Application Configuration
 * Safely reads and validates environment variables and provisioned Firebase config,
 * and resolves API / WebSocket URLs consistently across Web, PWA, and Capacitor Android.
 */

import firebaseAppletConfig from '../../../firebase-applet-config.json';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
  measurementId?: string;
  vapidKey?: string;
  oAuthClientId?: string;
}

export interface AppConfig {
  appName: string;
  appEnv: 'development' | 'production' | 'test';
  defaultLocale: 'fa' | 'en' | 'ar';
  defaultDirection: 'rtl' | 'ltr';
  apiBaseUrl: string;
  wsBaseUrl: string;
  livekitUrl: string;
  superAdminEmail: string;
  firebase: FirebaseClientConfig;
  isFirebaseConfigured: boolean;
  features: {
    enableTestParticipantSwitcher: boolean;
  };
}

// Production Cloud Run backend fallback used exclusively by native Capacitor builds
// when VITE_API_BASE_URL is not explicitly overridden at build time.
const DEFAULT_NATIVE_API_BASE_URL =
  'https://ais-pre-6aruu32bxxxcn2bjdrbkzk-447397117272.europe-west2.run.app';

function isLocalHostname(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(url) ||
    /^wss?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(url);
}

function normalizeSecureHttpOrigin(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/$/, '');
  if (!trimmed) return '';
  if (/^http:\/\//i.test(trimmed) && !isLocalHostname(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  return trimmed;
}

function normalizeSecureWsOrigin(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/$/, '');
  if (!trimmed) return '';
  if (/^http:\/\//i.test(trimmed) && !isLocalHostname(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'wss://');
  }
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed.replace(/^https:\/\//i, 'wss://');
  }
  if (/^ws:\/\//i.test(trimmed) && !isLocalHostname(trimmed)) {
    return trimmed.replace(/^ws:\/\//i, 'wss://');
  }
  return trimmed;
}

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : (process.env || {});

const firebaseConfig: FirebaseClientConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || firebaseAppletConfig?.apiKey || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || firebaseAppletConfig?.authDomain || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig?.projectId || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || firebaseAppletConfig?.storageBucket || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseAppletConfig?.messagingSenderId || '',
  appId: env.VITE_FIREBASE_APP_ID || firebaseAppletConfig?.appId || '',
  firestoreDatabaseId: env.VITE_FIREBASE_DATABASE_ID || firebaseAppletConfig?.firestoreDatabaseId || undefined,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || firebaseAppletConfig?.measurementId || undefined,
  vapidKey: env.VITE_FIREBASE_VAPID_KEY || undefined,
  oAuthClientId: env.VITE_GOOGLE_WEB_CLIENT_ID || firebaseAppletConfig?.oAuthClientId || undefined,
};

const hasRequiredFirebaseKeys = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId &&
  firebaseConfig.projectId !== 'remixed-project-id'
);

export const appConfig: AppConfig = {
  appName: env.VITE_APP_NAME || 'LibRoom',
  appEnv: (env.VITE_APP_ENV as 'development' | 'production') || (env.PROD ? 'production' : 'development'),
  defaultLocale: 'fa',
  defaultDirection: 'rtl',
  apiBaseUrl: normalizeSecureHttpOrigin(env.VITE_API_BASE_URL || ''),
  wsBaseUrl: normalizeSecureWsOrigin(env.VITE_WS_BASE_URL || ''),
  livekitUrl: normalizeSecureWsOrigin(env.VITE_LIVEKIT_URL || ''),
  superAdminEmail: env.VITE_SUPER_ADMIN_EMAIL || 'Metalsut93@gmail.com',
  firebase: firebaseConfig,
  isFirebaseConfigured: hasRequiredFirebaseKeys,
  features: {
    // Set VITE_ENABLE_TEST_PARTICIPANT_SWITCHER=true (or toggle to true) to re-enable test user switching UI
    enableTestParticipantSwitcher: env.VITE_ENABLE_TEST_PARTICIPANT_SWITCHER === 'true',
  },
};

function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })?.Capacitor?.isNativePlatform?.()
  );
}

/**
 * Resolves an HTTP API endpoint path (`/api/...`) to:
 * - Same-origin relative URL on Web/PWA (unless VITE_API_BASE_URL is configured)
 * - Configured or Cloud Run backend URL on Capacitor Android
 */
export function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (appConfig.apiBaseUrl) {
    return `${appConfig.apiBaseUrl}${normalizedPath}`;
  }
  if (isNativeCapacitorRuntime()) {
    return `${DEFAULT_NATIVE_API_BASE_URL}${normalizedPath}`;
  }
  return normalizedPath;
}

/**
 * Resolves a WebSocket endpoint path (`/ws/audio`) for Web, PWA, and Capacitor Android.
 */
export function resolveWsUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (appConfig.wsBaseUrl) {
    return `${appConfig.wsBaseUrl}${normalizedPath}`;
  }
  if (appConfig.apiBaseUrl) {
    const wsOrigin = normalizeSecureWsOrigin(appConfig.apiBaseUrl).replace(/^http:/i, 'ws:');
    return `${wsOrigin}${normalizedPath}`;
  }
  if (isNativeCapacitorRuntime()) {
    const wsOrigin = DEFAULT_NATIVE_API_BASE_URL.replace(/^https:/i, 'wss:');
    return `${wsOrigin}${normalizedPath}`;
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${normalizedPath}`;
  }
  return normalizedPath;
}
