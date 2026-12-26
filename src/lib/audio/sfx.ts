// One recipe per sound. Handling sounds are real recordings with a synthetic body underneath and are a little
// different every time. Rewards are synthesized, exactly in tune, and never vary.
import { admit, clamp, type Engine, note, vary, Voice } from './engine';
import type { SfxName, SfxOptions } from './types';

interface Recipe {
  play: (v: Voice, variant: number) => void;
  gain: number;
  bus?: 'ui';
  /** How much of it reaches the room. */
  wet?: number;
  /** Random pitch and loudness per hit. Never set this on a tuned sound. */
  loose?: number;
  /** Shortest time between two starts, 45 ms unless stated. A range is drawn anew each time, so repeats never fall into a beat. */
  gap?: number | readonly [number, number];
  /** Play up to this much later rather than not at all: three lines finished at once become a quick run of notes. */
  wait?: number;
  /** How fast it steps back while it keeps repeating. */
  tire?: number;
  /** A ladder climbs freely up to this many semitones, 12 unless stated. From there on see `staircase`. */
  crest?: number;
  /** Push music and loops down to this level for this long. */
  duck?: [level: number, seconds: number];
}

const POP_NOTES = [-12, -10, -8, -5, -3, 0, 2];

/** Moves a sound across the room while it plays. */
function sweep(v: Voice, from: number, to: number, seconds: number) {
  v.pan?.pan.setValueAtTime(from, v.t);
  v.pan?.pan.linearRampToValueAtTime(to, v.t + seconds);
}

