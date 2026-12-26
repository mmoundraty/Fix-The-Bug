'use client';
import { useEffect, useRef } from 'react';
import { Icon } from '@/components/icons';
import { AGENTS } from '@/game/config/agents';
import { EQUIPMENT, EQUIPMENT_KEYS } from '@/game/config/equipment';
import { FEATURES } from '@/game/config/levels';
import { prefersReducedMotion } from '@/lib/motion';
import { activeContracts, currentContract, isFixed, openOverlay, send, useGame } from '@/stores/game';
import css from './guide.module.css';

interface Hint {
  /** Element to point at. */
  at: string;
  text: string;
  /** What the pixel hand acts out. */
  move: 'scrub' | 'drag' | 'tap';
  /** Where a drag ends. */
  to?: string;
}

/** What a newcomer should do right now, read from the game itself rather than from a script, so it can never get stuck. */
function useHint(): Hint | null {
  return useGame((s) => {
    const { snap, overlay, screen, openBug, partial } = s;
    if (snap.tutorial.done && snap.agents.length > 0) return null;
    const { player } = snap;
    const contract = currentContract(s);
    if (contract?.kind === 'tutorial' && !snap.tutorial.done && screen === 'workspace' && !overlay) {
      const [dirt, gap] = contract.bugs;
      if (dirt && !isFixed(s, contract, dirt)) return partial && partial.value > 0.12 ? null : SCRUB;
      if (gap && !isFixed(s, contract, gap)) return openBug === gap.index ? DRAG : OPEN;
      return contract.green ? DELIVER : TEST;
    }
    if (screen !== 'workspace' && !overlay && player.stats.contracts > 0 && player.stats.contracts < 3 && activeContracts(s).length === 0) return BOARD;
    if (overlay || contract) return null;
    if (player.level >= FEATURES.shop && Object.values(snap.equipment).every((t) => t === 0) && EQUIPMENT_KEYS.some((k) => EQUIPMENT[k].tiers[1]!.cost <= player.money && EQUIPMENT[k].tiers[1]!.level <= player.level)) return SHOP;
    if (player.level >= AGENTS.intern.unlockLevel && snap.agents.length === 0 && player.money >= AGENTS.intern.hireCost) return HIRE;
    return null;
  });
}
const SCRUB: Hint = { at: '[data-target="corruption"]', text: 'Hold and drag to scrub it clean', move: 'scrub' };
const OPEN: Hint = { at: '[data-type="syntax"]', text: 'Something is missing here', move: 'tap' };
const DRAG: Hint = { at: '[data-key]:not([data-used])', to: '[data-target="syntax-slot"]', text: 'Drag the missing character into the gap', move: 'drag' };
const TEST: Hint = { at: '[data-target="run-tests"]', text: 'Now see if it works', move: 'tap' };
const DELIVER: Hint = { at: '[data-target="deliver"]', text: 'Send it back to the client', move: 'tap' };
const BOARD: Hint = { at: '[data-nav="contracts"]', text: 'More broken software out there', move: 'tap' };
const SHOP: Hint = { at: '[data-nav="shop"]', text: 'You can afford better tools', move: 'tap' };
const HIRE: Hint = { at: '[data-nav="team"]', text: 'You can afford an intern', move: 'tap' };

/** A pixel hand that shows the gesture once in a while, plus one short line. Never blocks a click. */
export function Guide({ quiet }: { quiet: boolean }) {
  const next = useHint();
  const hint = quiet ? null : next;
  const hand = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!hint) return;
    let animation: Animation | undefined;
    let last: number[] = [];
    const visible = (selector: string) => [...document.querySelectorAll(selector)].find((el) => (el as HTMLElement).offsetParent !== null || el.getClientRects().length > 0);
    const place = () => {
      const target = visible(hint.at);
      if (!hand.current || !note.current) return;
      hand.current.hidden = note.current.hidden = !target;
      if (!target) return void (last = []);
      const r = target.getBoundingClientRect();
      const end = hint.to ? visible(hint.to)?.getBoundingClientRect() : undefined;
      const now = [r.left, r.top, r.width, end?.left ?? 0, end?.top ?? 0];
      // Some buttons bob up and down to be noticed. That is no reason to start the gesture over.
      if (now.every((n, i) => Math.abs(n - last[i]!) < 8)) return;
      last = now;
      const box = note.current.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const below = r.bottom + 54 + box.height < window.innerHeight && hint.move !== 'scrub';
      const top = hint.move === 'scrub' ? r.bottom + 14 : hint.move === 'drag' ? r.bottom + 16 : below ? r.bottom + 46 : r.top - box.height - 22;
      const left = hint.move === 'tap' ? x - box.width / 2 : r.left;
      note.current.style.transform = `translate(${Math.max(10, Math.min(window.innerWidth - box.width - 10, left))}px,${top}px)`;
      animation?.cancel();
      const at = (px: number, py: number, scale = 1, opacity = 1) => ({ transform: `translate(${px}px,${py}px) scale(${scale})`, opacity });
      const y = r.top + r.height / 2;
      const tapX = r.left + r.width * 0.72;
      const tapY = Math.min(r.top + r.height * 0.55, window.innerHeight - 52);
      const frames =
        hint.move === 'scrub'
          ? [at(r.left + r.width * 0.12, y - 14, 1.2, 0), at(r.left + r.width * 0.12, y - 14), at(r.left + r.width * 0.55, y + 12), at(r.left + r.width * 0.2, y + 18), at(r.left + r.width * 0.7, y - 8), at(r.left + r.width * 0.3, y - 16), at(r.left + r.width * 0.3, y - 16, 1.2, 0)]
          : hint.move === 'drag' && end
            ? [at(x, r.top + r.height * 0.7, 1.2, 0), at(x, r.top + r.height * 0.7), at(end.left + end.width / 2, end.top + end.height * 0.8), at(end.left + end.width / 2, end.top + end.height * 0.8), at(end.left + end.width / 2, end.top + end.height * 0.8, 1.2, 0)]
            : [at(tapX + 5, tapY + 12, 1.12), at(tapX, tapY, 0.94), at(tapX + 5, tapY + 12, 1.12)];
      const duration = hint.move === 'scrub' ? 2600 : hint.move === 'drag' ? 2000 : 1300;
      animation = hand.current.animate(frames, { duration, iterations: Infinity, easing: 'ease-in-out' });
      if (!prefersReducedMotion()) return;
      // Holds still on what it points at.
      animation.pause();
      animation.currentTime = duration / 4;
    };
    // Give the element time to arrive, then keep up with scrolling and layout changes.
    const start = setTimeout(place, 250);
    const timer = setInterval(place, 200);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      animation?.cancel();
    };
  }, [hint]);
  if (!hint) return null;
  return (
    <div className={css.guide} key={hint.text}>
      <div ref={hand} className={css.hand} hidden><Icon name="hand" size={36} /></div>
      <p ref={note} className={css.note} role="status" hidden>{hint.text}</p>
    </div>
  );
}

export function SkipIntro() {
  const show = useGame((s) => !s.snap.tutorial.done && s.snap.player.stats.contracts === 0);
  if (!show) return null;
  return (
    <>
      <button type="button" className={css.skip} onClick={() => openOverlay('account')}>Sign in</button>
      <button type="button" className={css.skip} onClick={() => void send({ type: 'tutorial', done: true })}>Skip intro</button>
    </>
  );
}
