import { getDb, getFirebaseAdmin } from '../_lib/firebaseAdmin.js';
import { dispatchPushToUsers } from '../send-notification.js';

// Default Beat-Herder 2026 festival calendar (Europe/London local dates); overridable via /config/festival
const DEFAULT_FESTIVAL_DAYS = {
    Thursday: '2026-07-16',
    Friday: '2026-07-17',
    Saturday: '2026-07-18',
    Sunday: '2026-07-19',
};

function getLondonNowParts(now = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
    const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]));
    return {
        dateStr: `${parts.year}-${parts.month}-${parts.day}`,
        hour: Number(parts.hour) % 24,
        minute: Number(parts.minute),
    };
}

function getFestivalActMinutesFromDayStart(timeStr) {
    const [hStr, mStr] = String(timeStr || '').split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    // Festival day runs 09:00 -> 04:00 (next morning). Hours < 9 are after-midnight continuation.
    const adjustedHour = h < 9 ? h + 24 : h;
    return adjustedHour * 60 + m;
}

function resolveActiveFestivalDay(festivalDays, londonNow) {
    const { dateStr, hour } = londonNow;
    const entries = Object.entries(festivalDays);
    if (hour < 9) {
        // After midnight belongs to the previous calendar date's festival day
        const prev = new Date(`${dateStr}T12:00:00Z`);
        prev.setUTCDate(prev.getUTCDate() - 1);
        const prevDateStr = prev.toISOString().slice(0, 10);
        const match = entries.find(([, d]) => d === prevDateStr);
        return match ? match[0] : null;
    }
    const match = entries.find(([, d]) => d === dateStr);
    return match ? match[0] : null;
}

export default async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
        return res.status(500).json({ error: 'CRON_SECRET is not configured' });
    }

    const authHeader = req.headers.authorization || '';
    if (authHeader !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const db = getDb();
    const messaging = getFirebaseAdmin().messaging();

    try {
        const configSnap = await db.collection('config').doc('festival').get();
        const festivalDays = configSnap.exists && configSnap.data()?.days
            ? configSnap.data().days
            : DEFAULT_FESTIVAL_DAYS;

        const londonNow = getLondonNowParts(new Date());
        const activeDay = resolveActiveFestivalDay(festivalDays, londonNow);

        if (!activeDay) {
            return res.status(200).json({
                ok: true,
                activeDay: null,
                sent: 0,
                message: 'No festival day active right now.',
            });
        }

        const currentAdjustedMinutes = (londonNow.hour < 9 ? londonNow.hour + 24 : londonNow.hour) * 60 + londonNow.minute;
        const WINDOW_MIN = 5;  // At least 5 mins before set
        const WINDOW_MAX = 20; // Up to 20 mins before set (covers 5–15 min cron intervals)

        const usersSnap = await db.collection('users').get();
        let totalSent = 0;

        for (const docSnap of usersSnap.docs) {
            const userData = docSnap.data();
            const schedule = userData?.schedule;
            if (!schedule || typeof schedule !== 'object') continue;
            if (userData?.notificationPrefs?.enabled === false) continue;
            if (userData?.notificationPrefs?.scheduleReminders === false) continue;

            const alreadyReminded = new Set(Array.isArray(userData?.remindedScheduleKeys) ? userData.remindedScheduleKeys : []);
            const newlyReminded = [];

            for (const [slotKey, item] of Object.entries(schedule)) {
                if (!item || typeof item !== 'object') continue;
                const [dayPart, timePart] = slotKey.split('-');
                if (dayPart !== activeDay) continue;

                const uniqueReminderId = `${festivalDays[activeDay]}:${slotKey}`;
                if (alreadyReminded.has(uniqueReminderId)) continue;

                const actMinutes = getFestivalActMinutesFromDayStart(timePart);
                if (actMinutes === null) continue;

                const minutesUntil = actMinutes - currentAdjustedMinutes;
                if (minutesUntil >= WINDOW_MIN && minutesUntil <= WINDOW_MAX) {
                    const performer = item.performer || 'Your scheduled set';
                    const stage = item.stage ? ` at ${item.stage}` : '';
                    const result = await dispatchPushToUsers({
                        db,
                        messaging,
                        recipientUids: [docSnap.id],
                        type: 'schedule_reminder',
                        title: `Coming up in ${minutesUntil}m! 🎵`,
                        body: `${performer}${stage} starts at ${timePart}`,
                        data: {
                            type: 'schedule_reminder',
                            url: '/?tab=whats-on',
                            slotKey,
                        },
                    });

                    if (result.successCount > 0) {
                        totalSent += result.successCount;
                        newlyReminded.push(uniqueReminderId);
                    }
                }
            }

            if (newlyReminded.length > 0) {
                const admin = getFirebaseAdmin();
                await docSnap.ref.update({
                    remindedScheduleKeys: admin.firestore.FieldValue.arrayUnion(...newlyReminded),
                }).catch(() => {});
            }
        }

        return res.status(200).json({
            ok: true,
            activeDay,
            londonNow,
            sent: totalSent,
        });
    } catch (error) {
        console.error('Schedule reminder cron error:', error);
        return res.status(500).json({ error: 'Cron failed' });
    }
};
