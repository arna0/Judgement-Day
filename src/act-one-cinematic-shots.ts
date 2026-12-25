/**
 * Expanded Cassette I camera grammar at native 320 × 180 pixels.
 * Preserves 100% of the game's original interrogation visual style and character
 * models (`paintActOneInterviewWide`) — zero custom/mismatched NPC drawings:
 *  - `ots_doctor`: crisp integer 2× lens push-in on Voronova, dossier & mug
 *  - `ots_marat`: crisp integer 2× lens push-in on Marat, rainy window & temple implant
 *  - `desk_confrontation`: 1:1 native chiaroscuro spotlight tight on both actors across the desk
 *  - `window_reflection`: 1:1 native rain-streaked guardroom window & city skyline (no ghost faces)
 */
import type { ActOneCutOptions } from './act-one-cinematic.ts';
import { paintActOneInterviewWide } from './act-one-interview-wide.ts';
import { type Pen, clamp, mod, rnd, rect as r, line, poly, glow, staticStrip } from './act-one-ink.ts';

const W = 320, H = 180;
const clamp01 = (v: number) => clamp(Number.isFinite(v) ? v : 0, 0, 1);
const ease = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const snap = Math.round;

export type SessionStage = 0 | 1 | 2 | 3;
export type MoodGrade = 'cold' | 'tense' | 'crisis' | 'stopped';
export type MaratPosture = 'neutral' | 'hunched' | 'tense' | 'turned';
export type DoctorPosture = 'neutral' | 'leaning' | 'writing';
export type DeskEvidenceState = Readonly<{
  medical?: boolean;
  receipt?: boolean;
  charm?: boolean;
  folderOpen?: boolean;
}>;

/** Subtle mood lighting grade applied consistently across interrogation shots. */
export function paintMoodGrade(c: Pen, mood: MoodGrade | undefined, stage: SessionStage, stopped: boolean): void {
  if (stopped || mood === 'stopped') {
    c.save(); c.globalAlpha = 0.26; r(c, '#0b0e18', 0, 0, W, H); c.restore();
    return;
  }
  if (mood === 'crisis') {
    c.save(); c.globalAlpha = 0.14; r(c, '#581f2a', 0, 0, W, H);
    c.globalAlpha = 0.08; r(c, '#c46444', 36, 0, W - 72, H); c.restore();
  } else if (mood === 'tense') {
    c.save(); c.globalAlpha = 0.12; r(c, '#153a4a', 0, 0, W, H); c.restore();
  } else if (stage >= 2) {
    c.save(); c.globalAlpha = 0.08 + (stage - 2) * 0.04; r(c, '#161b2f', 0, 0, W, H); c.restore();
  }
}

/** 2-frame mechanical VHS cut splice on camera switches (disabled in reduced motion). */
export function paintCutSplice(c: Pen, dt: number, reduced: boolean, seed: number): void {
  if (reduced || dt < 0 || dt > 58) return;
  const fade = 1 - dt / 58;
  c.save();
  c.globalAlpha = 0.26 * fade;
  const y1 = 28 + (rnd(seed, 19) % 108), y2 = 16 + (rnd(seed, 47) % 136);
  r(c, '#8fb8be', 0, y1, W, 1);
  r(c, '#c99aa8', 12 + (seed * 17) % 90, y2, 74 + (seed * 13) % 120, 2);
  c.globalAlpha = 0.1 * fade;
  r(c, '#161b2a', 0, 0, W, H);
  c.restore();
}

function edgeShade(c: Pen, side: 'left' | 'right', width: number, peak: number): void {
  const steps = 8, stepW = Math.max(1, Math.round(width / steps));
  c.save();
  for (let i = 0; i < steps; i++) {
    const k = 1 - i / steps;
    c.globalAlpha = peak * k * k;
    const x = side === 'left' ? i * stepW : W - (i + 1) * stepW;
    r(c, '#070a13', x, 0, stepW, H);
  }
  c.restore();
}

