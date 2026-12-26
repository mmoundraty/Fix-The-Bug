'use client';
import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { CodeLines } from '@/features/debugging/code-lines';
import { SONAR_EVENT, headsFor, useTool, type Head } from '@/features/debugging/tools';
import { EFFECTS } from '@/game/config/equipment';
import { CELLS_PER_CHAR, CELLS_PER_LINE, CLEAN_AT, type CorruptionSolution, type CorruptionSpec } from '@/game/puzzles/corruption';
import { audio, ladder } from '@/lib/audio';
import { fx } from '@/lib/fx';
import { prefersReducedMotion, unseen } from '@/lib/motion';
import { useGame } from '@/stores/game';
import { CorruptionSurface, toCells } from './corruption-surface';
import css from './corruption.module.css';
import type { MinigameProps } from './types';

const TRAILS: Record<string, readonly string[]> = {
  trail_foam: ['#ffffff', '#bfe9ff', '#8fd0ff'],
  trail_embers: ['#ffe0a3', '#ffb35c', '#ff7a3d'],
  trail_petals: ['#fff0f5', '#ffc2d9', '#ff9fc0'],
  trail_static: ['#52dc8f', '#9d92ff', '#ffd35e', '#58b0ff'],
  trail_gold: ['#fff6d6', '#ffd35e', '#d99a2b'],
};
const PULSE_MS = 480;
const BLAST = { radius: 92, power: 1.6 };
/** How fast a held arrow key moves the tool, in px per second. Enough to count as scrubbing at full effort. */
const KEY_SPEED = 650;
const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export const GameTitle = () => <strong className={css.title}>FIX THE BUG</strong>;

