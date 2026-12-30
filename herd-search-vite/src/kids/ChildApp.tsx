import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, updateDoc, type DocumentData } from 'firebase/firestore';
import { FaCalendarAlt, FaCog, FaMap, FaMapMarkerAlt } from 'react-icons/fa';
import Avatar from '../components/Avatar';
import FestivalPicker from '../components/FestivalPicker';
import { TentPinMarker } from '../components/MapPinsLayer';
import MapViewControls from '../components/MapViewControls';
import ViewTentButton from '../components/ViewTentButton';
import type { UserData } from '../contexts/AuthContext';
import { FESTIVAL_DAYS, festivalIdOf, isFestivalPreference, resolveFestival, scheduleForFestival, type FestivalId } from '../festivals/calendar';
import { FESTIVALS, WHOLE_MAP, areasForFestival, closeUpFor, mapImage, mapStyleFor, overlayImage, type Calibrations, type MapView } from '../festivals/festivals';
import { signOut } from 'firebase/auth';
import { auth, db } from '../firebase';
import { useFriendTents } from '../hooks/useTents';
import { useMapGestures } from '../hooks/useMapGestures';
import { apiPost } from '../utils/apiClient';
import { placeInArea } from '../utils/locate';
import { clusterUsers, formatRelativeTime } from '../utils/mapGeometry';
import { getPushEnvironment, normalizeNotificationPrefs, listenForAlertsWhileOpen, registerAndSubscribePush, syncExistingPushToken } from '../utils/notifications';
import { useChildLocation } from './useChildLocation';

type Tab = 'map' | 'schedule' | 'profile';
type SavedAreas = Parameters<typeof areasForFestival>[0];
/** Being refused the squad is the first sign that a parent removed this child. Their login is deleted then, so check it. */
const signOutIfRemoved = (err: unknown) => {
    console.error(err);
    auth.currentUser?.getIdToken(true).catch((e: { code?: string }) => {
        if (['auth/user-token-expired', 'auth/user-not-found', 'auth/user-disabled'].includes(e.code ?? '')) signOut(auth).catch(console.error);
    });
};

interface Act { day: string; time: string; stage: string; performer: string }

