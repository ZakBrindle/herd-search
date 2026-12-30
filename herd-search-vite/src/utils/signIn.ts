import {
    GoogleAuthProvider,
    OAuthProvider,
    createUserWithEmailAndPassword,
    linkWithCredential,
    linkWithPopup,
    reauthenticateWithPopup,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithCustomToken,
    signInWithEmailAndPassword,
    signInWithPopup,
    updateProfile,
    type AuthCredential,
    type User,
} from 'firebase/auth';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { auth } from '../firebase';
import { tokenPost } from './apiClient';
import { isOffensive } from '../../../api/_lib/cleanText.js';
import { isIosApp, isNativeApp } from './platform';

export type ProviderId = 'google.com' | 'apple.com';
const NAMES: Record<ProviderId, string> = { 'google.com': 'Google', 'apple.com': 'Apple' };
const APPLE_SCOPES = ['email', 'name'];

const errorCode = (err: unknown) => String((err as { code?: string })?.code || '');
const errorText = (err: unknown) => `${errorCode(err)} ${(err as Error)?.message || ''}`;

/** True when someone closed the sign-in window. Google's older Android screen says 12501 and iPhones say 1001. */
export const backedOut = (err: unknown) => /cancell?ed|popup-closed-by-user|\b12501\b|AuthorizationError error 1001\b/i.test(errorText(err));

// Sending people to Google or Apple in the same tab does not work: browsers no longer let the sign-in come back to us
const noWindow = (err: unknown) => /popup-blocked|operation-not-supported-in-this-environment/.test(errorCode(err));
const NO_WINDOW = 'Your browser blocked the sign-in window. Tap the button again, or allow pop-ups for this site.';

// Firebase reports the new user as signed in before their name is saved, so AuthContext picks it up from here
let newAccountName = '';
export const getNewAccountName = () => newAccountName;

const webProvider = (id: ProviderId) => {
    if (id === 'google.com') return new GoogleAuthProvider();
    const apple = new OAuthProvider('apple.com');
    APPLE_SCOPES.forEach((scope) => apple.addScope(scope));
    return apple;
};

const appleOnIphone = () => FirebaseAuthentication.signInWithApple({ skipNativeAuth: true, scopes: APPLE_SCOPES });

/** Uses the phone's own sign-in window, because Google blocks its page inside apps. Not for Apple on Android. */
async function phoneCredential(id: ProviderId): Promise<AuthCredential> {
    if (id === 'apple.com') {
        const { credential, user } = await appleOnIphone();
        // Apple gives the name only the first time someone uses the app
        newAccountName = user?.displayName || '';
        return new OAuthProvider('apple.com').credential({ idToken: credential?.idToken, rawNonce: credential?.nonce });
    }
    const { credential } = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true }).catch((err) => {
        // With no Google account on the phone the picker has nothing to show; the older screen lets people add one
        if (isIosApp || !/no credential/i.test(errorText(err))) throw err;
        return FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true, useCredentialManager: false });
    });
    return GoogleAuthProvider.credential(credential?.idToken);
}

/** Android can only sign in with Apple in the phone's own session, so our server passes it on to this page. */
async function signInWithAppleOnAndroid(): Promise<void> {
    try {
        await FirebaseAuthentication.signInWithApple({ scopes: APPLE_SCOPES });
        const { token: idToken } = await FirebaseAuthentication.getIdToken();
        const { token } = await tokenPost<{ token: string }>('/api/squad-actions', { action: 'startAppSession' }, idToken);
        await signInWithCustomToken(auth, token);
    } finally {
        await FirebaseAuthentication.signOut().catch(() => {});
    }
}

/** Returns an error message to show, or null when the user signed in or backed out. */
export async function signInWith(id: ProviderId): Promise<string | null> {
    newAccountName = '';
    try {
        if (!isNativeApp) {
            await signInWithPopup(auth, webProvider(id));
        } else if (id === 'apple.com' && !isIosApp) {
            await signInWithAppleOnAndroid();
        } else {
            const { user } = await signInWithCredential(auth, await phoneCredential(id));
            if (newAccountName && !user.displayName) await updateProfile(user, { displayName: newAccountName }).catch(() => {});
        }
        return null;
    } catch (err) {
        if (backedOut(err)) return null;
        if (noWindow(err)) return NO_WINDOW;
        if (/account-exists-with-different-credential|account already exists/i.test(errorText(err))) {
            return `You already have an account with this email. Sign in the way you did before, and you can connect ${NAMES[id]} in Profile.`;
        }
        console.error(`${NAMES[id]} sign-in failed:`, err);
        return `${NAMES[id]} sign-in failed. Check your connection, or sign in another way.`;
    }
}

