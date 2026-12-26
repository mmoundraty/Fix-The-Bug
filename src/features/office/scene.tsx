'use client';
// The office: a room that grows with the company, and the main menu of the game.
import { memo, useMemo, type CSSProperties, type MouseEvent } from 'react';
import { AgentSprite, type AgentMood } from '@/features/agents/avatar';
import { AGENTS, type AgentType } from '@/game/config/agents';
import { useBeat } from '@/lib/beat';
import { EQUIPMENT_KEYS, type EquipmentKey } from '@/game/config/equipment';
import type { CosmeticKey } from '@/game/config/office';
import { decorate } from './equip';
import { extent, hull, paint, project, type V2 } from './kit';
import css from './office.module.css';
import { ROOMS } from './rooms';
import { SeatScreen } from './seats';
import { depthSort, Stage } from './stage';
import type { Gear } from './station';

export interface OfficeAgent {
  id: string;
  type: AgentType;
  seed: number;
  name: string;
  mood: AgentMood;
}
/** Places in the room that open a screen. The room is the main menu. */
export type OfficeHotspot = 'desk' | 'contracts' | 'shop' | 'team' | 'career';
export interface OfficeSceneProps {
  /** 0 = bedroom ... 6 = data center (index into OFFICE_TIERS). */
  tier: number;
  equipment: Record<EquipmentKey, number>;
  agents: readonly OfficeAgent[];
  decor: readonly CosmeticKey[];
  hotspots?: readonly { id: OfficeHotspot; label: string; badge?: string | number; disabled?: boolean }[];
  onSelect?: (id: OfficeHotspot) => void;
  onAgent?: (agentId: string) => void;
  className?: string;
  /** A picture for a card: no animation, no hover. */
  still?: boolean;
}

