// Copies the built-in Kendal Calling zones, GPS corners and stages into Firestore so they can be edited in the app.
// Shows what it would do unless --write is given. Never touches a Beat-Herder document.
//   node scripts/kendal-calling/seed.mjs                              dry run
//   node scripts/kendal-calling/seed.mjs --write --project <id>       add what is missing
//   node scripts/kendal-calling/seed.mjs --write --project <id> --overwrite   also reset edited zones to the built-in ones
// Credentials: FIREBASE_SERVICE_ACCOUNT_KEY (JSON) or GOOGLE_APPLICATION_CREDENTIALS (path), or FIRESTORE_EMULATOR_HOST.
import admin from 'firebase-admin';
import { FESTIVALS } from '../../herd-search-vite/src/festivals/festivals.ts';
import { KENDAL_CALLING_ZONES } from '../../herd-search-vite/src/festivals/kendalCallingZones.ts';

const FESTIVAL_ID = 'kendal-calling';
const festival = FESTIVALS[FESTIVAL_ID];

export const seedDocs = () => [
    ...KENDAL_CALLING_ZONES.map(({ id, name, kind, position, polygon }) => ({
        path: `areas/${FESTIVAL_ID}-${id}`, data: { name, polygon, kind, position, festivalId: FESTIVAL_ID },
    })),
    { path: `config/${festival.calibrationDoc}`, data: { ...festival.defaultBounds } },
    ...festival.stages.map((stage, order) => ({
        path: `whats_on_stages/${FESTIVAL_ID}-${order}`, data: { ...stage, order, festivalId: FESTIVAL_ID },
    })),
];

/** Writes the documents in one transaction and returns what happened to each. */
export async function seed(db, { overwrite = false } = {}) {
    return db.runTransaction(async (tx) => {
        const stagesExist = !(await tx.get(db.collection('whats_on_stages').where('festivalId', '==', FESTIVAL_ID).limit(1))).empty;
        const docs = seedDocs();
        const snaps = await tx.getAll(...docs.map(({ path }) => db.doc(path)));
        return docs.map(({ path, data }, i) => {
            // The app creates stages itself, under random ids, when an admin first opens What's On
            const duplicateStage = path.startsWith('whats_on_stages/') && stagesExist && !snaps[i].exists;
            if (duplicateStage || (snaps[i].exists && !overwrite)) return { path, result: 'kept' };
            tx.set(snaps[i].ref, data);
            return { path, result: snaps[i].exists ? 'reset' : 'added' };
        });
    });
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('kendal-calling/seed.mjs')) {
    const args = process.argv.slice(2);
    const projectId = args.includes('--project') ? args[args.indexOf('--project') + 1] : undefined;
    const unconfirmed = KENDAL_CALLING_ZONES.filter((z) => z.position === 'approximate').map((z) => z.name);
    console.log(`Position not confirmed (${unconfirmed.length} zones, check on site): ${unconfirmed.join(', ')}\n`);

    if (!args.includes('--write')) {
        seedDocs().forEach(({ path, data }) => console.log(`would write ${path}${data.name ? `  ${data.name}` : ''}${data.position === 'approximate' ? '  [not confirmed]' : ''}`));
        console.log('\nDry run, nothing written. Add --write --project <id> to write.');
    } else if (!projectId || projectId.startsWith('--')) {
        console.error('--write needs --project <id>, so the target is never a surprise.');
        process.exitCode = 1;
    } else {
        const key = process.env.FIREBASE_SERVICE_ACCOUNT_KEY && JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
        if (key && key.project_id !== projectId) {
            console.error(`The service account is for ${key.project_id}, not ${projectId}. Nothing written.`);
            process.exitCode = 1;
        } else {
            const emulator = process.env.FIRESTORE_EMULATOR_HOST;
            const credential = emulator ? undefined : key ? admin.credential.cert(key) : admin.credential.applicationDefault();
            admin.initializeApp({ projectId, ...(credential && { credential }) });
            console.log(`Writing to ${projectId}${emulator ? ` on the emulator at ${emulator}` : ' (live)'}`);
            const results = await seed(admin.firestore(), { overwrite: args.includes('--overwrite') });
            for (const result of ['added', 'reset', 'kept']) console.log(`${result}: ${results.filter((r) => r.result === result).length}`);
            await admin.app().delete();
        }
    }
}
