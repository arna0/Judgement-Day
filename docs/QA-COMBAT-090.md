# Act I combat overhaul 0.9.0

**Historical 0.9.0 snapshot.** Current 0.9.1 controls: Q slide, hold Shift/RMB for Chrono, F throw, E interact.

## Scope
Expanded Cassette I only; classic compatibility and Act II routes retained. A/D walk, W/Space jump (including wall rebound), Shift slide, LMB/J directed attack, RMB/K hold Chrono, E interact/pick up, Q throw. The calm street keeps its original character stance and art.

## Verification
- `npm test` and `npm run build` (strict `tsc --noEmit`).
- `scripts/check-act-one-combo.mjs`: real keyboard and mouse from fresh story entry, both chips. Door impacts first guard, Chrono at quarter speed, reflected projectile actually reaches its source, slide behind shield, thrown prop, activated steam. No rewind in either recording.
- `scripts/check-act-one-workshop.mjs`: actual keyboard/mouse pickup, throw, noise, steam, room reset, quiet E opening; no page errors.
- `scripts/check-expanded-act.mjs`: both full routes to protocol, deliberate quiet rewind, save reload, evidence, charm and drone interaction.
- `scripts/check-chrono-exposure.mjs`: world 0.25× while held, 1× after release; actual WebAudio filter 400→5000 Hz, reduced-motion applied; no page errors.
- `scripts/check-service-progression.mjs`: classic old saves and both implant paths. `scripts/check-act-two.mjs`: both existing routes, archive/recap/reload and mobile layout.

Browser checks use Chromium on the test host. Simulated touch and screen sizes do not substitute for testing physical mobile hardware, Windows, or independent first-time player feel. Reported FPS is measured on this host only.
