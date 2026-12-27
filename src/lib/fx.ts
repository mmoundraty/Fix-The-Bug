// One full-screen particle canvas shared by the whole game. Particles are square and unsmoothed to
// match the pixel theme. The loop runs only while something is alive.
import { center } from './drag';
import { prefersReducedMotion } from './motion';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  /** Flies to a point instead of falling. */
  goal?: { x: number; y: number; onArrive?: () => void };
}

const MAX = 700;
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let live: Particle[] = [];
let frame = 0;
let last = 0;

export function attachFx(element: HTMLCanvasElement | null): void {
  canvas = element;
  ctx = element?.getContext('2d') ?? null;
  resize();
}
export function resize(): void {
  if (!canvas) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function tick(now: number) {
  // The canvas can be taken away while something is still in the air.
  if (!canvas || !ctx) {
    live = [];
    frame = 0;
    return;
  }
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  live = live.filter((p) => {
    p.age += dt;
    if (p.age >= p.life) {
      p.goal?.onArrive?.();
      return false;
    }
    const t = p.age / p.life;
    if (p.goal) {
      // Drift out first, then get pulled in: reads as "collected", not "teleported".
      const pull = t * t * t;
      p.x += p.vx * dt * (1 - t);
      p.y += p.vy * dt * (1 - t);
      p.x += (p.goal.x - p.x) * pull * Math.min(1, dt * 26);
      p.y += (p.goal.y - p.y) * pull * Math.min(1, dt * 26);
    } else {
      p.vy += p.gravity * dt;
      const slow = Math.max(0, 1 - p.drag * dt);
      p.vx *= slow;
      p.vy *= slow;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    ctx!.globalAlpha = p.goal ? 1 : 1 - t * t;
    ctx!.fillStyle = p.color;
    const s = p.goal ? p.size : p.size * (1 - t * 0.6);
    ctx!.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.ceil(s), Math.ceil(s));
    return true;
  });
  ctx.globalAlpha = 1;
  frame = live.length ? requestAnimationFrame(tick) : 0;
  if (!frame) ctx.clearRect(0, 0, canvas.width, canvas.height);
}
function add(p: Particle) {
  if (!ctx || live.length >= MAX) return;
  live.push(p);
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

export interface BurstOptions {
  count?: number;
  colors?: readonly string[];
  /** Initial speed in px per second. */
  speed?: number;
  /** Direction in radians and half-angle of the cone. Defaults to all around. */
  angle?: number;
  spread?: number;
  size?: number;
  life?: number;
  gravity?: number;
}
const FIX_COLORS = ['#52dc8f', '#b9ffd6', '#e8ebf5'];
/** Crumbs of something broken. */
export const RUST = ['#ab4a38', '#742f34', '#e88148'];

export const fx = {
  /** A puff of pixels at viewport coordinates. */
  burst(x: number, y: number, { count = 14, colors = FIX_COLORS, speed = 190, angle = 0, spread = Math.PI, size = 5, life = 0.55, gravity = 520 }: BurstOptions = {}) {
    if (prefersReducedMotion()) return;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() * 2 - 1) * spread;
      const v = speed * (0.35 + Math.random() * 0.75);
      add({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: life * (0.6 + Math.random() * 0.6),
        size: size * (0.6 + Math.random() * 0.8), color: colors[(Math.random() * colors.length) | 0]!, gravity, drag: 1.6,
      });
    }
  },
  /** The same from the middle of an element. */
  burstOn(el: Element, options?: BurstOptions) {
    const { x, y } = center(el);
    fx.burst(x, y, options);
  },
  /** Coins (or tokens) that fly from a point to an element, usually a HUD counter. */
  collect(x: number, y: number, target: Element | null, { count = 8, color = '#ffd35e', onArrive }: { count?: number; color?: string; onArrive?: (index: number) => void } = {}) {
    if (!target || prefersReducedMotion()) return onArrive?.(0);
    const goal = center(target);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 90 + Math.random() * 190;
      add({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, age: 0, life: 0.62 + i * 0.035 + Math.random() * 0.1, size: 7, color,
        gravity: 0, drag: 0, goal: { ...goal, onArrive: () => onArrive?.(i) },
      });
    }
  },
  /** "+$12" rising from where it was earned. */
  floater(x: number, y: number, text: string, color = 'var(--color-coin)') {
    const el = document.createElement('div');
    el.textContent = text;
    el.className = 'hud';
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;color:${color};font-size:20px;z-index:80;pointer-events:none;transform:translate(-50%,-50%);text-shadow:0 2px 0 #05070d,0 0 1px #05070d;white-space:nowrap`;
    document.body.append(el);
    const rise = prefersReducedMotion() ? 0 : 46;
    el.animate(
      [
        { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
        { transform: `translate(-50%,calc(-50% - ${rise * 0.35}px)) scale(1.12)`, opacity: 1, offset: 0.18 },
        { transform: `translate(-50%,calc(-50% - ${rise * 0.6}px)) scale(1)`, opacity: 1, offset: 0.7 },
        { transform: `translate(-50%,calc(-50% - ${rise}px)) scale(1)`, opacity: 0 },
      ],
      { duration: 950, easing: 'cubic-bezier(.22,1,.36,1)' },
    ).onfinish = () => el.remove();
  },
};
