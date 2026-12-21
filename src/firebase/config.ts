import { initializeApp, getApp, getApps } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const nodeEnv = typeof process !== 'undefined' ? process.env : {};

const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY ?? nodeEnv.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN ?? nodeEnv.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID ?? nodeEnv.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET ?? nodeEnv.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID ?? nodeEnv.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID ?? nodeEnv.VITE_FIREBASE_APP_ID ?? '',
};

export const isFirebaseConfigured = () => {
  return (
    !!firebaseConfig.apiKey &&
    !!firebaseConfig.projectId &&
    firebaseConfig.apiKey !== 'demo-key'
  );
};

// Initialize only if configured to avoid crashing when env vars are missing
export const app = isFirebaseConfigured()
  ? (getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;

function createDb(): Firestore | null {
  if (!app) return null;
  const inBrowser = typeof window !== 'undefined' && 'indexedDB' in window;
  try {
    return initializeFirestore(app, {
      // Firestore throws on `undefined` values (e.g. patientId: undefined) - drop them instead.
      ignoreUndefinedProperties: true,
      // Browser only: fall back to long-polling if an ad blocker/proxy breaks the default stream,
      // and cache in IndexedDB so reloads only re-read changed docs (saves the 50K reads/day).
      ...(inBrowser
        ? {
          experimentalAutoDetectLongPolling: true,
          localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
        }
        : {}),
    });
  } catch {
    return getFirestore(app); // already initialised (Vite hot reload)
  }
}

export const db = createDb();
