// Packets on their way through the line. They pile up in the hopper on top of a machine, the machine takes them from the
// bottom, shoots them up its tube and into the next hopper. So a slow machine buries itself, and starves the next one.
// Runs on the clock, not on frames, on one canvas.
import type { PerformanceSpec } from '@/game/puzzles/performance';
import { prefersReducedMotion, unseen } from '@/lib/motion';

/** Where everything stands, in px, for a line of `count` machines in the given width. */
export function lineSize(width: number, count: number) {
  const wide = width >= 620;
  const cell = wide ? 10 : count > 4 ? 7 : 8;
  const tube = cell + 6;
  const pitch = Math.floor(Math.min(wide ? 186 : 122, width / count));
  const [rim, floor, height] = wide ? [26, 128, 244] : [24, 108, 222];
  return { wide, cell, tube, pitch, rim, floor, height, width: pitch * count, body: pitch - tube - 2, slope: wide ? 20 : 12, mouth: cell * 1.5 };
}
export type Line = ReturnType<typeof lineSize>;

interface Packet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: number;
  /** Seconds in this hopper, or since a machine took it. */
  t: number;
}
/** On screen a healthy line moves this many packets a second, whatever the numbers say. */
const PACE = 13;
const FALL = 1300;
const LIFT = 560;
/** Seconds inside a machine. */
const INSIDE = 0.12;
/** Fresh, then waiting ever longer. The last one is for what comes out at the end. */
const COLOURS = [['#58b0ff', '#c4e2ff'], ['#9a9fc9', '#d3d6ee'], ['#e0a04a', '#ffdca3'], ['#dd6238', '#ffa983'], ['#52dc8f', '#c4ffdb']] as const;

