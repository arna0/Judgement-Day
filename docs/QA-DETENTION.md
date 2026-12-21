# v0.6.4 — Sustained movement, detention uniform and input

- v0.6.3 walk preview covered only the 12-tick entry animation. The release browser build reproduced the bad profile during sustained keyboard movement: eye-to-belt horizontal delta 7–10 pixels over all eight run cels in either direction.
- Regression fixture: `scripts/check-held-motion.mjs` opens the standalone, captures the opening interrogation, holds each direction across a complete run cycle, then checks braking. It samples actual RGB pixels on the canvas, not just state names.
- Scope: gameplay retains the v0.6.3 clothing; only the interrogation draws the detention uniform. Story, saves and collision rules should remain unchanged.

- The redesigned run renders a 2–3 px delta in both directions; braking is at most 1 px in the preliminary Chrome capture. Simulation and the state machine are unchanged.
- Reproduced two additional control bugs on v0.6.3: releasing one of two held aliases (D and Right Arrow) canceled the other; on small touch viewports the dossier target sat partly on top of the Chrono control. Both issues have dedicated regression coverage in the release.
- Fresh standalone production build and 68 unit tests passed. Actual keyboard alias release, mixed keyboard/touch release, pause/reset and coarse-control HUD geometry passed in Chromium at 320×568, 390×844 and 680×330.
- Both static production branches from Act I through Act II completed, including archive, dossier and reload; 390 px touch gameplay passed.
- The delivered video begins with a normal-speed recording of held movement and return to idle. The final segment shows matched real canvas frames in slow motion.
- v0.6.5 follow-up: expanded coarse-input regression for the room 4 lift label and the long status note. Browser passed at 320×568, 390×844, and 680×330. The already verified v0.6.4 animation, interview art, physics, story and save logic are unaffected.
