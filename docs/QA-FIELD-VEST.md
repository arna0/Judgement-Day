# v0.6.3 — Marat's field vest and walking cycle

- Art reference: the Johnny Silverhand turnaround supplied in the conversation. Used the fitted sleeveless silhouette, muted burgundy and bare-vs-metal arm contrast as clothing cues. No reference image, borrowed logos, faces or other game assets are included.
- Inspection target: look at Marat and Ada under the Warranty kiosk; check that they share the same world scale and standing posture. The sprite's head pattern, face drawing and both sets of dialogue portraits must remain unchanged.
- Gait target: read six walking cels with nearly aligned shoulder/hip, natural counter-swing and a stable ground line, without changing the sprint and dash timings or movement physics.
- Browser fixture: `scripts/capture-kiosk-pair.mjs` captures the in-game view at the same approach to Ada; `scripts/capture-walk-pass.mjs` captures each walking cel during real input before the state advances to a run.
- Fresh standalone production build passed. Unit suite: 63/63. The sprite test checks both facing directions, one bare arm plus a left prosthesis, scale against Ada, and all six gait cels with visible eye and belt within 2 px horizontally and a planted boot.
- Head pattern and face renderer matched v0.6.2 byte-for-byte. Every other source module, including portraits, the environment, physics and visual state timing, also matched the v0.6.2 archive.
- Chromium exercised all six gait cels, a run, reversal/brake, jump and landing, dash, and both existing drone interactions. The six-frame capture hit the same x positions as v0.6.2 (30, 34, 37, 41, 45, 48); only visual gait changed. Benchmark at the wet kiosk: 59.8 FPS over 240 intervals, P95 16.7 ms.
