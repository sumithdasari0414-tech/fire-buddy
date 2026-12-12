// Centralized Firebase initialization. Hosted projects are opt-in per environment;
// the public demo never contains a hard-coded project identifier or API key.
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import { resolveFirebaseRuntimeConfig } from "./config";

const runtime = resolveFirebaseRuntimeConfig({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}, import.meta.env.VITE_FIREBUDDY_BACKEND_ENV === 'staging');

export const firebaseConfig = runtime.config;
export const isFirebaseConfigured = runtime.configured;

// The fallback points only to a non-existent local demo project. All backend
// consumers must check isFirebaseConfigured before reading or writing.
export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp);


// App Check is optional in local/demo mode but required by the deployed staff
// context callable. Without a configured site key, no App Check instance is
// created; the production callable then fails closed.
const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY?.trim();
export const firebaseAppCheck = isFirebaseConfigured && appCheckSiteKey
  ? initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    })
  : null;
