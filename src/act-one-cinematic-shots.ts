/**
 * Expanded Cassette I camera grammar at native 320 × 180 pixels.
 * Uses the authentic hand-crafted character models from `neon-interview.ts`
 * (zero mismatched procedural faces) framed into distinct cinematic angles:
 * OTS Doctor, OTS Marat, Desk Confrontation, and Rainy Window Reflection.
 */
import type { ActOneCutOptions } from './act-one-cinematic.ts';
import {
  drawInterviewExterior,
  drawInterviewLamp,
  drawInterviewMarat,
  drawInterviewDoctor,
  drawInterviewDeck,
} from './neon-interview.ts';
import { type Pen, clamp, mod, rnd, rect as r, line, poly, glow, staticStrip } from './act-one-ink.ts';

const W = 320, H = 180;
const clamp01 = (v: number) => clamp(Number.isFinite(v) ? v : 0, 0, 1);
const ease = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const pulse = (t: number, a: number, b: number, d: number) =>
  t <= b ? ease((t - a) / (b - a)) : 1 - ease((t - b) / (d - b));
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

function talkShape(p: ActOneCutOptions, who: 'marat' | 'doctor', t: number): number {
  if (p.reduced || p.speaker !== who || p.typing === false) return 0;
  return 1 + mod(Math.floor(p.letterTick ?? t / 52), 3);
}

/* ─────────────────── 1. OTS DOCTOR (AUTHENTIC VORONOVA MODEL) ─────────────────── */
export function paintOtsDoctor(c: Pen, p: ActOneCutOptions, t: number, dt: number): void {
  const a = p.direction.action;
  const stage: SessionStage = p.sessionStage ?? 0;
  const reduced = !!p.reduced;
  const lean = a === 'lean_forward' ? ease(dt / 360) : p.doctorPosture === 'leaning' ? 0.5 : 0;
  const back = a === 'lean_back' ? ease(dt / 420) : 0;
  const nod = a === 'look_at_folder' || a === 'write_note' ? ease((dt - 90) / 360) : p.doctorPosture === 'writing' ? 0.4 : 0;
  const glassesOff = a === 'remove_glasses' ? (reduced || dt >= 380) : !!p.doctorGlassesOff;
  const talk = talkShape(p, 'doctor', t);
  const lt = reduced ? 0 : Math.floor(p.letterTick ?? 0);

  // Frame the right half of the authentic interrogation chamber with Voronova hero-centered.
  c.save();
  c.translate(-86, -12);
  drawInterviewExterior(c, reduced ? 0 : t);
  drawInterviewLamp(c, reduced ? 0 : t);
  c.save();
  c.translate(snap(-lean * 7 + back * 6), snap(nod * 4));
  drawInterviewDoctor(c, reduced ? 0 : t, talk, true, lt, glassesOff);
  // Subtle lens-glint sweep on adjust_glasses without distorting her model.
  if (a === 'adjust_glasses' && !glassesOff && !reduced && dt > 120 && dt < 520) {
    const sw = Math.round(((dt - 120) / 400) * 14);
    r(c, '#d9f2ef', 292 + sw, 75, 2, 10);
  }
  c.restore();
  c.restore();

  // Soft foreground silhouette of Marat's darkened shoulder on the far-left edge for true OTS depth.
  poly(c, '#0b0e18', [[0, 74], [30, 82], [52, 106], [68, 144], [74, H], [0, H]]);
  poly(c, '#161926', [[0, 82], [24, 90], [44, 112], [58, 148], [62, H], [0, H]]);
  line(c, '#4c383a', 29, 83, 51, 107);

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}

