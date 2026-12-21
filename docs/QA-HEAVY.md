# Judgement Day v0.6 — Marat render QA

- `npm run standalone` completed successfully (production build + single-file HTML).
- `npm test`: 57 passed. Standing posture is vertical at both breathing keys and in either facing; sprint retains its lean. The neutral coat palette is tested separately.
- `scripts/check-heavy-hero.mjs` (Chromium): walk → run → brake/turn → jump/apex → landing → Q dash. Checked both existing drone interactions, confirmed that archival evidence is not an attack trigger, and checked visual hold/release.
- Wet-kiosk benchmark, 1152×648, Chromium 158.0.8127.0, 240 rAF samples: 60.0 FPS mean, 16.8 ms P95, zero intervals above 25 ms. This is a measurement in the test environment, not a guarantee for other devices.
- Both Act II routes and reload passed the full browser check before the final idle/coat-only update. The final update passed the focused browser check and the automated game/save tests. Core game logic, saves, narrative and level sources matched v0.5.3 byte-for-byte.
- Outfit reference: [Weak Kingsley on the official Cyberpunk: Edgerunners 2 site](https://www.cyberpunk.net/en/edgerunners2). The game draws an original sprite; no reference image is bundled.

## v0.6.1 — veteran silhouette
- Compared the standing sprite against Ada with the same foot anchor. Before: 46 px vs 35 px. The revised standing silhouettes differ by at most two native pixels in the raster test. The field jacket ends at the waist; there is no cape.
- Captured both actual builds in the kiosk scene with reduced motion for a clean side-by-side. Only the visual rig changed: renderer integration, animation state, physics, saves, text and level sources compared byte-for-byte with v0.6.
- Fresh standalone production build and all 57 tests passed. Chromium checked walk, run, brake/turn, jump, land, dash, and both drone interactions again. Wet kiosk: 60.0 FPS across 240 measured intervals (P95 16.8 ms).
