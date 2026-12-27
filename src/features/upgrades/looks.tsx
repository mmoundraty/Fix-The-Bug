'use client';
import { Icon } from '@/components/icons';
import { PriceKey } from '@/components/price-key';
import { COSMETICS, COSMETIC_KEYS, type Cosmetic, type CosmeticKey, type CosmeticKind } from '@/game/config/office';
import { DecorPreview } from '@/features/office/scene';
import { audio } from '@/lib/audio';
import { send, useGame } from '@/stores/game';
import css from './shop.module.css';

/** What each look is made of, for its swatch. */
const SWATCH: Partial<Record<CosmeticKey, readonly string[]>> = {
  theme_midnight: ['#0a0d16', '#192035', '#b8a0ff', '#93e2a8'],
  theme_phosphor: ['#030a06', '#0b2114', '#6fe08d', '#d6f06a'],
  theme_sherbet: ['#1b1020', '#38203e', '#ff9fc0', '#ffd98a'],
  theme_blueprint: ['#071c3a', '#12396f', '#9cc9ff', '#ffffff'],
  theme_gold: ['#120e06', '#33270f', '#ffd35e', '#fff2c4'],
  trail_foam: ['#ffffff', '#bfe9ff', '#8fd0ff'],
  trail_embers: ['#ffe0a3', '#ffb35c', '#ff7a3d'],
  trail_petals: ['#fff0f5', '#ffc2d9', '#ff9fc0'],
  trail_static: ['#52dc8f', '#9d92ff', '#ffd35e', '#58b0ff'],
  trail_gold: ['#fff6d6', '#ffd35e', '#d99a2b'],
};
const KINDS: { kind: CosmeticKind; name: string }[] = [
  { kind: 'theme', name: 'Screen themes' },
  { kind: 'trail', name: 'Scrubber trails' },
  { kind: 'decor', name: 'Office decorations' },
];

/** Purely for looks. Owned ones are switched on by pressing them. */
export function Looks() {
  return (
    <section className={css.looks} aria-label="Looks">
      {KINDS.map(({ kind, name }) => (
        <div key={kind}>
          <h2 className="hud">{name}</h2>
          <ul>
            {COSMETIC_KEYS.filter((k) => COSMETICS[k].kind === kind).map((k) => <Look key={k} id={k} />)}
          </ul>
        </div>
      ))}
    </section>
  );
}

function Look({ id }: { id: CosmeticKey }) {
  const item: Cosmetic = COSMETICS[id];
  const owned = useGame((s) => s.snap.cosmetics.includes(id));
  const settings = useGame((s) => s.snap.settings);
  const on = item.kind === 'decor' ? settings.decor.includes(id) : settings[item.kind] === id;
  const use = () => {
    audio.sfx('select_tool');
    // Written when its turn comes, or two quick presses would both start from the same list.
    void send(({ settings: { decor } }) => ({ type: 'settings', settings: item.kind === 'decor' ? { decor: on ? decor.filter((d) => d !== id) : [...decor, id] } : { [item.kind]: id } }));
  };
  const face = (
    <>
      <span className={css.swatch} data-kind={item.kind} aria-hidden>
        {SWATCH[id]?.map((c) => <i key={c} style={{ background: c }} />) ?? <DecorPreview item={id} className={css.piece} />}
      </span>
      <span className="min-w-0 flex-1">
        <b>{item.name}</b>
        <small>{item.text}</small>
      </span>
    </>
  );
  if (owned)
    return (
      <li>
        <button type="button" className={css.look} aria-pressed={on} onClick={use}>
          {face}
          <span className={css.state}>{on ? <><Icon name="check" size={16} />{item.kind === 'decor' ? 'On display' : 'In use'}</> : 'Use'}</span>
        </button>
      </li>
    );
  return (
    <li className={css.look} data-locked>
      {face}
      {item.cost === null ? <span className="locked"><Icon name="trophy" size={16} />Not earned yet</span> : <PriceKey order={() => ({ type: 'buy_cosmetic', key: id })} cost={item.cost} level={item.level} />}
    </li>
  );
}