const ROUND = { strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** Everything that does not depend on who is in which mood. Rebuilt only when the room itself changes. */
function buildRoom(tier: number, gear: string, decor: string, agents: number) {
  const plan = ROOMS[Math.max(0, Math.min(ROOMS.length - 1, tier))]!;
  const levels = gear.split(',').map(Number);
  const eq = Object.fromEntries(EQUIPMENT_KEYS.map((k, i) => [k, levels[i] ?? 0])) as Gear;
  const owned = decor.split(',');
  const s = new Stage(plan.light);
  plan.build({ s, eq, has: (k) => owned.includes(k), agents });
  const line = { fill: plan.line, stroke: plan.line, strokeWidth: (plan.view[2] / 1440) * 2.6 };
  const feet: V2[] = [];
  const items = depthSort(s.items).map((item, i) => {
    if (item.seat !== undefined && !item.frame) {
      const { x0, y0, x1, y1, z0 } = item.box;
      feet[item.seat] = project((x0 + x1) / 2, (y0 + y1) / 2, z0);
      return { seat: item.seat };
    }
    const node = (
      <g key={`f${i}`} data-spot={item.spot} {...ROUND}>
        <path className={css.hull} d={hull(item.shapes)} {...line} />
        {paint(item.shapes)}
      </g>
    );
    return { node, seat: item.seat, frame: item.frame };
  });
  const backdrop = (
    <g {...ROUND}>
      {paint(s.ground.shapes)}
      {paint(s.floor.shapes)}
      {paint(s.shadowShapes)}
      {paint(s.walls.shapes)}
    </g>
  );
  return { plan, pins: s.pins, backdrop, items, feet, air: (
      <g pointerEvents="none" {...ROUND}>
        {paint(s.air.shapes)}
      </g>
    ) };
}

const Screen = memo(SeatScreen);
const Sprite = memo(AgentSprite);

export function OfficeScene({ tier, equipment, agents, decor, hotspots = [], onSelect, onAgent, className = '', still = false }: OfficeSceneProps) {
  const room = useBeat<SVGSVGElement>(still);
  const gear = EQUIPMENT_KEYS.map((k) => equipment[k]).join();
  const look = decor.filter((k) => k.startsWith('decor_')).sort().join();
  const { plan, pins, backdrop, items, feet, air } = useMemo(() => buildRoom(tier, gear, look, agents.length), [tier, gear, look, agents.length]);

  const [vx, vy, vw, vh] = plan.view;
  const [px, py, pw, ph] = plan.phone;
  const size = plan.agent;
  const at = ([x, y]: V2): CSSProperties => ({ left: `${((x - vx) / vw) * 100}%`, top: `${((y - vy) / vh) * 100}%` });
  const open = hotspots.filter((h) => !h.disabled).map((h) => h.id);
  const click = (e: MouseEvent<SVGSVGElement>) => {
    const spot = (e.target as Element).closest<SVGElement>('[data-spot]')?.dataset.spot as OfficeHotspot | undefined;
    if (spot && open.includes(spot)) onSelect?.(spot);
  };

  return (
    <div className={`${css.office} ${className}`} data-open={open.join(' ')} data-still={still || undefined}>
      <div
        className={css.stage}
        style={{ '--ar': vw / vh, '--pz': vw / pw, '--px': (px + pw / 2 - vx) / vw, '--py': (py + ph / 2 - vy) / vh } as CSSProperties}
      >
        <svg ref={room} viewBox={`${vx} ${vy} ${vw} ${vh}`} className={css.room} onClick={click} aria-hidden>
          {backdrop}
          {items.map(({ node, seat, frame }, i) => {
            const agent = seat === undefined ? undefined : agents[seat];
            if (!agent) return node;
            if (frame) return [node, <Screen key={`s${i}`} frame={frame} mood={agent.mood} seed={agent.seed} />];
            const [x, y] = feet[seat!]!;
            return <Sprite key={agent.id} type={agent.type} seed={agent.seed} mood={agent.mood} x={x} y={y} scale={size} />;
          })}
          {air}
        </svg>
        {hotspots.map(({ id, label, badge, disabled }) => (
          <div key={id} className={css.sign} style={at(project(...pins[id]))}>
            <button
              type="button"
              data-for={id}
              className="keycap keycap-sm keycap-dark"
              disabled={disabled}
              aria-label={badge === undefined ? label : `${label}, ${badge}`}
              onClick={() => onSelect?.(id)}
            >
              {label}
              {badge !== undefined && <span className={css.badge}>{badge}</span>}
            </button>
          </div>
        ))}
        {agents.map((a, i) => {
          if (!feet[i]) return null;
          const Tag = onAgent ? 'button' : 'div';
          return (
            <Tag
              key={a.id}
              className={css.agent}
              style={{ ...at(feet[i]), width: `${((44 * size) / vw) * 100}%`, height: `${((58 * size) / vh) * 100}%` }}
              aria-label={`${a.name}, ${AGENTS[a.type].name}, ${a.mood}`}
              onClick={onAgent && (() => onAgent(a.id))}
            >
              <span className={css.tag}>{a.name}</span>
            </Tag>
          );
        })}
      </div>
    </div>
  );
}

/** One decoration on its own, for the shop. Themes and trails have nothing to stand here. */
export function DecorPreview({ item, className }: { item: CosmeticKey; className?: string }) {
  const art = useMemo(() => {
    const s = new Stage({ shade: '#141a33', z: 0, y: 0.14, x: 0.36, shadow: 0 });
    decorate(s, (k) => k === item, { plant: [0, 0], rug: [0, 0, 2.6, 1.9], arcade: [0, 0], aquarium: [0, 0], neon: [0, 0, 0.3], cat: [0, 0] });
    const shapes = [...s.floor.shapes, ...s.walls.shapes, ...s.items.flatMap((i) => i.shapes)];
    const box = extent(shapes);
    if (!box) return null;
    const [x, y, w, h] = [box[0] - 2, box[1] - 2, box[2] - box[0] + 4, box[3] - box[1] + 4];
    return { view: `${x} ${y} ${w} ${h}`, node: [<path key="hull" d={hull(shapes)} fill="#0b1020" stroke="#0b1020" strokeWidth={1.6} />, paint(shapes)] };
  }, [item]);
  if (!art) return null;
  return (
    <svg viewBox={art.view} className={className} aria-hidden {...ROUND}>
      {art.node}
    </svg>
  );
}
