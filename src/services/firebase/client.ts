/**
 * Firebase Client Services Initialization
 * Initializes Auth, Cloud Firestore, Firebase Storage, and Cloud Messaging.
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  setLogLevel,
  Firestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getMessaging, Messaging, isSupported } from 'firebase/messaging';
import { appConfig } from '../../core/config/app.config';
import { logger } from '../../core/logger/logger';

let firebaseApp: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let messagingInstance: Messaging | null = null;
export let isFirestoreReachable = false;

if (appConfig.isFirebaseConfigured) {
  try {
    // Silence internal SDK connection timeout console.error noise when operating in offline/sandboxed mode
    setLogLevel('silent');

    firebaseApp = getApps().length > 0 ? getApp() : initializeApp(appConfig.firebase);
    authInstance = getAuth(firebaseApp);

    try {
      dbInstance = appConfig.firebase.firestoreDatabaseId
        ? initializeFirestore(
            firebaseApp,
            { experimentalAutoDetectLongPolling: true },
            appConfig.firebase.firestoreDatabaseId
          )
        : initializeFirestore(firebaseApp, { experimentalAutoDetectLongPolling: true });
    } catch {
      dbInstance = appConfig.firebase.firestoreDatabaseId
        ? getFirestore(firebaseApp, appConfig.firebase.firestoreDatabaseId)
        : getFirestore(firebaseApp);
    }

    storageInstance = getStorage(firebaseApp);

    logger.info('FirebaseClient', 'Firebase services initialized successfully');

    // Asynchronous FCM support check
    if (typeof window !== 'undefined') {
      isSupported()
        .then((supported) => {
          if (supported && firebaseApp) {
            messagingInstance = getMessaging(firebaseApp);
            logger.info('FirebaseClient', 'Firebase Cloud Messaging initialized');
          }
        })
        .catch((err) => {
          logger.warn('FirebaseClient', 'FCM not supported in this runtime environment', err);
        });
    }
  } catch (error) {
    logger.warn('FirebaseClient', 'Failed to initialize Firebase services', error);
  }
} else {
  logger.warn('FirebaseClient', 'Firebase credentials not yet provided in environment. Services in standby.');
}

export const app = firebaseApp;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;
export const messaging = messagingInstance;

/**
 * Helper to bound Firestore read promises so offline/unreachable networks never stall UI or trigger 10s timeouts
 */
export async function withFirestoreTimeout<T>(promise: Promise<T>, timeoutMs = 2500): Promise<T> {
  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error('Firestore request timed out'));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

let connectionProbePromise: Promise<boolean> | null = null;
let lastProbeTimestamp = 0;

/**
 * Validates active connection to Firestore without throwing noisy console errors on offline fallback
 */
export async function testFirestoreConnection(): Promise<boolean> {
  if (!db) {
    isFirestoreReachable = false;
    return false;
  }
  if (connectionProbePromise) {
    return connectionProbePromise;
  }
  connectionProbePromise = (async () => {
    try {
      await withFirestoreTimeout(getDocFromServer(doc(db, 'test', 'connection')), 3000);
      isFirestoreReachable = true;
      lastProbeTimestamp = Date.now();
      return true;
    } catch {
      isFirestoreReachable = false;
      lastProbeTimestamp = Date.now();
      logger.warn('FirebaseClient', 'Firestore backend unreachable; operating in resilient local/server mode');
      return false;
    } finally {
      connectionProbePromise = null;
    }
  })();
  return connectionProbePromise;
}

/**
 * Awaits active Firestore connectivity check (and retries if stale while online)
 * so startup auth hydration and profile saves never miss Firestore due to a race condition.
 */
export async function ensureFirestoreReachable(): Promise<boolean> {
  if (!db) return false;
  if (connectionProbePromise) {
    return connectionProbePromise;
  }
  if (isFirestoreReachable) {
    return true;
  }
  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (isOnline && Date.now() - lastProbeTimestamp > 10000) {
    return testFirestoreConnection();
  }
  return isFirestoreReachable;
}

if (typeof window !== 'undefined' && db) {
  testFirestoreConnection().catch(() => {});
}
