import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { tentPinFor, withTentPin, type FestivalTentPin, type StoredTentPin } from '../festivals/festivals';
import type { FestivalId } from '../festivals/calendar';

/**
 * tentPins/{uid}. Kept apart from users/{uid}, which friends can read, so an unshared tent stays private.
 * `users/{uid}.tentShared` tells friends whether to ask: a refused listener can crash the Firestore client (fixed in 12.13).
 */
interface TentDoc { tentPin?: StoredTentPin | null; shared?: boolean }

const tentRef = (uid: string) => doc(db, 'tentPins', uid);
const SHOW_FOR_MS = 60 * 60 * 1000;
const STORE_KEY = 'herd_friend_tents';
const readShown = (): Record<string, number> => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch { return {}; }
};

/** My own tent pins, and whether friends may see them. */
export function useMyTent(uid: string | undefined, legacyPin: StoredTentPin | null | undefined) {
    const [state, setState] = useState<{ uid: string; data: TentDoc } | null>(null);
    useEffect(() => {
        if (!uid) return;
        return onSnapshot(tentRef(uid), (snap) => setState({ uid, data: (snap.data() as TentDoc) ?? {} }), (err) => console.error('Tent pin listener error:', err));
    }, [uid]);
    const loaded = Boolean(uid && state?.uid === uid);
    const mine: TentDoc = loaded ? state!.data : {};

    // Pins used to be saved on the profile, and older Android versions still do that. Move them to the private place.
    useEffect(() => {
        if (!uid || !loaded || !legacyPin) return;
        const kept = state!.data.tentPin;
        const merged = { ...kept, ...legacyPin, ...(kept?.pins || legacyPin.pins ? { pins: { ...kept?.pins, ...legacyPin.pins } } : {}) };
        setDoc(tentRef(uid), { tentPin: merged }, { merge: true })
            .then(() => updateDoc(doc(db, 'users', uid), { tentPin: null }))
            .catch((err) => console.error('Moving the tent pin failed:', err));
    }, [uid, loaded, legacyPin]); // eslint-disable-line react-hooks/exhaustive-deps

    const stored = mine.tentPin ?? legacyPin ?? null;
    return {
        stored,
        shared: mine.shared === true,
        setShared: (shared: boolean) => {
            const batch = writeBatch(db);
            batch.set(tentRef(uid!), { shared }, { merge: true });
            batch.update(doc(db, 'users', uid!), { tentShared: shared });
            return batch.commit();
        },
        // Written whole, because merging would leave a removed pin in place
        savePin: (festivalId: FestivalId, pin: FestivalTentPin | null) =>
            setDoc(tentRef(uid!), { shared: mine.shared === true, tentPin: withTentPin(stored, festivalId, pin) }),
    };
}

/** A tent someone shares with their friends and squad. Only pass the uid of someone whose `tentShared` is on. */
export function useSharedTent(uid: string | undefined): StoredTentPin | null {
    const [tent, setTent] = useState<{ uid: string; pin: StoredTentPin | null } | null>(null);
    useEffect(() => {
        if (!uid) return;
        return onSnapshot(tentRef(uid), (snap) => setTent({ uid, pin: (snap.data() as TentDoc | undefined)?.tentPin ?? null }), () => setTent({ uid, pin: null }));
    }, [uid]);
    return tent && tent.uid === uid ? tent.pin : null;
}

/** Friends' tents put on my map. Each hides when tapped, after an hour, or when its owner stops sharing. */
export function useFriendTents(people: { uid: string; tentShared?: boolean }[], festivalId: FestivalId) {
    const [shown, setShown] = useState<Record<string, number>>(readShown);
    const [pins, setPins] = useState<Record<string, StoredTentPin | null>>({});
    const update = (change: (now: Record<string, number>) => Record<string, number>) => setShown((prev) => {
        const next = change(prev);
        localStorage.setItem(STORE_KEY, JSON.stringify(next));
        return next;
    });
    const hide = (uid: string) => update((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== uid)));

    useEffect(() => {
        const ends = Object.values(shown);
        if (ends.length === 0) return;
        const timer = setTimeout(() => update((prev) => Object.fromEntries(Object.entries(prev).filter(([, until]) => until > Date.now()))), Math.max(0, Math.min(...ends) - Date.now()) + 50);
        return () => clearTimeout(timer);
    }, [shown]);

    const uids = people.filter((p) => p.tentShared && shown[p.uid]).map((p) => p.uid).sort().join(',');
    useEffect(() => {
        if (!uids) return;
        const stops = uids.split(',').map((uid) => onSnapshot(tentRef(uid),
            (snap) => setPins((prev) => ({ ...prev, [uid]: (snap.data() as TentDoc | undefined)?.tentPin ?? null })),
            () => setPins((prev) => ({ ...prev, [uid]: null }))));
        return () => stops.forEach((stop) => stop());
    }, [uids]);

    const tents = useMemo(() => uids ? uids.split(',').flatMap((uid) => { const pin = tentPinFor(pins[uid], festivalId); return pin ? [{ uid, pin }] : []; }) : [], [uids, pins, festivalId]);
    return { tents, hide, show: (uid: string) => update((prev) => ({ ...prev, [uid]: Date.now() + SHOW_FOR_MS })) };
}
