'use client';
import { Icon } from '@/components/icons';
import { Meter } from '@/components/meter';
import { ACHIEVEMENTS, ACHIEVEMENT_KEYS, type AchievementDef } from '@/game/config/achievements';
import { BUGS, BUG_TYPES } from '@/game/config/bugs';
import { CONTRACTS, CONTRACT_KEYS } from '@/game/config/contracts';
import { MASTERY_PAY_PER_STAR, MASTERY_STARS, masteryStars } from '@/game/config/economy';
import { COSMETICS } from '@/game/config/office';
import { compact, duration, money } from '@/lib/format';
import { useGame } from '@/stores/game';
import css from './career.module.css';

/** Every kind of bug, pinned and labelled like a beetle in a museum drawer. */
export function Specimens() {
  const mastery = useGame((s) => s.snap.mastery);
  const level = useGame((s) => s.snap.player.level);
  return (
    <section>
      <header>
        <h2 className="hud">Collected bugs</h2>
        <p>Each star makes that kind of repair pay {MASTERY_PAY_PER_STAR * 100}% more.</p>
      </header>
      <ul className={css.drawer}>
        {BUG_TYPES.map((type) => {
          const { fixed, bestMs } = mastery[type];
          const stars = masteryStars(fixed);
          const next = MASTERY_STARS[stars];
          const locked = level < BUGS[type].unlockLevel && fixed === 0;
          return (
            <li key={type} data-empty={locked || undefined} style={{ '--tint': BUGS[type].color } as React.CSSProperties}>
              <span className={css.pinned}><Icon name={locked ? 'lock' : `bug_${type}`} size={locked ? 24 : 48} /></span>
              <b>{locked ? `Level ${BUGS[type].unlockLevel}` : BUGS[type].name}</b>
              {!locked && (
                <>
                  <span className={css.stars} role="img" aria-label={`${stars} of 5 stars`}>{MASTERY_STARS.map((at) => <Icon key={at} name={fixed >= at ? 'star' : 'star_empty'} size={16} />)}</span>
                  <small>{next ? `${fixed} of ${next}` : `${compact(fixed)} repaired`}{bestMs !== null && `, best ${(bestMs / 1000).toFixed(1)}s`}</small>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Trophies() {
  const snap = useGame((s) => s.snap);
  // Achievement goals only read the live parts of a world, never the ended contracts.
  const world = { ...snap, ended: { contracts: [], jobs: [] } };
  const list = ACHIEVEMENT_KEYS.map((key) => {
    const def: AchievementDef = ACHIEVEMENTS[key];
    return { key, def, at: snap.achievements[key], value: def.value(world) };
  }).sort((a, b) => Number(Boolean(b.at)) - Number(Boolean(a.at)) || (a.at ? 0 : b.value / b.def.goal - a.value / a.def.goal));
  return (
    <section>
      <header>
        <h2 className="hud">Trophies</h2>
        <p>{list.filter((t) => t.at).length} of {list.length}</p>
      </header>
      <ul className={css.trophies}>
        {list.map(({ key, def, at, value }) => (
          <li key={key} data-got={at ? '' : undefined}>
            <Icon name="trophy" size={32} />
            <div className="min-w-0 flex-1">
              <b>{def.name}</b>
              <p>{def.text}</p>
              {!at && <span className="flex items-center gap-2"><Meter value={value / def.goal} label={def.name} color="var(--color-coin)" className="flex-1" /><small>{compact(value)} of {compact(def.goal)}</small></span>}
              {def.cosmetic && <small className={css.bonus}>{at ? 'Came with' : 'Comes with'} {COSMETICS[def.cosmetic].name}</small>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Records() {
  const { records, player } = useGame((s) => s.snap);
  const { stats } = player;
  const fastest = CONTRACT_KEYS.filter((k) => records[k] !== undefined);
  const lifetime: [string, string][] = [
    ['Bugs repaired by hand', compact(stats.handFixes)],
    ['Bugs repaired by agents', compact(stats.agentFixes)],
    ['Contracts delivered', compact(stats.contracts)],
    ['Best combo', compact(stats.bestCombo)],
    ['Literal bugs squashed', compact(stats.critters)],
    ['Money earned', money(stats.moneyEarned)],
    ['Compute tokens spent', compact(stats.tokensSpent)],
  ];
  return (
    <div className={css.pair}>
      <section>
        <h2 className="hud">So far</h2>
        <dl className={css.ledger}>{lifetime.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      </section>
      {fastest.length > 0 && (
        <section>
          <h2 className="hud">Fastest deliveries</h2>
          <dl className={css.ledger}>{fastest.map((k) => <div key={k}><dt>{CONTRACTS[k].name}</dt><dd>{duration(records[k]! * 1000)}</dd></div>)}</dl>
        </section>
      )}
    </div>
  );
}
