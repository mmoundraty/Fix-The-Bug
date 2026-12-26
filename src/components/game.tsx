'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AwayLog } from '@/features/agents/away-log';
import { Team } from '@/features/agents/team';
import { ContractBoard } from '@/features/contracts/board';
import { Delivery } from '@/features/contracts/delivery';
import { Hotfix } from '@/features/contracts/hotfix';
import { Workspace } from '@/features/debugging/workspace';
import { OfficeScreen } from '@/features/office/office-screen';
import { Career } from '@/features/progression/career';
import { Settings } from '@/features/settings/settings';
import { Guide } from '@/features/tutorial/guide';
import { Shop } from '@/features/upgrades/shop';
import { contractSlots } from '@/game/engine/world';
import type { Contract, GameEvent, Hotfix as Call, Snapshot } from '@/game/types';
import { audio } from '@/lib/audio';
import { attachFx, resize } from '@/lib/fx';
import { type Account, activeContracts, closeBug, connect, currentContract, goTo, hydrate, onEvents, openContract, openOverlay, send, shownHealth, touch, useGame } from '@/stores/game';
import css from './game.module.css';
import { Nav, TopBar } from './hud';
import { Icon } from './icons';
import { LevelUp } from './level-up';
import { attachRewards } from './rewards';

type Delivered = Extract<GameEvent, { type: 'delivered' }>;

export function Game({ initial, account }: { initial: Snapshot | null; account: Account | null }) {
  useState(() => hydrate(initial, account));
  const screen = useGame((s) => s.screen);
  const overlay = useGame((s) => s.overlay);
  const contract = useGame(currentContract);
  const [shipped, setShipped] = useState<{ contract: Contract; result: Delivered | null; levels: number[] } | null>(null);
  const [urgent, setUrgent] = useState<Call | null>(null);
  const watching = useRef<Contract | null>(null);
  useLayoutEffect(() => void (watching.current = screen === 'workspace' && !overlay && !urgent ? contract : null));
  useUpkeep();

  useEffect(
    () =>
      onEvents((events) => {
        const levels = events.flatMap((e) => (e.type === 'level_up' ? [e.level] : []));
        const mine = events.find((e) => e.type === 'delivered' && e.by === 'player');
        if (mine?.type === 'delivered') return setShipped((s) => s && { ...s, result: mine, levels });
        // The team shipped what the player was looking at: they get to see it work, too.
        const seen = watching.current;
        const team = events.find((e) => e.type === 'delivered' && e.contractId === seen?.id);
        if (seen && team?.type === 'delivered' && !events.some((e) => e.type === 'away')) setShipped({ contract: seen, result: team, levels });
      }),
    [],
  );
  const deliver = () => {
    if (!contract) return;
    setShipped({ contract, result: null, levels: [] });
    void send({ type: 'deliver', contractId: contract.id }).then((r) => r || setShipped((s) => (s?.result ? s : null)));
  };
  const leaveDelivery = (to: 'contracts' | 'office') => {
    setShipped(null);
    const { snap } = useGame.getState();
    const next = activeContracts({ snap });
    if (to === 'contracts' && next.length >= contractSlots(snap)) openContract(next[0]!.id);
    else goTo('office', to === 'contracts' ? 'contracts' : null);
    if (!useGame.getState().snap.tutorial.done) void send({ type: 'tutorial', done: true });
  };
  const working = screen === 'workspace' && contract;

  return (
    <div className={css.game}>
      <TopBar />
      <div className={css.screen}>
        <div className="h-full min-h-0" inert={overlay !== null || shipped !== null || urgent !== null}>
          {working ? <Workspace contract={contract} onDeliver={deliver} /> : <OfficeScreen />}
        </div>
        {overlay === 'contracts' && <ContractBoard />}
        {overlay === 'shop' && <Shop />}
        {overlay === 'team' && <Team />}
        {overlay === 'career' && <Career />}
        {(overlay === 'settings' || overlay === 'account') && <Settings account={overlay === 'account'} />}
        <Hotfix open={urgent} setOpen={setUrgent} covered={overlay !== null || shipped !== null} />
        {shipped && <Delivery {...shipped} onDone={leaveDelivery} />}
        <AwayLog />
      </div>
      <Nav className={css.tabs} />
      <Toasts />
      <Guide quiet={shipped !== null} />
      <LevelUp />
      <canvas ref={attachFx} className={css.fx} aria-hidden />
    </div>
  );
}

/** Everything that runs for as long as the game is open. */
function useUpkeep() {
  const settings = useGame((s) => s.snap.settings);
  const scene = useGame((s) => (s.screen === 'workspace' && currentContract(s) ? 'workspace' : 'office'));
  useEffect(() => {
    const stops = [connect(), attachRewards()];
    window.addEventListener('resize', resize);
    // The first touch wakes the sound and creates the player; until then nothing is sent or stored.
    const wake = () => {
      audio.unlock();
      touch();
    };
    // Screen readers and voice control only click.
    const touches = ['pointerdown', 'keydown', 'click'];
    for (const type of touches) window.addEventListener(type, wake, { capture: true });
    // Keys tick softly as the mouse runs over them.
    let over: Element | null = null;
    const hover = (e: PointerEvent) => {
      const key = e.pointerType === 'mouse' ? (e.target as Element).closest?.('.keycap:not(:disabled), [data-nav]') : null;
      if (key && key !== over) audio.sfx('hover');
      over = key ?? null;
    };
    window.addEventListener('pointerover', hover, { passive: true });
    // Code health is audible: dirty projects sound muffled.
    const clarity = setInterval(() => {
      const s = useGame.getState();
      const open = s.screen === 'workspace' ? currentContract(s) : null;
      audio.setClarity(open ? shownHealth(s, open) : 1);
    }, 400);
    return () => {
      stops.forEach((stop) => stop());
      clearInterval(clarity);
      window.removeEventListener('resize', resize);
      for (const type of touches) window.removeEventListener(type, wake, { capture: true });
      window.removeEventListener('pointerover', hover);
    };
  }, []);
  useEffect(() => audio.setVolumes(settings), [settings]);
  useEffect(() => audio.setScene(scene), [scene]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      const reduced = settings.motion === 'reduced' || (settings.motion === 'auto' && query.matches);
      document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [settings.motion]);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const s = useGame.getState();
      if (s.overlay) openOverlay(null);
      else if (s.openBug !== null) closeBug();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return (
    <ul className={css.toasts} role="status">
      {toasts.map((t) => (
        <li key={t.id} data-tone={t.tone}>
          {t.icon && <Icon name={t.icon} size={24} />}
          <span>{t.title && <b>{t.title}</b>}{t.text}</span>
        </li>
      ))}
    </ul>
  );
}
