import { initializeApp, getApps, getApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signOut } from "firebase/auth";
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  type Firestore,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

// Only free (Spark plan) Firebase services are used: Authentication and Firestore.
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

/**
 * In the browser, Firestore keeps a copy of the user's data on the device (shared by all open tabs),
 * so the app opens instantly and keeps working on a weak signal. Changes made offline are sent
 * once the connection is back. If the browser can't store it (private browsing, for example),
 * the SDK falls back to memory on its own.
 */
function createDb(): Firestore {
  if (typeof window === "undefined") return getFirestore(app);
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    // Already set up (hot reload in development).
    return getFirestore(app);
  }
}

const db = createDb();

// For local testing only: `NEXT_PUBLIC_FIREBASE_EMULATORS=true` talks to the Firebase emulators
// (firebase emulators:start --only auth,firestore,hosting) instead of the real project.
if (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true" && typeof window !== "undefined") {
  const host = window.location.hostname;
  const g = globalThis as { __myreportEmulators?: boolean };
  if (!g.__myreportEmulators) {
    g.__myreportEmulators = true;
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
  }
}

/**
 * Signs out and removes this account's data from the device, then opens the login page.
 * Clearing the on-device copy needs Firestore stopped, so this ends with a full page load.
 */
export async function signOutAndClear() {
  await signOut(auth);
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch {
    // Another tab still has the app open; its own sign-out clears the copy.
  }
  window.location.replace("/login");
}

export { app, db, auth };