export const SFX: Record<SfxName, Recipe> = {
  // Interface
  hover: { bus: 'ui', gain: 0.14, loose: 0.08, tire: 0.08, play: (v) => v.play('tick', 1, { rate: 1.15 }) },
  press: {
    bus: 'ui',
    gain: 0.7,
    loose: 0.05,
    play: (v) => v.play('thock', 0.8).play('key', 0.4, { cut: 0.05 }).tone(170, 0.35, 0.07, { to: 90 }),
  },
  panel_open: {
    bus: 'ui',
    gain: 0.55,
    loose: 0.03,
    play: (v) =>
      v
        .play('paper', 0.35, { lp: 6000 })
        .hiss(450, 0.5, 0.18, { a: 0.05, to: 1700, q: 1 })
        .tone(note(-12), 0.16, 0.24, { a: 0.03, to: note(-5), glide: 0.11 }),
  },
  panel_close: {
    bus: 'ui',
    gain: 0.55,
    loose: 0.03,
    play: (v) =>
      v
        .hiss(1500, 0.45, 0.13, { a: 0.02, to: 380, q: 1 })
        .tone(note(-5), 0.16, 0.17, { a: 0.015, to: note(-12), glide: 0.09 })
        .play('thock', 0.35, { at: 0.07, rate: 0.85 }),
  },
  select_tool: {
    bus: 'ui',
    gain: 0.7,
    loose: 0.02,
    play: (v, head) =>
      v
        .play('clack', 0.5, { rate: 1.15 })
        .play('metal', 0.4, { at: 0.05, rate: 1 + 0.07 * head })
        .tone(note(0), 0.12, 0.14, { at: 0.05 }),
  },
  purchase: {
    bus: 'ui',
    gain: 0.85,
    wet: 0.12,
    play: (v) =>
      v
        .play('coins', 0.3, { cut: 0.32 })
        .play('land', 0.8, { at: 0.12, rate: 0.85 })
        .tone(130, 0.75, 0.3, { at: 0.17, to: 46, glide: 0.12 })
        .tone(note(-12), 0.1, 0.5, { at: 0.18 })
        .tone(note(-5), 0.08, 0.5, { at: 0.18 }),
  },
  error: {
    bus: 'ui',
    gain: 0.65,
    play: (v) =>
      v
        .play('knock', 0.4, { rate: 0.8, lp: 900 })
        .tone(208, 0.45, 0.1, { type: 'triangle', to: 196 })
        .play('knock', 0.4, { at: 0.1, rate: 0.7, lp: 800 })
        .tone(165, 0.45, 0.15, { type: 'triangle', at: 0.1, to: 155 }),
  },
  toast: { bus: 'ui', gain: 0.55, wet: 0.15, gap: 0.15, play: (v) => v.play('knock', 0.2, { rate: 1.5 }).mallet(note(7), 0.4, 0.35) },

  // Handling
  type: {
    gain: 0.5,
    loose: 0.07,
    gap: [0.03, 0.05],
    tire: 0.02,
    play: (v, tier) => {
      if (tier <= 0) v.play('key', 0.9, { rate: 0.92, lp: 2600 });
      else if (tier === 1) v.play('key', 0.45, { rate: 1.08 }).play('clack', 0.6, { rate: 1.1 });
      else if (tier === 2) v.play('thock', 0.75, { rate: 1.1 }).play('key', 0.35, { lp: 3600 });
      else v.play('thock', 0.6, { rate: 1.25 }).play('clack', 0.35, { rate: 1.3 }).tone(note(24), 0.05, 0.08);
    },
  },
  grab: { gain: 0.45, loose: 0.05, play: (v) => v.play('clack', 0.35, { rate: 1.45, cut: 0.03 }).tone(290, 0.4, 0.06, { to: 440 }) },
  drop: { gain: 0.45, loose: 0.05, play: (v) => v.play('knock', 0.6, { rate: 0.9, lp: 2600 }).tone(240, 0.45, 0.08, { to: 150 }) },
  // A crisp latch, the body a few milliseconds behind it, and a quiet fifth from the music's scale so it feels "right".
  snap: {
    gain: 0.8,
    wet: 0.1,
    loose: 0.02,
    play: (v) =>
      v
        .play('latch', 0.75)
        .play('thock', 0.6, { at: 0.014 })
        .tone(215, 0.7, 0.11, { at: 0.012, to: 92, glide: 0.05 })
        .tone(note(0), 0.14, 0.22, { at: 0.012 })
        .tone(note(7), 0.1, 0.18, { at: 0.012 }),
  },
  // Three bounces of a small spring.
  reject: {
    gain: 0.5,
    loose: 0.03,
    play: (v) =>
      v
        .play('knock', 0.4, { rate: 0.8, lp: 1200 })
        .tone(300, 0.5, 0.09, { to: 185, glide: 0.06 })
        .tone(185, 0.32, 0.09, { at: 0.06, to: 262, glide: 0.05 })
        .tone(250, 0.18, 0.12, { at: 0.12, to: 200, glide: 0.06 }),
  },
  // Asked for on nearly every frame, for minutes. Irregular spacing, off the frame grid, mostly soft with the odd fat one,
  // and stepping back the longer it goes on: popcorn, not a sewing machine.
  scrub_pop: {
    gain: 0.6,
    loose: 0.05,
    gap: [0.028, 0.115],
    tire: 0.02,
    play: (v) => {
      const at = Math.random() * 0.02;
      const size = Math.random() ** 2;
      const f = note(POP_NOTES[Math.floor(Math.random() * POP_NOTES.length)]!);
      v.tone(f * 0.6, 0.22 + 0.4 * size, 0.04 + 0.035 * size, { at, a: 0.0015, to: f, glide: 0.014 });
      if (Math.random() < 0.6) v.hiss(2200 + 2200 * Math.random(), 0.06 + 0.14 * size, 0.012, { at, a: 0.0008, q: 1.2 });
    },
  },
  connect: {
    gain: 0.8,
    wet: 0.15,
    play: (v) =>
      v
        .play('clack', 0.5)
        .tone(note(-24), 0.35, 0.2, { type: 'triangle', to: note(0), glide: 0.13 })
        .hiss(900, 0.22, 0.22, { a: 0.02, to: 5200, q: 2 })
        .tone(note(0), 0.22, 0.45, { at: 0.12, a: 0.01 })
        .tone(note(7), 0.16, 0.45, { at: 0.12, a: 0.01 }),
  },
  weld_seal: {
    gain: 0.7,
    wet: 0.2,
    play: (v) =>
      v
        .hiss(5200, 0.35, 0.2, { to: 900, q: 0.7 })
        .play('metal', 0.45, { at: 0.1, rate: 0.85 })
        .bell(note(7), 0.25, 0.6, 1, 0.1)
        .tone(130, 0.5, 0.15, { at: 0.1, to: 70 }),
  },
  rotate_tick: {
    gain: 0.45,
    loose: 0.04,
    gap: 0.035,
    play: (v) => v.play('tick', 0.45, { rate: 0.8 }).play('clack', 0.3, { rate: 0.75, cut: 0.02 }).tone(230, 0.4, 0.04, { to: 170 }),
  },
  // The recording has both halves: out at 0, in at 0.17 s.
  swap: {
    gain: 0.7,
    loose: 0.03,
    play: (v) =>
      v
        .play('swap', 0.8)
        .hiss(700, 0.2, 0.12, { at: 0.04, a: 0.05, to: 1800 })
        .play('thock', 0.55, { at: 0.17 })
        .tone(170, 0.55, 0.11, { at: 0.17, to: 85 }),
  },
  fling: {
    gain: 0.6,
    loose: 0.06,
    play: (v) => {
      const side = v.pan?.pan.value || 0.7;
      sweep(v, side * 0.1, side, 0.28);
      v.hiss(420, 0.9, 0.16, { a: 0.09, to: 2600, glide: 0.1, q: 1.1 })
        .hiss(2600, 0.7, 0.34, { at: 0.08, a: 0.03, to: 600, q: 1.2 })
        .tone(520, 0.16, 0.26, { a: 0.03, to: 210 });
    },
  },
  sort: { gain: 0.6, loose: 0.05, play: (v) => v.play('card', 0.8).tone(note(-5), 0.12, 0.12, { at: 0.056 }) },
  lock: {
    gain: 0.6,
    loose: 0.02,
    play: (v) =>
      v
        .play('metal', 0.6, { rate: 0.95 })
        .play('latch', 0.6, { at: 0.075, rate: 0.85 })
        .tone(155, 0.5, 0.1, { at: 0.078, to: 90 }),
  },
  slide: {
    gain: 0.45,
    loose: 0.06,
    gap: 0.08,
    play: (v) =>
      v
        .hiss(1300, 0.4, 0.14, { a: 0.025, to: 1900, q: 1.4 })
        .hiss(320, 0.3, 0.12, { a: 0.02 })
        .play('tick', 0.3, { at: 0.11, rate: 0.7 }),
  },
  squash: {
    gain: 0.7,
    loose: 0.05,
    play: (v) =>
      v
        .tone(1100, 0.2, 0.07, { a: 0.004, to: 1900, glide: 0.05 })
        .tone(1900, 0.16, 0.05, { at: 0.05, to: 500, glide: 0.045 })
        .play('squish', 0.7, { at: 0.085, rate: 1.2, cut: 0.26 })
        .tone(190, 0.7, 0.18, { at: 0.09, to: 55, glide: 0.09 }),
  },
  stamp: {
    gain: 0.9,
    wet: 0.08,
    loose: 0.02,
    play: (v) => v.play('stamp', 0.85).tone(165, 0.8, 0.18, { to: 52, glide: 0.08 }).hiss(1800, 0.12, 0.03),
  },

  // Machines and tests
  compile: {
    gain: 0.45,
    play: (v) => {
      v.play('clack', 0.5)
        .fm(180, 0.5, 1.6, 0.3, 0.65, { a: 0.05, to: 360, glide: 0.35 })
        .hiss(500, 0.35, 0.6, { a: 0.08, to: 1700, glide: 0.35, q: 1.5 });
      for (let i = 0; i < 6; i++) v.play('tick', 0.18, { at: 0.1 + i * 0.062, rate: 0.9 + i * 0.05 });
    },
  },
  // Also marks finished lines while the brush is still going. The short dip lets even a quiet one through.
  test_pass: {
    gain: 0.5,
    wet: 0.22,
    wait: 0.1,
    tire: 0.03,
    duck: [0.5, 0.12],
    play: (v) => v.bell(note(0), 0.6, 0.55, 0.7).hiss(6000, 0.08, 0.012),
  },
  test_fail: {
    gain: 0.45,
    play: (v) => v.play('knock', 0.5, { rate: 0.6, lp: 700 }).mallet(note(-24), 0.7, 0.4).tone(note(-21), 0.2, 0.25),
  },
  all_green: {
    gain: 0.6,
    wet: 0.45,
    duck: [0.35, 0.9],
    play: (v) => {
      [0, 7, 12, 16, 19].forEach((n, i) => v.bell(note(n), 0.42 - i * 0.04, 1.2 + i * 0.12, 0.6, i * 0.055));
      v.tone(note(-12), 0.25, 1.2, { a: 0.02 }).tone(note(-5), 0.18, 1.2, { a: 0.02 }).hiss(3000, 0.1, 0.6, { a: 0.2, to: 9000 });
    },
  },

  // Rewards
  part_clean: {
    gain: 0.5,
    crest: 0,
    wet: 0.35,
    duck: [0.6, 0.2],
    play: (v) => v.bell(note(12), 0.6, 1.1, 0.9).tone(note(0), 0.22, 0.5).hiss(7000, 0.1, 0.018),
  },
  file_clean: {
    gain: 0.5,
    wet: 0.6,
    duck: [0.4, 0.8],
    play: (v) =>
      v
        .bell(note(12), 0.5, 1.7, 0.8)
        .bell(note(19), 0.34, 1.6, 0.5, 0.075)
        .bell(note(24), 0.24, 1.5, 0.4, 0.15)
        .tone(note(0), 0.28, 1.2)
        .tone(note(-12), 0.22, 1.1, { a: 0.01 })
        .hiss(2500, 0.1, 0.6, { a: 0.15, to: 9000 }),
  },
  combo: { gain: 0.5, wet: 0.15, play: (v) => v.mallet(note(0), 0.6, 0.32).tone(note(12), 0.1, 0.14) },
  combo_lost: {
    gain: 0.4,
    wet: 0.15,
    play: (v) => v.mallet(note(-5), 0.45, 0.25).tone(note(-10), 0.45, 0.42, { at: 0.12, a: 0.006, to: note(-10.8) }),
  },
  coin: {
    gain: 0.5,
    crest: 0,
    wet: 0.12,
    gap: 0.06,
    wait: 0.12,
    tire: 0.03,
    play: (v) => v.play('coin', 0.45, { rate: vary(0.05), cut: 0.2 }).bell(note(12), 0.32, 0.32, 1).tone(note(19), 0.12, 0.16, { at: 0.03 }),
  },
  contract_done: {
    gain: 0.75,
    wet: 0.4,
    duck: [0.15, 1.7],
    play: (v) => {
      v.play('stamp', 0.7).tone(150, 0.7, 0.25, { to: 50, glide: 0.1 });
      // G, A, D: home. The tune climbs over it and lands on the same D as every other reward.
      const chords: [at: number, length: number, notes: number[]][] = [
        [0, 0.4, [-31, -19, -12, -3]],
        [0.17, 0.4, [-29, -17, -10, -5]],
        [0.34, 1.5, [-24, -17, -12, -8, -5]],
      ];
      for (const [at, length, notes] of chords) for (const n of notes) v.fm(note(n), 1, 1.4, 0.2, length, { at, a: 0.008 });
      [0, 2, 4, 7, 12].forEach((n, i) => v.bell(note(n), 0.3, i === 4 ? 1.7 : 0.5, 0.7, 0.34 + (i - 2) * 0.17));
      v.bell(note(19), 0.12, 1.4, 0.5, 0.76).play('coins', 0.4, { at: 0.72 }).hiss(2500, 0.09, 0.8, { at: 0.6, a: 0.2, to: 9000 });
    },
  },
  level_up: {
    gain: 0.57,
    wet: 0.4,
    duck: [0.25, 1],
    play: (v) => {
      [0, 2, 4, 7, 9].forEach((n, i) => v.mallet(note(n), 0.35, 0.22, i * 0.05));
      for (const n of [-24, -12, -5, 0, 4]) v.fm(note(n), 1, 1.6, 0.2, 1.3, { at: 0.26, a: 0.01 });
      v.bell(note(12), 0.35, 1.4, 0.7, 0.26).bell(note(14), 0.16, 1.2, 0.5, 0.36).hiss(1200, 0.14, 0.7, { a: 0.28, to: 8000 });
    },
  },
  achievement: {
    gain: 0.6,
    wet: 0.4,
    duck: [0.4, 0.7],
    play: (v) =>
      v
        .play('metal', 0.4)
        .bell(note(4), 0.36, 0.9, 0.6, 0.05)
        .bell(note(7), 0.36, 0.9, 0.6, 0.15)
        .bell(note(14), 0.34, 1.3, 0.6, 0.27)
        .tone(note(-12), 0.25, 1, { at: 0.05 })
        .tone(note(-5), 0.18, 1, { at: 0.15 }),
  },

  // The company: soft robot voices well under the player's own sounds, merged to one per second at most.
  agent_start: { gain: 0.16, wet: 0.2, gap: 0.9, play: (v) => v.fm(note(-5), 2, 1.2, 0.5, 0.12).fm(note(0), 2, 1.2, 0.5, 0.2, { at: 0.08 }) },
  agent_done: { gain: 0.18, wet: 0.25, gap: 0.9, play: (v) => v.fm(note(0), 2, 1, 0.5, 0.18).fm(note(7), 2, 1, 0.5, 0.4, { at: 0.09 }) },
  agent_fail: { gain: 0.18, wet: 0.2, gap: 0.9, play: (v) => v.fm(note(-3), 2, 1.4, 0.5, 0.18).fm(note(-8), 2, 1.8, 0.5, 0.34, { at: 0.11, to: note(-8.8) }) },
  agent_review: { gain: 0.18, wet: 0.2, gap: 0.9, play: (v) => v.fm(note(-5), 2, 1, 0.5, 0.15).fm(note(-3), 2, 1, 0.5, 0.32, { at: 0.14, to: note(2), glide: 0.12 }) },
  hotfix: {
    gain: 0.55,
    wet: 0.2,
    gap: 1,
    duck: [0.5, 0.4],
    play: (v) => {
      [9, 4, 9, 4].forEach((n, i) => v.mallet(note(n), 0.5, 0.18, i * 0.09));
      v.play('coin', 0.35, { at: 0.38 }).bell(note(12), 0.2, 0.4, 0.8, 0.38);
    },
  },
  sonar: {
    gain: 0.5,
    wet: 0.5,
    gap: 0.3,
    play: (v) => {
      sweep(v, -0.6, 0.6, 0.9);
      [0.55, 0.2, 0.07].forEach((g, i) => v.tone(note(7), g, 0.75, { at: i * 0.32, a: 0.006 }));
      v.tone(note(-5), 0.12, 0.6).hiss(300, 0.16, 0.7, { a: 0.25, to: 2800, q: 2 });
    },
  },
};

