import { useState, type FormEvent } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { FaUser } from 'react-icons/fa';
import { db } from '../../firebase';
import { isOffensive } from '../../../../api/_lib/cleanText.js';
import Popup from '../Popup';

/** For people whose name we never got. Apple only sends it the first time, and lets people leave it out. */
export default function NameModal({ uid, onClose }: { uid: string; onClose: () => void }) {
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const save = async (e: FormEvent) => {
        e.preventDefault();
        const displayName = name.trim();
        if (!displayName || busy) return;
        if (isOffensive(displayName)) return setError('Please choose a different name.');
        setBusy(true);
        setError(null);
        try {
            await updateDoc(doc(db, 'users', uid), { displayName });
            await setDoc(doc(db, 'public/user_profiles/users', uid), { displayName }, { merge: true });
            onClose();
        } catch (err) {
            console.error('Could not save the name:', err);
            setError('Could not save your name. Please try again.');
            setBusy(false);
        }
    };

    return (
        <Popup icon={<FaUser />} title="What should friends call you?" subtitle="This is the name they see on the map and in chat." onClose={onClose}>
            <form className="popup-stack" onSubmit={save}>
                <input
                    className="input-field" type="text" aria-label="Your name" placeholder="Your name" autoComplete="name" maxLength={40}
                    value={name} onChange={(e) => setName(e.target.value)} style={{ marginBottom: 0 }}
                />
                {error && <p role="alert" style={{ margin: 0, color: '#ffb4c1', fontSize: '0.85rem' }}>{error}</p>}
                <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>{busy ? 'Saving...' : 'Save'}</button>
            </form>
        </Popup>
    );
}
