'use client';
// Dev-only viewer for the office. Any state can be reached by URL: ?tier=3&eq=max&agents=8&decor=1&ui=0
import { use, useState } from 'react';
import { DecorPreview, OfficeScene, type OfficeAgent, type OfficeHotspot } from '@/features/office/scene';
import { AGENT_TYPES, AGENTS } from '@/game/config/agents';
import { EQUIPMENT, EQUIPMENT_KEYS, type EquipmentKey } from '@/game/config/equipment';
import { COSMETIC_KEYS, COSMETICS, OFFICE_TIERS } from '@/game/config/office';

const MOODS = ['repairing', 'idle', 'searching', 'review', 'happy', 'planning', 'sleeping', 'testing', 'sad', 'investigating'] as const;
const LEVELS = ['min', 'mid', 'max'] as const;
type Level = (typeof LEVELS)[number];

const gear = (level: Level) =>
  Object.fromEntries(
    EQUIPMENT_KEYS.map((k) => {
      const top = EQUIPMENT[k].tiers.length - 1;
      return [k, level === 'min' ? 0 : level === 'mid' ? Math.ceil(top / 2) : top];
    }),
  ) as Record<EquipmentKey, number>;

const crew = (count: number): OfficeAgent[] =>
  Array.from({ length: count }, (_, i) => {
    const type = AGENT_TYPES[i % AGENT_TYPES.length]!;
    return { id: `a${i}`, type, seed: i * 17 + 3, name: AGENTS[type].names[i % 6]!, mood: MOODS[(i * 3) % MOODS.length]! };
  });

const SPOTS: { id: OfficeHotspot; label: string; badge?: string | number }[] = [
  { id: 'desk', label: 'Get to work' },
  { id: 'contracts', label: 'Contracts', badge: '!' },
  { id: 'shop', label: 'Shop' },
  { id: 'team', label: 'Team', badge: 1 },
  { id: 'career', label: 'Career' },
];

export default function OfficeLab({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = use(searchParams);
  const [tier, setTier] = useState(Number(q.tier ?? 0));
  const [level, setLevel] = useState<Level>((q.eq as Level) ?? 'min');
  const [agents, setAgents] = useState(Number(q.agents ?? OFFICE_TIERS[tier]?.desks ?? 0));
  const [decor, setDecor] = useState(q.decor === '1');
  const [picked, setPicked] = useState('');
  const equipment = { ...gear(level) };
  // ?lv=18 is the best a player of level 18 can own. Single overrides, such as ?monitor=2&gpu=5, win over that.
  const lv = q.lv === undefined ? undefined : Number(q.lv);
  if (lv !== undefined) for (const k of EQUIPMENT_KEYS) equipment[k] = Math.max(0, EQUIPMENT[k].tiers.findLastIndex((t) => t.level <= lv));
  for (const k of EQUIPMENT_KEYS) if (q[k] !== undefined) equipment[k] = Number(q[k]);

  // ?shop=1: the pieces the shop borrows, at the sizes it uses them.
  if (q.shop) {
    return (
      <main className="flex h-full flex-wrap content-start gap-3 overflow-auto bg-panel p-4">
        {[72, 96].map((px) => (
          <div key={px} className="flex w-full gap-3">
            {COSMETIC_KEYS.filter((k) => COSMETICS[k].kind === 'decor').map((k) => (
              <div key={k} className="bg-void" style={{ width: px, height: px }}>
                <DecorPreview item={k} className="h-full w-full" />
              </div>
            ))}
          </div>
        ))}
        {OFFICE_TIERS.map((t, i) => (
          <div key={t.name} className="overflow-hidden rounded" style={{ width: 360, height: 210 }}>
            <OfficeScene still className="h-full w-full" tier={i} equipment={equipment} agents={[]} decor={decor ? COSMETIC_KEYS : []} />
          </div>
        ))}
      </main>
    );
  }

  return (
    <main className="relative h-full">
      <OfficeScene
        className="h-full w-full"
        tier={tier}
        equipment={equipment}
        agents={crew(agents)}
        decor={lv !== undefined ? COSMETIC_KEYS.filter((k) => COSMETICS[k].level <= lv) : decor ? COSMETIC_KEYS : []}
        hotspots={q.spots === '0' ? [] : SPOTS}
        onSelect={setPicked}
        onAgent={setPicked}
      />
      {q.ui !== '0' && (
        <div className="hud absolute bottom-2 left-2 flex flex-wrap items-center gap-2 bg-void p-2 text-xs">
          <select aria-label="Tier" value={tier} onChange={(e) => (setTier(+e.target.value), setAgents(OFFICE_TIERS[+e.target.value]!.desks))}>
            {OFFICE_TIERS.map((t, i) => (
              <option key={t.name} value={i} className="text-black">{`${i} ${t.name}`}</option>
            ))}
          </select>
          {LEVELS.map((l) => (
            <button key={l} className={`keycap keycap-sm ${l === level ? '' : 'keycap-dark'}`} onClick={() => setLevel(l)}>
              {l}
            </button>
          ))}
          <label>
            agents <input type="range" min={0} max={OFFICE_TIERS[tier]?.desks ?? 0} value={agents} onChange={(e) => setAgents(+e.target.value)} /> {agents}
          </label>
          <label>
            <input type="checkbox" checked={decor} onChange={(e) => setDecor(e.target.checked)} /> decor
          </label>
          <output>{picked}</output>
        </div>
      )}
    </main>
  );
}