/* ─────────────────── 1. OTS DOCTOR (2× CRISP ZOOM ON AUTHENTIC WIDE) ─────────────────── */
export function paintOtsDoctor(c: Pen, p: ActOneCutOptions, t: number, dt: number): void {
  const stage: SessionStage = p.sessionStage ?? 0;
  // Crisp integer 2× lens framing focused cleanly on Voronova, folder, mug & pink neon door return.
  c.save();
  c.scale(2, 2);
  c.translate(-142, -26);
  paintActOneInterviewWide(c, p, t, dt);
  c.restore();

  edgeShade(c, 'left', 48, 0.44);
  edgeShade(c, 'right', 16, 0.22);

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}

/* ─────────────────── 2. OTS MARAT (2× CRISP ZOOM ON AUTHENTIC WIDE) ─────────────────── */
export function paintOtsMarat(c: Pen, p: ActOneCutOptions, t: number, dt: number): void {
  const stage: SessionStage = p.sessionStage ?? 0;
  const a = p.direction.action;
  const reduced = !!p.reduced;
  // Crisp integer 2× lens framing focused cleanly on Marat, rainy guardroom window & prosthetic arm.
  c.save();
  c.scale(2, 2);
  c.translate(-18, -28);
  paintActOneInterviewWide(c, p, t, dt);
  c.restore();

  // Scanner-fault temple interference over Marat's zoomed eye/temple position (when triggered).
  if (a === 'scanner_fault' && !reduced && dt < 575) {
    const f = dt < 260 ? 0.44 : 0.44 * (1 - ease((dt - 260) / 315));
    c.save(); c.globalAlpha = f;
    for (let k = -2; k <= 2; k++) line(c, '#62c2ce', 112, 62 + k * 4, 176, 62 + k * 4);
    r(c, '#478a9b', 106, 63, 76, 2);
    c.restore();
  }

  edgeShade(c, 'right', 48, 0.44);
  edgeShade(c, 'left', 16, 0.22);

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}

/* ─────────────────── 3. DESK CONFRONTATION (1:1 CHIAROSCURO SPOTLIGHT) ─────────────────── */
export function paintDeskConfrontation(c: Pen, p: ActOneCutOptions, t: number, dt: number): void {
  const stage: SessionStage = p.sessionStage ?? 0;
  const reduced = !!p.reduced;
  // 1:1 native pixel art using the authentic wide room, shifted slightly up so the entire table
  // and both leaning silhouettes sit tightly framed in dramatic noir chiaroscuro lighting.
  c.save();
  c.translate(0, -10);
  paintActOneInterviewWide(c, p, t, dt);
  c.restore();

  // Smooth feathered noir periphery vignette squeezing focus onto the table & both actors.
  edgeShade(c, 'left', 64, 0.56);
  edgeShade(c, 'right', 64, 0.56);
  c.save();
  c.globalAlpha = 0.24;
  r(c, '#070a13', 0, 0, W, 10);
  // Focused overhead spotlight boost slicing directly across the tape deck between them.
  const lampX = 156 + (reduced ? 0 : snap(Math.sin(t / 1250) * 3));
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = p.recording === false ? 0.04 : 0.15;
  const spotCol = p.moodGrade === 'crisis' ? '#b05640' : p.moodGrade === 'tense' ? '#518c98' : '#a86e44';
  poly(c, spotCol, [[lampX - 14, 16], [lampX + 14, 16], [228, 124], [86, 128]]);
  c.restore();

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}

