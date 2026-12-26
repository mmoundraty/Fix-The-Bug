// Everything on the dial that moves by itself: rings with weight, the process trapped inside them, and its escape.
// Runs on the clock, not on frames, and writes to CSS variables and a canvas only.
import { away, type InfiniteLoopSpec } from '@/game/puzzles/infinite_loop';
import { prefersReducedMotion, unseen } from '@/lib/motion';

export const BALL = 8;
/** Half the width of a gap. */
export const SLOT = 12;
/** Fewer rings are thicker rings. */
export function dialSize(count: number) {
  const [hub, pitch] = ({ 2: [46, 52], 3: [42, 42], 4: [36, 37] } as Record<number, [number, number]>)[count]!;
  const casing = hub + count * pitch + 2;
  return { hub, pitch, casing, radius: casing + 12 };
}
/** Room around the dial for what sticks out below. */
export const MARGIN = 6;

export interface DialState {
  /** The notch every ring rests at. */
  at: number[];
  /** How far the hand is pulling each ring out of that notch. */
  lean: number[];
  /** Rings that move with the hand. */
  held: boolean[];
}
export interface DialView {
  root: HTMLElement;
  svg: SVGSVGElement;
  goal: HTMLElement;
  canvas: HTMLCanvasElement;
  laps: HTMLElement;
  /** Both halves of every ring: what is seen from the side and what is seen from above. */
  rings: readonly (readonly [SVGGElement, SVGGElement])[];
  links: readonly SVGGElement[];
}
interface DialEvents {
  /** The process ran into something. Position in the viewport. */
  onBounce: (x: number, y: number, angle: number) => void;
  onArrive: (x: number, y: number, angle: number) => void;
}

const ORBIT = 6.2; // radians per second
const DART = 640; // px per second, into a gap and back out
const TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const FLOOR = [71, 32, 43];
const TINT = [102, 220, 212];

