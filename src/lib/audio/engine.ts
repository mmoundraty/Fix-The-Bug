// The audio graph, and the small toolbox every sound is built from.
//
//   voice ──┬── dry ──> bus (music, sfx, ui) ──┐
//           └── wet ──> the same bus ──> room ─┴─> limiter ──> soft clip ──> speakers
import type { Volumes } from './types';

/** Everything tuned, music included, lives in D major pentatonic. Notes are counted in semitones from D5. */
export const note = (semitones: number) => 587.3295 * 2 ** (semitones / 12);

export const clamp = (x: number, lo = 0, hi = 1) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo);
/** Around 1, up to `amount` either way. Only for handling sounds: anything tuned stays exact. */
export const vary = (amount: number) => 1 + amount * (Math.random() * 2 - 1);

/**
 * Recordings: public/audio/<group>-<take>.wav, sources in docs/AUDIO_DIRECTION.md.
 * [takes, pitch (Hz) and length (s) of the noise burst that stands in while a file is missing or cannot be decoded]
 */
export const TAKES = {
  key: [4, 2400, 0.06],
  thock: [2, 260, 0.08],
  clack: [2, 1500, 0.05],
  latch: [3, 1800, 0.05],
  metal: [1, 5000, 0.12],
  swap: [1, 2400, 0.08],
  stamp: [2, 380, 0.12],
  land: [1, 320, 0.2],
  coin: [3, 8000, 0.12],
  coins: [1, 8000, 0.3],
  squish: [1, 1100, 0.2],
  card: [2, 1500, 0.09],
  knock: [1, 600, 0.05],
  paper: [1, 4500, 0.16],
  tick: [2, 2200, 0.015],
} as const satisfies Record<string, readonly [takes: number, pitch: number, length: number]>;
export type Group = keyof typeof TAKES;

export type BusName = keyof Volumes;
export interface Destination {
  dry: AudioNode;
  wet: AudioNode;
}
interface Bus extends Destination {
  dry: GainNode;
  wet: GainNode;
  level: number;
}

const LIMITER = { threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.14 };
/** Browsers add make-up gain to a compressor. This is the inverse for LIMITER, so quiet sounds pass at their own level. */
const MAKEUP = 0.689;

/** Straight up to 0.75, then bends over and never passes 0.94, whatever arrives. */
function softClip() {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1;
    const over = Math.abs(x) - 0.75;
    curve[i] = over > 0 ? Math.sign(x) * (0.75 + 0.25 * Math.tanh(over / 0.25)) : x;
  }
  return curve;
}

/** A small warm room: noise that fades over 1.3 s and gets darker on the way. */
function room(ctx: BaseAudioContext) {
  const length = Math.round(1.3 * ctx.sampleRate);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    const fade = Math.exp(-6.9 / length);
    let smooth = 0;
    let level = 1;
    for (let i = 0; i < length; i++) {
      const left = 1 - i / length;
      smooth += (Math.random() * 2 - 1 - smooth) * (0.05 + 0.5 * left * left * left);
      level *= fade;
      data[i] = smooth * level * Math.min(1, i / 300);
    }
  }
  return buffer;
}

