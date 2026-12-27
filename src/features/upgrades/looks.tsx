'use client';
import { Icon } from '@/components/icons';
import { PriceKey } from '@/components/price-key';
import { COSMETICS, COSMETIC_KEYS, type Cosmetic, type CosmeticKey, type CosmeticKind } from '@/game/config/office';
import { DecorPreview } from '@/features/office/scene';
import { audio } from '@/lib/audio';
import { send, useGame } from '@/stores/game';
import css from './shop.module.css';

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
        {item.colors?.map((c) => <i key={c} style={{ background: c }} />) ?? <DecorPreview item={id} />}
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
