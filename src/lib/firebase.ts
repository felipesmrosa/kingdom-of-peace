import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";

// Essas chaves são públicas por natureza (vão pro navegador de qualquer jeito).
// Quem protege os dados são o login e as regras do Firestore (firestore.rules).
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "AIzaSyA_11a9iSnz9elgPeMntJ7pB2Hsr54lJDs",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "kingdom-of-peace-e6c8a.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "kingdom-of-peace-e6c8a",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "kingdom-of-peace-e6c8a.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "415779662544",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "1:415779662544:web:0dec9af3a1bb23f8178cd5",
};

export function getFirebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(config);
}

export const getAuthClient = () => getAuth(getFirebaseApp());

let db: Firestore | null = null;
/** Firestore com cache no aparelho: funciona sem internet e sincroniza quando voltar. */
export function getDb(): Firestore {
  if (db) return db;
  try {
    db = initializeFirestore(getFirebaseApp(), {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    db = getFirestore(getFirebaseApp());
  }
  return db;
}
