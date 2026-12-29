import {
    GoogleAuthProvider,
    createUserWithEmailAndPassword,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithEmailAndPassword,
    signInWithPopup,
    signInWithRedirect,
    updateProfile,
} from 'firebase/auth';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { auth } from '../firebase';
import { isNativeApp } from './platform';

const errorCode = (err: unknown) => String((err as { code?: string })?.code || '');

/** Returns an error message to show, or null when the user signed in or backed out. */
export async function signInWithGoogle(): Promise<string | null> {
    try {
        if (isNativeApp) {
            // Google blocks its sign-in page inside app web views, so Android's own account picker is used
            const { credential } = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true }).catch((err) => {
                // With no Google account on the phone the picker has nothing to show; the older screen lets people add one
                if (!/no credential/i.test(String((err as Error)?.message))) throw err;
                return FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true, useCredentialManager: false });
            });
            if (!credential?.idToken) return 'Google sign-in did not finish. Please try again.';
            await signInWithCredential(auth, GoogleAuthProvider.credential(credential.idToken));
            return null;
        }

        await signInWithPopup(auth, new GoogleAuthProvider());
        return null;
    } catch (err) {
        const code = errorCode(err);
        if (!isNativeApp && (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')) {
            await signInWithRedirect(auth, new GoogleAuthProvider()).catch(() => {});
            return null;
        }
        if (
            code === 'auth/cancelled-popup-request' ||
            code === 'auth/popup-closed-by-user' ||
            /cancell?ed/i.test(String((err as Error)?.message))
        ) {
            return null;
        }
        console.error('Google sign-in failed:', err);
        return 'Google sign-in failed. Check your connection, or sign in with email instead.';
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

// Firebase reports the new user as signed in before their name is saved, so AuthContext picks it up from here
let newAccountName = '';
export const getNewAccountName = () => newAccountName;

/** Pass a name to create an account, or null to sign in to an existing one. */
export async function signInWithEmail(email: string, password: string, newName: string | null): Promise<string | null> {
    try {
        if (newName !== null) {
            if (!newName.trim()) return 'Please enter your name, so friends can recognise you.';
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
