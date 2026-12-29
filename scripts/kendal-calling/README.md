# Kendal Calling map and zones

The app works with none of this being run: zones, GPS corners and artwork ship inside it.

| File | What it does |
| --- | --- |
| `layout.mjs` | The one source for zones, GPS corners and where everything is drawn. Edit this. |
| `build-zones.mjs` | Writes `herd-search-vite/src/festivals/kendalCallingZones.ts`. |
| `build-map.mjs` | Draws every map, the water overlay and the stage badges (about two minutes). Add `night` to redraw only the night map. |
| `seed.mjs` | Copies zones, corners and stages to Firestore so an admin can edit them in the app. |

## Seeding Firestore

Deploy the app first. The version that is live today does not know about festivals and would draw Kendal Calling zones on the Beat-Herder map.

```powershell
node scripts/kendal-calling/seed.mjs
```

That is a dry run. To write, set `GOOGLE_APPLICATION_CREDENTIALS` to a service account file and run:

```powershell
node scripts/kendal-calling/seed.mjs --write --project herd-search-9a7c0
```

Existing Kendal Calling documents are kept unless you add `--overwrite`. Beat-Herder documents are never touched.
Once seeded, Firestore is what the app uses, so later changes to `layout.mjs` need `--overwrite` as well.

## How sure the positions are

Everything comes from the published **2026** plans. No 2027 plan was out in December 2026.

- **From the plan, about 35 m accurate:** Village Green, all campsites, all car parks, Green, Silver and Red Gates. The campsite plan was lined up with roads in OpenStreetMap.
- **Not confirmed, can be 60-100 m out:** every stage and other zone inside the arena, and its three entrances. The arena plan is a sketch, not to scale. These have `position: 'approximate'`.
- **Unknown:** the medical point. The app shows no medical marker for Kendal Calling and says to ask a steward or call 999.

To correct it on site, stand at two known spots, compare the app's dot with the map, and adjust `layout.mjs` or the zones in the admin screen.

## Replacing the artwork

These maps were drawn by code, because no image-generation tool was available. They follow the Beat-Herder style but are simpler than hand-made art.
A replacement must keep every feature in the same place, or GPS dots and zones will be wrong. Give the current file to the image tool as the layout reference.

| File in `herd-search-vite/public/` | Size |
| --- | --- |
| `Kendal Calling Map.webp`, `Kendal Calling Map Dark.webp`, `Kendal Calling Map Aerial.webp` | 2800 x 2110 |
| `Kendal Calling Water.webp` (transparent) | 2800 x 2110 |
| `map-compressed/` copies of those four, and `map-compressed/Kendal Calling Map No Icons.webp` | 2000 x 1507, under 0.5 MB |
| `area-logos/kendal-calling/*.png` (transparent corners) | 300 x 300 |

**Day** (reference: `Kendal Calling Map.webp`)

> Redraw this festival map as a rich hand-drawn cartoon illustration with bold dark ink outlines, warm saturated colours and painterly grass texture. Keep the exact layout: every road, field edge, wood, tent field, stage, gate and sign stays at the same position and size as in the reference. North is up, seen from a high angle, with buildings and tents drawn upright. Deer park setting in the Lake District: rolling green fields, dry stone walls, broadleaf and pine woods, a few deer. Colourful dome tents in the campsites, cream bell tents in Emperors Fields and Deer Lodge, camper vans in Live-in Vehicles. Keep all sign wording exactly as in the reference and add no other text. No logos, no real brands, no copy of official festival artwork. Landscape, 2800 x 2110.

**Night** (reference: the finished day map)

> Turn this exact map into night. Change only the lighting: do not move, add or remove anything. Deep blue-green shadows over fields and woods, a purple glow and light beams from Main Stage, warm orange, pink and teal light from the other stages, strings of warm bulbs across the arena and Village Green, soft glowing tents. Signs stay bright and easy to read. 2800 x 2110.

**No signs** (reference: the finished day map)

> Remove every sign and text label and fill the space behind it with matching grass, tents or trees. Change nothing else. 2000 x 1507.

The app shows this map in close-up (`closeUps` in `festivals.ts`), so it is larger than the Beat-Herder one. Small detail must stay sharp when cropped to half its width.

**Aerial:** drawn, not a photo. To use a real satellite or drone image you need a licence that allows storing it in an app; Google imagery does not. It must be north-up and warped with `STRETCH` in `layout.mjs`.

## Credit

Roads and woods use OpenStreetMap data, so the app must keep its "© OpenStreetMap contributors" credit (About page).
