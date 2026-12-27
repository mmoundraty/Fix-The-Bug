'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { LevelCard } from '@/components/level-up';
import type { AwayReport } from '@/game/types';
import { audio } from '@/lib/audio';
import { compact, duration, money, plural } from '@/lib/format';
import { fx } from '@/lib/fx';
import { useFocus } from '@/lib/use-focus';
import { COMPACT, useMedia } from '@/lib/use-media';
import { onEvents, openOverlay, toast, useGame } from '@/stores/game';
import { AgentAvatar } from './avatar';
import css from './away-log.module.css';

const LINE_MS = 95;

/** What the team did while nobody was looking, printed line by line. The server worked all of it out already. */
export function AwayLog() {
  const report = useGame((s) => s.away);
  useEffect(
    () =>
      onEvents((events) => {
        const e = events.find((x) => x.type === 'away');
        if (e?.type !== 'away') return;
        if (e.report.fixed || e.report.contracts || e.report.troubles) useGame.setState({ away: e.report });
        else toast('The team had nothing to do while you were away. Leave a contract open for them.', 'ai');
      }),
    [],
  );
  return report && <Printout key={report.awayMs} report={report} onClose={() => useGame.setState({ away: null })} />;
}

function Printout({ report: r, onClose }: { report: AwayReport; onClose: () => void }) {
  const agents = useGame((s) => s.snap.agents);
  const level = useGame((s) => s.snap.player.level);
  const waiting = useGame((s) => s.snap.jobs.filter((j) => j.status === 'review').length);
  const el = useRef<HTMLElement>(null);
  const crew = r.agents.filter((a) => a.fixed || a.trouble).sort((a, b) => b.fixed - a.fixed);
  const lines: [string, string][] = [
    ['You were away', duration(r.awayMs)],
    ['They worked', `${duration(r.workedMs)} at ${Math.round(r.rate * 100)}%`],
    ['Bugs repaired', compact(r.fixed)],
    ['Contracts delivered', compact(r.contracts)],
    ['Compute tokens used', compact(r.tokens)],
    ['XP', `+${compact(r.xp)}`],
  ];
  const shown = useMedia(COMPACT) ? 4 : 6;
  const rows = lines.length + Math.min(crew.length, shown);
  const [levels] = useState(() => Array.from({ length: r.levels }, (_, i) => level - r.levels + 1 + i));
  const [printed, setPrinted] = useState(false);
  useFocus(el);
  useEffect(() => {
    let i = 0;
    const timer = setInterval(() => {
      audio.sfx('type', { gain: 0.5, variant: i % 4 });
      if (++i < rows) return;
      clearInterval(timer);
      setPrinted(true);
      audio.sfx('stamp', { gain: 0.8 });
    }, LINE_MS);
    return () => clearInterval(timer);
  }, [rows]);
  const close = () => {
    audio.sfx('coin');
    fx.collect(window.innerWidth / 2, window.innerHeight * 0.6, document.querySelector('[data-hud="money"]'), { count: 14, onArrive: (i) => i < 5 && audio.sfx('coin', { pitch: i * 2, gain: 0.7 }) });
    onClose();
  };
  const late = (i: number) => ({ animationDelay: `${i * LINE_MS}ms` });
  return (
    <div className={css.room}>
      <section ref={el} role="dialog" aria-label="While you were away" tabIndex={-1} className={css.paper} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), close())}>
        <h2>While you were away</h2>
        <dl>{lines.map(([name, value], i) => <div key={name} style={late(i)}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        {r.workedMs < r.awayMs - 60_000 && <p style={late(2)}>On their own they slow down, and stop after a while. The night equipment in the shop helps with both.</p>}
        <ul>
          {crew.slice(0, shown).map((a, i) => {
            const agent = agents.find((x) => x.id === a.id);
            return agent && (
              <li key={a.id} style={late(lines.length + i)}>
                <AgentAvatar type={agent.type} seed={agent.seed} mood={a.fixed ? 'happy' : 'sad'} size={44} />
                <b>{agent.name}</b>
                <span>{a.fixed} repaired{a.trouble > 0 && `, ${a.trouble} went wrong`}</span>
              </li>
            );
          })}
          {crew.length > shown && <li><span>and {plural(crew.length - shown, 'more agent')}</span></li>}
        </ul>
        <p className={css.total} data-shown={printed || undefined}><span>Earned</span><b>{money(r.money)}</b></p>
        {levels.length > 0 && <LevelCard levels={levels} shown={printed} />}
        <footer>
          {waiting > 0 && <button type="button" className="keycap keycap-dark" onClick={() => (close(), openOverlay('team'))}><Icon name="eye" size={16} />{plural(waiting, 'patch', 'patches')} to check</button>}
          <button type="button" className="keycap keycap-fix keycap-lg" onClick={close}>Back to work</button>
        </footer>
      </section>
    </div>
  );
}