export function runFlow(canvas: HTMLCanvasElement, { stages, target }: PerformanceSpec, g: Line) {
  const ctx = canvas.getContext('2d')!;
  const { cell } = g;
  const inner = g.body - 8;
  const columns = Math.floor(inner / cell);
  const middle = (s: number) => s * g.pitch + g.body / 2 + 1;
  const columnX = (s: number, col: number) => middle(s) + (col - (columns - 1) / 2) * cell;
  const tubeX = (s: number) => (s + 1) * g.pitch - g.tube / 2;
  /** The funnel: how much higher the floor is under each column than over the mouth. */
  const base = Array.from({ length: columns }, (_, c) => {
    const out = Math.abs(c - (columns - 1) / 2) * cell - g.mouth;
    return out <= 0 ? 0 : (out / (inner / 2 - g.mouth)) * g.slope;
  });
  const most = base.reduce((n, b) => n + Math.floor((g.floor - g.rim - b - 3) / cell), 0);
  const hoppers = stages.map(() => Array.from({ length: columns }, (): Packet[] => []));
  const tubes = stages.map((): Packet[] => []);
  const air = stages.map((): Packet[] => []);
  const work = stages.map(() => 0);
  let caps = stages.map(() => 0);
  let due = 0;
  let boost = 0;
  let solvedFor = -1;
  let shuffled = 0;
  let frame = 0;
  let last = 0;

  const count = (s: number) => hoppers[s]!.reduce((n, stack) => n + stack.length, air[s]!.length);
  const room = (s: number) => s === stages.length || count(s) < most;
  const top = (s: number, c: number) => base[c]! + hoppers[s]![c]!.length * cell;
  /** In an arc into a hopper, to land somewhere on the pile. */
  const toss = (s: number, x: number, y: number) => {
    const col = Math.floor(Math.random() * columns);
    const time = 0.2 + Math.random() * 0.12;
    air[s]!.push({ x, y, vx: (columnX(s, col) - x) / time, vy: -150 - Math.random() * 60, col, t: 0 });
  };
  /** A heap does not stay steep, and everything slides towards the mouth. */
  const tumble = (s: number) => {
    for (let c = 0; c < columns; c++) {
      const stack = hoppers[s]![c]!;
      for (const to of Math.random() < 0.5 ? [c - 1, c + 1] : [c + 1, c - 1]) {
        if (!stack.length || to < 0 || to >= columns) continue;
        const inwards = Math.abs(to - (columns - 1) / 2) < Math.abs(c - (columns - 1) / 2);
        if (top(s, c) - top(s, to) <= cell * (inwards ? 0.35 : 1.7)) continue;
        const p = stack.pop()!;
        p.col = to;
        hoppers[s]![to]!.push(p);
      }
    }
  };

  const step = (dt: number) => {
    const rush = 1 + boost * 4.5;
    /** Time runs faster for whatever is in the air while the jam breaks loose. */
    const fast = dt * (1 + boost * 2);
    due = Math.min(2, due + PACE * (1 + boost) * dt);
    while (due >= 1 && room(0)) {
      due--;
      toss(0, 0, 12);
    }
    shuffled += dt;
    const settle = shuffled > 0.022;
    if (settle) shuffled = 0;
    for (const s of stages.keys()) {
      if (settle) tumble(s);
      for (const [c, stack] of hoppers[s]!.entries()) {
        for (const [row, p] of stack.entries()) {
          p.t += dt;
          p.x += (columnX(s, c) - p.x) * (1 - Math.exp(-dt * 22));
          p.vy += FALL * dt;
          p.y += p.vy * dt;
          const floor = g.floor - base[c]! - row * cell;
          if (p.y < floor) continue;
          p.y = floor;
          p.vy = 0;
        }
      }
      work[s] = Math.min(1.6, work[s]! + caps[s]! * rush * dt);
      while (work[s]! >= 1 && room(s + 1)) {
        // The fullest column over the mouth goes first.
        let from: Packet[] | undefined;
        for (const [c, stack] of hoppers[s]!.entries()) if (!base[c] && stack.length > (from?.length ?? 0)) from = stack;
        if (!from) break;
        work[s]!--;
        tubes[s]!.push({ ...from.shift()!, t: 0, y: g.height - 16 });
      }
      const end = s === stages.length - 1;
      tubes[s] = tubes[s]!.filter((p) => {
        p.t += dt * rush;
        if (p.t < INSIDE) return true;
        p.x = tubeX(s);
        p.y -= LIFT * fast;
        if (p.y > (end ? -cell : 14)) return true;
        if (!end) toss(s + 1, p.x, p.y);
        return false;
      });
      air[s] = air[s]!.filter((p) => {
        const goal = columnX(s, p.col);
        p.vy += FALL * fast;
        p.y += p.vy * fast;
        p.x = Math.min(goal, p.x + p.vx * fast);
        if (p.vy < 0 || p.y < g.floor - top(s, p.col)) return true;
        hoppers[s]![p.col]!.push(p);
        return false;
      });
    }
  };

  const paint = (still: boolean) => {
    const dpr = Math.min(2, window.devicePixelRatio);
    const [w, h] = [Math.round(g.width * dpr), Math.round(g.height * dpr)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, g.width, g.height);
    const heaps: Packet[][] = [[], [], [], [], []];
    for (const s of stages.keys()) {
      for (const stack of hoppers[s]!) for (const p of stack) heaps[solvedFor >= 0 || p.t < 1.1 ? 0 : p.t < 2.4 ? 1 : p.t < 4.5 ? 2 : 3]!.push(p);
      if (still) continue;
      heaps[0]!.push(...air[s]!);
      heaps[s === stages.length - 1 ? 4 : 0]!.push(...tubes[s]!.filter((p) => p.t >= INSIDE));
    }
    const size = cell - 1.5;
    for (const [k, heap] of heaps.entries()) {
      for (const [i, colour] of COLOURS[k]!.entries()) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        for (const p of heap) ctx.rect(p.x - size / 2, p.y - size, size, i ? 2 : size);
        ctx.fill();
      }
    }
  };

  const tick = (now: number) => {
    if (unseen(canvas)) return void (frame = requestAnimationFrame(tick));
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (solvedFor >= 0) {
      solvedFor += dt;
      boost = Math.max(0, 1 - Math.max(0, solvedFor - 0.8) * 2.5);
    }
    const steps = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < steps; i++) step(dt / steps);
    paint(prefersReducedMotion());
    frame = solvedFor > 4 ? 0 : requestAnimationFrame(tick);
  };

  return {
    crew(next: readonly number[]) {
      // Whoever is fast enough also works off what is already waiting.
      caps = stages.map((s, i) => (s.rate * next[i]!) / target).map((share) => (share >= 1 ? Math.max(1.8, share) : share) * PACE);
      if (frame) return;
      // The jam was here before the player.
      for (let i = 0; i < 60 * 20 && !stages.some((_, s) => count(s) > most * 0.8); i++) step(1 / 60);
      frame = requestAnimationFrame((now) => ((last = now), tick(now)));
    },
    /** Everything that was stuck jumps up and goes through at once. */
    relief() {
      solvedFor = 0;
      boost = 1;
      if (!prefersReducedMotion()) for (const p of hoppers.flat(2)) p.vy = -100 - Math.random() * 260;
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