const HOUR = 60 * 60 * 1000;
const COME_BACK_FOR = 30 * 60 * 1000;
const VOTE_FOR = 15 * 60 * 1000;
const first = (name: string | undefined, fallback: string) => (name || fallback).split(' ')[0];
const clockTime = (time: string) => { const [h, m] = time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
/** Acts after midnight belong to the end of that day. */
const order = (time: string) => { const [h, m] = time.split(':').map(Number); return (h < 9 ? h + 24 : h) * 60 + m; };
const isGhost = (u: UserData) => Boolean(u.ghostMode && u.ghostModeExpiry && u.ghostModeExpiry > Date.now());

/** People close together are drawn in a ring, so every face can be seen and tapped. `gap` is the width of a face on the map. */
function spread(people: UserData[], gap: number) {
    return clusterUsers(people, gap).flatMap(({ users, centroid }) => users.map((user, i) => {
        const radius = users.length === 1 ? 0 : gap / 2 / Math.sin(Math.PI / users.length);
        const angle = Math.PI + (i * 2 * Math.PI) / users.length;
        // The names under the faces need more room up and down
        const x = centroid.x + Math.cos(angle) * radius, y = centroid.y + Math.sin(angle) * radius * 1.7;
        return { user, x: Math.max(0.06, Math.min(0.94, x)), y: Math.max(0.07, Math.min(0.92, y)) };
    }));
}

export default function ChildApp({ me }: { me: UserData }) {
    const [tab, setTab] = useState<Tab>('map');
    const [squad, setSquad] = useState<DocumentData | null>(null);
    const [people, setPeople] = useState<Record<string, UserData>>({});
    const [allAreas, setAllAreas] = useState<SavedAreas>([]);
    const [savedCalibrations, setSavedCalibrations] = useState<Calibrations>({});
    const [now, setNow] = useState(() => Date.now());
    const [message, setMessage] = useState<string | null>(null);
    const [picking, setPicking] = useState(false);
    const [taps, setTaps] = useState(false);
    const [med, setMed] = useState(false);
    const [view, setView] = useState<{ festivalId: FestivalId; view: MapView } | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const knowsKey = `herd_child_knows_${me.uid}`;
    const [knows, setKnows] = useState(() => localStorage.getItem(knowsKey) === 'yes');
    const [seenCall, setSeenCall] = useState(() => Number(localStorage.getItem('herd_child_call') || 0));
    const [push, setPush] = useState(getPushEnvironment);

    const myRef = doc(db, 'users', me.uid);
    const say = (text: string) => { setMessage(text); setTimeout(() => setMessage(null), 4500); };
    const change = (fields: Record<string, unknown>) => updateDoc(myRef, fields).catch(() => say('That did not save. Try again.'));

    useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
    useEffect(() => listenForAlertsWhileOpen(say), []);
    useEffect(() => { syncExistingPushToken(me.uid, me.notificationPrefs); }, [me.uid]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => onSnapshot(collection(db, 'areas'), (snap) => setAllAreas(snap.docs.map((d) => ({ id: d.id, ...d.data() })) as SavedAreas), console.error), []);
    useEffect(() => {
        const stops = Object.values(FESTIVALS).map((f) => onSnapshot(doc(db, 'config', f.calibrationDoc), (snap) => {
            if (snap.exists()) setSavedCalibrations((prev) => ({ ...prev, [f.id]: snap.data() as Calibrations[FestivalId] }));
        }, console.error));
        return () => stops.forEach((stop) => stop());
    }, []);
    const { squadId } = me;
    useEffect(() => squadId ? onSnapshot(doc(db, 'squads', squadId), (snap) => setSquad(snap.data() ?? null), signOutIfRemoved) : undefined, [squadId]);
    const memberIds = ((squad?.members as string[] | undefined) ?? []).filter((uid) => uid !== me.uid).sort().join(',');
    useEffect(() => {
        const uids = memberIds ? memberIds.split(',') : [];
        setPeople((prev) => Object.fromEntries(Object.entries(prev).filter(([uid]) => uids.includes(uid))));
        const stops = uids.map((uid) => onSnapshot(doc(db, 'users', uid), (snap) => { if (snap.exists()) setPeople((prev) => ({ ...prev, [uid]: { ...snap.data(), uid } })); }, console.error));
        return () => stops.forEach((stop) => stop());
    }, [memberIds]);

    // --- Parent, festival and location ---
    const parent = me.parentUid ? people[me.parentUid] : undefined;
    const parentName = first(parent?.displayName, 'your grown-up');
    const hasPlan = !parent || Boolean(parent.isDev) || (parent.subscriptionExpiry || 0) > now;
    const preference = isFestivalPreference(me.festivalPreference) ? me.festivalPreference : isFestivalPreference(parent?.festivalPreference) ? parent.festivalPreference : 'dynamic';
    const scheduledId = resolveFestival('dynamic', new Date(now));
    const festivalId = resolveFestival(preference, new Date(now));
    const festival = FESTIVALS[festivalId];
    const areas = useMemo(() => areasForFestival(allAreas, festivalId), [allAreas, festivalId]);
    const calibrations = useMemo(() => Object.fromEntries(Object.values(FESTIVALS).map((f) => [f.id, savedCalibrations[f.id] ?? f.defaultBounds]).filter(([, b]) => b)) as Calibrations, [savedCalibrations]);
    const { state, save, locate } = useChildLocation(me, knows && hasPlan, calibrations, allAreas);

    // --- Map ---
    const isHere = (u: UserData) => Boolean(u.location) && festivalIdOf(u.location) === festivalId;
    const isRecent = (u: UserData) => now - (u.lastUpdate || 0) < 3 * HOUR;
    const others = Object.values(people).sort((a, b) => Number(b.uid === me.parentUid) - Number(a.uid === me.parentUid) || (a.displayName || '').localeCompare(b.displayName || ''));
    const onMap = [me, ...others].filter((u) => isHere(u) && isRecent(u) && !isGhost(u));
    const opening = me.location && isHere(me) ? closeUpFor(me.location, festival.closeUps) : festival.startCloseUp;
    const mapView = view?.festivalId === festivalId ? view.view : festival.closeUps[opening] ?? WHOLE_MAP;
    const showView = (next: MapView) => setView({ festivalId, view: next });
    const showSpot = (spot: { x: number; y: number }) => { setTab('map'); showView(festival.closeUps[closeUpFor(spot, festival.closeUps)] ?? WHOLE_MAP); };
    const gestures = useMapGestures({ view: mapView, onChange: showView, minZoom: 1, maxZoom: 6 });
    const labels = !me.mapNoIcons;
    const tents = useFriendTents(others, festivalId);
    const chosen = selected ? people[selected] : undefined;

    // --- Come back ---
    const call = me.comeBack && now - me.comeBack.at < COME_BACK_FOR ? me.comeBack : null;
    const callSpot = call?.location && festivalIdOf(call.location) === festivalId ? call.location : null;
    const answerCall = () => {
        localStorage.setItem('herd_child_call', String(call!.at));
        setSeenCall(call!.at);
        if (callSpot) showSpot(callSpot);
    };

    // --- Vote ---
    const vote = squad?.activeVote;
    const voteOpen = vote && !vote.completedAt && now - vote.createdAt < VOTE_FOR;
    const voteEnded = vote?.completedAt && now - vote.completedAt < 10 * 60 * 1000;
    const myVote = vote?.votes?.[me.uid];
    const count = (answer: string) => Object.values(vote?.votes ?? {}).filter((v) => v === answer).length;
    const castVote = (answer: 'yes' | 'no') => updateDoc(doc(db, 'squads', me.squadId!), { [`activeVote.votes.${me.uid}`]: answer }).catch(() => say('Your vote did not send. Try again.'));

    const checkIn = async (areaId: string) => {
        const area = areas.find((a) => a.id === areaId);
        setPicking(false);
        if (!area) return;
        try {
            await save(placeInArea(area));
            say(`Done. Everyone can see you are at ${area.name}.`);
            apiPost('/api/child-accounts', { action: 'checkedIn' }).catch(console.error);
        } catch { say('That did not send. Try again.'); }
    };
    const alertsOn = async () => {
        const result = await registerAndSubscribePush(me.uid).catch(() => ({ ok: false, reason: 'Alerts could not be turned on. Try again.' }));
        setPush(getPushEnvironment());
        say(result.ok ? `Alerts are on. ${parentName} can call you back.` : result.reason || 'Alerts could not be turned on.');
    };
    const prefs = normalizeNotificationPrefs(me.notificationPrefs);
    const needsAlerts = push.isSupported && push.permission === 'default' && prefs.enabled;

    if (!knows) {
        return (
            <main className="kids-page">
                <img src={me.photoURL} alt="" className="kids-flag" />
                <h1>Hi {me.displayName}!</h1>
                <section className="kids-card">
                    <h2>Before you start</h2>
                    <ul className="kids-facts">
                        <li><b>👀 Your squad can see where you are.</b> When this app is open, {parentName} and everyone in the squad can see you on the map.</li>
                        <li><b>📱 It only works when it is open.</b> If you close it, they see the last place you were.</li>
                        <li><b>📣 {parentName} can call you back.</b> You will get a big message showing where to go.</li>
                        <li><b>🙋 Lost or worried?</b> Do not wait for the app. Find a steward, police officer or first aid tent.</li>
                    </ul>
                    <p>If you do not want to share where you are, talk to {parentName}. They can turn this off for you.</p>
                    <div className="kids-note"><strong>For {parentName}</strong>Read this together. The phone will ask to use location next. Choose Allow.</div>
                    <button type="button" className="kids-button" onClick={() => { localStorage.setItem(knowsKey, 'yes'); setKnows(true); locate(); }}>I understand. Show me the map</button>
                </section>
            </main>
        );
    }

    const sign = !hasPlan
        ? { tone: 'off', text: `Paused. Nobody can see where you are now. Ask ${parentName}.` }
        : state === 'blocked' ? { tone: 'bad', text: 'Location is off on this phone. Tap "I am here" to show your squad where you are.' }
        : state === 'lost' ? { tone: 'bad', text: 'We cannot find you just now. Tap "I am here" to show your squad where you are.' }
        : state === 'away' ? { tone: 'off', text: 'You are not at the festival, so you are not on the map.' }
        : state === 'looking' ? { tone: 'off', text: 'Finding where you are…' }
        : { tone: 'on', text: `${parentName} and your squad can see where you are.` };

    const mapMenu: { label: string; on: boolean; toggle: () => void; show: boolean }[] = [
        { label: 'Labels', on: labels, toggle: () => change({ mapNoIcons: labels }), show: true },
        { label: 'Water Taps', on: taps, toggle: () => setTaps(!taps), show: Boolean(festival.waterOverlay) },
        { label: 'Med Tent', on: med, toggle: () => setMed(!med), show: Boolean(festival.medOverlay) },
    ];

    return (
        <div className="kids-app">
            <header className="kids-header">
                <img src="/logo-kids.png" alt="" />
                <strong>Herd Search <span>Kids</span></strong>
                <img src={me.photoURL} alt={me.displayName} className="kids-me" />
            </header>
            <div className={`kids-sign ${sign.tone}`} role="status"><i aria-hidden="true" />{sign.text}</div>

            {call && (
                <button type="button" className="kids-calling" onClick={answerCall}>
                    📣 {call.from} wants you back{call.area ? ` at ${call.area}` : ''}. <u>{callSpot ? 'Show me' : `Go and find ${call.from}`}</u>
                </button>
            )}
            {needsAlerts && (
                <button type="button" className="kids-calling alerts" onClick={alertsOn}>🔔 Turn on alerts, so {parentName} can call you back. <u>Turn on</u></button>
            )}

            {tab === 'map' && (
                <>
                    {(voteOpen || voteEnded) && (
                        <section className="kids-card vote">
                            <h2>🗳️ {voteOpen ? `${first(vote.creatorName, 'Someone')} asks: go to ${vote.targetAreaName}?` : count('yes') > count('no') ? `Yes! The squad is going to ${vote.targetAreaName}` : `The squad is not going to ${vote.targetAreaName}`}</h2>
                            {voteOpen && (
                                <div className="kids-row">
                                    <button type="button" className={`kids-button ${myVote === 'yes' ? 'picked' : ''}`} aria-pressed={myVote === 'yes'} onClick={() => castVote('yes')}>👍 Yes ({count('yes')})</button>
                                    <button type="button" className={`kids-button plain ${myVote === 'no' ? 'picked' : ''}`} aria-pressed={myVote === 'no'} onClick={() => castVote('no')}>👎 No ({count('no')})</button>
                                </div>
                            )}
                        </section>
                    )}

                    <div className="kids-chips">
                        {mapMenu.filter((m) => m.show).map((m) => <button key={m.label} type="button" aria-pressed={m.on} onClick={m.toggle}>{m.label}</button>)}
                    </div>
                    <div ref={gestures.frameRef} className="map-container" style={{ aspectRatio: '1400 / 1055', touchAction: mapView.size < 1 ? 'none' : 'pan-y' }}>
                        <MapViewControls closeUps={festival.closeUps} view={mapView} onChange={showView} people={onMap.map((u) => u.location!)} />
                        <div ref={gestures.layerRef} style={gestures.layerStyle}>
                            <img src={mapImage(festival, mapStyleFor(me.mapPreference, new Date(now).getHours()), false, labels)} alt={`Map of ${festival.name}`} className="map-image" />
                            {taps && festival.waterOverlay && <img src={overlayImage(festival.waterOverlay, false)} alt="Water taps" className="kids-overlay" />}
                            {med && festival.medOverlay && <img src={overlayImage(festival.medOverlay, false)} alt="Med tent" className="kids-overlay" />}
                            {tents.tents.map(({ uid, pin }) => <TentPinMarker key={uid} tentPin={pin} label={`${first(people[uid]?.displayName, 'Friend')}'s Tent`} onClick={() => tents.hide(uid)} />)}
                            {callSpot && <div className="kids-target" style={{ left: `${callSpot.x * 100}%`, top: `${callSpot.y * 100}%` }}><span>Come here</span></div>}
                            {spread(onMap, 0.13 * mapView.size).map(({ user, x, y }) => (
                                <button key={user.uid} type="button" className="user-marker kids-marker" onClick={() => user.uid !== me.uid && setSelected(user.uid)} style={{ left: `${x * 100}%`, top: `${y * 100}%`, zIndex: user.uid === me.uid ? 20 : 10, opacity: now - (user.lastUpdate || 0) > HOUR ? 0.6 : 1 }}>
                                    <Avatar photoURL={user.photoURL} name={user.displayName} className="marker-avatar" style={{ borderColor: user.isChild ? user.avatarColor : undefined }} />
                                    <span className="marker-label">{user.uid === me.uid ? 'Me' : first(user.displayName, 'Friend')}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    {hasPlan && <button type="button" className="kids-button" onClick={() => setPicking(true)}><FaMapMarkerAlt /> I am here</button>}

                    <h2 className="kids-heading">My squad</h2>
                    <ul className="kids-people">
                        {others.map((u) => (
                            <li key={u.uid}>
                                <button type="button" onClick={() => setSelected(u.uid)}>
                                    <Avatar photoURL={u.photoURL} name={u.displayName} />
                                    <span><b>{u.displayName}</b><small>{isGhost(u) || !u.lastUpdate ? 'Not sharing where they are' : `${u.currentArea === 'Out of bounds' ? 'Not at the festival' : u.currentArea || 'Unknown'} · ${formatRelativeTime(u.lastUpdate)}`}</small></span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {tab === 'schedule' && <ChildSchedule acts={Object.values(scheduleForFestival<Act>(parent?.schedule, festivalId))} parentName={parentName} festivalName={festival.name} />}

            {tab === 'profile' && (
                <>
                    <section className="kids-card center">
                        <img src={me.photoURL} alt="" className="kids-flag" />
                        <h2>{me.displayName}</h2>
                        <p>{parentName} added you to this squad. Only {parentName} can change your name or flag, or remove you.</p>
                    </section>
                    <section className="kids-card">
                        <h2>Who can see where I am?</h2>
                        <p>{hasPlan ? `Everyone listed under My squad, while this app is open. When it is closed, they see the last place you were.` : `Nobody can see new places now, because ${parentName}'s plan has ended.`}</p>
                        <p>Do you want it to stop? Tell {parentName}. They can remove you, and that deletes everything saved about you. <a href="/privacypolicy#children">Read more</a></p>
                    </section>
                    <FestivalPicker preference={preference} scheduledFestivalId={scheduledId} onChoose={(p) => change({ festivalPreference: p })} />
                    <section className="kids-card">
                        <h2>Map picture</h2>
                        <div className="kids-chips">
                            {([['dynamic', 'Day and night'], ['cartoon_light', 'Day'], ['cartoon_dark', 'Night'], ['satellite', 'From above']] as const).map(([id, label]) => (
                                <button key={id} type="button" aria-pressed={(me.mapPreference || 'dynamic') === id} onClick={() => change({ mapPreference: id })}>{label}</button>
                            ))}
                        </div>
                    </section>
                    <details className="kids-more">
                        <summary>More settings</summary>
                        <p><b>Alerts are {prefs.enabled && push.permission === 'granted' ? 'on' : 'off'}.</b> We suggest leaving them on. Without them, {parentName} cannot call you back when the app is closed.</p>
                        {prefs.enabled && push.permission === 'granted'
                            ? <button type="button" className="kids-link" onClick={() => change({ 'notificationPrefs.enabled': false })}>Turn alerts off</button>
                            : <button type="button" className="kids-button plain" onClick={alertsOn}>Turn alerts on</button>}
                    </details>
                </>
            )}

            <nav className="bottom-nav" aria-label="Pages">
                {([['map', 'Map', <FaMap key="m" />], ['schedule', 'Schedule', <FaCalendarAlt key="s" />], ['profile', 'Me', <FaCog key="p" />]] as const).map(([id, label, icon]) => (
                    <button key={id} type="button" className={`nav-item ${tab === id ? 'active' : ''}`} aria-current={tab === id ? 'page' : undefined} onClick={() => { setTab(id); window.scrollTo(0, 0); }}>{icon}{label}</button>
                ))}
            </nav>

            {picking && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Where are you?" onClick={() => setPicking(false)}>
                    <div className="modal-content kids-sheet" onClick={(e) => e.stopPropagation()}>
                        <h2>Where are you?</h2>
                        <div className="kids-areas">{[...areas].sort((a, b) => a.name.localeCompare(b.name)).map((a) => <button key={a.id} type="button" onClick={() => checkIn(a.id)}>{a.name}</button>)}</div>
                        <button type="button" className="kids-link" onClick={() => setPicking(false)}>Cancel</button>
                    </div>
                </div>
            )}
            {chosen && (
                <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={chosen.displayName} onClick={() => setSelected(null)}>
                    <div className="modal-content kids-sheet center" onClick={(e) => e.stopPropagation()}>
                        <Avatar photoURL={chosen.photoURL} name={chosen.displayName} className="kids-flag" />
                        <h2>{chosen.displayName}</h2>
                        <p>{isGhost(chosen) || !chosen.lastUpdate ? 'Not sharing where they are' : `${chosen.currentArea} · ${formatRelativeTime(chosen.lastUpdate)}`}</p>
                        {chosen.location && isHere(chosen) && isRecent(chosen) && !isGhost(chosen) && <button type="button" className="kids-button" onClick={() => { showSpot(chosen.location!); setSelected(null); }}>Show on the map</button>}
                        {chosen.tentShared && <ViewTentButton key={chosen.uid} uid={chosen.uid} festivalId={festivalId} onView={(tentFestival, pin) => {
                            if (tentFestival !== festivalId) change({ festivalPreference: tentFestival });
                            const views = FESTIVALS[tentFestival].closeUps;
                            tents.show(chosen.uid);
                            setTab('map');
                            setView({ festivalId: tentFestival, view: views[closeUpFor(pin, views)] ?? WHOLE_MAP });
                            setSelected(null);
                        }} />}
                        <button type="button" className="kids-link" onClick={() => setSelected(null)}>Close</button>
                    </div>
                </div>
            )}
            {call && seenCall !== call.at && (
                <div className="kids-call" role="alertdialog" aria-modal="true" aria-label="Come back now">
                    <div aria-hidden="true">📣</div>
                    <h1>{call.from} wants you to come back now</h1>
                    <p>{call.area ? <>{call.from} is at <b>{call.area}</b></> : <>Go and find {call.from}</>}</p>
                    <button type="button" className="kids-button" onClick={answerCall}>{callSpot ? 'Show me where' : 'OK'}</button>
                    <p className="small">Cannot find them? Ask a steward for help.</p>
                </div>
            )}
            {message && <div className="kids-toast" role="status">{message}</div>}
        </div>
    );
}

function ChildSchedule({ acts, parentName, festivalName }: { acts: Act[]; parentName: string; festivalName: string }) {
    const days = FESTIVAL_DAYS.map((day) => ({ day, acts: acts.filter((a) => a.day === day).sort((a, b) => order(a.time) - order(b.time)) })).filter((d) => d.acts.length > 0);
    return (
        <>
            <h2 className="kids-heading">{festivalName}</h2>
            <p className="kids-small">This is {parentName}'s schedule. When {parentName} changes it, it changes here too.</p>
            {days.length === 0 && <section className="kids-card center"><p>Nothing here yet. Ask {parentName} to add something to see.</p></section>}
            {days.map(({ day, acts: list }) => (
                <section className="kids-card" key={day}>
                    <h2>{day}</h2>
                    <ul className="kids-acts">{list.map((a) => <li key={a.time + a.stage}><time>{clockTime(a.time)}</time><span><b>{a.performer}</b><small>{a.stage}</small></span></li>)}</ul>
                </section>
            ))}
        </>
    );
}
