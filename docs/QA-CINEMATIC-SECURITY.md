# Judgement Day · 0.8.0 — release QA

## Verified
- TypeScript check, Vite production build and standalone packing; 113 automated tests, including content links and the complete shot/action vocabulary.
- Legacy offline routes for both implants: loaded the original save format, disabled the drone, waited over five seconds, collected the receipt, reloaded the third-room checkpoint, used the manual pump stop and reached the review.
- Expanded offline bridge: both implants use E to physically drop through the final upper platform and E on the floor to advance, without needing a log or defeating the room's guards. Disarming new drones is optional for the exit.
- Expanded panel: old checkpoint without drone fields migrates, short E does not disable, a full hold disables all drones and camera in the room without recording human casualties.
- Combat unit checks cover normal key input for EMP and blade, reflected projectiles, 400 ms telegraph, two-shot sequence, force vs quiet, and room-only rewind. Foley and aftermath unit checks cover lamp/drone beds, Chrono heartbeat, pause/mute, persistent casings/decal marks and reset.
- Cinematic checks cover six native 320×180 shots, eight action tags, an authored 240 ms flash window, reduced motion, timing and paper-dossier pause. The VU meter follows the line clock. The hallway-to-act change includes a 3-second silent rain cut.
- Chromium drone-render fixture verified 14×10 silhouette, all scanner colors, progress, damage states and stable reduced-motion cue. Browser recording shows actual shot changes and the security panel; the clip is silent.
- Compatibility: both established Act II archive routes passed in Chromium; legacy and expanded saves keep their original versioned keys.

## Limits
- Test host was headless Chromium, not the recipient’s Windows machine.
- Tested browser flows are not exhaustive guarantees about every possible action sequence.
- Offline HTML save access depends on the browser. When updating the standalone file, preserve the previous local filename and path and use the same browser profile. No save reset is part of the upgrade.

## Final replay
- Both complete offline Act I routes reached the protocol and Act II. Quiet: 0 human deaths, 2 stuns, 1 intentional slip, log and charm. Force: 2 human deaths, 0 stuns, 0 slips, log and charm. Both hacked both rooms and recovered a saved room checkpoint. A separate live-input jump trajectory disabled a drone by EMP and by blade on each respective route.
- The exact combat-input subtest uses a manually stepped browser display clock so RAF jitter doesn't change platform jumps; the game still receives normal DOM input. The delivered video uses a normal real-time Chromium display clock.

## v0.8.1 — hand continuity
- Changed only the cinematic renderer under `src/`. Gameplay, controls, saves and story were compared byte-for-byte against the v0.8.0 archive.
- Compared the two standalone builds at the same points in Chromium: wide opening, desk close-up, implant/temple gesture, table strike and reaction after the strike. The interruption choice still fires and advances.
- Connected visible wrists at the cuffs and anchored the upper arms to seated shoulders or the crop edge. Alternate motions replace the rest pose rather than drawing an extra foreground hand. Fresh production build and 113 tests passed.

## v0.8.3: facial consistency
- Matched the wide-shot faces to the established portraits without changing the seated blocking or head scale. Refined eyelids, jaw/stubble and temple implant; drew separate lens rims and restored the readable eye behind them.
- Same-position Chromium captures before/after plus five authored shot and interruption checks. Standalone production build and 113 tests passed. Other production sources match v0.8.2.
