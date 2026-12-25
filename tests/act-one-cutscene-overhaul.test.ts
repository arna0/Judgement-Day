import assert from 'node:assert/strict';
import test from 'node:test';
import { CUT_SHOTS } from '../src/types/contracts.ts';
import { dialogueGraph } from '../src/content/act-one.ts';
import { ACT_ONE_SHOTLIST, getActOneCutDirection } from '../src/content/act-one-direction.ts';
import {
  renderActOneCinematic,
  actOneEvidenceHotspot,
  type ActOneCutOptions,
} from '../src/act-one-cinematic.ts';
import { paintActOnePrologue } from '../src/act-one-scenes.ts';
import { paintFilterConversation, paintFilterTransition } from '../src/act-one-filter-staging.ts';
import { dialogueCadence, isActOneFxCue } from '../src/act-one-fx.ts';

function captureCut(opts: ActOneCutOptions): string {
  const out: string[] = [];
  const ctx = {
    canvas: { width: 320, height: 180 },
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: false,
    save() {},
    restore() {},
    translate() {},
    scale() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    clip() {},
    fillRect(x: number, y: number, w: number, h: number) {
      assert.ok([x, y, w, h].every(Number.isInteger), `non-integer rect ${x},${y},${w},${h}`);
      out.push(`${this.fillStyle}:${Math.round(this.globalAlpha * 100)}:${x},${y},${w},${h}`);
    },
  };
  renderActOneCinematic(ctx as unknown as CanvasRenderingContext2D, opts);
  return out.join('|');
}

test('expanded 10-shot camera grammar eliminates static 4-shot monotony across Act I', () => {
  assert.equal(CUT_SHOTS.length, 10);
  for (const shot of ['ots_doctor', 'ots_marat', 'desk_confrontation', 'window_reflection'] as const) {
    assert.ok(CUT_SHOTS.includes(shot));
  }
  let wideCount = 0;
  let total = 0;
  let consecutiveDups = 0;
  for (const node of dialogueGraph) {
    let prev = '';
    node.lines.forEach((line, i) => {
      const dir = getActOneCutDirection(line, i);
      total++;
      if (dir.shot === 'wide_room') wideCount++;
      if (dir.shot === prev) consecutiveDups++;
      prev = dir.shot;
    });
  }
  assert.ok(wideCount / total < 0.2, `wide_room should be <20% of beats, got ${(wideCount / total * 100).toFixed(1)}%`);
  assert.equal(consecutiveDups, 0, 'authored shotlist should avoid back-to-back duplicate shots');
  assert.equal(Object.keys(ACT_ONE_SHOTLIST).length, dialogueGraph.length);
});

test('room visibly escalates across stages, mood grades, accumulating desk props, and persistent posture', () => {
  const stage0 = captureCut({
    direction: { shot: 'wide_room' },
    elapsedMs: 600,
    clockMs: 600,
    reduced: true,
    sessionStage: 0,
    moodGrade: 'cold',
    maratPosture: 'neutral',
    doctorPosture: 'neutral',
    deskEvidence: {},
  });
  const stage3 = captureCut({
    direction: { shot: 'wide_room' },
    elapsedMs: 600,
    clockMs: 600,
    reduced: true,
    sessionStage: 3,
    moodGrade: 'crisis',
    maratPosture: 'hunched',
    doctorPosture: 'leaning',
    deskEvidence: { medical: true, receipt: true, charm: true, folderOpen: true },
  });
  assert.notEqual(stage0, stage3, 'stage 3 crisis room with accumulated props must visually differ from intro');

  const docGlassesOn = captureCut({
    direction: { shot: 'ots_doctor' },
    elapsedMs: 500,
    clockMs: 500,
    reduced: true,
    doctorGlassesOff: false,
  });
  const docGlassesOff = captureCut({
    direction: { shot: 'ots_doctor' },
    elapsedMs: 500,
    clockMs: 500,
    reduced: true,
    doctorGlassesOff: true,
  });
  assert.notEqual(docGlassesOn, docGlassesOff, 'ots_doctor must reflect doctorGlassesOff state');
});

test('tactile evidence hotspots highlight distinct forensic details and react to focus', () => {
  const kinds = ['signature', 'medical', 'receipt', 'charm'] as const;
  const tags = new Set(kinds.map(k => actOneEvidenceHotspot(k).tag));
  assert.equal(tags.size, 4);
  const unfocused = captureCut({
    direction: { shot: 'insert_evidence' },
    elapsedMs: 700,
    clockMs: 700,
    reduced: true,
    evidence: 'receipt',
    evidenceFocused: false,
  });
  const focused = captureCut({
    direction: { shot: 'insert_evidence' },
    elapsedMs: 700,
    clockMs: 700,
    reduced: true,
    evidence: 'receipt',
    evidenceFocused: true,
  });
  assert.notEqual(unfocused, focused, 'focusing forensic evidence must visually highlight the clue');
});

test('cold-open prologue deck renders 3 visually distinct diegetic beats in integer pixels', () => {
  const paintBeat = (b: number) => {
    const out: string[] = [];
    const ctx = {
      fillStyle: '',
      globalAlpha: 1,
      imageSmoothingEnabled: false,
      save() {},
      restore() {},
      fillRect(x: number, y: number, w: number, h: number) {
        assert.ok([x, y, w, h].every(Number.isInteger));
        out.push(`${this.fillStyle}:${x},${y},${w},${h}`);
      },
    };
    paintActOnePrologue(ctx as unknown as CanvasRenderingContext2D, b, 30, true);
    return out.join('|');
  };
  const beats = [0, 1, 2].map(paintBeat);
  assert.equal(new Set(beats).size, 3, 'all 3 prologue beats must be visually distinct');
});

test('speaker voice envelopes use distinct waveforms and new splice/interrupt foley cues are registered', () => {
  const marat = dialogueCadence('Марат', 'а', 3)!;
  const doctor = dialogueCadence('Воронова', 'а', 3)!;
  const ada = dialogueCadence('Ада', 'а', 3)!;
  const term = dialogueCadence('Терминал', 'а', 3)!;
  assert.equal(new Set([marat.wave, doctor.wave, ada.wave, term.wave]).size, 4);
  assert.ok(isActOneFxCue('tape-splice'));
  assert.ok(isActOneFxCue('interrupt-cut'));
});

test('kiosk keycard handoff and playable escape hero coordinates render cleanly', () => {
  let rects = 0;
  const ctx = {
    canvas: { width: 384, height: 216 },
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: false,
    save() {},
    restore() {},
    translate() {},
    scale() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    clip() {},
    drawImage() {},
    fillRect(x: number, y: number, w: number, h: number) {
      assert.ok([x, y, w, h].every(Number.isInteger));
      rects++;
    },
  } as unknown as CanvasRenderingContext2D;
  paintFilterConversation(ctx, { age: 24, speaker: 'ada', talking: true, clock: 80, reduced: false, keycardSlide: 0.7 });
  assert.ok(rects > 40);

  let heroDrawnAt = -1;
  paintFilterTransition(ctx, {
    scene: 'escape',
    age: 190,
    clock: 400,
    chip: 'quiet',
    reduced: true,
    heroX: 312,
    heroFacing: 1,
    heroMotion: 18,
    paintHero(x) {
      heroDrawnAt = x;
    },
  });
  assert.equal(heroDrawnAt, 312, 'playable escape must honor player-controlled heroX');
});