export function animateDial(spec: InfiniteLoopSpec, view: DialView, state: DialState, { onBounce, onArrive }: DialEvents) {
  const count = spec.rings.length;
  const { hub, pitch, casing, radius } = dialSize(count);
  const notch = TAU / spec.notches;
  const ctx = view.canvas.getContext('2d')!;
  const orbit = hub - BALL - 4;
  const pos = [...state.at];
  const speed = pos.map(() => 0);
  const lift = pos.map(() => 0);
  /** Rings, and last of all the casing, shudder when they are hit. */
  const jolt = Array<number>(count + 1).fill(0);
  const written: string[] = [];

  let frame = 0;
  let last = 0;
  let exit = 0;
  let cx = 0;
  let cy = 0;
  let scale = 1;
  let far = 0;
  let phi = 1;
  let r = orbit;
  let dart: { wall: number; depth: number; gone: number; hit: boolean } | null = null;
  let flight: { at: number; phi: number; r: number; sweep: number; whip: number; fly: number; landed: number } | null = null;
  let laps = 2_000_000 + Math.random() * 6_000_000;
  let lapsShown = 0;
  let trail: { x: number; y: number; t: number }[] = [];

  /** Which wall stands behind the gap of the innermost ring, and how far it is. */
  const corridor = () => {
    const first = away(spec, 0, state.at[0]!);
    const next = spec.rings.findIndex((_, i) => i > 0 && away(spec, i, state.at[i]!) !== first);
    const wall = next < 0 ? count : next;
    return { wall, depth: (wall === count ? casing : hub + wall * pitch + 1.5) - BALL - orbit };
  };

  const moveBall = (now: number, dt: number, moving: boolean, still: boolean) => {
    const gate = exit + (spec.rings[0]!.gap + pos[0]!) * notch;
    if (flight) {
      const t = now - flight.at;
      if (t < flight.whip) {
        const p = t / flight.whip;
        phi = flight.phi + flight.sweep * p * p;
        r = Math.max(orbit, flight.r - (flight.r - orbit) * p * 2.5);
      } else {
        const p = Math.min(1, (t - flight.whip) / flight.fly);
        phi = exit;
        r = orbit + (far - orbit) * p ** 1.6;
        if (p === 1 && !flight.landed) {
          flight.landed = now;
          const box = view.canvas.getBoundingClientRect();
          onArrive(box.left + cx + Math.cos(exit) * (far + BALL) * scale, box.top + cy + Math.sin(exit) * (far + BALL) * scale, exit);
        }
      }
      return;
    }
    if (still) {
      phi = gate;
      return;
    }
    if (!dart) {
      const before = wrap(phi - gate);
      phi += dt * ORBIT;
      const after = wrap(phi - gate);
      if (before < 0 && after >= 0 && after < 1 && !moving) dart = { ...corridor(), gone: 0, hit: false };
      return;
    }
    // Tries the gap, finds something in the way, comes back. A ring that starts to turn chases it out.
    phi = gate;
    if (moving && !dart.hit) {
      dart.hit = true;
      dart.gone = 2 * dart.depth - dart.gone;
    }
    dart.gone += dt * DART * (moving ? 2.5 : 1);
    if (!dart.hit && dart.gone >= dart.depth) {
      dart.hit = true;
      jolt[dart.wall] = 1;
      const box = view.canvas.getBoundingClientRect();
      const at = (orbit + dart.depth + BALL) * scale;
      onBounce(box.left + cx + Math.cos(gate) * at, box.top + cy + Math.sin(gate) * at, gate + Math.PI);
    }
    r = orbit + Math.max(0, dart.hit ? 2 * dart.depth - dart.gone : dart.gone);
    if (dart.hit && dart.gone >= 2 * dart.depth) dart = null;
  };

  const moveRings = (now: number, dt: number, still: boolean) => {
    let moving = false;
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;
    for (let i = 0; i < count; i++) {
      const goal = state.at[i]! + state.lean[i]!;
      // Bigger rings are heavier.
      const w = 46 - i * 5;
      if (still) pos[i] = goal;
      else
        for (let s = 0; s < steps; s++) {
          speed[i]! += ((goal - pos[i]!) * w * w - 1.2 * w * speed[i]!) * h;
          pos[i]! += speed[i]! * h;
        }
      moving ||= Math.abs(state.at[i]! - pos[i]!) > 0.04;
      lift[i]! += ((state.held[i] ? 1 : 0) - lift[i]!) * (1 - Math.exp(-dt * 30));
      jolt[i]! *= Math.exp(-dt * 14);
      // Freed: the rings are left spinning by the thing that shot through them, and run down.
      let spin = 0;
      if (flight && !still) {
        const p = Math.min(1, Math.max(0, (now - flight.at - flight.whip - 30 - i * 16) / (620 + i * 40)));
        spin = (i % 2 ? -360 : 360) * (1 - (1 - p) ** 3);
      }
      const angle = ((exit + (spec.rings[i]!.gap + pos[i]!) * notch) * 360) / TAU + spin;
      const x = Math.cos(phi) * jolt[i]! * 3;
      const y = Math.sin(phi) * jolt[i]! * 3 - lift[i]! * 3;
      const next = `${angle.toFixed(2)} ${x.toFixed(1)} ${y.toFixed(1)}`;
      if (written[i] === next) continue;
      written[i] = next;
      for (const el of view.rings[i]!) {
        el.style.setProperty('--a', `${angle.toFixed(2)}deg`);
        el.style.setProperty('--x', `${x.toFixed(1)}px`);
        el.style.setProperty('--y', `${y.toFixed(1)}px`);
      }
      spec.links.forEach((link, k) => {
        if (link.from !== i && link.to !== i) return;
        const el = view.links[k]!;
        if (link.from === i) el.style.setProperty('--a', `${angle.toFixed(2)}deg`);
        el.style.setProperty('--roll', `${((pos[link.to]! - pos[link.from]!) * 80).toFixed(1)}deg`);
      });
    }
    return moving;
  };

  const draw = (now: number) => {
    const { width, height } = view.canvas;
    const density = width / view.canvas.clientWidth;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (flight?.landed) return;
    ctx.setTransform(density * scale, 0, 0, density * scale, density * cx, density * cy);
    const x = Math.cos(phi) * r;
    const y = Math.sin(phi) * r;
    const life = flight ? 150 : 120;
    trail.push({ x, y, t: now });
    trail = trail.filter((p) => now - p.t < life);
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const [a, b] = [trail[i - 1]!, trail[i]!];
      const f = 1 - (now - a.t) / life;
      ctx.strokeStyle = `rgb(${FLOOR.map((c, k) => Math.round(c + (TINT[k]! - c) * f * 0.85)).join(' ')})`;
      ctx.lineWidth = BALL * (0.4 + 1.3 * f);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    const disc = (dx: number, dy: number, radius: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, radius, 0, TAU);
      ctx.fill();
    };
    disc(0, 3, BALL, 'rgb(5 7 13 / 0.45)');
    disc(0, 0, BALL, '#66dcd4');
    disc(-0.6, -1, BALL - 2.4, '#f2fffd');
  };

  const countLaps = (now: number, dt: number) => {
    if (!flight) laps += dt * 87_431;
    if (now - lapsShown < 45) return;
    lapsShown = now;
    // Once it is out, the count runs back to what it should have been.
    const p = flight?.landed ? Math.min(1, (now - flight.landed) / 280) : 0;
    view.laps.textContent = Math.round(spec.limit + (laps - spec.limit) * (1 - p) ** 5).toLocaleString('en-US');
  };

  const tick = (now: number) => {
    if (unseen(view.root)) return void (frame = requestAnimationFrame(tick));
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const still = prefersReducedMotion();
    const moving = moveRings(now, dt, still);
    moveBall(now, dt, moving, still);
    draw(now);
    countLaps(now, dt);
    const done = flight ? now - flight.at > 1500 : still && !moving;
    frame = done ? 0 : requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  return {
    wake,
    /** `direction` is where the exit is, in radians. */
    measure(direction: number) {
      exit = direction;
      const root = view.root.getBoundingClientRect();
      const svg = view.svg.getBoundingClientRect();
      const goal = view.goal.getBoundingClientRect();
      const density = Math.min(2, window.devicePixelRatio || 1);
      view.canvas.width = Math.round(root.width * density);
      view.canvas.height = Math.round(root.height * density);
      scale = svg.width / (2 * (radius + MARGIN));
      cx = svg.left - root.left + svg.width / 2;
      cy = svg.top - root.top + svg.height / 2;
      // Straight out until it meets the side of the key that faces the dial.
      const [c, sn] = [Math.cos(direction), Math.sin(direction)];
      const reach = Math.max((goal.left - root.left - cx) / c, sn ? (goal.bottom - root.top - cy) / sn : 0);
      far = reach / scale - BALL;
      written.length = 0;
      wake();
    },
    /** Every gap is open. */
    escape() {
      const sweep = (((exit - phi) % TAU) + TAU) % TAU;
      const still = prefersReducedMotion();
      flight = { at: performance.now(), phi, r, sweep, whip: still ? 0 : 60 + sweep * 20, fly: still ? 1 : 110 + far * 0.3, landed: 0 };
      wake();
    },
    stop: () => cancelAnimationFrame(frame),
  };
}