/* ─────────────────── 2. OTS MARAT (AUTHENTIC MARAT MODEL) ─────────────────── */
export function paintOtsMarat(c: Pen, p: ActOneCutOptions, t: number, dt: number): void {
  const a = p.direction.action;
  const stage: SessionStage = p.sessionStage ?? 0;
  const reduced = !!p.reduced;
  const hunch = a === 'head_down' ? 1 : p.maratPosture === 'hunched' ? 0.6 : 0;
  const lean = a === 'lean_forward' ? ease(dt / 340) : p.maratPosture === 'tense' ? 0.5 : 0;
  const lookAway = a === 'look_away' ? ease(dt / 340) : p.maratPosture === 'turned' ? 0.5 : 0;
  const talk = talkShape(p, 'marat', t);

  // Frame the left half of the authentic interrogation chamber with rainy window behind Marat.
  c.save();
  c.translate(16, -12);
  drawInterviewExterior(c, reduced ? 0 : t);
  drawInterviewLamp(c, reduced ? 0 : t);
  c.save();
  c.translate(snap(lean * 7 - lookAway * 5), snap(hunch * 5));
  drawInterviewMarat(c, reduced ? 0 : t, talk, true);
  // Subtle scanner-fault cyan interference across his temple implant & eye line (matches eyeShot).
  if (a === 'scanner_fault' && !reduced && dt < 575) {
    const f = dt < 260 ? 0.45 : 0.45 * (1 - ease((dt - 260) / 315));
    c.save(); c.globalAlpha = f;
    for (let k = -2; k <= 2; k++) line(c, '#65ced8', 56, 76 + k * 4, 126, 76 + k * 4);
    r(c, '#56b9c7', 58, 74, 64, 2);
    c.restore();
  }
  c.restore();
  c.restore();

  // Foreground darkened edge of Voronova's coat on the far-right for OTS depth.
  poly(c, '#0b0e18', [[W, 76], [288, 84], [266, 108], [252, 146], [246, H], [W, H]]);
  poly(c, '#151c2d', [[W, 84], [294, 92], [274, 114], [262, 150], [256, H], [W, H]]);
  line(c, '#496175', 289, 85, 267, 109);

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}

/* ─────────────────── 3. DESK CONFRONTATION (TIGHT TWO-SHOT) ─────────────────── */
export function paintDeskConfrontation(c: Pen, p: ActOneCutOptions, t: number, dt: number): void {
  const a = p.direction.action;
  const stage: SessionStage = p.sessionStage ?? 0;
  const reduced = !!p.reduced;
  const leanM = a === 'lean_forward' ? ease(dt / 340) * 8 : p.maratPosture === 'tense' ? 4 : 0;
  const backD = a === 'lean_back' ? ease(dt / 380) * 7 : 0;
  const slam = a === 'slam_table' ? snap(pulse(dt, 300, 380, 540) * 6) : 0;
  const talkM = talkShape(p, 'marat', t);
  const talkD = talkShape(p, 'doctor', t);
  const lt = reduced ? 0 : Math.floor(p.letterTick ?? 0);
  const glassesOff = a === 'remove_glasses' ? (reduced || dt >= 380) : !!p.doctorGlassesOff;

  // Tight face-to-face confrontation using the authentic full-size models & hero tape desk,
  // shifted upward (-20px) so BOTH characters, the tape transport, clipboard & mug sit cleanly ABOVE the dialog box!
  c.save();
  c.translate(-32, -20);
  drawInterviewExterior(c, reduced ? 0 : t);
  drawInterviewLamp(c, reduced ? 0 : t);
  if (p.speaker === 'doctor') {
    c.save(); c.translate(snap(leanM), snap(a === 'head_down' ? 4 : 0));
    drawInterviewMarat(c, reduced ? 0 : t, 0, false);
    c.restore();
    c.save(); c.translate(snap(backD), 0);
    drawInterviewDoctor(c, reduced ? 0 : t, talkD, true, lt, glassesOff);
    c.restore();
  } else {
    c.save(); c.translate(snap(backD), 0);
    drawInterviewDoctor(c, reduced ? 0 : t, 0, false, 0, glassesOff);
    c.restore();
    c.save(); c.translate(snap(leanM), snap(a === 'head_down' ? 4 : 0));
    drawInterviewMarat(c, reduced ? 0 : t, talkM, p.speaker === 'marat');
    c.restore();
  }
  c.save();
  c.translate(0, -slam);
  drawInterviewDeck(c, reduced ? 0 : t, {
    act: 1,
    speaker: p.speaker ?? 'none',
    talk: p.speaker === 'doctor' ? talkD : talkM,
    letterTick: lt,
    ms: p.tapeClockMs ?? t,
    recording: p.recording !== false,
    reduced,
    doctorGlassesOff: glassesOff,
  });
  // Physical accumulating evidence props on the desk as the interrogation escalates.
  const ev = p.deskEvidence;
  if (ev?.receipt) {
    poly(c, '#dfd0b0', [[82, 146], [116, 142], [112, 156], [76, 159]]);
    r(c, '#8d5b59', 98, 145, 10, 4);
  }
  if (ev?.charm) {
    poly(c, '#bfb1a5', [[272, 145], [304, 143], [308, 156], [274, 158]]);
    r(c, '#a84b5b', 286, 148, 8, 6);
  }
  c.restore();
  c.restore();

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}

