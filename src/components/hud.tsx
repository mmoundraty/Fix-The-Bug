'use client';
import { useEffect, useRef } from 'react';
import { AGENTS } from '@/game/config/agents';
import { EFFECTS } from '@/game/config/equipment';
import { FEATURES, MAX_LEVEL, careerStage, xpToNext } from '@/game/config/levels';
import { comboPay } from '@/game/engine/rewards';
import { contractSlots } from '@/game/engine/world';
import { audio } from '@/lib/audio';
import { compact, money } from '@/lib/format';
import { prefersReducedMotion } from '@/lib/motion';
import { type Overlay, activeContracts, comboEnds, comboNow, goTo, isBare, openOverlay, serverNow, tokensNow, useGame } from '@/stores/game';
import { SkipIntro } from '@/features/tutorial/guide';
import { Counter } from './counter';
import { Icon, type IconName } from './icons';
import css from './hud.module.css';

const press = () => audio.sfx('press');

/** Tokens refill on their own, so this ticks by itself instead of waiting for the server. */
function Tokens() {
  const snap = useGame((s) => s.snap);
  const text = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const cap = EFFECTS.tokenCap[snap.equipment.server]!;
  useEffect(() => {
    const show = () => {
      const now = tokensNow({ snap });
      text.current!.textContent = compact(Math.floor(now));
      bar.current!.style.width = `${(now / cap) * 100}%`;
    };
    show();
    const timer = setInterval(() => !document.hidden && show(), 1000);
    return () => clearInterval(timer);
  }, [snap, cap]);
  return (
    <div className={css.tokens} data-hud="tokens" title={`Compute tokens: agents spend them to work. Holds ${compact(cap)}.`}>
      <Icon name="token" size={20} />
      <span className={css.tokenbar}><i ref={bar} /></span>
      <b ref={text} className="hud" />
    </div>
  );
}

export function TopBar() {
  const player = useGame((s) => s.snap.player);
  const link = useGame((s) => s.link);
  const agents = useGame((s) => s.snap.agents.length);
  const bare = useGame(isBare);
  const need = xpToNext(player.level);
  if (bare) return <div className={css.bar} data-empty><SkipIntro /></div>;
  return (
    <header className={css.bar}>
      <button type="button" className={css.level} data-hud="xp" onClick={() => (press(), openOverlay('career'))} title={careerStage(player.level).title}>
        <span className={css.badge}>{player.level}</span>
        <span className={css.career}>
          <b>{careerStage(player.level).title}</b>
          <span className={css.xp} role="meter" aria-label="Experience" aria-valuenow={player.xp} aria-valuemin={0} aria-valuemax={need}>
            <i style={{ width: `${player.level >= MAX_LEVEL ? 100 : (player.xp / need) * 100}%` }} />
          </span>
        </span>
      </button>
      {link === 'lost' && <span className={css.lost} role="status"><Icon name="warning" size={16} />Reconnecting. Your work is kept.</span>}
      <div className={css.money} data-hud="money">
        <Icon name="coin" size={24} />
        <Counter value={player.money} format={money} />
      </div>
      {agents > 0 && <Tokens />}
      <Nav className={css.nav} />
    </header>
  );
}

const ITEMS: { id: 'office' | 'desk' | Overlay; label: string; icon: IconName; level?: number }[] = [
  { id: 'desk', label: 'Code', icon: 'terminal' },
  { id: 'office', label: 'Office', icon: 'monitor' },
  { id: 'contracts', label: 'Contracts', icon: 'briefcase' },
  { id: 'shop', label: 'Shop', icon: 'cart', level: FEATURES.shop },
  { id: 'team', label: 'Team', icon: 'team', level: AGENTS.intern.unlockLevel },
  { id: 'career', label: 'Career', icon: 'trophy', level: 2 },
  { id: 'settings', label: 'Settings', icon: 'gear' },
];

export function Nav({ className = '' }: { className?: string }) {
  const screen = useGame((s) => s.screen);
  const overlay = useGame((s) => s.overlay);
  const snap = useGame((s) => s.snap);
  if (!snap.tutorial.done && snap.player.stats.contracts === 0) return null;
  const { level } = snap.player;
  const reviews = snap.jobs.filter((j) => j.status === 'review').length;
  const badges: Partial<Record<string, number>> = {
    contracts: activeContracts({ snap }).length < contractSlots(snap) ? 1 : 0,
    team: reviews,
    career: snap.challenges.filter((c) => c.claimedAt === null && c.progress >= c.goal).length,
  };
  const here = overlay ?? (screen === 'workspace' ? 'desk' : 'office');
  return (
    <nav className={className} aria-label="Main">
      {ITEMS.filter((i) => level >= (i.level ?? 1)).map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          className={css.item}
          data-nav={id}
          aria-label={badges[id] && id !== 'contracts' ? `${label}, ${badges[id]}` : label}
          aria-current={here === id ? 'page' : undefined}
          onClick={() => {
            press();
            if (id === 'office') goTo('office');
            else if (id === 'desk') activeContracts({ snap }).length ? goTo('workspace') : openOverlay('contracts');
            else openOverlay(overlay === id ? null : id);
          }}
        >
          <Icon name={icon} size={20} />
          <span>{label}</span>
          {badges[id] ? <em>{id === 'contracts' ? '' : badges[id]}</em> : null}
        </button>
      ))}
    </nav>
  );
}

/** Consecutive repairs pay more. The bar shows how long the streak will wait. */
export function Combo() {
  const snap = useGame((s) => s.snap);
  const ends = useGame(comboEnds);
  const bar = useRef<HTMLElement>(null);
  const el = useRef<HTMLDivElement>(null);
  const combo = useGame((s) => comboNow(s));
  const last = useRef(0);
  useEffect(() => {
    if (combo < 2) return void (last.current = 0);
    // A slower kind of bug can pick up a streak that a quick one would have lost.
    el.current!.hidden = false;
    if (combo > last.current && !prefersReducedMotion()) el.current?.animate([{ scale: 1.3 }, { scale: 1 }], { duration: 240, easing: 'cubic-bezier(.34,1.42,.64,1)' });
    last.current = combo;
    const from = snap.player.lastFixAt!;
    const timer = setInterval(() => {
      const left = 1 - (serverNow() - from) / (ends - from);
      if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0, left)})`;
      if (left <= 0) {
        clearInterval(timer);
        last.current = 0;
        el.current!.hidden = true;
        audio.sfx('combo_lost', { gain: 0.5 });
      }
    }, 200);
    return () => clearInterval(timer);
  }, [combo, ends, snap]);
  if (combo < 2) return null;
  return (
    <div ref={el} className={css.combo}>
      <b>{combo}x</b>
      <span>combo<br />+{Math.round((comboPay(snap, combo) - 1) * 100)}% pay</span>
      <i ref={bar} />
    </div>
  );
}
