import React, { useEffect, useState } from 'react';
import { FaTimes, FaMapMarkerAlt, FaUserFriends, FaCrown, FaClock } from 'react-icons/fa';
import type { UserData } from '../../contexts/AuthContext';
import Avatar from '../Avatar';

interface DailyStats {
    date: string;
    topAreas: { name: string; timeMs: number }[];
    topFriends: { uid: string; timeMs: number }[];
    totalTimeActiveMs: number;
    dailyData?: {
        dayName: string;
        date: string;
        areasVisited: Record<string, number>;
        friendsProximity: Record<string, number>;
        totalTimeActiveMs: number;
    }[];
}

interface WrappedModalProps {
    stats: DailyStats;
    friendsData: UserData[];
    onClose: () => void;
    isFestival?: boolean;
    /** Missing when the weekend is not a known festival's. */
    festivalName?: string;
}

const IGNORED_AREA_NAMES = new Set([
    '',
    'the wilds',
    'out of bounds',
    'outside festival grounds',
    'unknown',
    'outside',
]);

const IGNORED_FRIEND_KEYS = new Set([
    '',
    'alone',
    'solo',
    'none',
    'unknown',
]);

const AREA_LOGO_MAP: Record<string, string> = {
    'main stage': '/area-logos/Main Stage.png',
    'toil trees': '/area-logos/Toil Trees.png',
    'the toil trees': '/area-logos/Toil Trees.png',
    'the ring': '/area-logos/The Ring.png',
    'factory': '/area-logos/The Factory.png',
    'the factory': '/area-logos/The Factory.png',
    'fortress': '/area-logos/Fortress.png',
    'the fortress': '/area-logos/Fortress.png',
    'bubba gumma': '/area-logos/BubbaGumma.png',
    'bushrocker hi-fi': '/area-logos/Bushrocker Hi-Fi.png',
    'garage': '/area-logos/Garage.png',
    'glamping': '/area-logos/Glamping.png',
    'caravans': '/area-logos/Caravans.png',
    'launderette': '/area-logos/Launderette.png',
    'smoking tentacles': '/area-logos/Smoking Tentacles.png',
    'sunrise': '/area-logos/Sunrise.png',
    'the snug': '/area-logos/The Snug.png',
    'town': '/area-logos/Town.png',
    'waterfall': '/area-logos/Waterfall.png',
    'working mens club': '/area-logos/Working Mens Club.png',
    'camping': '/area-logos/Camping2.png',
    'ferris wheel': '/area-logos/Ferris Wheel.png',
};

function isRealFestivalArea(name: string): boolean {
    return !IGNORED_AREA_NAMES.has(name.trim().toLowerCase());
}

function getAreaLogo(name?: string): string | null {
    if (!name) return null;
    const key = name.trim().toLowerCase();
    return AREA_LOGO_MAP[key] || null;
}

const formatDuration = (ms: number) => {
    const mins = Math.max(1, Math.round(ms / 60000));
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours > 0) return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
    return `${mins}m`;
};

