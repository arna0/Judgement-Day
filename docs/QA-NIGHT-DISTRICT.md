# v0.6.2 — Night District

- Reference: [supplied 270-frame GIF](https://i.pinimg.com/originals/81/6f/1c/816f1c01260ead61a6639322aa69c198.gif). Reviewed its foreground transit, high pedestrian tier and localized pools of light. Original art only: the GIF is not bundled.
- The new scene is the Warranty kiosk district in Act I. The upper walkers, lamp and information panel are scenery, not interactable characters or platforms. Ground transit is painted entirely below y=206; reduced motion freezes the background and takes out the vehicle.
- Marat keeps his v0.6.1 proportions, short jacket and straight stance. The revised boot cels separate heel/full-foot/toe while retaining their shared foot line. Ada keeps her design, nearby head turn and gestures, with a small idle glance and blink.
- Standalone production build succeeded; all 62 unit tests passed. Save, script, hero state/physics, levels and renderer dispatch compared byte-for-byte against v0.6.1.
- Chromium 158 checked walk, run, reversal, jump, landing, dash, and both existing drone reactions with the final standalone build. Kiosk benchmark at 1152×648: 59.8 FPS across 240 intervals, P95 16.7 ms, one interval above 25 ms.
- Served the final static production build for end-to-end testing: both Act I → Act II routes, archives, dossier, reload, and touch layout at 390 px passed.
- Recorded 151 real native canvas frames by exercising street movement in the standalone HTML. Encoded them at 24 FPS with nearest-neighbor enlargement.
