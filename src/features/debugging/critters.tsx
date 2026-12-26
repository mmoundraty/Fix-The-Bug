'use client';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { ECONOMY } from '@/game/config/economy';
import type { Contract } from '@/game/types';
import { audio } from '@/lib/audio';
import { money } from '@/lib/format';
import { fx } from '@/lib/fx';
import { prefersReducedMotion } from '@/lib/motion';
import { send, serverNow } from '@/stores/game';
import css from './critters.module.css';

const SIZE = 40;
const SHELLS = [['#e88148', '#b9552f'], ['#ff6358', '#b23a3c'], ['#ffcb52', '#c78a24']] as const;

/** Actual insects. One wanders across the code now and then; squash it before it gets away. */
export function Critters({ contract }: { contract: Contract }) {
  const [critter, setCritter] = useState<number | null>(null);
  const infested = contract.modifier === 'infested';
  const over = contract.kind === 'tutorial' || contract.critters >= ECONOMY.critterMaxPerContract * (infested ? 4 : 1);
  const since = contract.critterAt ?? contract.acceptedAt ?? 0;
  useEffect(() => {
    if (critter !== null || over) return;
    const ready = since + ECONOMY.critterCooldownMs * (infested ? 0.3 : 1) - serverNow();
    let timer: ReturnType<typeof setTimeout>;
    const hatch = () => {
      if (document.hidden) timer = setTimeout(hatch, 5000);
      else setCritter(Math.floor(Math.random() * 1e6));
    };
    timer = setTimeout(hatch, Math.max(0, ready) + (infested ? 1500 + Math.random() * 5000 : 6000 + Math.random() * 34_000));
    return () => clearTimeout(timer);
  }, [critter, over, infested, since]);
  return <div className={css.floor}>{critter !== null && <Critter key={critter} shell={SHELLS[critter % 3]!} contractId={contract.id} onGone={() => setCritter(null)} />}</div>;
}

function Critter({ shell: [light, dark], contractId, onGone }: { shell: readonly [string, string]; contractId: string; onGone: () => void }) {
  const el = useRef<HTMLButtonElement>(null);
  const gone = useEffectEvent(onGone);
  const [flat, setFlat] = useState(false);
  useLayoutEffect(() => {
    const bug = el.current!;
    if (flat) {
      const timer = setTimeout(() => gone(), 1500);
      return () => clearTimeout(timer);
    }
    const floor = bug.parentElement!;
    const { width, height } = floor.getBoundingClientRect();
    const west = Math.random() < 0.5;
    let x = west ? -SIZE : width + SIZE;
    let y = height * (0.15 + Math.random() * 0.6);
    let heading = west ? 0 : Math.PI;
    const place = () => (bug.style.transform = `translate(${x - SIZE / 2}px,${y - SIZE / 2}px) rotate(${heading + Math.PI / 2}rad)`);
    if (prefersReducedMotion()) {
      // Sits still for a while instead of running about.
      x = width * (0.55 + Math.random() * 0.35);
      heading = -0.6;
      place();
      const timer = setTimeout(() => gone(), 14_000);
      return () => clearTimeout(timer);
    }
    const hand = { x: -999, y: -999 };
    const follow = (e: PointerEvent) => {
      const r = floor.getBoundingClientRect();
      Object.assign(hand, { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    window.addEventListener('pointermove', follow, { passive: true });
    let last = performance.now();
    let age = 0;
    let turn = 0;
    let rest = 0;
    let frame = 0;
    const steer = (to: number, much: number) => (heading += Math.atan2(Math.sin(to - heading), Math.cos(to - heading)) * Math.min(1, much));
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      age += dt;
      const scared = Math.hypot(hand.x - x, hand.y - y) < 95;
      if (rest > 0 && !scared) rest -= dt;
      else {
        rest = 0;
        turn = turn * (1 - 2 * dt) + (Math.random() - 0.5) * 26 * dt;
        heading += turn * dt;
        // Stays on the page until it has been noticed, then heads for the nearest side.
        if (age > 10) steer(x < width / 2 ? Math.PI : 0, 2 * dt);
        else if (x < 60 || x > width - 60 || y < 40 || y > height - 40) steer(Math.atan2(height / 2 - y, width / 2 - x), 3 * dt);
        if (scared) steer(Math.atan2(y - hand.y, x - hand.x), 5 * dt);
        else if (Math.random() < dt * 0.4) rest = 0.25 + Math.random() * 0.8;
        const speed = scared ? 165 : 78;
        x += Math.cos(heading) * speed * dt;
        y += Math.sin(heading) * speed * dt;
      }
      bug.toggleAttribute('data-resting', rest > 0);
      place();
      if (age > 3 && (x < -SIZE || x > width + SIZE || y < -SIZE || y > height + SIZE)) return gone();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', follow);
    };
  }, [flat]);

  const squash = () => {
    if (flat) return;
    const r = el.current!.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    setFlat(true);
    audio.sfx('squash');
    fx.burst(x, y, { count: 16, colors: [light, dark, '#fff2c4'], speed: 210, size: 6 });
    void send({ type: 'squash', contractId }, { quiet: true }).then((result) => {
      const pay = result?.events.find((e) => e.type === 'money' && e.reason === 'critter');
      if (pay?.type !== 'money') return;
      fx.floater(x, y - 20, `+${money(pay.amount)}`);
      fx.collect(x, y, document.querySelector('[data-hud="money"]'), { count: 3, onArrive: (i) => audio.sfx('coin', { pitch: i * 2, gain: 0.7 }) });
    });
  };
  return (
    <button ref={el} type="button" className={css.critter} data-flat={flat || undefined} data-target="critter" aria-label="Squash the insect" onPointerDown={(e) => (e.stopPropagation(), squash())} onClick={squash}>
      <svg viewBox="0 0 16 16" width={SIZE} height={SIZE} shapeRendering="crispEdges" aria-hidden>
        <g fill="#2a1520">
          <path className={css.stepA} d="M2 4h3v1H2zM1 8h3v1H1zM2 12h3v1H2zM11 5h3v1h-3zM12 9h3v1h-3zM11 12h3v1h-3z" />
          <path className={css.stepB} d="M2 5h3v1H2zM1 9h3v1H1zM2 11h3v1H2zM11 4h3v1h-3zM12 8h3v1h-3zM11 13h3v1h-3z" />
          <path d="M5 0h1v2H5zM10 0h1v2h-1zM6 1h4v3H6zM5 3h6v3H5z" />
        </g>
        <path d="M5 6h6v1h1v5h-1v1h-1v1H6v-1H5v-1H4V7h1z" fill={dark} />
        <path d="M5 6h3v8H6v-1H5v-1H4V7h1z" fill={light} />
        <path d="M5 8h2v2H5zM9 8h2v2H9zM6 11h1v1H6zM9 11h1v1H9z" fill="#2a1520" />
        <path d="M6 2h1v1H6zM9 2h1v1H9z" fill="#fff" />
      </svg>
    </button>
  );
}
