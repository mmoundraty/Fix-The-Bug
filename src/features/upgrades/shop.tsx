'use client';
import { useState } from 'react';
import { Icon } from '@/components/icons';
import { PriceKey } from '@/components/price-key';
import { Sheet } from '@/components/sheet';
import { OfficeScene } from '@/features/office/scene';
import { EQUIPMENT, EQUIPMENT_KEYS, type EquipmentDef, type EquipmentKey } from '@/game/config/equipment';
import { OFFICE_TIERS } from '@/game/config/office';
import { plural } from '@/lib/format';
import { openOverlay, useGame } from '@/stores/game';
import { Looks } from './looks';
import css from './shop.module.css';

const SHELVES: { group: EquipmentDef['group']; name: string }[] = [
  { group: 'hands', name: 'For your hands' },
  { group: 'desk', name: 'For your desk' },
  { group: 'automation', name: 'For the machines' },
];

export function Shop() {
  return (
    <Sheet title="Shop" onClose={() => openOverlay(null)} className={css.shop}>
      <div>
        {SHELVES.map(({ group, name }) => (
          <section key={group}>
            <h2 className={css.group}>{name}</h2>
            <ul className={css.shelf}>
              {EQUIPMENT_KEYS.filter((k) => EQUIPMENT[k].group === group).map((k) => <Item key={k} id={k} />)}
            </ul>
          </section>
        ))}
      </div>
      <div className={css.side}>
        <NextOffice />
        <Looks />
      </div>
    </Sheet>
  );
}

/** One product line: the thing itself on the shelf, and a paper tag for the next tier. */
function Item({ id }: { id: EquipmentKey }) {
  const owned = useGame((s) => s.snap.equipment[id]);
  const [fresh, setFresh] = useState(0);
  const { tiers, name } = EQUIPMENT[id];
  const next = tiers[owned + 1];
  return (
    <li className={css.item} data-item={id}>
      <div className={css.stand} data-owned={owned > 0 || undefined}>
        <span key={fresh} className={css.thing} data-fresh={fresh || undefined}><Icon name={`eq_${id}`} size={60} /></span>
      </div>
      <div className={css.edge} role="img" aria-label={`${name}: tier ${owned} of ${tiers.length - 1}`}>
        {tiers.slice(1).map((t, i) => <i key={t.name} data-on={i < owned || undefined} />)}
      </div>
      <div className={css.tag} data-done={!next || undefined}>
        {next ? (
          <>
            <h3>{next.name}</h3>
            <p>{next.text}</p>
            <PriceKey order={() => ({ type: 'buy_equipment', key: id, tier: owned + 1 })} cost={next.cost} level={next.level} onDone={() => setFresh((n) => n + 1)} />
          </>
        ) : (
          <>
            <h3>{tiers[owned]!.name}</h3>
            <p>{tiers[owned]!.text}</p>
            <span className="locked"><Icon name="check" size={16} />Best there is</span>
          </>
        )}
      </div>
    </li>
  );
}

/** The next place to work, drawn as it will look with everything already owned. */
function NextOffice() {
  const { officeTier } = useGame((s) => s.snap.player);
  const equipment = useGame((s) => s.snap.equipment);
  const decor = useGame((s) => s.snap.settings.decor);
  const next = OFFICE_TIERS[officeTier + 1];
  if (!next) return null;
  return (
    <section className={css.office} aria-label="Next office">
      <OfficeScene tier={officeTier + 1} equipment={equipment} agents={[]} decor={decor} className={css.room} still />
      <div className={css.lease}>
        <h2 className="hud">{next.name}</h2>
        <p>{next.text.split('. ')[0]}. {plural(next.desks - OFFICE_TIERS[officeTier]!.desks, 'more desk')} for agents.</p>
        <PriceKey order={() => ({ type: 'buy_office', tier: officeTier + 1 })} cost={next.cost} level={next.level} verb="Move in" />
      </div>
    </section>
  );
}
