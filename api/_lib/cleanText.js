// Used by both the server and the app. It lives here because Vercel cannot load files from the app's folder.

// Written as stem(ending|ending). Endings are listed so that ordinary words such as shiitake, Scunthorpe and
// Pakistan are left alone. Words people need when asking for help, such as "raped", are left out on purpose.
const WORDS = [
    '(mother|cluster|mind|head)?fuck(s|er|ers|ed|in|ing|wit|wits|face|head|heads|off|up|you)?',
    '(bull|dip|horse|bat|ape|dog)?shit(s|e|es|y|ty|ter|ting|ted|head|heads|hole|holes|face|bag|show|storm)?',
    'cunt(s|y|ing|ish)?',
    'wank(s|a|er|ers|ed|ing|y|stain)?',
    '(cock|dick|arse|ass)(head|heads|hole|holes|sucker|suckers|wipe|wipes)',
    'twat(s|ted|ting)?',
    'bitch(es|y|ing|ed)?',
    'slut(s|ty)?',
    'whore(s)?',
    'bastard(s)?',
    'blowjob(s)?',
    'cumshot(s)?',
    'porn(o|os)?',
    'nigger(s)?',
    'nigga(s|z)?',
    'faggot(s|y)?',
    'paki(s)?',
    'chink(s|y)',
    'gook(s)?',
    'kike(s)?',
    'wog(s)?',
    'raghead(s)?',
    'retard(s|ed)?',
    'spastic(s)?',
    'spaz(z|zer|zes)?',
    'trann(y|ies)',
    'kys',
];
const PHRASES = ['kill (yo)?urself', 'heil hitler', 'rape (you|u)'];

// Lookalikes people type instead of the letter
const LOOKALIKES = { a: 'a4@àáâäãå', c: 'cç', e: 'e3èéêë', i: 'i1!|ìíîï', o: 'o0òóôöõ', s: 's5$', t: 't7', u: 'uùúûüv' };
const letterClass = (l) => `[${LOOKALIKES[l] || l}]`;

// Allows fuuuck and f.u.c.k. A letter written twice in the list must appear at least twice, so "Niger" is not caught
const tight = (word) =>
    word.replace(/([a-z])\1*/g, (run) => run.split('').map((l) => letterClass(l)).join('') + '+[._*-]?');
const phrase = (words) => words.split(' ').map(tight).join('\\s+');
// "f u c k", with every letter apart
const spaced = (word) => word.split('').map(letterClass).join('\\s+');

const EDGE = '\\p{L}\\p{N}';
// Not written with lookbehind, which stops the whole app opening on iPhones older than iOS 16.4
const pattern = new RegExp(
    `(^|[^${EDGE}])(${[...WORDS.map(tight), ...PHRASES.map(phrase), ...['fuck', 'shit', 'cunt', 'nigger'].map(spaced)].join('|')})(?![${EDGE}])`,
    'giu',
);

/** Swaps offensive words for stars and leaves the rest of the message as it was. */
export const cleanText = (text) =>
    typeof text === 'string' ? text.replace(pattern, (_, before, word) => before + word.replace(/[^\s]/g, '*')) : text;

/** True when the text holds an offensive word, for names, which are refused instead of starred out. */
export const isOffensive = (text) => cleanText(text) !== text;
