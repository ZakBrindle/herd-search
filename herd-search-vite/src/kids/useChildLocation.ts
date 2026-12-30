import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import type { UserData } from '../contexts/AuthContext';
import type { Calibrations } from '../festivals/festivals';
import { db } from '../firebase';
import { placeGpsReading, type LocationUpdate } from '../utils/locate';

export type LocationState = 'looking' | 'ok' | 'blocked' | 'lost' | 'away';
const EVERY_MS = 30_000;

/** Shares where a child is while the page is on screen, and says how that is going. Nothing is collected when `on` is false. */
export function useChildLocation(me: UserData, on: boolean, calibrations: Calibrations, areas: Parameters<typeof placeGpsReading>[4]) {
    const [state, setState] = useState<LocationState>('looking');
    const latest = useRef({ me, calibrations, areas });
    useEffect(() => { latest.current = { me, calibrations, areas }; });

    const save = useCallback((update: LocationUpdate) => updateDoc(doc(db, 'users', me.uid), { ...update }), [me.uid]);

    const locate = useCallback(() => {
        if (!navigator.geolocation) return setState('blocked');
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const now = latest.current;
            const update = placeGpsReading(pos.coords.latitude, pos.coords.longitude, now.me, now.calibrations, now.areas);
            if (!update) return setState('away');
            try {
                await save(update);
                setState('ok');
            } catch (err) {
                console.error('Could not save the location:', err);
                setState('lost');
            }
        }, (err) => setState(err.code === 1 ? 'blocked' : 'lost'), { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 });
    }, [save]);

    const ready = on && areas.length > 0;
    useEffect(() => {
        if (!ready) return;
        const look = () => { if (document.visibilityState === 'visible') locate(); };
        look();
        const timer = setInterval(look, EVERY_MS);
        document.addEventListener('visibilitychange', look);
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look); };
    }, [ready, locate]);

    return { state, save, locate };
}
