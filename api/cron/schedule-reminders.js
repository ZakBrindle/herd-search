import { getDb, getFirebaseAdmin } from '../_lib/firebaseAdmin.js';
import { pruneChildAccounts } from '../_lib/children.js';
import { endFinishedPlans } from '../_lib/plans.js';
import { dispatchPushToUsers } from '../send-notification.js';
import { parseScheduleKey, resolveActiveFestivalDay } from '../_lib/festivals.js';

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
        await endFinishedPlans(getFirebaseAdmin(), db, (uid, removed) => dispatchPushToUsers({
            db,
            messaging,
            recipientUids: [uid],
            type: 'general',
            title: 'Your plan has ended',
            body: `You are back on Free${removed > 0 ? ' and your squad is now empty' : ''}. Pick any plan to start a new squad.`,
            data: { type: 'general', url: '/?tab=profile' },
        })).catch((err) => console.error('Ending finished plans failed:', err));

        // Runs all year round, so children's details are not kept once they are no longer needed
        await pruneChildAccounts(getFirebaseAdmin(), db).catch((err) => console.error('Child clean-up failed:', err));

        const configSnap = await db.collection('config').doc('festival').get();
        const londonNow = getLondonNowParts(new Date());
        const active = resolveActiveFestivalDay(configSnap.exists ? configSnap.data() : null, londonNow);

        if (!active) {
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
        // A child follows their parent's schedule, so they get its reminders too. Each person's own settings still apply.
        const childrenOf = Map.groupBy(usersSnap.docs.filter((d) => d.data().isChild), (d) => d.data().parentUid);

        for (const docSnap of usersSnap.docs) {
            const userData = docSnap.data();
            const schedule = userData?.schedule;
            if (!schedule || typeof schedule !== 'object') continue;
            const children = (childrenOf.get(docSnap.id) || []).map((d) => d.id);
            const prefs = userData.notificationPrefs;
            if (children.length === 0 && (prefs?.enabled === false || prefs?.scheduleReminders === false)) continue;

            const alreadyReminded = new Set(Array.isArray(userData?.remindedScheduleKeys) ? userData.remindedScheduleKeys : []);
            const newlyReminded = [];

            for (const [slotKey, item] of Object.entries(schedule)) {
                if (!item || typeof item !== 'object') continue;
                const slot = parseScheduleKey(slotKey);
                if (!slot || slot.festivalId !== active.festivalId || slot.day !== active.day) continue;
                const timePart = slot.time;

                const uniqueReminderId = `${active.date}:${slotKey}`;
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
                        recipientUids: [docSnap.id, ...children],
                        type: 'schedule_reminder',
                        title: `Coming up in ${minutesUntil}m! 🎵`,
                        body: `${performer}${stage} starts at ${timePart}`,
                        data: {
                            type: 'schedule_reminder',
                            url: '/?tab=schedule',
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
            activeDay: active.day,
            festivalId: active.festivalId,
            londonNow,
            sent: totalSent,
        });
    } catch (error) {
        console.error('Schedule reminder cron error:', error);
        return res.status(500).json({ error: 'Cron failed' });
    }
};
