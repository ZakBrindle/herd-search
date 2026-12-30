import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, isOffensive } from '../api/_lib/cleanText.js';

test('Offensive words become stars and the rest of the message stays', () => {
    assert.equal(cleanText('Meet at the fucking Main Stage, 9pm!'), 'Meet at the ******* Main Stage, 9pm!');
    assert.equal(cleanText('shit! shit shit'), '****! **** ****');
    assert.equal(cleanText('SHIT'), '****');
});

test('Common ways round the filter are caught', () => {
    for (const t of ['fuuuuck', 'f.u.c.k', 'f u c k', 'sh1t', '$hit', 'b1tch', 'fück', 'cunts', 'motherfucker', 'dickhead', 'n1gger', 'kill yourself', 'KYS', 'fuck_you', '"twat"']) {
        assert.ok(isOffensive(t), t);
        assert.ok(!/[a-z]{3}/i.test(cleanText(t)), `${t} -> ${cleanText(t)}`);
    }
});

test('Ordinary messages, places and food are left alone', () => {
    for (const t of [
        'Shiitake burgers by the Factory', 'Off to Scunthorpe then Cockermouth', 'Niger, Nigeria and Pakistan', 'Dick is at the bar',
        "It's hit and miss", 'Swankers bar', 'mishits', 'pass the grass', 'Retardant spray', 'Anyone going for a fag?', 'Help, someone was raped near the tents',
        'Charlotte Hoare', 'class act', 'kissing', 'wogan', 'spicy 🌶️ food', 'chink in the armour', 'four 4 u', 'https://www.herd-search.com/?a=1', 'Meet @ 7:15 | gate 5!', '',
    ]) assert.equal(cleanText(t), t);
    assert.equal(cleanText(undefined), undefined);
});

test('A very long message is checked quickly', () => {
    for (const t of ['s'.repeat(1000), 'f.'.repeat(500), 'f u '.repeat(250), 'shi'.repeat(333)]) {
        const start = performance.now();
        cleanText(t);
        assert.ok(performance.now() - start < 100, `${t.slice(0, 6)} took too long`);
    }
});