/** Code covered in bit rot. Dragging across it wears the crust away and the real code comes back. */
export function CorruptionGame({ spec, equipment, onProgress, onSolve, compact, title }: MinigameProps<CorruptionSpec, CorruptionSolution> & { title?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tool = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const chosen = useTool((s) => s.head);
  const heads = headsFor(equipment.scrubber);
  const head: Head = heads.includes(chosen) ? chosen : 'round';
  const brush = EFFECTS.brush[equipment.scrubber]!;
  const settings = useRef({ head, brush, compact });
  useLayoutEffect(() => void (settings.current = { head, brush, compact }));
  const progress = useEffectEvent(onProgress);
  const solve = useEffectEvent(onSolve);

  useLayoutEffect(() => {
    const el = box.current!;
    const surface = new CorruptionSurface(canvas.current!, spec);
    const scrubSound = audio.loop('scrub');
    const beamSound = audio.loop('beam');
    let rect = el.getBoundingClientRect();
    let cell = 8;
    let frame = 0;
    let last = 0;
    let down = false;
    let solved = false;
    let linesDone = 0;
    let shown = 0;
    let stuckSince = Infinity;
    let pulseAt = 0;
    let angle = 0;
    const at = { x: 0, y: 0 };
    const from = { x: 0, y: 0 };
    let speed = 0;
    /** The pointer in the window. The code can scroll away underneath it. */
    const hand = { x: 0, y: 0, id: -1 };
    /** Arrow keys that are down, and where each one pushes the tool. */
    const keys = new Map<string, readonly [number, number]>();

    const measure = () => {
      rect = el.getBoundingClientRect();
      cell = rect.height / spec.rows;
      surface.resize(cell);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);

    const puff = (cells: readonly number[], limit: number) => {
      if (!cells.length) return;
      const trail = TRAILS[useGame.getState().snap.settings.trail] ?? TRAILS.trail_foam!;
      const stride = Math.max(1, Math.ceil(cells.length / limit));
      for (let k = 0; k < cells.length; k += stride) {
        const i = cells[k]!;
        const x = rect.left + ((i % spec.cols) + 0.5) * cell;
        const y = rect.top + (Math.floor(i / spec.cols) + 0.5) * cell;
        fx.burst(x, y, {
          count: 1, colors: k % (stride * 3) === 0 ? trail : [surface.colorAt(i)], speed: 60 + Math.min(260, speed * 0.22),
          angle: Math.atan2(at.y - from.y, at.x - from.x), spread: 1.1, size: cell * 0.95, life: 0.5,
        });
      }
    };
    const placeTool = () => {
      const t = tool.current!;
      t.style.transform = `translate(${at.x}px,${at.y}px) rotate(${angle}rad)`;
    };
    const report = () => {
      const now = surface.cleared;
      if (now > shown + 0.004 || now >= CLEAN_AT) {
        shown = now;
        stuckSince = performance.now();
        percent.current!.textContent = `${Math.min(solved ? 100 : 99, Math.floor((now / CLEAN_AT) * 100))}%`;
        progress(Math.min(1, now / CLEAN_AT));
      }
      if (now >= CLEAN_AT && !solved) {
        solved = true;
        percent.current!.textContent = '100%';
        surface.shed(0, spec.rows, at.x / cell, 0.3, at.y / cell);
        el.dataset.solved = 'true';
        solve({ cleared: 1 });
      }
    };

    const follow = () => {
      rect = el.getBoundingClientRect();
      at.x = hand.x - rect.left;
      at.y = hand.y - rect.top;
    };
    const steer = (dt: number) => {
      for (const [dx, dy] of keys.values()) {
        at.x = Math.max(0, Math.min(rect.width, at.x + dx * KEY_SPEED * dt));
        at.y = Math.max(0, Math.min(rect.height, at.y + dy * KEY_SPEED * dt));
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (keys.size) steer(dt);
      else if (down) follow();
      const { head, brush, compact } = settings.current;
      // Fingers hide what they touch, so small screens get a slightly bigger head.
      const grow = compact ? 1.3 : 1;
      if (down && !solved) {
        const moved = Math.hypot(at.x - from.x, at.y - from.y);
        // Smoothed over time, not over frames: screens refresh anywhere from 60 to 280 times a second.
        speed += (moved / Math.max(dt, 0.001) - speed) * (1 - Math.exp(-dt / 0.05));
        if (moved > 1.5) {
          const heading = Math.atan2(at.y - from.y, at.x - from.x);
          let turn = heading - angle;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          // A bar has no front or back: turn the short way.
          if (Math.abs(turn) > Math.PI / 2) turn -= Math.sign(turn) * Math.PI;
          angle += turn * Math.min(1, dt * 16);
        }
        if (head === 'pulse') {
          if (now >= pulseAt) {
            pulseAt = now + PULSE_MS;
            puff(surface.blast(at.x / cell, at.y / cell, toCells(BLAST.radius) * grow, (BLAST.power * brush.power) / 10), 46);
            audio.sfx('sort', { pitch: -5 });
            if (!prefersReducedMotion()) tool.current!.firstElementChild!.animate([{ transform: 'scale(1.25)', opacity: 1 }, { transform: 'scale(1)', opacity: 1 }], { duration: PULSE_MS, easing: 'cubic-bezier(.22,1,.36,1)' });
          }
        } else {
          // Scrubbing beats holding still, but holding still works too.
          const effort = 0.55 + 0.55 * Math.min(1, speed / 650);
          const r = toCells(brush.radius) * grow;
          const shape =
            head === 'fan' ? { rx: toCells(17) * grow, ry: toCells(82) * grow, power: brush.power * 1.05 }
            : head === 'beam' ? { rx: toCells(13) * grow, ry: toCells(13) * grow, power: brush.power * 9 }
            : { rx: r, ry: r, power: brush.power };
          const { popped, contact } = surface.scrub({
            x0: from.x / cell, y0: from.y / cell, x1: at.x / cell, y1: at.y / cell, ...shape, power: shape.power * effort, dt, angle: head === 'fan' ? angle : 0,
          });
          puff(popped, 7);
          if (popped.length) audio.sfx('scrub_pop', { gain: Math.min(1, 0.35 + popped.length / 26), pan: (at.x / rect.width) * 1.2 - 0.6 });
          scrubSound.set(head === 'beam' ? 0 : Math.min(1, speed / 1100) * (0.25 + 0.75 * Math.min(1, contact * 3)));
          beamSound.set(head === 'beam' ? 0.7 : 0);
        }
        from.x = at.x;
        from.y = at.y;
        for (let n = surface.finishLines(at.x / cell); n > 0; n--) audio.sfx('test_pass', { pitch: ladder(linesDone++), gain: 0.4 });
        report();
        placeTool();
      }
      const { popped, busy } = surface.settle(dt);
      puff(popped, solved ? 26 : 10);
      if (popped.length) report();
      if (surface.sonar > 0) {
        surface.sonar = Math.max(0, surface.sonar - dt / 1.1);
        surface.draw();
      }
      // What just came off may have been the last of it, and then the rest starts falling now.
      frame = down || busy || popped.length || surface.sonar > 0 ? requestAnimationFrame(tick) : 0;
    };
    const run = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const press = () => {
      from.x = at.x;
      from.y = at.y;
      down = true;
      pulseAt = 0;
      stuckSince = performance.now();
      el.dataset.scrubbing = 'true';
      run();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button > 0 || solved || down) return;
      e.preventDefault();
      Object.assign(hand, { x: e.clientX, y: e.clientY, id: e.pointerId });
      follow();
      el.setPointerCapture(e.pointerId);
      press();
    };
    const onMove = (e: PointerEvent) => {
      if (down && (keys.size || e.pointerId !== hand.id)) return;
      Object.assign(hand, { x: e.clientX, y: e.clientY, id: e.pointerId });
      if (down) return;
      follow();
      placeTool();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const way = ARROWS[e.key];
      if (!way || solved || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      keys.set(e.key, way);
      if (!down) press();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (keys.delete(e.key) && !keys.size) stop();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId === hand.id) stop();
    };
    const stop = () => {
      keys.clear();
      down = false;
      speed = 0;
      scrubSound.set(0);
      beamSound.set(0);
      delete el.dataset.scrubbing;
    };
    const onSonar = () => {
      surface.sonar = 1;
      run();
    };
    // Life signs, and a free hint for anyone hunting the last crumbs. Slow on purpose; nothing runs while nobody can see it.
    const idle = setInterval(() => {
      if (solved || unseen(el)) return;
      if (!prefersReducedMotion()) surface.glimmer(Math.ceil(surface.hp.length / 260));
      if (shown > 0.55 && performance.now() - stuckSince > 9000) {
        stuckSince = performance.now();
        onSonar();
      }
    }, 240);

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    // All there is when the button was let go out of the page's sight, such as in another window.
    el.addEventListener('lostpointercapture', onUp);
    el.addEventListener('keydown', onKeyDown);
    el.addEventListener('keyup', onKeyUp);
    el.addEventListener('blur', stop);
    window.addEventListener(SONAR_EVENT, onSonar);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(idle);
      observer.disconnect();
      scrubSound.stop();
      beamSound.stop();
      window.removeEventListener(SONAR_EVENT, onSonar);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('lostpointercapture', onUp);
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('keyup', onKeyUp);
      el.removeEventListener('blur', stop);
    };
  }, [spec]);

  return (
    <div className={css.wrap} style={{ '--w': `calc(${(spec.cols / CELLS_PER_CHAR / 1.3).toFixed(2)} * 0.6em)` } as React.CSSProperties}>
      <CodeLines lines={spec.lines} />
      {title && <GameTitle />}
      <div
        ref={box}
        className={css.surface}
        data-head={head}
        data-target="corruption"
        role="application"
        tabIndex={0}
        aria-label="Corrupted code. Hold the arrow keys to scrub it clean"
        style={{ width: `calc(${(spec.cols / CELLS_PER_CHAR).toFixed(3)} * 0.6em)`, height: `calc(${spec.rows / CELLS_PER_LINE} * 1.6em)` }}
      >
        <canvas ref={canvas} className={css.canvas} />
        <div ref={tool} className={css.tool} style={{ '--r': `${brush.radius * (compact ? 0.9 : 1)}px` } as React.CSSProperties}>
          <i className={css[head]} data-tier={equipment.scrubber} />
        </div>
      </div>
      <span ref={percent} className={css.percent} aria-live="off">0%</span>
    </div>
  );
}
