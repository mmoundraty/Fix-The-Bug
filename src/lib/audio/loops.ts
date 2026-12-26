// Continuous sounds that follow the player's hand. Everything glides on the audio clock, so nothing clicks or steps.
import { clamp, type Engine, note } from './engine';
import type { LoopHandle, LoopName } from './types';

/** Adds one damped sine. It wraps around the end, so the buffer loops without a seam. */
function ping(data: Float32Array, rate: number, at: number, hz: number, seconds: number, gain: number) {
  // A two-pole resonator: the same curve as exp * sin at a tenth of the cost, which keeps baking off the frame budget.
  const w = (2 * Math.PI * hz) / rate;
  const r = Math.exp(-1 / (seconds * rate));
  const k = 2 * r * Math.cos(w);
  let before = 0;
  let now = gain * r * Math.sin(w);
  for (let i = Math.round(seconds * rate * 6); i > 0; i--) {
    at = at + 1 < data.length ? at + 1 : 0;
    data[at]! += now;
    [before, now] = [now, k * now - r * r * before];
  }
}
/** Many pings at random places. */
function sprinkle(data: Float32Array, rate: number, perSecond: number, grain: () => [hz: number, seconds: number, gain: number]) {
  for (let n = Math.round((perSecond * data.length) / rate); n > 0; n--) ping(data, rate, Math.floor(Math.random() * data.length), ...grain());
}

const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
/** Mostly soft, now and then loud: what makes grit sound like grit and not like rain on a tin roof. */
const speck = (loudest: number) => loudest * (0.12 + 0.88 * Math.random() ** 4);

/** Textures are baked once per page, then only played back. Their lengths share no common beat, so no pattern emerges. */
const BAKE: Record<'bristles' | 'grit' | 'tiles' | 'sparks' | 'program' | 'vinyl', [seconds: number, fill: (data: Float32Array, rate: number) => void]> = {
  // Stiff hairs: noise that catches and lets go some eighty times a second.
  bristles: [
    3.7,
    (data, rate) => {
      const lap = Math.round(0.03 * rate);
      const raw = new Float32Array(data.length + lap);
      let smooth = 0;
      let slow = 0;
      let grip = 0.5;
      let aim = 0.5;
      const every = Math.round(rate / 160);
      for (let i = 0; i < raw.length; i++) {
        if (i % every === 0) aim = Math.random() ** 1.6;
        grip += (aim - grip) * 0.012;
        smooth += (Math.random() * 2 - 1 - smooth) * 0.3;
        slow += (smooth - slow) * 0.035;
        raw[i] = (smooth - slow) * (0.3 + 1.1 * grip) * 0.6;
      }
      // Fold the end over the start for a seamless loop.
      for (let i = 0; i < data.length; i++) data[i] = i < lap ? raw[i]! * (i / lap) + raw[data.length + i]! * (1 - i / lap) : raw[i]!;
    },
  ],
  // Loose crumbs under the brush.
  grit: [
    4.3,
    (data, rate) => {
      sprinkle(data, rate, 85, () => [between(1900, 4400), between(0.0005, 0.0014), speck(0.55)]);
      sprinkle(data, rate, 26, () => [between(900, 2100), between(0.0012, 0.003), speck(0.5)]);
    },
  ],
  // The digital part: brush hairs ticking over pixel edges, in tune with the music.
  tiles: [
    5.3,
    (data, rate) => {
      const notes = [12, 14, 16, 19, 21, 24, 26];
      sprinkle(data, rate, 24, () => [note(notes[Math.floor(Math.random() * notes.length)]!), between(0.006, 0.018), speck(0.5)]);
    },
  ],
  // Hot, dense crackle for the beam and the torch.
  sparks: [3.1, (data, rate) => sprinkle(data, rate, 190, () => [between(1800, 6500), between(0.0003, 0.0012), speck(0.9)])],
  // An old record, for the music of dirty code.
  vinyl: [
    7.3,
    (data, rate) => {
      sprinkle(data, rate, 5, () => [between(700, 2600), between(0.0005, 0.0016), speck(0.9)]);
      sprinkle(data, rate, 40, () => [between(500, 1500), between(0.0004, 0.001), 0.05]);
    },
  ],
  // A machine thinking: 32 soft steps, mostly on and never quite the same bar.
  program: [
    4.16,
    (data, rate) => {
      const step = data.length / 32;
      const notes = [-12, -5, 0, -5, -10, -3, 2, -3, -12, -5, 0, 4, -8, -5, 0, 2];
      for (let s = 0; s < 32; s++) {
        const hz = note(notes[(s + (s >= 24 ? 4 : 0)) % 16]!);
        const gain = s % 4 === 0 ? 0.42 : s % 8 === 7 ? 0 : 0.24;
        ping(data, rate, Math.round(s * step), hz, 0.045, gain);
        ping(data, rate, Math.round(s * step), hz * 2, 0.04, gain * 0.18);
      }
    },
  ],
};

