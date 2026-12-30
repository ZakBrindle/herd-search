import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { type User, onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, onSnapshot, getDoc, setDoc, updateDoc, collection, addDoc, deleteField, type DocumentData } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isChildUid } from '../kids/flags';
import { getNewAccountName } from '../utils/signIn';
import { isOffensive } from '../../../api/_lib/cleanText.js';
import type { StoredTentPin } from '../festivals/festivals';
import {
    DEFAULT_NOTIFICATION_PREFS,
    unregisterDevicePushToken,
    type NotificationPrefs,
} from '../utils/notifications';

// --- Types ---
export type Point = { x: number; y: number };
/** A saved position also names the festival whose map it is on. Older ones do not, and are Beat-Herder's. */
export type UserLocation = Point & { festivalId?: string };
export type Tier = 'free' | 'basic' | 'standard' | 'premium' | 'festival' | 'dev_tier_test';

export type UserData = DocumentData & {
    uid: string;
    location?: UserLocation;
    photoURL?: string;
    displayName?: string;
    currentArea?: string;
    lastKnownArea?: string;
    friends?: string[];
    useGps?: boolean;
    lastUpdate?: number;
    squadId?: string;
    squadOwnerId?: string;
    tier?: Tier;
    subscriptionExpiry?: number;
    email?: string;
    ghostMode?: boolean;
    ghostModeExpiry?: number;
    isDev?: boolean;
    statusMessage?: string;
    statusTimestamp?: number;
    isPaymentPending?: boolean;
    fcmToken?: string;
    fcmTokens?: string[];
    notificationPrefs?: NotificationPrefs;
    ghostModeCooldown?: number;
    hasSeenWelcome?: boolean;
    searchingFor?: { uid: string; timestamp: number };
    mapPreference?: 'cartoon_light' | 'cartoon_dark' | 'satellite' | 'dynamic' | 'cartoon';
    hasRated?: boolean;
    unlockedPersonalisePackage?: boolean;
    avatarColor?: string;
    avatarEffects?: string[];
    avatarHaloSkin?: string;
    avatarPartyhatSkin?: string;
    avatarTrafficconeSkin?: string;
    useHighQualityImages?: boolean;
    markerFadeHours?: number;
    festivalPreference?: string;
    tentPin?: StoredTentPin | null;
    /** Friends may ask for my tent. Its place is in tentPins/{uid}. */
    tentShared?: boolean;
    /** Child accounts only. */
    isChild?: boolean;
    parentUid?: string;
    comeBack?: { at: number; from: string; area: string | null; location: UserLocation | null };
};

interface AuthContextType {
    currentUser: User | null;
    userData: UserData | null;
    loading: boolean;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [userData, setUserData] = useState<UserData | null>(null);
    const [loading, setLoading] = useState(true);

    // Auth Listener
    useEffect(() => {
        const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
            try {
                if (user) {
                    setCurrentUser(user);
                    // The server makes everything a child's account needs, and its parent decides when it ends
                    if (isChildUid(user.uid)) return;
                    const userRef = doc(db, 'users', user.uid);
                    const publicProfileRef = doc(db, 'public/user_profiles/users', user.uid);

                    const userDoc = await getDoc(userRef);

                    if (!userDoc.exists()) {
                        const name = user.displayName || getNewAccountName();
                        const profileData = {
                            uid: user.uid,
                            displayName: name && !isOffensive(name) ? name : 'Festival Goer',
                            email: user.email?.toLowerCase() || '',
                            photoURL: user.photoURL || '',
                            tier: 'free' as Tier,
                            isDev: false,
                            unlockedPersonalisePackage: false,
                            isPaymentPending: false,
                            createdAt: Date.now(),
                        };

                        await setDoc(userRef, {
                            ...profileData,
                            friends: [],
                            location: null,
                            currentArea: 'unknown',
                            useGps: true,
                            lastKnownArea: 'unknown',
                            hasSeenWelcome: false,
                            staleNotificationSent: false,
                            notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
                        });
                        await setDoc(publicProfileRef, {
                            uid: profileData.uid,
                            displayName: profileData.displayName,
                            photoURL: profileData.photoURL,
                        });

                        const squadDoc = await addDoc(collection(db, 'squads'), {
                            ownerId: user.uid,
                            members: [user.uid],
                            pendingMembers: [],
                            createdAt: Date.now(),
                        });

                        await updateDoc(userRef, {
                            squadId: squadDoc.id,
                            squadOwnerId: user.uid,
                        });
                    } else {
                        // Profiles used to include the email address, where any signed-in user could read it
                        updateDoc(publicProfileRef, { email: deleteField() }).catch(() => {});

                        const data = userDoc.data();
                        const updates: Record<string, unknown> = {};
                        if (!data?.squadId) {
                            const squadDoc = await addDoc(collection(db, 'squads'), {
                                ownerId: user.uid,
                                members: [user.uid],
                                pendingMembers: [],
                                createdAt: Date.now(),
                            });
                            updates.squadId = squadDoc.id;
                            updates.squadOwnerId = user.uid;
                        }
                        if (!data?.notificationPrefs) {
                            updates.notificationPrefs = DEFAULT_NOTIFICATION_PREFS;
                        }
                        // Google's picture links stop working after a while, so take the latest one it gave us at sign-in
                        const photoURL = user.providerData.find((p) => p.providerId === 'google.com')?.photoURL;
                        if (photoURL && photoURL !== data?.photoURL) {
                            updates.photoURL = photoURL;
                            setDoc(publicProfileRef, { photoURL }, { merge: true }).catch(() => {});
                        }
                        if (Object.keys(updates).length > 0) {
                            await updateDoc(userRef, updates);
                        }
                    }
                } else {
                    setCurrentUser(null);
                    setUserData(null);
                }
            } catch (err) {
                console.error('Critical Auth Init Error:', err);
                await firebaseSignOut(auth);
                setCurrentUser(null);
                setUserData(null);
            } finally {
                setLoading(false);
            }
        });

        return () => unsubscribeAuth();
    }, []);

    // UserData Listener
    useEffect(() => {
        if (!currentUser?.uid) {
            if (!loading) setUserData(null);
            return;
        }

        const unsubUser = onSnapshot(
            doc(db, 'users', currentUser.uid),
            (docSnap) => {
                if (docSnap.exists()) {
                    setUserData(docSnap.data() as UserData);
                } else if (isChildUid(currentUser.uid) && !docSnap.metadata.fromCache) {
                    firebaseSignOut(auth).catch(console.error); // their parent has removed them
                }
            },
            (err) => {
                console.error('UserData snapshot error:', err);
            }
        );
        return () => unsubUser();
    }, [currentUser?.uid, loading]);

    const signOut = async () => {
        if (currentUser?.uid) {
            await unregisterDevicePushToken(currentUser.uid);
        }
        return firebaseSignOut(auth);
    };

    return (
        <AuthContext.Provider value={{ currentUser, userData, loading, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}
