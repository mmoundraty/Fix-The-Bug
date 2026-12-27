// Pointer dragging that never touches React state: handlers write transforms straight to the element.
// Works the same for mouse, pen and touch. Elements that can be dragged need `touch-action: none`.
import { prefersReducedMotion } from './motion';

export interface DragState {
  /** Pointer position in the viewport. */
  x: number;
  y: number;
  /** Distance from where the drag began. */
  dx: number;
  dy: number;
  /** Speed over the last few frames, px per second. For throwing things. */
  vx: number;
  vy: number;
  /** The pointer never left the spot where it went down. Carrying something out and back again is not a tap. */
  tap: boolean;
}
/** How far a finger wanders while it means to hold still, in px. */
const TAP = 6;
export interface DragHandlers {
  onMove?: (state: DragState) => void;
  /** `cancelled` is true when the browser took the pointer away; put the piece back. */
  onEnd: (state: DragState, cancelled: boolean) => void;
}

type Pointer = { clientX: number; clientY: number; pointerId: number; currentTarget: EventTarget | null; button: number; preventDefault(): void };

export function startDrag(event: Pointer, { onMove, onEnd }: DragHandlers): void {
  if (event.button > 0) return;
  event.preventDefault();
  const el = event.currentTarget as Element;
  const { pointerId, clientX: x0, clientY: y0 } = event;
  el.setPointerCapture(pointerId);
  let frame = 0;
  let trail = [{ x: x0, y: y0, t: performance.now() }];
  let tap = true;
  const track = ({ clientX: x, clientY: y }: PointerEvent) => {
    trail.push({ x, y, t: performance.now() });
    tap &&= Math.hypot(x - x0, y - y0) < TAP;
  };
  const state = (): DragState => {
    const now = trail[trail.length - 1]!;
    const then = trail.find((p) => now.t - p.t < 90) ?? now;
    const dt = Math.max(0.008, (now.t - then.t) / 1000);
    return { x: now.x, y: now.y, dx: now.x - x0, dy: now.y - y0, vx: (now.x - then.x) / dt, vy: (now.y - then.y) / dt, tap };
  };
  const move = (e: Event) => {
    const p = e as PointerEvent;
    if (p.pointerId !== pointerId) return;
    track(p);
    if (trail.length > 12) trail = trail.slice(-12);
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      // The piece may be gone, together with everything it was dragged across.
      if (el.isConnected) onMove?.(state());
    });
  };
  const finish = (e: Event) => {
    if ((e as PointerEvent).pointerId !== pointerId) return;
    cancelAnimationFrame(frame);
    for (const [type, fn] of listeners) el.removeEventListener(type, fn);
    const cancelled = e.type !== 'pointerup';
    if (!cancelled) track(e as PointerEvent);
    // The last movement may still be waiting for its frame; without it a quick drag would land where it was a moment ago.
    if (!cancelled) onMove?.(state());
    onEnd(state(), cancelled);
  };
  // The last one is all there is when the button was let go out of the page's sight, such as in another window.
  const listeners = [['pointermove', move], ['pointerup', finish], ['pointercancel', finish], ['lostpointercapture', finish]] as const;
  for (const [type, fn] of listeners) el.addEventListener(type, fn);
}

/** Animates an element from where it is to a transform. Resolves when it lands; interruptible. */
export function springTo(el: HTMLElement | SVGElement, transform: string, { ms = 180, easing = 'cubic-bezier(.34,1.42,.64,1)' } = {}): Promise<void> {
  const from = getComputedStyle(el).transform;
  for (const a of el.getAnimations()) a.cancel();
  el.style.transform = transform;
  return el.animate([{ transform: from === 'none' ? 'translate(0,0)' : from }, { transform }], { duration: prefersReducedMotion() ? 1 : ms, easing }).finished.then(
    () => {},
    () => {},
  );
}

/** The middle of an element, in the viewport. */
export const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** The closest target within reach, or null. */
export function nearest<T extends { x: number; y: number }>(x: number, y: number, targets: readonly T[], reach: number): T | null {
  let best: T | null = null;
  let bestDistance = reach;
  for (const t of targets) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d <= bestDistance) (best = t), (bestDistance = d);
  }
  return best;
}
