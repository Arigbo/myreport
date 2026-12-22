import { initializeApp, getApps, getApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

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
const db = getFirestore(app);
const auth = getAuth(app);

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

export { app, db, auth };