export function texture(e: Engine, name: keyof typeof BAKE) {
  const ready = e.textures.get(name);
  if (ready) return ready;
  const [seconds, fill] = BAKE[name];
  const { sampleRate } = e.ctx;
  const buffer = e.ctx.createBuffer(1, Math.round(seconds * sampleRate), sampleRate);
  fill(buffer.getChannelData(0), sampleRate);
  e.textures.set(name, buffer);
  return buffer;
}
/** Bakes what the first stroke needs, one piece per task, so that it does not cost that stroke a frame. */
export const warmLoops = (e: Engine) => (['bristles', 'grit', 'tiles'] as const).forEach((name, i) => setTimeout(() => texture(e, name), i * 40));

/** The running nodes of one loop. */
class Rig {
  readonly out: GainNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly ctx: BaseAudioContext;
  constructor(readonly e: Engine) {
    this.ctx = e.ctx;
    this.out = new GainNode(e.ctx, { gain: 0 });
    this.out.connect(e.loops);
  }
  buffer(buffer: AudioBuffer, playbackRate = 1) {
    const source = new AudioBufferSourceNode(this.ctx, { buffer, loop: true, playbackRate });
    source.start(0, Math.random() * buffer.duration);
    this.sources.push(source);
    return source;
  }
  texture(name: keyof typeof BAKE) {
    return this.buffer(texture(this.e, name));
  }
  osc(type: OscillatorType, frequency: number, detune = 0) {
    const osc = new OscillatorNode(this.ctx, { type, frequency, detune });
    osc.start();
    this.sources.push(osc);
    return osc;
  }
  /** Slow random movement around zero, for flicker and flutter. */
  wander(speed: number, depth: number, into: AudioParam) {
    this.buffer(this.e.noise, speed / this.e.ctx.sampleRate).connect(this.gain(depth)).connect(into);
  }
  filter(type: BiquadFilterType, frequency: number, Q = 0.7) {
    return new BiquadFilterNode(this.ctx, { type, frequency, Q });
  }
  gain(gain: number) {
    return new GainNode(this.ctx, { gain });
  }
  to(param: AudioParam, value: number, seconds = 0.03) {
    param.setTargetAtTime(value, this.ctx.currentTime, seconds);
  }
  /** `hold`: fall silent by itself unless called again within that many seconds. */
  level(value: number, hold?: number) {
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(value, t, 0.022);
    if (hold) this.out.gain.setTargetAtTime(0, t + hold, 0.04);
  }
  end() {
    this.level(0);
    const t = this.ctx.currentTime + 0.25;
    for (const source of this.sources) source.stop(t);
    this.sources[0]!.onended = () => this.out.disconnect();
  }
}

