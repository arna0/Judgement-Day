# Act I combat overhaul v0.11.0 — verification

Tested autonomous HTML SHA-256: `1516a2cfa3c9e989725a5dea58943508ddc88959d6250beb7968f3057f5061d2`.

- `npm test`: 179/179; `npm run build` (including `tsc --noEmit`) passes.
- `check-expanded-act.mjs` on the named offline HTML: all four rooms, quiet (0 kills/2 KOs/1 intentional rewind), force (2/0/0), quiet without receipt or charm (0/2/0); real input, both panels, reload and protocol.
- `check-act-one-combo.mjs` on fresh input: door, domino, wall, true reflected shot, slide behind shield, thrown item, steam; both implants, no retries. `check-deep-arsenal.mjs`: pickup, shot, nonlethal throw, chip-specific takedown; both implants. `check-deep-boiler.mjs`: movement and weapon interaction in Boiler, mandatory filter preserved. `check-deep-hud.mjs`: compact glyphs, camera, reduced-motion, rewind and skip.
- Protected source files (scenario, cinematic art and staging, portraits, dossier and save): 15/15 byte-identical to v0.10.0. Pixel comparison of 17 deterministic cinematic/UI frames and their 17 native canvas frames against v0.10.0: identical. 11 further story/protocol screenshots compared with CSS animation finished: identical. Existing identity of the standing hero and standing guards was checked independently by pixel hashes.
- Real rAF sample in both busy Switchboard encounters: 59.63 / 59.26 FPS, p95 16.7 / 16.8 ms; 160 sampled intervals per style, three over 25 ms, maximum 33.3 ms. A second pair of runs with no rendering in the background measured 60.00 FPS each, max 16.8 ms, zero slow intervals. Across all 640 sampled intervals, three exceeded 25 ms. This is a Linux headless Chromium test host, not a Windows hardware guarantee. These measurements are not the deterministic capture frame rate.

- Baseline and final classic service path both passed after retrying a single timing-sensitive reload test; both existing Act II routes, archived receipt pair, reload and 390px touch also passed.

The live browser scripts use keyboard/pointer input; some specialised rendering/arsenal scenarios start at explicitly marked QA checkpoints rather than representing full campaign playthroughs. The captured video uses the same named final HTML.
