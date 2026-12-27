'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { UnlockLine } from '@/components/level-up';
import { Meter } from '@/components/meter';
import { Sheet } from '@/components/sheet';
import { ECONOMY, REP_RANKS, repRank } from '@/game/config/economy';
import { CAREER, FEATURES, MAX_LEVEL, careerStage, unlocksAt, xpToNext } from '@/game/config/levels';
import { CHALLENGES, type ChallengeKey } from '@/game/config/achievements';
import { challengeReward } from '@/game/engine/rewards';
import type { Challenge } from '@/game/types';
import { audio } from '@/lib/audio';
import { compact, duration, money } from '@/lib/format';
import { fx } from '@/lib/fx';
import { openOverlay, send, useGame } from '@/stores/game';
import { useNow } from '@/stores/use-now';
import css from './career.module.css';
import { Records, Specimens, Trophies } from './collections';

export function Career() {
  const company = useGame((s) => s.snap.player.company);
  return (
    <Sheet title="Career" onClose={() => openOverlay(null)} aside={<p className="hud truncate text-sm text-ink-3">{company}</p>} className={css.career}>
      <Stairs />
      <div className={css.pair}>
        <Week />
        <Reputation />
      </div>
      <Specimens />
      <Trophies />
      <Records />
    </Sheet>
  );
}

/** From beginner to empire. Pressing a step shows what waits on it. */
function Stairs() {
  const { level, xp } = useGame((s) => s.snap.player);
  const mine = CAREER.indexOf(careerStage(level));
  const [open, setOpen] = useState(mine);
  const here = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Braces matter: browsers now return a promise here, and React would take it for a clean-up function.
    here.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, []);
  const from = CAREER[open]!.level;
  const to = CAREER[open + 1]?.level ?? MAX_LEVEL + 1;
  const gifts = Array.from({ length: to - from }, (_, i) => from + i).flatMap((at) => unlocksAt(at).filter((u) => u.kind !== 'career').map((unlock) => ({ at, unlock })))
    // What is still to come is the interesting part.
    .sort((a, b) => Number(a.at <= level) - Number(b.at <= level) || a.at - b.at);
  return (
    <section aria-label="Career path">
      <ol className={css.stairs}>
        {CAREER.map((stage, i) => {
          const next = CAREER[i + 1]?.level ?? stage.level + 1;
          return (
            <li key={stage.level} ref={i === mine ? here : undefined} data-state={i < mine ? 'done' : i === mine ? 'here' : 'ahead'} style={{ '--rise': i } as React.CSSProperties}>
              {i === mine && <span className={css.me} aria-label={`You are level ${level}`}>{level}</span>}
              <button type="button" aria-pressed={i === open} onClick={() => (audio.sfx('select_tool'), setOpen(i))}>
                <span className="hud">{stage.level}</span>
                <b>{stage.title}</b>
                {i === mine && i + 1 < CAREER.length && <Meter value={(level - stage.level + xp / xpToNext(level)) / (next - stage.level)} label={`Progress to ${CAREER[i + 1]!.title}`} color="var(--color-flow)" className="mt-auto" />}
              </button>
            </li>
          );
        })}
      </ol>
      <ul className={css.gifts} aria-label={`What ${CAREER[open]!.title} brings`}>
        {gifts.length === 0 && <li className={css.crown}>Everything is yours by now. What is left is keeping it all green.</li>}
        {gifts.map(({ at, unlock }) => <li key={unlock.kind + unlock.key + unlock.name} data-got={at <= level || undefined}><UnlockLine unlock={unlock} note={at <= level ? 'Unlocked' : `Level ${at}`} /></li>)}
      </ul>
    </section>
  );
}

function Week() {
  const { player, challenges } = useGame((s) => s.snap);
  const now = useNow(30_000);
  const open = player.level >= FEATURES.weekly;
  const today = new Date(now);
  // Weeks turn over on Monday, UTC, the same as weekKey.
  const ends = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 8 - (today.getUTCDay() || 7));
  return (
    <section className={css.week}>
      <header>
        <h2 className="hud">This week</h2>
        {open && <p>New ones in {duration(ends - now)}</p>}
      </header>
      {open ? <ul>{challenges.map((c) => <Task key={c.key} challenge={c} />)}</ul> : <p className="locked"><Icon name="lock" size={16} />Weekly challenges start at level {FEATURES.weekly}</p>}
    </section>
  );
}

function Task({ challenge: c }: { challenge: Challenge }) {
  const level = useGame((s) => s.snap.player.level);
  const [busy, setBusy] = useState(false);
  const done = c.progress >= c.goal;
  const claim = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (busy) return;
    const r = e.currentTarget.getBoundingClientRect();
    setBusy(true);
    if (await send({ type: 'claim_challenge', key: c.key as ChallengeKey })) {
      audio.sfx('purchase');
      fx.burst(r.left + r.width / 2, r.top, { count: 24, colors: ['#ffd35e', '#fff2c4'], speed: 260, angle: -Math.PI / 2, spread: 1.4, size: 6 });
    }
    setBusy(false);
  };
  return (
    <li data-done={c.claimedAt !== null || undefined}>
      <div className="min-w-0 flex-1">
        <b>{CHALLENGES[c.key as ChallengeKey].text}</b>
        <span className="flex items-center gap-3">
          <Meter value={c.progress / c.goal} label={CHALLENGES[c.key as ChallengeKey].text} color="var(--color-coin)" className="flex-1" />
          <small>{Math.min(c.progress, c.goal)} of {c.goal}</small>
        </span>
      </div>
      {c.claimedAt !== null ? <span className="locked"><Icon name="check" size={16} />Paid</span>
        : done ? <button type="button" className="keycap keycap-fix keycap-sm" disabled={busy} onClick={claim}>Collect {money(challengeReward(level))}</button>
        : <span className={css.prize}>{money(challengeReward(level))}</span>}
    </li>
  );
}

function Reputation() {
  const reputation = useGame((s) => s.snap.player.reputation);
  const rank = repRank(reputation);
  return (
    <section className={css.rep}>
      <h2 className="hud">Reputation</h2>
      <p className={css.rank}>{rank.name}</p>
      <ol aria-label={`Rank ${rank.index + 1} of ${REP_RANKS.length}`}>{REP_RANKS.map((r, i) => <li key={r.name} data-on={i <= rank.index || undefined} />)}</ol>
      {rank.index > 0 && <p>Clients pay {Math.round(rank.index * ECONOMY.repRankPay * 100)}% more for your name.</p>}
      {rank.next && <p>{compact(rank.next.at - reputation)} more to become {/^I/.test(rank.next.name) ? 'an ' : /^(Household|Legend)/.test(rank.next.name) ? 'a ' : ''}{rank.next.name.toLowerCase()}.</p>}
    </section>
  );
}
