'use client';
import { useEffect, useLayoutEffect, useState } from 'react';
import { AwayLog, closeAway } from '@/features/agents/away-log';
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
import type { Snapshot } from '@/game/types';
import { audio } from '@/lib/audio';
import { attachFx, resize } from '@/lib/fx';
import { type Account, activeContracts, closeBug, connect, currentContract, goTo, hydrate, openContract, openOverlay, send, shownHealth, touch, useGame } from '@/stores/game';
import css from './game.module.css';
import { Nav, TopBar } from './hud';
import { Icon } from './icons';
import { LevelUp } from './level-up';
import { attachRewards } from './rewards';

export function Game({ initial, account }: { initial: Snapshot | null; account: Account | null }) {
  useState(() => hydrate(initial, account));
  const screen = useGame((s) => s.screen);
  const overlay = useGame((s) => s.overlay);
  const contract = useGame(currentContract);
  const receipt = useGame((s) => s.receipt);
  const covered = useGame((s) => s.overlay !== null || s.receipt !== null || s.away !== null);
  const busy = useGame((s) => s.urgent !== null) || covered;
  useUpkeep();
  const leaveDelivery = (to: 'contracts' | 'office') => {
    const { snap } = useGame.getState();
    // Until the server has answered, the finished one is still on the desk.
    const next = activeContracts({ snap }).filter((c) => c.id !== receipt?.contract.id);
    if (to === 'contracts' && next.length >= contractSlots(snap)) openContract(next[0]!.id);
    else goTo('office', to === 'contracts' ? 'contracts' : null);
    if (!snap.tutorial.done) void send({ type: 'tutorial', done: true });
  };

  return (
    <div className={css.game}>
      <TopBar />
      <div className={css.screen}>
        <div className="h-full min-h-0" inert={busy}>
          {screen === 'workspace' && contract ? <Workspace contract={contract} /> : <OfficeScreen />}
        </div>
        <Hotfix covered={covered} />
        <div className="contents" inert={overlay !== null}>
          {receipt && <Delivery {...receipt} onDone={leaveDelivery} />}
          <AwayLog />
        </div>
        {overlay === 'contracts' && <ContractBoard />}
        {overlay === 'shop' && <Shop />}
        {overlay === 'team' && <Team />}
        {overlay === 'career' && <Career />}
        {(overlay === 'settings' || overlay === 'account') && <Settings account={overlay === 'account'} />}
      </div>
      <Nav className={css.tabs} />
      <Toasts />
      <Guide quiet={busy} />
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
  // By number, not as one object: that is new with every answer, and would pull a fader back out of the player's hand.
  const { music, sfx, ui } = settings;
  useEffect(() => audio.setVolumes({ music, sfx, ui }), [music, sfx, ui]);
  useEffect(() => audio.setScene(scene), [scene]);
  // Before the first frame, and before anything on screen asks how much it may move.
  useLayoutEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      const reduced = settings.motion === 'reduced' || (settings.motion === 'auto' && query.matches);
      document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [settings.motion]);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);
  // Puts away whatever is on top, wherever the focus is. A puzzle that uses the key itself comes first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const s = useGame.getState();
      if (s.overlay) openOverlay(null);
      else if (s.away) closeAway();
      else if (s.receipt) return;
      else if (s.urgent) useGame.setState({ urgent: null });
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
