// Recolours the Herd Search logo for the children's version: the same drawing in sunny yellow and coral.
// Run from the repository root: node scripts/kids-logo.mjs
import { app, sharp } from './map-drawing.mjs';

const source = sharp(`${app}public/logo-main.png`).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha();
const { data, info } = await source.raw().toBuffer({ resolveWithObject: true });
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const LIGHT = [255, 226, 92], WARM = [255, 128, 110], RIM_LIGHT = [255, 170, 60], RIM_WARM = [232, 84, 104];
for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4, [r, g, b] = data.subarray(i, i + 3);
    const strength = Math.min(1, (Math.max(r, g, b) - Math.min(r, g, b)) / 90); // how far this is from white
    const down = Math.min(1, Math.max(0, (y - x * 0.45) / info.height + 0.35)); // the logo's own top-right to bottom-left fade
    const dark = Math.min(1, Math.max(0, (170 - (0.3 * r + 0.59 * g + 0.11 * b)) / 90));
    const colour = mix(mix(LIGHT, WARM, down), mix(RIM_LIGHT, RIM_WARM, down), dark);
    mix([r, g, b], colour, strength).forEach((v, c) => { data[i + c] = Math.round(v); });
}
const logo = sharp(data, { raw: info });
await logo.clone().png({ compressionLevel: 9 }).toFile(`${app}public/logo-kids.png`);
const art = await logo.clone().resize(146, 146).png().toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 4, background: '#fffaf0' } }).composite([{ input: art }]).png().toFile(`${app}public/kids-touch-icon.png`);