export const usesProvider = (user: User, id: ProviderId) => user.providerData.some((p) => p.providerId === id);

/** Android cannot add Apple to an account that is already signed in. The website and iPhones can. */
export const canConnect = (id: ProviderId) => id === 'google.com' || !isNativeApp || isIosApp;

/** Adds Google or Apple to the account that is signed in, so either one opens it. Returns an error message or null. */
export async function connectProvider(user: User, id: ProviderId): Promise<string | null> {
    try {
        if (isNativeApp) await linkWithCredential(user, await phoneCredential(id));
        else await linkWithPopup(user, webProvider(id));
        return null;
    } catch (err) {
        if (backedOut(err)) return null;
        if (noWindow(err)) return NO_WINDOW;
        if (/credential-already-in-use|email-already-in-use/.test(errorCode(err))) {
            return `That ${NAMES[id]} account already has its own Herd Search account. Delete that one first if you want to connect it here.`;
        }
        console.error(`Could not connect ${NAMES[id]}:`, err);
        return `Could not connect ${NAMES[id]}. Please try again.`;
    }
}

/**
 * Asks someone to confirm with Apple, and returns what the server needs to disconnect Herd Search from their Apple
 * account. Apple requires that when an account is deleted. Throws if they back out.
 */
export async function confirmWithApple(user: User): Promise<{ code?: string; accessToken?: string }> {
    if (isIosApp) return { code: (await appleOnIphone()).credential?.authorizationCode };
    if (!isNativeApp) {
        const result = await reauthenticateWithPopup(user, webProvider('apple.com'));
        return { accessToken: OAuthProvider.credentialFromResult(result)?.accessToken };
    }
    try {
        const result = await FirebaseAuthentication.signInWithApple({ scopes: APPLE_SCOPES });
        if (result.user?.uid !== user.uid) {
            // They picked another Apple account, which may just have made a new Herd Search account
            if (result.additionalUserInfo?.isNewUser) await FirebaseAuthentication.deleteUser();
            throw new Error('A different Apple account was used');
        }
        return { accessToken: result.credential?.accessToken };
    } finally {
        await FirebaseAuthentication.signOut().catch(() => {});
    }
}

const NO_MATCH = 'That email and password do not match. New here? Tap "Create account".';
const EMAIL_ERRORS: Record<string, string> = {
    'auth/invalid-credential': NO_MATCH,
    'auth/wrong-password': NO_MATCH,
    'auth/user-not-found': NO_MATCH,
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/email-already-in-use': 'You already have an account with this email. Sign in instead.',
    'auth/weak-password': 'Please choose a longer password (at least 8 characters).',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
    'auth/network-request-failed': 'No connection. Please check your signal and try again.',
};
const emailError = (err: unknown) => EMAIL_ERRORS[errorCode(err)] || 'Something went wrong. Please try again.';

/** Pass a name to create an account, or null to sign in to an existing one. */
export async function signInWithEmail(email: string, password: string, newName: string | null): Promise<string | null> {
    try {
        if (newName !== null) {
            if (!newName.trim()) return 'Please enter your name, so friends can recognise you.';
            if (isOffensive(newName)) return 'Please choose a different name.';
            if (password.length < 8) return EMAIL_ERRORS['auth/weak-password'];
            newAccountName = newName.trim();
            const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
            await updateProfile(user, { displayName: newAccountName }).catch(() => {});
            // Friends can only find people by email once the address is verified
            await sendEmailVerification(user).catch(() => {});
        } else {
            await signInWithEmailAndPassword(auth, email.trim(), password);
        }
        return null;
    } catch (err) {
        newAccountName = '';
        return emailError(err);
    }
}

export async function sendPasswordReset(email: string): Promise<string> {
    if (!email.trim()) return 'Enter your email address first.';
    try {
        await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
        if (errorCode(err) !== 'auth/user-not-found') return emailError(err);
    }
    return 'If that email has an account, a reset link is on its way.';
}