/* ─────────────────── 4. WINDOW REFLECTION (NOIR RAIN GLASS) ─────────────────── */
function windowReflectionBg(c: Pen): void {
  r(c, '#0b1220', 0, 0, W, H);
  // Deep night city horizon matching exterior palette of neon-interview
  poly(c, '#101c34', [[0, 0], [W, 0], [W, 92], [0, 98]]);
  poly(c, '#162c4d', [[0, 56], [96, 44], [218, 48], [W, 42], [W, 138], [0, 138]]);
  for (let i = 0; i < 16; i++) {
    const x = i * 21 - 4, n = rnd(i, 73), h = 38 + (n % 52), w = 16 + ((n >>> 7) % 10);
    r(c, i % 2 ? '#122036' : '#172943', x, 136 - h, w, h + 10);
    r(c, '#304967', x + 1, 136 - h, w - 2, 1);
    for (let wy = 142 - h; wy < 126; wy += 9) {
      if ((rnd(i * 11 + wy, 19) % 5) === 0) {
        r(c, (i + wy) % 3 === 0 ? '#a86b7a' : '#7ba6b4', x + 3 + (wy % 5), wy, 3, 2);
      }
    }
  }
  // Wet steel windowsill
  r(c, '#162033', 0, 146, W, 34); r(c, '#41576a', 0, 146, W, 2); r(c, '#233246', 0, 148, W, 5);
  // Heavy iron guardroom mullions framing the glass
  for (const x of [0, 102, 212, 314]) { r(c, '#10182b', x, 0, 6, 152); r(c, '#3b566f', x + 5, 0, 1, 148); }
  r(c, '#10182b', 0, 74, W, 6); r(c, '#435b76', 0, 79, W, 1);
}

export function paintWindowReflection(c: Pen, p: ActOneCutOptions, t: number, _dt: number): void {
  staticStrip(c, 'act1-window-reflect-bg-02', W, H, 0, windowReflectionBg);
  const stage: SessionStage = p.sessionStage ?? 0;
  const reduced = !!p.reduced;

  // Slow distant patrol / amber beacon reflection sweeping across rainy skyline
  if (!reduced) {
    const sweepX = mod(Math.floor(t * 0.045), W + 120) - 60;
    glow(c, stage >= 2 ? '#a85360' : '#4f8596', sweepX, 92, 48, 28, 0.14);
  }

  // Ghostly low-alpha reflection of the ACTUAL authentic characters & hanging lamp on wet glass!
  c.save();
  const lampX = 160 + (reduced ? 0 : Math.round(Math.sin(t / 1320) * 3));
  glow(c, '#d89b62', lampX, 34, 36, 16, 0.25);
  c.globalAlpha = 0.22;
  c.translate(-32, -8);
  drawInterviewMarat(c, reduced ? 0 : t, 0, false);
  drawInterviewDoctor(c, reduced ? 0 : t, 0, false, 0, !!p.doctorGlassesOff);
  c.restore();

  if (p.recording !== false && (reduced || mod(t, 920) < 620)) {
    c.save(); c.globalAlpha = 0.55; r(c, '#e67c88', 159, 126, 3, 2); c.restore();
  }

  // Animated rain trails + beaded drops clinging to foreground glass
  const drops = 34 + stage * 12;
  for (let i = 0; i < drops; i++) {
    const n = rnd(i, 109);
    const x = 8 + (n % (W - 16));
    const speed = 0.018 + (i % 4) * 0.012;
    const y = reduced ? (n >>> 8) % 140 : mod((n >>> 8) % 140 + t * speed, 142);
    const len = 3 + (i % 5) * 2;
    c.save();
    c.globalAlpha = i % 3 === 0 ? 0.45 : 0.26;
    r(c, i % 4 === 0 ? '#9ab6c2' : '#58748a', x, y, 1, Math.min(len, 144 - y));
    if (i % 5 === 0) r(c, '#c4d8de', x, Math.min(143, y + len), 2, 1);
    c.restore();
  }

  paintMoodGrade(c, p.moodGrade, stage, p.recording === false);
}