/** Each builder wires its nodes and returns what happens when the intensity changes. */
const LOOPS: Record<LoopName, (r: Rig) => (x: number) => void> = {
  // A stiff brush on gritty digital tile. Faster means brighter, denser and a little higher.
  scrub(r) {
    const bristles = r.texture('bristles');
    const grit = r.texture('grit');
    const tone = r.filter('lowpass', 1800, 0.3);
    const crumbs = r.gain(0);
    const tiles = r.gain(0);
    const body = r.gain(0.9);
    tone.connect(r.out);
    bristles.connect(tone);
    // The wooden back of the brush: warmth, so that it never becomes a plain hiss.
    bristles.connect(r.filter('bandpass', 330, 0.9)).connect(body).connect(r.out);
    grit.connect(crumbs).connect(tone);
    r.texture('tiles').connect(tiles).connect(r.out);
    return (x) => {
      r.to(tone.frequency, 1400 + 2600 * x ** 1.4);
      r.to(bristles.playbackRate, 0.8 + 0.4 * x, 0.05);
      r.to(grit.playbackRate, 0.7 + 0.6 * x, 0.05);
      r.to(crumbs.gain, 0.35 + 0.75 * x);
      r.to(tiles.gain, 0.05 + 0.17 * x);
      // The hand stopping sends no event, so silence has to come by itself.
      r.level(0.34 * x ** 0.75, 0.12);
    };
  },
  // Warm, steady light with things melting in it.
  beam(r) {
    const glow = r.filter('lowpass', 400, 2.5);
    const melt = r.gain(0);
    const body = r.gain(0.2);
    for (const [n, cents] of [[-24, -5], [-24, 6], [-17, 2]] as const) r.osc('sawtooth', note(n), cents).connect(glow);
    r.osc('sine', note(-36)).connect(r.gain(0.3)).connect(r.out);
    r.osc('sine', 5.2).connect(r.gain(130)).connect(glow.frequency);
    glow.connect(body).connect(r.out);
    r.texture('sparks').connect(r.filter('bandpass', 3800, 0.6)).connect(melt).connect(r.out);
    return (x) => {
      r.to(glow.frequency, 480 + 2300 * x, 0.06);
      r.to(melt.gain, 0.9 * x);
      r.level(0.17 * x ** 0.7);
    };
  },
  // A small arc: mains buzz, spit and flicker.
  weld(r) {
    const arc = r.gain(0.5);
    const spit = r.gain(0);
    const buzz = r.filter('lowpass', 900, 1.5);
    r.osc('sawtooth', note(-29)).connect(buzz);
    r.osc('sawtooth', note(-29), 9).connect(buzz);
    buzz.connect(r.gain(0.32)).connect(arc);
    r.buffer(r.e.noise).connect(r.filter('bandpass', 3300, 0.6)).connect(r.gain(0.16)).connect(arc);
    r.texture('sparks').connect(spit).connect(r.out);
    arc.connect(r.out);
    r.wander(38, 0.9, arc.gain);
    return (x) => {
      r.to(buzz.frequency, 500 + 1500 * x);
      r.to(spit.gain, 0.25 + 0.5 * x);
      r.level(0.24 * x ** 0.7);
    };
  },
  // Pressure escaping. The worse the leak, the higher and louder it hisses.
  leak(r) {
    const jet = r.filter('bandpass', 2400, 0.8);
    const whistle = r.filter('bandpass', 2600, 16);
    const air = r.gain(0.6);
    const noise = r.buffer(r.e.noise);
    noise.connect(jet).connect(air).connect(r.out);
    noise.connect(whistle).connect(r.gain(0.9)).connect(air);
    noise.connect(r.filter('bandpass', 600, 0.7)).connect(r.gain(0.35)).connect(air);
    r.wander(9, 0.3, air.gain);
    return (x) => {
      r.to(jet.frequency, 1200 + 1800 * x, 0.08);
      r.to(whistle.frequency, 1700 + 1000 * x, 0.08);
      r.level(0.085 * x ** 0.8);
    };
  },
  run(r) {
    const tone = r.filter('lowpass', 700, 0.5);
    r.texture('program').connect(tone).connect(r.out);
    r.osc('triangle', note(-24)).connect(r.gain(0.07)).connect(tone);
    return (x) => {
      r.to(tone.frequency, 600 + 3000 * x, 0.08);
      r.level(0.22 * x ** 0.7);
    };
  },
};

/**
 * Nothing is built until the first audible `set`, so a loop may be asked for early, while muted, or before the first click.
 * `engine` returns undefined whenever loops should do no work; a loop that was cut off by a mute rebuilds itself.
 */
export function createLoop(name: LoopName, engine: () => Engine | undefined, running: Set<() => void>): LoopHandle {
  let rig: Rig | undefined;
  let apply: ((x: number) => void) | undefined;
  let stopped = false;
  const cut = () => {
    rig?.end();
    rig = apply = undefined;
    running.delete(cut);
  };
  return {
    set(intensity) {
      const x = clamp(intensity);
      const e = engine();
      if (stopped || !e || (!rig && x === 0)) return;
      if (!rig) {
        rig = new Rig(e);
        apply = LOOPS[name](rig);
        running.add(cut);
      }
      apply?.(x);
    },
    stop() {
      stopped = true;
      cut();
    },
  };
}
