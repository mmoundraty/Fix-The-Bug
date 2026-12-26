// Everything in the plant that flows: tanks that slosh, joints that spray, the pool they fill, and the heat of the torch.
// Runs on the clock, not on frames, and writes to one canvas and a few styles only.
import type { MemoryLeakSpec } from '@/game/puzzles/memory_leak';
import { audio, type LoopHandle } from '@/lib/audio';
import { prefersReducedMotion, unseen } from '@/lib/motion';

/** Seconds on the torch until a joint seals by itself. */
export const HOLD = 1.1;
export const plantSize = (narrow: boolean) =>
  narrow
    ? { w: 360, h: 282, tw: 90, th: 79, gx: 45, gy: 44, pipe: 18, pool: 56, joint: 1 }
    : { w: 560, h: 372, tw: 136, th: 108, gx: 76, gy: 62, pipe: 24, pool: 72, joint: 1.2 };
export type Plant = ReturnType<typeof plantSize>;
export const tankAt = (p: Plant, i: number) => ({ x: (i % 3) * (p.tw + p.gx), y: 2 + Math.floor(i / 3) * (p.th + p.gy) });
export function jointAt(p: Plant, [a, b]: readonly [number, number]) {
  const [from, to] = [tankAt(p, a), tankAt(p, b)];
  return { x: (from.x + to.x + p.tw) / 2, y: (from.y + to.y + p.th) / 2, upright: b - a === 3 };
}
/** The window in a tank, seen from the tank's corner, and the inside of the tub at the bottom. */
export const glass = (p: Plant) => ({ x: 9, y: 22, w: p.tw - 18, h: p.th - 33 });
export const tub = (p: Plant) => ({ x: 10, y: p.h - p.pool + 4, w: p.w - 20, h: p.pool - 18 });

export interface PlantView {
  canvas: HTMLCanvasElement;
  joints: readonly (SVGGElement | null)[];
  needle: SVGGElement;
  readout: HTMLElement;
  gauge: HTMLElement;
}
/** A body of liquid whose surface is a row of springs. */
interface Water {
  x: number;
  bottom: number;
  w: number;
  depth: number;
  level: number;
  h: Float32Array;
  v: Float32Array;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  /** Seconds a spark lives. Drops live until they hit the pool. */
  life: number;
  size: number;
}