function whiteNoise(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** What the engine remembers about one sound so that it never becomes a machine gun. */
export interface Pace {
  /** Not before this moment. */
  next: number;
  /** How much it has been heard lately. Falls back to zero within a few seconds of rest. */
  heat: number;
  heard: number;
}
/**
 * When a sound may start, or undefined if it has to be skipped. Starts are at least `gap` seconds apart;
 * a sound that comes too early is moved back by up to `wait` seconds, which turns a pile-up into a quick run.
 */
export function admit(pace: Pace, now: number, gap: number, wait = 0) {
  const at = Math.max(now, pace.next);
  if (at - now > wait) return undefined;
  pace.next = at + gap;
  pace.heat = pace.heat * Math.exp((pace.heard - at) / 2.5) + 1;
  pace.heard = at;
  return at;
}

export class Engine {
  readonly buses: Record<BusName, Bus>;
  /** Continuous sounds sit in the sfx bus behind their own gain, so a ding can push them down for a moment. */
  readonly loops: GainNode;
  readonly noise: AudioBuffer;
  readonly out: GainNode;
  readonly paces = new Map<string, Pace>();
  /** Baked loop textures, see loops.ts. */
  readonly textures = new Map<string, AudioBuffer>();
  /** Sound effects that are audible right now. Music is not counted. */
  voices = 0;
  /** Called with a bus name when its volume reaches zero, so its loops and music can stop working. */
  onMute?: (bus: BusName) => void;

  private readonly takes = new Map<string, AudioBuffer>();
  private readonly lastTake = new Map<Group, number>();
  private readonly ducked: GainNode;
  private readonly reverb: ConvolverNode;

  constructor(readonly ctx: BaseAudioContext) {
    // Browsers start a compressor as if it had been squeezing hard, which would swallow the first sound of the game.
    // With a slow attack that state never takes hold, and 60 ms later it is gone.
    const limiter = new DynamicsCompressorNode(ctx, { ...LIMITER, attack: 1 });
    limiter.attack.setValueAtTime(LIMITER.attack, 0.06);
    this.out = new GainNode(ctx);
    this.out
      .connect(limiter)
      .connect(new GainNode(ctx, { gain: MAKEUP }))
      .connect(new WaveShaperNode(ctx, { curve: softClip() }))
      .connect(ctx.destination);
    this.reverb = new ConvolverNode(ctx);
    this.reverb.connect(this.out);

    this.ducked = new GainNode(ctx);
    this.ducked.connect(this.out);
    const bus = (into: AudioNode): Bus => {
      const made = { dry: new GainNode(ctx, { gain: 0 }), wet: new GainNode(ctx, { gain: 0 }), level: 0 };
      made.dry.connect(into);
      made.wet.connect(this.reverb);
      return made;
    };
    this.buses = { music: bus(this.ducked), sfx: bus(this.out), ui: bus(this.out) };
    this.loops = new GainNode(ctx);
    this.loops.connect(this.buses.sfx.dry);
    this.noise = whiteNoise(ctx);
  }

  setVolumes(volumes: Volumes) {
    const now = this.ctx.currentTime;
    for (const name of ['music', 'sfx', 'ui'] as const) {
      const bus = this.buses[name];
      const level = clamp(volumes[name]);
      if (level === bus.level) continue;
      bus.level = level;
      // Squared, so the middle of a slider sounds like half as loud.
      for (const { gain } of [bus.dry, bus.wet]) {
        // Before the clock runs there is nothing to smooth, and a glide would swallow the attack of the very first sound.
        if (now === 0) gain.value = level ** 2;
        else gain.setTargetAtTime(level ** 2, now, 0.03);
      }
      if (level === 0) this.onMute?.(name);
    }
  }

  /** Music and loops step back at time `t` while something important is said. */
  duck(t: number, depth: number, hold: number) {
    for (const { gain } of [this.ducked, this.loops]) {
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(depth, t, 0.03);
      gain.setTargetAtTime(1, t + hold, 0.35);
    }
  }

  /** Everything the first click should not have to wait for: the room and the recordings. */
  async load() {
    this.reverb.buffer = room(this.ctx);
    const files = Object.entries(TAKES).flatMap(([group, [takes]]) => Array.from({ length: takes }, (_, i) => `${group}-${i + 1}`));
    await Promise.all(
      files.map(async (file) => {
        try {
          const response = await fetch(`/audio/${file}.wav`);
          if (response.ok) this.takes.set(file, await this.ctx.decodeAudioData(await response.arrayBuffer()));
        } catch {
          // Offline or undecodable: the stand-in noise burst keeps carrying this sound.
        }
      }),
    );
  }
  get loaded() {
    return this.takes.size;
  }

  /** A random take, never the same one twice in a row. */
  take(group: Group) {
    const count: number = TAKES[group][0];
    const last = this.lastTake.get(group) ?? 0;
    const next = count === 1 ? 1 : ((last + Math.floor(Math.random() * (count - 1))) % count) + 1;
    this.lastTake.set(group, next);
    return this.takes.get(`${group}-${next}`);
  }
}

interface Layer {
  /** Seconds after the start of the sound. */
  at?: number;
  /** Attack in seconds. */
  a?: number;
  /** Seconds at full level before the decay starts. */
  hold?: number;
}
interface Tone extends Layer {
  type?: OscillatorType;
  /** Glide to this pitch within `glide` seconds. */
  to?: number;
  glide?: number;
}
interface Noise extends Layer {
  type?: BiquadFilterType;
  to?: number;
  glide?: number;
  q?: number;
}
interface Take {
  at?: number;
  rate?: number;
  /** Lowpass, to make a recording duller. */
  lp?: number;
  /** Fade out after this many seconds. */
  cut?: number;
}

/** One sound. Layers are added with chained calls; `done()` unplugs everything after the last one ends. */
export class Voice {
  readonly out: GainNode;
  readonly pan?: StereoPannerNode;
  private readonly tail: AudioNode[] = [];
  private last?: AudioScheduledSourceNode;
  private end = 0;

  constructor(
    readonly e: Engine,
    to: Destination,
    /** Start, on the audio clock. Slightly in the future, so that no attack is cut short. */
    readonly t: number,
    { gain = 1, pan, wet = 0 }: { gain?: number; pan?: number; wet?: number } = {},
    /** Multiplies every pitch in this sound. */
    readonly pitch = 1,
  ) {
    const { ctx } = e;
    let last: AudioNode = (this.out = new GainNode(ctx, { gain }));
    this.tail.push(last);
    if (pan !== undefined) {
      last = this.out.connect((this.pan = new StereoPannerNode(ctx, { pan: clamp(pan, -1, 1) })));
      this.tail.push(last);
    }
    last.connect(to.dry);
    if (wet > 0) {
      const send = new GainNode(ctx, { gain: wet });
      last.connect(send).connect(to.wet);
      this.tail.push(send);
    }
  }

  /** An oscillator whose level falls by 60 dB in `d` seconds. */
  tone(f: number, g: number, d: number, o: Tone = {}) {
    // Partials this high are shrill where they are audible at all.
    if (f * this.pitch > 15000) return this;
    const osc = new OscillatorNode(this.e.ctx, { type: o.type ?? 'sine', frequency: f * this.pitch });
    this.glide(osc.frequency, f, d, o);
    this.shape(osc, g, d, o);
    return this;
  }

  /** Two sines, one bending the other: soft electric pianos and small robots. `index` fades faster than the level. */
  fm(f: number, ratio: number, index: number, g: number, d: number, o: Tone = {}) {
    const { ctx } = this.e;
    const t = this.t + (o.at ?? 0);
    const carrier = new OscillatorNode(ctx, { frequency: f * this.pitch });
    const modulator = new OscillatorNode(ctx, { frequency: f * ratio * this.pitch });
    const depth = new GainNode(ctx, { gain: index * f * ratio * this.pitch });
    this.glide(carrier.frequency, f, d, o);
    this.glide(modulator.frequency, f * ratio, d, { ...o, to: o.to && o.to * ratio });
    depth.gain.setTargetAtTime(0, t, d / 14);
    modulator.connect(depth).connect(carrier.frequency);
    const end = this.shape(carrier, g, d, o);
    modulator.start(t);
    modulator.stop(end);
    return this;
  }

  /** Filtered noise: air, grit, friction. */
  hiss(f: number, g: number, d: number, o: Noise = {}) {
    const { ctx, noise } = this.e;
    const source = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
    const filter = new BiquadFilterNode(ctx, { type: o.type ?? 'bandpass', frequency: Math.min(15000, f * this.pitch), Q: o.q ?? 0.8 });
    this.glide(filter.frequency, f, d, o);
    this.shape(source, g, d, o, filter, Math.random() * 1.9);
    return this;
  }

  /** A struck bar of glass or metal. `metal` 0..1 adds the bright partials. */
  bell(f: number, g: number, d: number, metal = 0.5, at = 0) {
    return this.tone(f, g, d, { at })
      .tone(f * 2, g * 0.26, d * 0.55, { at })
      .tone(f * 3.01, g * 0.16 * metal, d * 0.28, { at })
      .tone(f * 5.42, g * 0.1 * metal, d * 0.1, { at });
  }

  /** A wooden bar struck with a soft mallet. */
  mallet(f: number, g: number, d: number, at = 0) {
    return this.tone(f, g, d, { at })
      .tone(f * 3.98, g * 0.2, d * 0.22, { at })
      .tone(f * 9.9, g * 0.05, d * 0.07, { at });
  }

  /** One of the recordings, or its stand-in. */
  play(group: Group, g: number, o: Take = {}) {
    const { ctx } = this.e;
    const buffer = this.e.take(group);
    const [, f, d] = TAKES[group];
    if (!buffer) return this.hiss(f * (o.rate ?? 1), g * 0.7, o.cut ? Math.min(d, o.cut) : d, { at: o.at, a: 0.001 });
    const t = this.t + (o.at ?? 0);
    // A coin two octaves up is no longer a coin: recordings follow a rising ladder only part of the way.
    const rate = (o.rate ?? 1) * this.pitch ** 0.4;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    const amp = new GainNode(ctx, { gain: g });
    if (o.lp) source.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: o.lp, Q: 0.5 })).connect(amp);
    else source.connect(amp);
    amp.connect(this.out);
    let end = t + buffer.duration / rate;
    if (o.cut && t + o.cut < end) {
      amp.gain.setTargetAtTime(0, t + o.cut, 0.006);
      end = Math.min(end, t + o.cut + 0.05);
    }
    this.start(source, t, end);
    return this;
  }

  done(ended?: () => void) {
    const { last } = this;
    const unplug = () => {
      for (const node of this.tail) node.disconnect();
      ended?.();
    };
    if (last) last.onended = unplug;
    else unplug();
  }

  private glide(param: AudioParam, from: number, d: number, o: { at?: number; to?: number; glide?: number }) {
    if (!o.to) return;
    const t = this.t + (o.at ?? 0);
    param.setValueAtTime(Math.min(15000, from * this.pitch), t);
    param.exponentialRampToValueAtTime(Math.min(15000, o.to * this.pitch), t + (o.glide ?? d));
  }

  private shape(source: AudioScheduledSourceNode, g: number, d: number, o: Layer, filter?: AudioNode, offset?: number) {
    const t = this.t + (o.at ?? 0);
    const peak = t + (o.a ?? 0.002);
    const amp = new GainNode(this.e.ctx, { gain: 0 });
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(g, peak);
    amp.gain.setTargetAtTime(0, peak + (o.hold ?? 0), d / 6.9);
    (filter ? source.connect(filter) : source).connect(amp).connect(this.out);
    const end = peak + (o.hold ?? 0) + d;
    this.start(source, t, end, offset);
    return end;
  }

  private start(source: AudioScheduledSourceNode, t: number, end: number, offset?: number) {
    if (source instanceof AudioBufferSourceNode) source.start(t, offset);
    else source.start(t);
    source.stop(end);
    if (end > this.end) {
      this.end = end;
      this.last = source;
    }
  }
}
