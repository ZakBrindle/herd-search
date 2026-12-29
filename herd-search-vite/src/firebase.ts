import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
    getFirestore,
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
    type Firestore,
} from "firebase/firestore";
import { getMessaging, isSupported, type Messaging } from "firebase/messaging";

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCHt8Z9MuDRK8KYkvcjfi4bvB8LVNZGqkk",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "herd-search-9a7c0.firebaseapp.com",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "herd-search-9a7c0",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "herd-search-9a7c0.appspot.com",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1071121982465",
    appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1071121982465:web:bca3e0808e0834e98e8c00",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Enable IndexedDB offline persistence for weak festival signal, with safe fallback in private browsing
let firestoreInstance: Firestore;
try {
    firestoreInstance = initializeFirestore(app, {
        localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
        }),
    });
} catch {
    firestoreInstance = getFirestore(app);
}
export const db = firestoreInstance;

// Lazy & browser-safe Firebase Cloud Messaging initializer (prevents white-screen crash on iOS Safari / private mode)
let cachedMessaging: Messaging | null = null;
let messagingChecked = false;

export async function getMessagingSafe(): Promise<Messaging | null> {
    if (messagingChecked) return cachedMessaging;
    messagingChecked = true;
    try {
        if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
            return null;
        }
        const supported = await isSupported();
        if (!supported) return null;
        cachedMessaging = getMessaging(app);
        return cachedMessaging;
    } catch (err) {
        console.warn('Firebase Messaging unavailable in this browser context:', err);
        return null;
    }
}
