/**
 * Firebase Client SDK initialization.
 *
 * Location: frontend/src/lib/firebase.ts
 *
 * Initializes the Firebase client app once (singleton via getApps() check) and
 * exports references to the Realtime Database for use in hooks and components.
 *
 * All config values are read from NEXT_PUBLIC_ environment variables so they
 * are safely embedded in the client bundle.
 *
 * Required env vars (add to .env.local):
 *   NEXT_PUBLIC_FIREBASE_API_KEY
 *   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
 *   NEXT_PUBLIC_FIREBASE_DATABASE_URL
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
 *   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
 *   NEXT_PUBLIC_FIREBASE_APP_ID
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getDatabase, type Database } from "firebase/database";
import { getAuth, type Auth } from "firebase/auth";
import { type NextRequest } from "next/server";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "dummy-api-key",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "dummy-project.firebaseapp.com",
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || "https://dummy-project-default-rtdb.firebaseio.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "dummy-project",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "dummy-project.appspot.com",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:1234567890:web:123456",
};

/** Singleton Firebase app instance */
const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

/** Firebase Realtime Database reference */
const database: Database = getDatabase(app);

/** Firebase Auth reference */
const auth: Auth = getAuth(app);

/**
 * Extracts the user ID (uid) from a Firebase Auth ID token in the authorization header.
 * Designed to run statelessly in server-side API routes.
 */
export function getUserIdFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split(" ")[1];
  try {
    const payloadBase64 = token.split(".")[1];
    if (!payloadBase64) return null;
    const decodedPayload = Buffer.from(payloadBase64, "base64").toString("utf-8");
    const payload = JSON.parse(decodedPayload);
    return payload.sub || null; // Firebase UID is in the 'sub' claim
  } catch (err) {
    console.error("[Auth] Error decoding ID token:", err);
    return null;
  }
}

export { app, database, auth };