/**
 * Combos have no end, but hearing does. Past `crest` every step fades from its own pitch into the octave below it, and after
 * twelve semitones that octave has become the new starting point. Each note sounds higher than the one before, for ever.
 */
export function staircase(pitch: number, crest = 12): [semitones: number, level: number][] {
  if (pitch <= crest) return [[pitch, 1]];
  const past = (pitch - crest) % 12;
  const turn = (past / 12) * (Math.PI / 2);
  return past === 0 ? [[crest, 1]] : [[crest + past, Math.cos(turn)], [crest + past - 12, Math.sin(turn)]];
}

/** More sounds than this at once are only mush: the rest are skipped, except the big moments. */
const MAX_VOICES = 24;

export function playSfx(e: Engine, name: SfxName, { pitch = 0, gain = 1, pan = 0, variant = 0 }: SfxOptions = {}) {
  const recipe = SFX[name];
  const bus = e.buses[recipe.bus ?? 'sfx'];
  if (bus.level === 0 || (e.voices >= MAX_VOICES && !recipe.duck)) return;
  const pace = e.paces.get(name) ?? { next: 0, heat: 0, heard: 0 };
  e.paces.set(name, pace);
  const [least, most] = typeof recipe.gap === 'object' ? recipe.gap : [recipe.gap ?? 0.045, recipe.gap ?? 0.045];
  const at = admit(pace, e.ctx.currentTime, least + Math.random() * (most - least), recipe.wait);
  if (at === undefined) return;

  const loose = recipe.loose ?? 0;
  const bend = vary(loose);
  const level = (recipe.gain * clamp(gain) * (loose ? vary(0.18) : 1)) / (1 + (recipe.tire ?? 0) * (pace.heat - 1));
  for (const [semitones, share] of staircase(Number.isFinite(pitch) ? Math.max(-24, pitch) : 0, recipe.crest)) {
    const v = new Voice(e, bus, at + 0.004, { gain: level * share, pan, wet: recipe.wet }, 2 ** (semitones / 12) * bend);
    recipe.play(v, variant);
    e.voices++;
    v.done(() => e.voices--);
  }
  if (recipe.duck) e.duck(at, ...recipe.duck);
}
