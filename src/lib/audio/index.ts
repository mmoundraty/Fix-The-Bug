// The only door to sound. Components call `audio.*` and never touch Web Audio themselves.
// Directing notes, levels and sources: docs/AUDIO_DIRECTION.md.
import { Engine } from './engine';
import { createLoop, warmLoops } from './loops';
import { Music } from './music';
import { playSfx } from './sfx';
import type { LoopHandle, LoopName, MusicScene, SfxName, SfxOptions, Volumes } from './types';
export type * from './types';

let ctx: AudioContext | undefined;
let engine: Engine | undefined;
let music: Music | undefined;
let ticker: ReturnType<typeof setInterval> | undefined;
/** Moment of the last resume(). A context needs an instant to wake up, and the click that woke it should be heard. */
let wokenAt = -Infinity;
let armed = false;
const runningLoops = new Set<() => void>();

/** The same as a new game's settings: every level in here is balanced for these. */
let volumes: Volumes = { music: 0.5, sfx: 0.8, ui: 0.6 };
let scene: MusicScene = 'off';
let clarity = 1;

/** Sound may never break the game. Without Web Audio, or on any surprise, it is simply quiet. */
function safely(run: () => void) {
  try {
    run();
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') console.warn('[audio]', error);
  }
}

/** The engine, but only while it can be heard. Sounds asked for in a hidden tab are dropped, not queued up. */
const awake = () => (ctx?.state === 'running' || performance.now() - wokenAt < 400 ? engine : undefined);

function build() {
  ctx = new AudioContext();
  engine = new Engine(ctx);
  music = new Music(engine);
  engine.onMute = (bus) => {
    if (bus === 'sfx') for (const cut of [...runningLoops]) cut();
  };
  engine.setVolumes(volumes);
  music.setClarity(clarity);
  music.setScene(scene);
  document.addEventListener('visibilitychange', () => safely(onVisibility));
  // The first click is being handled right now: everything heavy waits until it is done.
  const ready = engine;
  setTimeout(() => {
    void ready.load();
    safely(() => warmLoops(ready));
  }, 120);
}

function wake() {
  if (!ctx) {
    // Too early, for example during page load. The listeners in unlock() catch the first real gesture.
    if (navigator.userActivation?.hasBeenActive === false) return;
    build();
  }
  if (!ctx || ctx.state === 'running' || document.hidden) return;
  wokenAt = performance.now();
  ctx.resume().then(syncMusic, () => {});
}

function onVisibility() {
  if (!ctx || !engine) return;
  const { gain } = engine.out;
  gain.setTargetAtTime(document.hidden ? 0 : 1, ctx.currentTime, 0.015);
  // Suspending takes a moment. Whoever comes back within it would find the sound still running, and then lose it.
  if (document.hidden) setTimeout(() => document.hidden && void ctx?.suspend().then(wake, () => {}), 100);
  else wake();
  syncMusic();
}

/** Keeps the note scheduler running exactly while there is something to hear. */
function syncMusic() {
  const wanted = !!music?.playing && volumes.music > 0 && !document.hidden;
  if (wanted && !ticker) {
    ticker = setInterval(() => safely(() => ctx?.state === 'running' && music?.tick()), 250);
  } else if (!wanted && ticker) {
    clearInterval(ticker);
    ticker = undefined;
    if (!document.hidden) music?.rest();
  }
}

export const audio = {
  /** Call once when the page starts, or from a gesture. Sound begins with the first press. Safe to call repeatedly. */
  unlock(): void {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
    safely(() => {
      if (!armed) {
        armed = true;
        // A mouse may start sound on the way down, a finger only on the way up. They stay for good: phones also cut sound off
        // after a call, and only a gesture brings it back.
        for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, () => safely(wake), { capture: true, passive: true });
      }
      wake();
    });
  },
  sfx(name: SfxName, options?: SfxOptions): void {
    const e = engine && awake();
    if (e) safely(() => playSfx(e, name, options));
  },
  /** Free until its first audible `set`. `scrub` falls silent by itself 0.1 s after the last `set`; the others hold. */
  loop(name: LoopName): LoopHandle {
    const handle = createLoop(name, () => (volumes.sfx > 0 ? awake() : undefined), runningLoops);
    return { set: (intensity) => safely(() => handle.set(intensity)), stop: () => safely(handle.stop) };
  },
  setVolumes(next: Volumes): void {
    volumes = { ...next };
    safely(() => {
      engine?.setVolumes(volumes);
      if (engine) syncMusic();
    });
  },
  setScene(next: MusicScene): void {
    scene = next;
    safely(() => {
      music?.setScene(scene);
      if (music) syncMusic();
    });
  },
  /** 0..1 code health of the open project. Dirty code sounds muffled; clean code opens up. */
  setClarity(next: number): void {
    clarity = next;
    safely(() => music?.setClarity(clarity));
  },
};
/** The pentatonic ladder used by combos and test lights: step 0, 1, 2... as semitones. */
export const ladder = (step: number) => [0, 2, 4, 7, 9][((step % 5) + 5) % 5]! + 12 * Math.floor(step / 5);
