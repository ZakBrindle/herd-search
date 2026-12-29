import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import admin from 'firebase-admin';
import { seed, seedDocs } from '../scripts/kendal-calling/seed.mjs';

assert.ok(process.env.FIRESTORE_EMULATOR_HOST, 'run through npm run test:backend, never against a live database');
const app = admin.initializeApp({ projectId: 'demo-herd-seed' }, 'seed-test');
const db = app.firestore();
const count = (results, result) => results.filter((r) => r.result === result).length;

beforeEach(async () => {
    await db.recursiveDelete(db.collection('areas'));
    await db.recursiveDelete(db.collection('config'));
    await db.recursiveDelete(db.collection('whats_on_stages'));
    await db.doc('areas/old').set({ name: 'Toil Trees', polygon: [] });
    await db.doc('config/map').set({ north: 1, south: 2, east: 3, west: 4 });
    await db.doc('whats_on_stages/old').set({ name: 'Fortress', order: 0 });
});
after(() => app.delete());

test('adds Kendal Calling and leaves Beat-Herder documents alone', async () => {
    const total = seedDocs().length;
    assert.equal(count(await seed(db), 'added'), total);
    assert.deepEqual((await db.doc('areas/old').get()).data(), { name: 'Toil Trees', polygon: [] });
    assert.deepEqual((await db.doc('config/map').get()).data(), { north: 1, south: 2, east: 3, west: 4 });
    assert.deepEqual((await db.doc('whats_on_stages/old').get()).data(), { name: 'Fortress', order: 0 });
    assert.equal((await db.collection('areas').where('festivalId', '==', 'kendal-calling').get()).size, 40);
});

test('a second run keeps edits unless told to overwrite', async () => {
    await seed(db);
    const zone = db.doc('areas/kendal-calling-parklands');
    await zone.update({ name: 'Moved' });
    assert.equal(count(await seed(db), 'kept'), seedDocs().length);
    assert.equal((await zone.get()).data().name, 'Moved');
    await seed(db, { overwrite: true });
    assert.equal((await zone.get()).data().name, 'Parklands');
});

test('does not duplicate stages the app already created', async () => {
    await db.collection('whats_on_stages').add({ name: 'Main Stage', order: 0, festivalId: 'kendal-calling' });
    await seed(db);
    assert.equal((await db.collection('whats_on_stages').where('festivalId', '==', 'kendal-calling').get()).size, 1);
});