/* ─────────────────── 4. WINDOW REFLECTION (PURE NOIR RAIN SKYLINE) ─────────────────── */
function windowReflectionBg(c: Pen): void {
  r(c, '#0c1322', 0, 0, W, H);
  // Exact rain-window night city palette from `act-one-interview-wide.ts`
  poly(c, '#15253c', [[0, 0], [W, 0], [W, 88], [0, 94]]);
  poly(c, '#213750', [[0, 56], [84, 44], [218, 46], [W, 42], [W, 138], [0, 138]]);
  poly(c, '#293950', [[0, 74], [116, 62], [242, 66], [W, 60], [W, 146], [0, 146]]);
  // Distant industrial skyline & sparse warm/magenta lit windows
  for (let i = 0; i < 16; i++) {
    const x = i * 21 - 4, n = rnd(i, 73), h = 36 + (n % 50), w = 16 + ((n >>> 7) % 10);
    r(c, i % 2 ? '#18283d' : '#1d3047', x, 142 - h, w, h + 6);
    r(c, '#425b73', x + 1, 142 - h, w - 2, 1);
    for (let wy = 148 - h; wy < 130; wy += 9) {
      if ((rnd(i * 11 + wy, 19) % 5) === 0) {
        r(c, (i + wy) % 3 === 0 ? '#9c6878' : '#5e8396', x + 3 + (wy % 5), wy, 3, 2);
      }
    }
  }
  // Wet steel guardroom sill
  r(c, '#1e2a38', 0, 144, W, 36); r(c, '#576270', 0, 144, W, 2); r(c, '#2b3544', 0, 146, W, 5);
  // Heavy iron guardroom mullions framing the night glass
  for (const x of [0, 102, 212, 314]) { r(c, '#152132', x, 0, 6, 150); r(c, '#4b6174', x + 5, 0, 1, 146); }
  r(c, '#152132', 0, 72, W, 6); r(c, '#53677a', 0, 77, W, 1);
}

export function paintWindowReflection(c: Pen, p: ActOneCutOptions, t: number, _dt: number): void {
  staticStrip(c, 'act1-window-reflect-bg-03', W, H, 0, windowReflectionBg);
  const stage: SessionStage = p.sessionStage ?? 0;
  const reduced = !!p.reduced;

  // Slow distant patrol / street beacon sweeping softly across the wet horizon
  if (!reduced) {
    const sweepX = mod(Math.floor(t * 0.042), W + 120) - 60;
    glow(c, stage >= 2 ? '#a85360' : '#4f8596', sweepX, 94, 48, 28, 0.14);
  }

  // Subtle reflected ceiling lamp glow + tiny red REC tally dot on the wet glass (no creepy faces!)
  const lampX = 158 + (reduced ? 0 : snap(Math.sin(t / 1320) * 3));
  c.save();
  glow(c, p.recording === false ? '#5a6878' : '#c98e59', lampX, 34, 38, 16, p.recording === false ? 0.12 : 0.24);
  c.globalAlpha = 0.08;
  poly(c, '#c99364', [[lampX - 18, 36], [lampX + 18, 36], [lampX + 64, 142], [lampX - 64, 142]]);
  if (p.recording !== false && (reduced || mod(t, 920) < 620)) {
    c.globalAlpha = 0.62;
    r(c, '#e67c88', 158, 122, 3, 2);
    if (!reduced) glow(c, '#ba5368', 159, 123, 8, 4, 0.22);
  }
  c.restore();

  // Animated rain trails + beaded drops clinging to foreground glass
  const drops = 38 + stage * 12;
  for (let i = 0; i < drops; i++) {
    const n = rnd(i, 109);
    const x = 8 + (n % (W - 16));
    const speed = 0.02 + (i % 4) * 0.012;
    const y = reduced ? (n >>> 8) % 138 : mod((n >>> 8) % 138 + t * speed, 140);
    const len = 3 + (i % 5) * 2;
    c.save();
    c.globalAlpha = i % 3 === 0 ? 0.48 : 0.26;
    r(c, i % 4 === 0 ? '#9ab6c2' : '#58748a', x, y, 1, Math.min(len, 142 - y));
    if (i % 5 === 0) r(c, '#c4d8de', x, Math.min(141, y + len), 2, 1);
    c.restore();
  }

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}
