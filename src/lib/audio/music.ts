// Generative music. It never loops: chords wander along a small map, the tune keeps reworking a motif it made up itself.
// Code health is the tape quality. Dirty code: muffled, wobbly, a few notes and crackle. Clean code: open, steady, full band.
import { clamp, type Destination, type Engine, note, Voice } from './engine';
import { texture } from './loops';
import type { MusicScene } from './types';

interface Chord {
  bass: number;
  voices: readonly number[];
  next: readonly ChordName[];
}
type ChordName = 'D' | 'Bm' | 'G' | 'A' | 'Em' | 'D/F#';
/** Only the bass may leave D major pentatonic. The voices never do, so every combo note fits every chord. */
export const CHORDS: Record<ChordName, Chord> = {
  D: { bass: -24, voices: [-17, -12, -10, -8], next: ['G', 'Bm', 'Em'] },
  Bm: { bass: -27, voices: [-17, -15, -12, -8], next: ['G', 'Em', 'A'] },
  G: { bass: -31, voices: [-15, -12, -8, -5], next: ['D', 'A', 'D/F#', 'Em'] },
  A: { bass: -29, voices: [-17, -15, -12, -10], next: ['D', 'Bm', 'G'] },
  Em: { bass: -22, voices: [-15, -12, -10, -5], next: ['A', 'G'] },
  'D/F#': { bass: -20, voices: [-17, -15, -12, -10], next: ['G', 'Em'] },
};
/** Notes the tune may use, A4 to F#6. */
export const TUNE = [-5, -3, 0, 2, 4, 7, 9, 12, 14, 16];

const SCENES = {
  /** No project is open, so health does not matter here: warm, slow and without drums. */
  office: { bpm: 66, health: 0.72, drums: 0, busy: 0.75 },
  workspace: { bpm: 78, health: undefined, drums: 1, busy: 1 },
} as const;

const BAR = 8; // steps are eighth notes
const PHRASE = 2 * BAR;
const AHEAD = 1.2; // seconds of notes that are always already scheduled: survives a slow frame

const chance = (p: number) => Math.random() < p;
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
/** 0 below `from`, 1 above `to`. */
const rise = (x: number, from: number, to: number) => clamp((x - from) / (to - from));

/** Two bars: which step plays which rung of TUNE. Mostly small moves, notes on the beat more often than off it. */
export type Motif = (number | null)[];
export function newMotif(): Motif {
  let rung = 3 + Math.floor(Math.random() * 3);
  return Array.from({ length: PHRASE }, (_, step) => {
    if (step > 11 || !chance(step % 4 === 0 ? 0.75 : step % 2 === 0 ? 0.42 : 0.2)) return null;
    rung = clamp(rung + pick([-2, -1, -1, 1, 1, 2]), 0, TUNE.length - 1);
    return rung;
  });
}
/** The same idea said slightly differently. */
export function rework(motif: Motif): Motif {
  const shift = pick([0, 0, 1, -1]);
  return motif.map((rung) => (rung === null ? (chance(0.05) ? 4 : null) : chance(0.12) ? null : clamp(rung + shift, 0, TUNE.length - 1)));
}

export class Music {
  private scene: MusicScene = 'off';
  /** What the listener hears now; it follows `target` over a few seconds. */
  private health = 1;
  private target = 1;
  private next = 0;
  private step = 0;
  private chord: ChordName = 'D';
  private motif = newMotif();
  private phrases = 0;
  /** Sources that run all the time while music plays: record crackle and the two wobbles of the tape. */
  private standing: AudioScheduledSourceNode[] = [];

  private readonly fader: GainNode;
  private readonly tape: BiquadFilterNode;
  private readonly wobble: GainNode;
  private readonly warmth: BiquadFilterNode;
  private readonly crackle: GainNode;
  private readonly echo: DelayNode;
  /** Shared pan positions, so that single notes need no panner of their own. */
  private readonly left: Destination;
  private readonly middle: Destination;
  private readonly right: Destination;
  private readonly pads: Destination;