const STEP = 1 / 120;
const COLUMN = 6;
const MOST_DROPS = 90;
const [DEEP, MAIN, LIGHT] = ['#2f86bf', '#4fb4e8', '#c2f0ff'];
/** Cold iron to white heat. */
const RAMP = [[96, 38, 40], [190, 58, 36], [255, 122, 48], [255, 208, 96], [255, 255, 255]] as const;
const glow = (heat: number) => {
  const at = Math.min(0.999, heat) * 4;
  const [a, b] = [RAMP[Math.floor(at)]!, RAMP[Math.floor(at) + 1]!];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * (at % 1))).join(' ')})`;
};

export function runPlant(spec: MemoryLeakSpec, p: Plant, view: PlantView, band: number, onSeal: (joint: number, early: boolean, x: number, y: number) => void) {
  const ctx = view.canvas.getContext('2d')!;
  const spots = spec.joints.map((j) => jointAt(p, j));
  const pool = tub(p);
  const water = (x: number, bottom: number, w: number, depth: number, level: number): Water => {
    const n = Math.round(w / COLUMN);
    return { x, bottom, w, depth, level, h: new Float32Array(n), v: new Float32Array(n) };
  };
  const tanks = spec.tanks.map(({ level }, i) => {
    const [t, g] = [tankAt(p, i), glass(p)];
    return water(t.x + g.x, t.y + g.y + g.h, g.w, g.h, level);
  });
  const spill = water(pool.x, pool.y + pool.h, pool.w, pool.h, 0.4);

  const open = spots.map(() => false);
  /** Seconds until a joint that has just cracked bursts open. */
  const fuse = spots.map(() => 0);
  const heat = spots.map(() => 0);
  const due = spots.map(() => 0);
  let drops: Bit[] = [];
  let sparks: Bit[] = [];
  let held: number | null = null;
  let done = false;
  let doneFor = 0;
  /** Share of the memory in use. It fills the pool and moves the needle; nothing ever happens at the end of the scale. */
  let used = 0.53;
  let needle = 0.53;
  let swing = 0;
  let text = '';
  let time = 0;
  let frame = 0;
  let last = 0;
  let scale = 1;
  let started = false;
  const hiss = audio.loop('leak');
  let torch: LoopHandle | null = null;

  const kick = (w: Water, power: number) => w.v.forEach((_, i) => (w.v[i]! += (i / (w.v.length - 1) - 0.5) * power));
  const flow = (j: number) => (open[j] && fuse[j]! <= 0 ? 1 - heat[j]! * 0.9 : 0);
  const spray = (j: number, power = 1) => {
    if (drops.length >= MOST_DROPS) return;
    const { x, y, upright } = spots[j]!;
    const out = 15 * p.joint;
    const side = j % 2 ? 1 : -1;
    const a = upright ? (side > 0 ? 0 : Math.PI) - side * 0.45 + (Math.random() - 0.5) * 0.9 : -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
    const v = (130 + Math.random() * 190) * power * (p.w > 400 ? 1.15 : 0.85);
    // A pipe that lies flat also dribbles from below.
    const under = !upright && Math.random() < 0.3;
    drops.push({ x: x + (upright ? side * out : (Math.random() - 0.5) * 6), y: y + (upright ? 0 : under ? out : -out), vx: Math.cos(a) * v * (under ? 0.2 : 1), vy: under ? 20 : Math.sin(a) * v, age: 0, life: 0, size: 4 + Math.random() * 3 });
  };

  const seal = (j: number, early: boolean) => {
    held = null;
    torch?.stop();
    torch = null;
    open[j] = false;
    heat[j] = 1;
    used -= 0.07;
    const { x, y } = spots[j]!;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 120 + Math.random() * (early ? 420 : 280);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, age: 0, life: 0.3 + Math.random() * 0.4, size: 5 });
    }
    // Pressure is back: the liquid jumps in the tanks on both sides.
    spec.joints[j]!.forEach((t, i) => kick(tanks[t]!, i ? 130 : -130));
    const box = view.canvas.getBoundingClientRect();
    onSeal(j, early, box.left + x * scale, box.top + y * scale);
  };

  const flowOn = (dt: number, still: boolean) => {
    for (const w of [...tanks, spill]) {
      const { h, v } = w;
      const n = h.length - 1;
      for (let i = 0; i <= n; i++) v[i]! += ((h[Math.max(0, i - 1)]! + h[Math.min(n, i + 1)]! - 2 * h[i]!) * 420 - h[i]! * 30 - v[i]! * 1.9) * dt;
      for (let i = 0; i <= n; i++) h[i]! += v[i]! * dt;
    }
    if (still) return void ((drops = []), (sparks = []));
    const splashes: Bit[] = [];
    drops = drops.filter((d) => {
      d.vy += 760 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < pool.x || d.x > pool.x + pool.w) {
        d.vx *= -0.3;
        d.x = Math.max(pool.x, Math.min(pool.x + pool.w, d.x));
      }
      const i = Math.min(spill.h.length - 1, Math.floor((d.x - spill.x) / COLUMN));
      if (d.y < spill.bottom - spill.level * spill.depth - spill.h[i]!) return true;
      if (d.size < 4) return false;
      spill.v[i]! -= 46;
      if (i) spill.v[i - 1]! += 12;
      splashes.push({ x: d.x, y: d.y - 2, vx: (Math.random() - 0.5) * 120, vy: -70 - Math.random() * 90, age: 0, life: 0, size: 3 });
      return false;
    });
    if (!done) drops.push(...splashes.slice(0, MOST_DROPS - drops.length));
    sparks = sparks.filter((s) => {
      s.age += dt;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      return s.age < s.life;
    });
  };

  const surface = (w: Water, colour: string, lip: string) => {
    const cw = w.w / w.h.length;
    const y = (i: number) => Math.round((w.bottom - Math.max(0, Math.min(w.depth, w.level * w.depth + w.h[i]!))) / 2) * 2;
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let i = 0; i < w.h.length; i++) ctx.rect(w.x + i * cw, y(i), cw + 0.5, w.bottom - y(i));
    ctx.fill();
    if (w.level < 0.02) return;
    ctx.fillStyle = lip;
    ctx.beginPath();
    for (let i = 0; i < w.h.length; i++) ctx.rect(w.x + i * cw, y(i), cw + 0.5, Math.min(3, w.bottom - y(i)));
    ctx.fill();
  };
  const paint = (still: boolean) => {
    const { canvas } = view;
    const dpr = Math.min(2, window.devicePixelRatio);
    const width = canvas.clientWidth;
    if (!width) return;
    scale = width / p.w;
    const [w, h] = [Math.round(width * dpr), Math.round(p.h * scale * dpr)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.clearRect(0, 0, p.w, p.h);
    for (const [i, t] of tanks.entries()) {
      surface(t, MAIN, LIGHT);
      const high = t.level * t.depth;
      ctx.fillStyle = DEEP;
      ctx.fillRect(t.x, t.bottom - high * 0.3, t.w, high * 0.3);
      ctx.fillStyle = LIGHT;
      if (!still) for (const k of [0, 1, 2]) {
        const rise = (time * (0.22 + k * 0.07) + i * 0.37 + k * 0.41) % 1;
        ctx.fillRect(Math.round(t.x + t.w * (0.2 + ((i * 3 + k * 5) % 7) / 10)), Math.round(t.bottom - 5 - rise * (high - 9)), 3, 3);
      }
      ctx.fillStyle = 'rgb(255 255 255 / 0.16)';
      ctx.fillRect(t.x + 4, t.bottom - t.depth + 4, 4, t.depth - 8);
    }
    surface(spill, MAIN, LIGHT);
    ctx.fillStyle = DEEP;
    ctx.fillRect(spill.x, spill.bottom - spill.level * spill.depth * 0.35, spill.w, spill.level * spill.depth * 0.35);

    for (const d of drops) {
      const long = d.size + Math.min(10, Math.abs(d.vy) * 0.022);
      ctx.fillStyle = d.size < 4 ? LIGHT : MAIN;
      ctx.fillRect(d.x - d.size / 2, d.y - long, d.size, long);
      ctx.fillStyle = LIGHT;
      ctx.fillRect(d.x - d.size / 2, d.y - long, d.size * 0.4, long * 0.6);
    }
    if (held !== null) {
      // The torch lights up the metal around it.
      const { x, y } = spots[held]!;
      ctx.fillStyle = '#ffe9bd';
      for (const k of [0, 1]) {
        ctx.globalAlpha = 0.03 + heat[held]! * 0.04;
        ctx.beginPath();
        ctx.arc(x, y, (64 - k * 17) * (0.75 + heat[held]! * 0.3) * p.joint + (still ? 0 : Math.sin(time * 23 + k) * 1.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    for (const s of sparks) {
      const left = 1 - s.age / s.life;
      ctx.fillStyle = left > 0.66 ? '#ffffff' : left > 0.33 ? '#ffd35e' : '#ff8a3d';
      const size = 2 + left * (s.size - 2);
      ctx.fillRect(s.x - size / 2, s.y - size / 2, size, size);
    }
  };

  const tick = (now: number) => {
    if (unseen(view.canvas)) {
      hiss.set(0);
      torch?.set(0);
      return void (frame = requestAnimationFrame(tick));
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    const still = prefersReducedMotion();
    const leaking = open.filter((o, j) => o && fuse[j]! <= 0).length;

    for (const j of spots.keys()) {
      if (fuse[j]! > 0 && (fuse[j]! -= dt) <= 0) {
        audio.sfx('scrub_pop', { pitch: -9 });
        used = Math.min(0.95, used + 0.09);
        swing += 1.2;
        for (let i = 0; i < 14; i++) spray(j, 1.5);
        for (const t of tanks) kick(t, 60);
      }
      const was = heat[j]!;
      // Let go too soon and it cools, but slowly: the work is not lost.
      if (held === j) heat[j] = Math.min(1, was + dt / HOLD);
      else heat[j] = Math.max(0, was - dt * (open[j] ? 0.2 : 1.5));
      if (heat[j] !== was) {
        const el = view.joints[j];
        el?.style.setProperty('--heat', heat[j]!.toFixed(3));
        el?.style.setProperty('--glow', glow(heat[j]!));
        el?.toggleAttribute('data-ripe', held === j && heat[j]! >= band);
      }
      due[j]! += dt * 38 * flow(j);
      for (; due[j]! >= 1; due[j]!--) if (!still) spray(j);
    }
    if (held !== null) {
      const hot = heat[held]!;
      torch?.set(0.25 + hot * 0.75);
      const { x, y } = spots[held]!;
      for (let k = (12 + hot * 90) * dt; Math.random() < k; k--) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 3.6;
        const v = 110 + Math.random() * (120 + hot * 240);
        if (sparks.length < 44) sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.25 + Math.random() * 0.35, size: 5 });
      }
      if (hot >= 1) seal(held, false);
    }

    const aim = done ? 0.09 : leaking ? Math.min(0.95, 0.66 + leaking * 0.08) : 0.4;
    used += (aim - used) * (1 - Math.exp(-dt * (done ? 3.3 : 0.27)));
    spill.level = done ? Math.max(0, used - 0.09) : used * 0.95;
    // Going down the drain in the middle. What has gone down does not come back up.
    if (done) for (const [i, d] of spill.h.entries()) {
      if (d > 0) spill.h[i] = spill.v[i] = 0;
      if (!still) spill.v[i]! -= Math.exp(-(((i / spill.h.length - 0.5) * 9) ** 2)) * 700 * dt;
    }
    for (const [i, t] of tanks.entries()) {
      const losing = !done && spec.joints.some((pair, j) => pair.includes(i) && flow(j) > 0);
      const goal = spec.tanks[i]!.level * (losing ? 0.5 : 1);
      t.level += (goal - t.level) * (1 - Math.exp(-dt * (losing ? 0.35 : 5)));
      if (losing && !still && Math.random() < dt * 5) t.v[Math.floor(Math.random() * t.v.length)]! += 34;
    }
    const steps = Math.max(1, Math.ceil(dt / STEP));
    for (let i = 0; i < steps; i++) {
      flowOn(dt / steps, still);
      const shiver = used > 0.7 && !done && !still ? Math.sin(time * 37 + i) * 0.012 : 0;
      swing += ((used + shiver - needle) * 130 - swing * 10) * (dt / steps);
      needle += swing * (dt / steps);
    }
    if (still) needle = used;
    view.needle.style.transform = `rotate(${(-128 + Math.max(0, Math.min(1.02, needle)) * 256).toFixed(1)}deg)`;
    const now2 = (used * 4).toFixed(2);
    if (now2 !== text) view.readout.textContent = text = now2;
    view.gauge.dataset.zone = used > 0.75 ? 'high' : used > 0.5 ? 'mid' : 'low';
    hiss.set(done ? 0 : Math.min(1, spots.reduce((sum, _, j) => sum + flow(j), 0) / 3.5));
    paint(still);
    if (done) doneFor += dt;
    frame = doneFor > 3 ? 0 : requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame((now) => ((last = now), tick(now)));

  return {
    /** Which joints leak now. New ones creak for a moment before they burst. */
    leak(next: readonly boolean[]) {
      for (const [j, o] of next.entries()) {
        if (!o || open[j]) continue;
        open[j] = true;
        fuse[j] = started ? 0.42 : 0;
      }
      started = true;
    },
    /** Puts the torch on a joint. False if there is nothing to weld. */
    hold(j: number): boolean {
      if (!open[j] || done) return false;
      held = j;
      torch ??= audio.loop('weld');
      return true;
    },
    release(j: number) {
      if (held !== j) return;
      if (heat[held]! >= band) return seal(held, true);
      held = null;
      torch?.stop();
      torch = null;
    },
    relief() {
      done = true;
      tanks.forEach((t, i) => kick(t, i % 2 ? 210 : -210));
    },
    stop() {
      cancelAnimationFrame(frame);
      hiss.stop();
      torch?.stop();
    },
  };
}