const WrappedModal: React.FC<WrappedModalProps> = ({ stats, friendsData, onClose, isFestival = false, festivalName = 'Festival' }) => {
    const [slideIndex, setSlideIndex] = useState(0);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    // Filter out non-festival/out-of-bounds areas and "alone" entries defensively
    const filteredAreas = (stats.topAreas || []).filter((a) => a.timeMs > 0 && isRealFestivalArea(a.name));
    const filteredFriends = (stats.topFriends || []).filter(
        (f) => f.timeMs > 0 && !IGNORED_FRIEND_KEYS.has(f.uid.trim().toLowerCase())
    );

    // Filter dailyData to only days that have real active data
    const activeDays = isFestival && stats.dailyData
        ? stats.dailyData.filter((day) => day.totalTimeActiveMs > 0)
        : [];

    const totalSlides = isFestival ? 4 + activeDays.length : 4;

    const handleStageTap = (e: React.MouseEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        if (relX < 0.28 && slideIndex > 0) {
            setSlideIndex((prev) => prev - 1);
            return;
        }
        if (slideIndex < totalSlides - 1) {
            setSlideIndex((prev) => prev + 1);
        } else {
            onClose();
        }
    };

    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(stats.date)
        ? new Date(`${stats.date}T12:00:00`)
        : new Date(stats.date);
    const isValidDate = !Number.isNaN(parsedDate.getTime());
    const dayName = isValidDate
        ? parsedDate.toLocaleDateString(undefined, { weekday: 'long' })
        : stats.date;
    const isToday = isValidDate && parsedDate.toDateString() === new Date().toDateString();

    // Pick the real friend you spent the MOST time with (completely ignoring time spent alone!)
    const topFriendEntry =
        filteredFriends.find((entry) => friendsData.some((f) => f.uid === entry.uid)) ||
        filteredFriends[0] ||
        null;
    const topFriend = topFriendEntry ? friendsData.find((f) => f.uid === topFriendEntry.uid) : null;
    const topFriendName = topFriend?.displayName || 'Solo Explorer 🎒';
    const topFriendTime = topFriendEntry?.timeMs || 0;

    const topSpot = filteredAreas[0] || null;
    const topSpotLogo = getAreaLogo(topSpot?.name);
    const top5Spots = filteredAreas.slice(0, 5);
    const maxSpotTime = top5Spots[0]?.timeMs || 1;

    const getBackground = () => {
        if (!isFestival) {
            return [
                'linear-gradient(155deg, #2b1055 0%, #75195e 52%, #1b1b3a 100%)',
                'linear-gradient(155deg, #0b3c5d 0%, #1d2731 55%, #0a6c74 100%)',
                'linear-gradient(155deg, #5c164e 0%, #9b2226 55%, #241623 100%)',
                'linear-gradient(155deg, #0f0c29 0%, #302b63 55%, #16213e 100%)',
            ][slideIndex % 4];
        }

        if (slideIndex === 0) return 'linear-gradient(155deg, #a80054 0%, #5b1fa3 55%, #160c2e 100%)';
        if (slideIndex === 1) return 'linear-gradient(155deg, #0c5f5a 0%, #4c1d95 55%, #1e1038 100%)';

        const dailyDataLength = activeDays.length;
        if (slideIndex >= 2 && slideIndex < 2 + dailyDataLength) {
            const dayGradients = [
                'linear-gradient(155deg, #0b4f8c 0%, #1e3a8a 60%, #0f172a 100%)',
                'linear-gradient(155deg, #5b1fa3 0%, #9d174d 60%, #1f102e 100%)',
                'linear-gradient(155deg, #92400e 0%, #b45309 55%, #291808 100%)',
                'linear-gradient(155deg, #9f1239 0%, #312e81 60%, #111124 100%)',
            ];
            return dayGradients[(slideIndex - 2) % dayGradients.length];
        }

        if (slideIndex === 2 + dailyDataLength) return 'linear-gradient(155deg, #9d174d 0%, #9a3412 55%, #1e0f17 100%)';
        return 'linear-gradient(155deg, #0f0c29 0%, #302b63 55%, #121224 100%)';
    };

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Festival Wrapped"
            style={{ background: 'rgba(0,0,0,0.92)' }}
            onClick={onClose}
        >
            <div
                className="wrapped-container"
                onClick={(e) => {
                    e.stopPropagation();
                    handleStageTap(e);
                }}
                style={{
                    maxWidth: '440px',
                    width: '92%',
                    minHeight: '560px',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    boxSizing: 'border-box',
                    margin: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '64px 22px 28px',
                    background: getBackground(),
                    position: 'relative',
                    color: 'white',
                    textAlign: 'center',
                    borderRadius: '24px',
                    border: '1px solid rgba(255,255,255,0.16)',
                    boxShadow: '0 20px 60px rgba(0,0,0,0.75)',
                    transition: 'background 0.5s ease',
                    cursor: 'pointer',
                }}
            >
                {/* Decorative soft glow orb */}
                <div
                    aria-hidden="true"
                    style={{
                        position: 'absolute',
                        top: '-60px',
                        right: '-60px',
                        width: '200px',
                        height: '200px',
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, rgba(255,255,255,0.14) 0%, transparent 70%)',
                        pointerEvents: 'none',
                    }}
                />

                {/* Progress Bar */}
                <div style={{ position: 'absolute', top: 14, left: 14, right: 14, display: 'flex', gap: '5px', zIndex: 10 }}>
                    {Array.from({ length: totalSlides }).map((_, i) => (
                        <div
                            key={i}
                            style={{
                                flex: 1,
                                height: '4px',
                                background: 'rgba(255,255,255,0.28)',
                                borderRadius: '999px',
                                overflow: 'hidden',
                            }}
                        >
                            <div
                                style={{
                                    width: i <= slideIndex ? '100%' : '0%',
                                    height: '100%',
                                    background: '#ffffff',
                                    transition: 'width 0.3s ease',
                                }}
                            />
                        </div>
                    ))}
                </div>

                {/* Top Controls */}
                {slideIndex > 0 && (
                    <button
                        type="button"
                        aria-label="Previous slide"
                        onClick={(e) => {
                            e.stopPropagation();
                            setSlideIndex((prev) => Math.max(0, prev - 1));
                        }}
                        style={{
                            position: 'absolute',
                            top: 26,
                            left: 14,
                            background: 'rgba(0,0,0,0.38)',
                            border: '1px solid rgba(255,255,255,0.15)',
                            color: 'white',
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            cursor: 'pointer',
                            zIndex: 20,
                            fontSize: '1rem',
                            fontWeight: 700,
                        }}
                    >
                        ←
                    </button>
                )}

                <button
                    type="button"
                    aria-label="Close Wrapped"
                    onClick={(e) => {
                        e.stopPropagation();
                        onClose();
                    }}
                    style={{
                        position: 'absolute',
                        top: 26,
                        right: 14,
                        background: 'rgba(0,0,0,0.38)',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: 'white',
                        width: '40px',
                        height: '40px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        zIndex: 20,
                    }}
                >
                    <FaTimes size={16} />
                </button>

                {/* FESTIVAL WRAPPED SLIDES */}
                {isFestival ? (
                    <>
                        {slideIndex === 0 && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <img
                                    src="/logo-main.png"
                                    alt="Herd Search"
                                    style={{ width: '76px', height: '76px', borderRadius: '18px', marginBottom: '20px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}
                                />
                                <div style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', color: '#03dac6', marginBottom: '10px' }}>
                                    Herd Search Presents
                                </div>
                                <h1 style={{ fontSize: '2.7rem', fontWeight: 900, margin: '0 0 14px', lineHeight: 1.05 }}>
                                    FESTIVAL<br />WRAPPED
                                </h1>
                                <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.88)', margin: '0 0 28px' }}>
                                    Your weekend stages, stats &amp; squad highlights.
                                </p>
                                <span
                                    style={{
                                        display: 'inline-block',
                                        padding: '8px 18px',
                                        borderRadius: '999px',
                                        background: 'rgba(255,255,255,0.14)',
                                        fontSize: '0.85rem',
                                        fontWeight: 600,
                                    }}
                                >
                                    Tap to continue →
                                </span>
                            </div>
                        )}

                        {slideIndex === 1 && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <div style={{ fontSize: '0.78rem', letterSpacing: '2px', textTransform: 'uppercase', color: '#03dac6', fontWeight: 700, marginBottom: '6px' }}>
                                    Festival Stages
                                </div>
                                <h2 style={{ fontSize: '1.7rem', fontWeight: 800, margin: '0 0 20px' }}>Your Top 5 Spots</h2>
                                {top5Spots.length > 0 ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                                        {top5Spots.map((area, index) => {
                                            const logo = getAreaLogo(area.name);
                                            const pct = Math.max(14, Math.round((area.timeMs / maxSpotTime) * 100));
                                            return (
                                                <div
                                                    key={area.name}
                                                    style={{
                                                        background: index === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.24)',
                                                        border: index === 0 ? '1px solid rgba(253,187,45,0.55)' : '1px solid rgba(255,255,255,0.1)',
                                                        padding: '12px 14px',
                                                        borderRadius: '14px',
                                                        boxSizing: 'border-box',
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                                            <span style={{ fontSize: '1.15rem', width: '24px', flexShrink: 0 }}>
                                                                {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`}
                                                            </span>
                                                            {logo && (
                                                                <img
                                                                    src={logo}
                                                                    alt={area.name}
                                                                    style={{ width: '30px', height: '30px', objectFit: 'contain', borderRadius: '6px', flexShrink: 0 }}
                                                                />
                                                            )}
                                                            <span style={{ fontWeight: 700, fontSize: index === 0 ? '1.05rem' : '0.94rem', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                {area.name}
                                                            </span>
                                                        </div>
                                                        <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#03dac6', flexShrink: 0 }}>
                                                            {formatDuration(area.timeMs)}
                                                        </span>
                                                    </div>
                                                    <div style={{ height: '5px', borderRadius: '999px', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                                                        <div
                                                            style={{
                                                                width: `${pct}%`,
                                                                height: '100%',
                                                                borderRadius: '999px',
                                                                background: index === 0 ? 'linear-gradient(90deg, #fdbb2d, #03dac6)' : 'rgba(255,255,255,0.65)',
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div style={{ padding: '24px 0' }}>
                                        <div style={{ fontSize: '3.5rem', marginBottom: '12px' }}>🗺️</div>
                                        <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.88)' }}>
                                            Check in at stages during the festival to unlock your Top 5 spots!
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Daily Highlight Slides */}
                        {activeDays.map((day, dayIndex) => {
                            if (slideIndex !== 2 + dayIndex) return null;

                            const dayTopAreas = Object.entries(day.areasVisited || {})
                                .map(([name, timeMs]) => ({ name: name.replace(/_/g, '.'), timeMs }))
                                .filter((a) => a.timeMs > 0 && isRealFestivalArea(a.name))
                                .sort((a, b) => b.timeMs - a.timeMs)
                                .slice(0, 3);

                            const dayFriends = Object.entries(day.friendsProximity || {})
                                .map(([uid, timeMs]) => ({ uid, timeMs }))
                                .filter((f) => f.timeMs > 0 && !IGNORED_FRIEND_KEYS.has(f.uid.trim().toLowerCase()))
                                .sort((a, b) => b.timeMs - a.timeMs);

                            const dayTopFriend =
                                dayFriends.find((entry) => friendsData.some((f) => f.uid === entry.uid)) ||
                                dayFriends[0] ||
                                null;
                            const dayTopFriendData = dayTopFriend
                                ? friendsData.find((f) => f.uid === dayTopFriend.uid)
                                : null;

                            return (
                                <div key={day.dayName} className="slide-content" style={{ width: '100%' }}>
                                    <div style={{ fontSize: '0.78rem', letterSpacing: '2px', textTransform: 'uppercase', color: '#03dac6', fontWeight: 700 }}>
                                        Daily Highlight
                                    </div>
                                    <h2 style={{ fontSize: '2.1rem', fontWeight: 900, margin: '4px 0 6px' }}>{day.dayName}</h2>
                                    <div style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.8)', marginBottom: '22px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <FaClock size={12} /> {formatDuration(day.totalTimeActiveMs)} active
                                    </div>

                                    {dayTopAreas.length > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                                            {dayTopAreas.map((area, i) => {
                                                const logo = getAreaLogo(area.name);
                                                return (
                                                    <div
                                                        key={area.name}
                                                        style={{
                                                            background: 'rgba(0,0,0,0.25)',
                                                            border: '1px solid rgba(255,255,255,0.12)',
                                                            padding: '12px 14px',
                                                            borderRadius: '12px',
                                                            display: 'flex',
                                                            justifyContent: 'space-between',
                                                            alignItems: 'center',
                                                        }}
                                                    >
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                            {logo ? (
                                                                <img src={logo} alt={area.name} style={{ width: '28px', height: '28px', objectFit: 'contain' }} />
                                                            ) : (
                                                                <span>{i === 0 ? '🎯' : '📍'}</span>
                                                            )}
                                                            <span style={{ fontWeight: 700 }}>{area.name}</span>
                                                        </div>
                                                        <span style={{ color: '#03dac6', fontWeight: 700, fontSize: '0.85rem' }}>{formatDuration(area.timeMs)}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {dayTopFriendData && dayTopFriend && (
                                        <div
                                            style={{
                                                padding: '14px',
                                                background: 'rgba(255,255,255,0.12)',
                                                borderRadius: '14px',
                                                border: '1px solid rgba(255,255,255,0.16)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                gap: '12px',
                                            }}
                                        >
                                            <Avatar
                                                photoURL={dayTopFriendData.photoURL} name={dayTopFriendData.displayName}
                                                alt={dayTopFriendData.displayName || 'Friend'}
                                                style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #fdbb2d' }}
                                            />
                                            <div style={{ textAlign: 'left' }}>
                                                <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.75)' }}>
                                                    Most Time With
                                                </div>
                                                <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                                                    {dayTopFriendData.displayName} • {formatDuration(dayTopFriend.timeMs)}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* Festival Bestie Slide */}
                        {slideIndex === 2 + activeDays.length && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <div style={{ fontSize: '0.78rem', letterSpacing: '2px', textTransform: 'uppercase', color: '#fdbb2d', fontWeight: 700, marginBottom: '6px' }}>
                                    When With Your Herd
                                </div>
                                <h2 style={{ fontSize: '1.7rem', fontWeight: 800, margin: '0 0 28px' }}>Festival Bestie</h2>

                                {topFriend ? (
                                    <>
                                        <div style={{ position: 'relative', margin: '0 auto 22px', width: '144px', height: '144px' }}>
                                            <Avatar
                                                photoURL={topFriend.photoURL} name={topFriend.displayName}
                                                alt={topFriendName}
                                                style={{
                                                    width: '144px',
                                                    height: '144px',
                                                    borderRadius: '50%',
                                                    objectFit: 'cover',
                                                    border: '4px solid #fdbb2d',
                                                    boxShadow: '0 0 30px rgba(253,187,45,0.45)',
                                                }}
                                            />
                                            <div style={{ position: 'absolute', bottom: 0, right: 0, fontSize: '34px' }}>👯‍♀️</div>
                                        </div>

                                        <h1 style={{ fontSize: '2.1rem', fontWeight: 900, margin: '0 0 10px' }}>{topFriendName}</h1>
                                        <p style={{ fontSize: '1.05rem', margin: 0, color: 'rgba(255,255,255,0.9)' }}>
                                            Together for <strong style={{ color: '#03dac6' }}>{formatDuration(topFriendTime)}</strong>
                                        </p>
                                    </>
                                ) : (
                                    <div style={{ padding: '20px 0' }}>
                                        <FaUserFriends size={76} style={{ marginBottom: '18px', opacity: 0.85 }} />
                                        <p style={{ fontSize: '1.05rem' }}>You were a solo explorer this weekend!</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Final Festival Recap */}
                        {slideIndex === 3 + activeDays.length && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <div style={{ fontSize: '0.78rem', letterSpacing: '2px', textTransform: 'uppercase', color: '#03dac6', fontWeight: 700, marginBottom: '4px' }}>
                                    {festivalName} Weekend
                                </div>
                                <h2 style={{ fontSize: '1.9rem', fontWeight: 900, margin: '0 0 20px' }}>The Recap</h2>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
                                    <div className="stat-card" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', padding: '16px', borderRadius: '16px', width: '100%', boxSizing: 'border-box' }}>
                                        <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.75)' }}>
                                            Total Active Time
                                        </div>
                                        <div style={{ fontSize: '1.8rem', fontWeight: 900, marginTop: '4px' }}>
                                            {formatDuration(stats.totalTimeActiveMs)}
                                        </div>
                                    </div>

                                    <div className="stat-card" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', padding: '16px', borderRadius: '16px', width: '100%', boxSizing: 'border-box' }}>
                                        <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.75)' }}>
                                            Top Festival Spot
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '6px' }}>
                                            {topSpotLogo && <img src={topSpotLogo} alt={topSpot?.name || ''} style={{ width: '34px', height: '34px', objectFit: 'contain' }} />}
                                            <span style={{ fontSize: '1.4rem', fontWeight: 800 }}>
                                                {topSpot?.name || 'Exploring the Festival'}
                                            </span>
                                        </div>
                                        {topSpot && (
                                            <div style={{ fontSize: '0.88rem', color: '#03dac6', fontWeight: 700, marginTop: '4px' }}>
                                                {formatDuration(topSpot.timeMs)}
                                            </div>
                                        )}
                                    </div>

                                    <div className="stat-card" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', padding: '16px', borderRadius: '16px', width: '100%', boxSizing: 'border-box' }}>
                                        <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.75)' }}>
                                            Festival Bestie
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '6px' }}>
                                            {topFriend && (
                                                <Avatar
                                                    photoURL={topFriend.photoURL} name={topFriend.displayName}
                                                    alt={topFriendName}
                                                    style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #fdbb2d' }}
                                                />
                                            )}
                                            <span style={{ fontSize: '1.35rem', fontWeight: 800 }}>{topFriendName}</span>
                                        </div>
                                    </div>
                                </div>

                                <p style={{ marginTop: '18px', marginBottom: 0, fontSize: '0.95rem', color: 'rgba(255,255,255,0.85)' }}>
                                    What a legendary weekend! 🎉
                                </p>
                            </div>
                        )}
                    </>
                ) : (
                    /* DAILY WRAPPED SLIDES */
                    <>
                        {slideIndex === 0 && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <img
                                    src="/logo-main.png"
                                    alt="Herd Search"
                                    style={{ width: '70px', height: '70px', borderRadius: '16px', marginBottom: '18px' }}
                                />
                                <h1 style={{ fontSize: '2.6rem', fontWeight: 900, margin: '0 0 12px', lineHeight: 1.05 }}>
                                    {dayName}<br />WRAPPED
                                </h1>
                                <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.88)', marginBottom: '26px' }}>
                                    Here&apos;s where the music took you!
                                </p>
                                <span style={{ display: 'inline-block', padding: '8px 18px', borderRadius: '999px', background: 'rgba(255,255,255,0.14)', fontSize: '0.85rem', fontWeight: 600 }}>
                                    Tap to view stats →
                                </span>
                            </div>
                        )}

                        {slideIndex === 1 && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <div style={{ fontSize: '0.78rem', letterSpacing: '2px', textTransform: 'uppercase', color: '#03dac6', fontWeight: 700, marginBottom: '6px' }}>
                                    Most Visited Stage
                                </div>
                                <h2 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 24px' }}>Your Vibe Place</h2>
                                <div
                                    style={{
                                        width: '148px',
                                        height: '148px',
                                        background: 'rgba(255,255,255,0.1)',
                                        border: '2px solid rgba(253,187,45,0.45)',
                                        borderRadius: '50%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        margin: '0 auto 22px',
                                        padding: '18px',
                                        boxSizing: 'border-box',
                                    }}
                                >
                                    {topSpotLogo ? (
                                        <img src={topSpotLogo} alt={topSpot?.name || ''} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                    ) : (
                                        <FaMapMarkerAlt size={64} color="#fdbb2d" />
                                    )}
                                </div>

                                {topSpot ? (
                                    <>
                                        <h1 style={{ fontSize: '2.1rem', fontWeight: 900, margin: '0 0 8px' }}>{topSpot.name}</h1>
                                        <p style={{ fontSize: '1rem', margin: 0 }}>
                                            You spent <strong style={{ color: '#03dac6' }}>{formatDuration(topSpot.timeMs)}</strong> here.
                                        </p>
                                    </>
                                ) : (
                                    <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.85)' }}>
                                        No stage check-ins recorded yet on {dayName}.
                                    </p>
                                )}

                                {filteredAreas.length > 1 && (
                                    <div style={{ marginTop: '22px', display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
                                        {filteredAreas.slice(1, 3).map((area, idx) => (
                                            <div
                                                key={area.name}
                                                style={{
                                                    background: 'rgba(0,0,0,0.24)',
                                                    borderRadius: '10px',
                                                    padding: '10px 14px',
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    fontSize: '0.9rem',
                                                }}
                                            >
                                                <span>#{idx + 2} {area.name}</span>
                                                <strong style={{ color: '#03dac6' }}>{formatDuration(area.timeMs)}</strong>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {slideIndex === 2 && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <div style={{ fontSize: '0.78rem', letterSpacing: '2px', textTransform: 'uppercase', color: '#fdbb2d', fontWeight: 700, marginBottom: '6px' }}>
                                    When With Your Herd
                                </div>
                                <h2 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 26px' }}>Squad Bestie</h2>

                                {topFriend ? (
                                    <>
                                        <div style={{ position: 'relative', margin: '0 auto 22px', width: '144px', height: '144px' }}>
                                            <Avatar
                                                photoURL={topFriend.photoURL} name={topFriend.displayName}
                                                alt={topFriendName}
                                                style={{
                                                    width: '144px',
                                                    height: '144px',
                                                    borderRadius: '50%',
                                                    objectFit: 'cover',
                                                    border: '4px solid #fdbb2d',
                                                    boxShadow: '0 0 26px rgba(253,187,45,0.4)',
                                                }}
                                            />
                                            <div style={{ position: 'absolute', bottom: 0, right: 0, fontSize: '34px' }}>👯‍♀️</div>
                                        </div>

                                        <h1 style={{ fontSize: '2.1rem', fontWeight: 900, margin: '0 0 10px' }}>{topFriendName}</h1>
                                        <p style={{ fontSize: '1.05rem', margin: 0 }}>
                                            Stuck together for <strong style={{ color: '#03dac6' }}>{formatDuration(topFriendTime)}</strong>
                                        </p>
                                    </>
                                ) : (
                                    <div style={{ padding: '20px 0' }}>
                                        <FaUserFriends size={76} style={{ marginBottom: '18px', opacity: 0.85 }} />
                                        <p style={{ fontSize: '1.05rem' }}>
                                            {isToday ? 'You were flying solo today!' : `You were flying solo on ${dayName}!`}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {slideIndex === 3 && (
                            <div className="slide-content" style={{ width: '100%' }}>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#fdbb2d', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.5px', marginBottom: '6px' }}>
                                    <FaCrown size={13} /> Daily Recap
                                </div>
                                <h2 style={{ fontSize: '1.9rem', fontWeight: 900, margin: '0 0 20px' }}>{dayName} Summary</h2>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
                                    <div className="stat-card" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', padding: '16px', borderRadius: '16px', width: '100%', boxSizing: 'border-box' }}>
                                        <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.75)' }}>
                                            Active Festival Time
                                        </div>
                                        <div style={{ fontSize: '1.75rem', fontWeight: 900, marginTop: '4px' }}>
                                            {formatDuration(stats.totalTimeActiveMs)}
                                        </div>
                                    </div>

                                    <div className="stat-card" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', padding: '16px', borderRadius: '16px', width: '100%', boxSizing: 'border-box' }}>
                                        <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.75)' }}>
                                            Favourite Spot
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '6px' }}>
                                            {topSpotLogo && <img src={topSpotLogo} alt={topSpot?.name || ''} style={{ width: '32px', height: '32px', objectFit: 'contain' }} />}
                                            <span style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                                                {topSpot?.name || 'Exploring the Festival'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="stat-card" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', padding: '16px', borderRadius: '16px', width: '100%', boxSizing: 'border-box' }}>
                                        <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'rgba(255,255,255,0.75)' }}>
                                            Bestie
                                        </div>
                                        <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '4px' }}>
                                            {topFriendName}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* Bottom slide counter hint */}
                <div style={{ marginTop: '22px', fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)' }}>
                    {slideIndex + 1} / {totalSlides} • Tap left/right to navigate
                </div>
            </div>
        </div>
    );
};

export default WrappedModal;