  constructor(private readonly e: Engine) {
    const { ctx } = e;
    this.fader = new GainNode(ctx, { gain: 0 });
    this.tape = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 12000, Q: 0.4 });
    this.warmth = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: 0.3 });
    this.crackle = new GainNode(ctx, { gain: 0 });
    // Tape: everything runs through a delay of about 8 ms whose length wanders, which bends the pitch of the whole band.
    const reel = new DelayNode(ctx, { maxDelayTime: 0.05, delayTime: 0.008 });
    this.wobble = new GainNode(ctx, { gain: 0 });
    this.wobble.connect(reel.delayTime);
    this.warmth.connect(this.tape).connect(reel).connect(this.fader).connect(e.buses.music.dry);
    this.crackle.connect(this.fader);
    // A dark echo gives the band its own space. The room stays free, and asleep, for rewards.
    this.echo = new DelayNode(ctx, { maxDelayTime: 2, delayTime: 1.2 });
    const dark = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1700, Q: 0.3 });
    const again = new GainNode(ctx, { gain: 0.32 });
    reel.connect(this.echo).connect(dark).connect(again).connect(this.echo);
    dark.connect(new GainNode(ctx, { gain: 0.24 })).connect(this.fader);

    const lane = (pan: number): Destination => {
      const at = new StereoPannerNode(ctx, { pan });
      at.connect(this.tape);
      return { dry: at, wet: at };
    };
    this.left = lane(-0.4);
    this.middle = lane(0);
    this.right = lane(0.4);
    this.pads = { dry: this.warmth, wet: this.warmth };
  }

  get playing() {
    return this.scene !== 'off';
  }

  setScene(scene: MusicScene) {
    if (scene === this.scene) return;
    const starting = this.scene === 'off';
    this.scene = scene;
    this.glide(this.fader.gain, scene === 'off' ? 0 : 1.4, scene === 'off' ? 0.5 : 1.2);
    if (scene === 'off') return this.rest();
    if (starting) this.health = this.goal();
    this.colour(starting ? 0.01 : 1.6);
  }

  setClarity(clarity: number) {
    if (clamp(clarity) === this.target) return;
    this.target = clamp(clarity);
    if (this.playing) this.colour(1.6);
  }

  /** Stops all standing work. Notes that are already scheduled fade with the bus. The next start opens on the home chord. */
  rest() {
    for (const source of this.standing) source.stop(this.e.ctx.currentTime + 2);
    this.standing = [];
    this.next = this.step = 0;
  }

  /** Call a few times a second. Notes are placed on the audio clock, so late calls are not heard. */
  tick() {
    if (this.scene === 'off') return;
    const { currentTime } = this.e.ctx;
    if (this.next < currentTime) this.next = currentTime + 0.12;
    if (!this.standing.length) this.start();
    const eighth = 30 / SCENES[this.scene].bpm;
    while (this.next < currentTime + AHEAD) {
      this.play(this.next, eighth);
      // Lazy off-beats: the first of each pair is held a little longer.
      this.next += eighth * (this.step % 2 === 0 ? 1.12 : 0.88);
      this.step++;
    }
  }

  private goal() {
    return this.scene === 'off' ? this.target : (SCENES[this.scene].health ?? this.target);
  }

  private glide(param: AudioParam, value: number, seconds: number) {
    param.setTargetAtTime(value, this.e.ctx.currentTime, seconds);
  }

  private colour(seconds: number) {
    const h = this.goal();
    this.glide(this.tape.frequency, 480 * 30 ** h, seconds);
    this.glide(this.warmth.frequency, 400 * 7 ** h, seconds);
    this.glide(this.wobble.gain, 0.0003 + 0.0032 * (1 - h) ** 1.5, seconds);
    this.glide(this.crackle.gain, 0.08 * (1 - h) ** 2, seconds);
    if (this.scene !== 'off') this.glide(this.echo.delayTime, 90 / SCENES[this.scene].bpm, seconds);
  }

  private start() {
    const { ctx } = this.e;
    const dust = new AudioBufferSourceNode(ctx, { buffer: texture(this.e, 'vinyl'), loop: true });
    const wow = new OscillatorNode(ctx, { frequency: 0.55 });
    const flutter = new OscillatorNode(ctx, { frequency: 4.3 });
    dust.connect(this.crackle);
    wow.connect(this.wobble);
    flutter.connect(new GainNode(ctx, { gain: 0.05 })).connect(this.wobble);
    this.standing = [dust, wow, flutter];
    for (const source of this.standing) source.start();
  }

  private voice(t: number, to: Destination, gain: number) {
    return new Voice(this.e, to, t, { gain });
  }

  private play(t: number, eighth: number) {
    const scene = SCENES[this.scene === 'office' ? 'office' : 'workspace'];
    const h = (this.health += (this.goal() - this.health) * 0.13);
    const at = this.step % PHRASE;
    const beat = at % BAR;
    const { left, middle, right } = this;

    if (at === 0) {
      this.chord = this.step === 0 ? 'D' : pick(CHORDS[this.chord].next);
      this.phrases++;
      this.motif = this.phrases % 8 === 1 ? newMotif() : rework(this.motif);
      this.pad(t, eighth * PHRASE, h);
    }
    const chord = CHORDS[this.chord];

    // Bass: the root, sometimes with a soft push into the second bar.
    if (at === 0 || (at === BAR && chance(0.7)) || (at === BAR + 5 && chance(0.35 * h))) {
      const v = this.voice(t, middle, 0.22);
      v.tone(note(chord.bass), 1, 1.7, { a: 0.02 }).tone(note(chord.bass + 12), 0.3, 0.9, { a: 0.02, type: 'triangle' }).done();
    }

    // Electric piano: loose, slightly rolled chords.
    const comp = at === 0 ? 0.9 : beat === 3 ? 0.5 : beat === 6 ? 0.35 : at === BAR ? 0.4 : 0;
    if (chance(comp * rise(h, 0.1, 0.55) * scene.busy)) {
      const soft = (at === 0 ? 0.075 : 0.055) * (0.85 + Math.random() * 0.3);
      chord.voices.forEach((n, i) => {
        const v = this.voice(t + i * 0.016 + Math.random() * 0.008, i % 2 ? left : right, soft);
        v.fm(note(n), 1, 0.6 + 1.3 * h, 1, 2, { a: 0.004 }).tone(note(n + 24), 0.05 * h, 0.5).done();
      });
    }

    // The tune rests every fourth phrase. Silence is what keeps it from getting old.
    const rung = this.motif[at];
    if (rung != null && this.phrases % 4 !== 0 && chance((0.2 + 0.8 * rise(h, 0.15, 0.7)) * scene.busy)) {
      const v = this.voice(t + Math.random() * 0.012, middle, 0.12 * (beat % 4 === 0 ? 1 : 0.78));
      v.fm(note(TUNE[rung]!), 2, 0.4 + 1.1 * h, 1, 1.4, { a: 0.005 }).tone(note(TUNE[rung]! + 12), 0.14 * h, 0.7).done();
    }

    // Kalimba figures join when more than half of the code is clean, bells when nearly all of it is.
    const sparkle = rise(h, 0.5, 0.9);
    if (sparkle > 0 && this.phrases % 4 !== 2 && chance((beat % 2 === 0 ? 0.55 : 0.8) * scene.busy)) {
      const n = chord.voices[(at * 3 + (at >> 2)) % 4]! + (h > 0.8 && chance(0.4) ? 24 : 12);
      this.voice(t, at % 2 ? left : right, 0.085 * sparkle).mallet(note(n), 1, 0.55).done();
    }
    if (at === 0 && h > 0.85 && chance(0.7)) this.voice(t + eighth * 2, left, 0.05).bell(note(pick([12, 19, 21, 24])), 1, 2.6, 0.8).done();

    if (scene.drums) this.drums(t, at, h);
  }

  private pad(t: number, length: number, h: number) {
    CHORDS[this.chord].voices.forEach((n, i) => {
      const v = this.voice(t, this.pads, 0.03 + 0.012 * (1 - h));
      const o = { type: 'sawtooth', a: length * 0.3, hold: length * 0.55 } as const;
      const off = 1.0015 + 0.0008 * i;
      v.tone(note(n) * off, 0.6, 2.4, o).tone(note(n) / off, 0.6, 2.4, o).done();
    });
  }

  /** A soft, half-asleep beat that gives the workspace its pulse. */
  private drums(t: number, at: number, h: number) {
    const level = rise(h, 0.4, 0.85);
    if (level === 0) return;
    const beat = at % BAR;
    if (beat === 0 || (beat === 5 && chance(0.6))) this.voice(t, this.middle, 0.24 * level).tone(105, 1, 0.3, { to: 47, glide: 0.07 }).done();
    if (beat === 2 || beat === 6) this.voice(t, this.middle, 0.085 * level).hiss(1900, 1, 0.13, { q: 0.9 }).tone(196, 0.5, 0.07).done();
    if (chance(0.85)) this.voice(t, this.left, 0.045 * level * (beat % 2 ? 0.6 : 1)).hiss(8200, 1, 0.055, { type: 'highpass' }).done();
  }
}
