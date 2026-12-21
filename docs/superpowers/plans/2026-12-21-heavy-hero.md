# Judgement Day 0.6 — Heavy pixel hero, visual-only

**Files:** Separate hero rig, animation state, effects/reflection, and a small renderer adapter. Keep existing simulation and save files byte-for-byte unchanged.

- New original 40–48 px Marat art with a solid cloak and fictional blade in the single repair-drone room only. Independent poses for acceleration, run, turn, crouch before jump, rise/apex/fall, landing, dash and stylized existing drone interaction.
- Do not hold inputs or simulation for anticipation/hit stop. Use fixed simulation ticks as the display clock only. Confirm successful E by comparing the existing drone state/disable duration, never by proximity alone.
- Paint full hero and local strike FX to one transparent integer raster (176×128 with fixed foot at 87,82). Water reflects that raster, not a second pose; outdoors, fades by height and mask; Ada shares the same approach where visible. In-game collision anchors remain 384×216.
- Capture sequences of start→run→turn→dash, jump→land and both animated interference colors. Check stage without combat carry at kiosk, reduced-motion accessibility, unchanged facts/save/paper, test run and Chromium cadence.
