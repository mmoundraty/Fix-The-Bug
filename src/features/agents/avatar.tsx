import { type CSSProperties, type ReactNode, memo } from 'react';
import { ICONS } from '@/components/icons';
import type { AgentType } from '@/game/config/agents';
import { AGENTS } from '@/game/config/agents';
import { chance, createRng, float, hashSeed, pick } from '@/game/rng';
import s from './avatar/avatar.module.css';
import { FACES, FACE_H, FACE_W } from './avatar/faces';
import { INK, KITS, Solid, WRENCH } from './avatar/outfits';

export type AgentMood =
  | 'idle'
  | 'searching'
  | 'investigating'
  | 'planning'
  | 'repairing'
  | 'testing'
  | 'review' // waiting for the player to look at a patch
  | 'happy' // just fixed something
  | 'sad' // just failed
  | 'sleeping'; // out of tokens

interface AgentLook {
  type: AgentType;
  /** Same seed, same individual: varies antenna, face plate, small details. */
  seed: number;
  mood?: AgentMood;
}

type Point = readonly [number, number];
interface Pose {
  /** Hands. x is measured from the shoulder, or from the middle of the body when `front` is set; y from the shoulder. */
  left: Point;
  right: Point;
  front?: boolean;
  /** Head shift and tilt. */
  head: readonly [number, number, number];
  lean: number;
  /** Tilt of whatever the right hand holds. */
  tool: number;
}
const POSES: Record<AgentMood, Pose> = {
  idle: { left: [4, 11], right: [6, 8], head: [0, 0, 0], lean: 0, tool: 0 },
  searching: { left: [6, 8], right: [7, 6], head: [2, 0, 4], lean: 2, tool: 6 },
  investigating: { left: [6, 6], right: [7, 5], head: [3, 2, 5], lean: 6, tool: 10 },
  planning: { left: [-4, -4], right: [6, 8], head: [0, -0.5, -7], lean: -2, tool: 0 },
  repairing: { left: [9, 7], right: [15, 2], front: true, head: [0, 1.5, 3], lean: 3, tool: 34 },
  testing: { left: [-4, 7], right: [6, 3], head: [0, 0, 0], lean: 0, tool: 0 },
  review: { left: [12, 6], right: [12, 6], front: true, head: [0, -1, -4], lean: 0, tool: 0 },
  happy: { left: [11, -14], right: [11, -14], head: [0, -1, 0], lean: 0, tool: 10 },
  sad: { left: [2, 13], right: [3, 12], head: [0, 3, -7], lean: -2, tool: 14 },
  sleeping: { left: [3, 12], right: [4, 12], head: [1, 3, 8], lean: 0, tool: 6 },
};

/** Units per pixel on the screens. */
const PX = 1.6;
const STICKERS = ['star', 'heart', 'bolt', 'moon', 'music', 'bug_literal'] as const;

/** Everything that differs between two agents of the same type. */
function individual(type: AgentType, seed: number) {
  const rng = createRng(hashSeed('agent', type, seed));
  return {
    accent: pick(rng, KITS[type].accents),
    plate: pick(rng, ['#151c38', '#1d1a3a', '#10253a']),
    tip: pick(rng, ['#ff6358', '#ffd35e', '#58b0ff', '#e8ebf5']),
    antenna: pick(rng, ['ball', 'ring', 'flag'] as const),
    tilt: float(rng, -16, 16),
    ears: pick(rng, ['bolts', 'discs', 'none'] as const),
    chin: pick(rng, ['led', 'grille', 'screws'] as const),
    sticker: chance(rng, 0.45) ? pick(rng, STICKERS) : null,
    phase: float(rng, 0, 6),
    tempo: float(rng, 0.88, 1.14),
  };
}

function Arm({ from: [sx, sy], to: [hx, hy], sleeve, glove, className, children }: { from: Point; to: Point; sleeve: string; glove: string; className?: string; children?: ReactNode }) {
  const d = `M${sx} ${sy}Q${(sx + hx) / 2 + 3} ${(sy + hy) / 2 + 2} ${hx} ${hy}`;
  return (
    <g className={className} style={{ transformOrigin: `${sx}px ${sy}px` }}>
      <path d={d} fill="none" stroke={INK} strokeWidth={8.4} strokeLinecap="round" />
      <path d={d} fill="none" stroke={sleeve} strokeWidth={5.2} strokeLinecap="round" />
      {children && <g transform={`translate(${hx} ${hy})`}>{children}</g>}
      <circle cx={hx} cy={hy} r={4.2} fill={glove} stroke={INK} strokeWidth={1.6} />
    </g>
  );
}

/** A <g> for use inside another SVG. Drawn in a 64x72 box, standing on (x, y). */
export function AgentSprite({ type, seed, mood = 'idle', x = 0, y = 0, scale = 1 }: AgentLook & { x?: number; y?: number; scale?: number }) {
  const kit = KITS[type];
  const me = individual(type, seed);
  const pose = POSES[mood];
  const face = FACES[mood];
  const [sx, sy] = kit.shoulder;
  const [fx, fy] = kit.face;
  const w = kit.wide;
  const [cx, cy] = kit.chin ?? [9, -29.8];
  const [nodX, nodY, tilt] = pose.head;
  const hand = ([dx, dy]: Point, reach = 0): Point => [pose.front ? dx : Math.min(28, sx + dx + reach), sy + dy];
  // The one agent with a magnifying glass looks through it.
  const inspecting = type === 'debugger' && mood === 'investigating';
  const asleep = mood === 'sleeping';
  const [bodyFill, bodyShade] = kit.cloth ?? [kit.fill, kit.shade];
  const prop = mood === 'review' ? null : (kit.prop ?? (mood === 'repairing' && WRENCH));

  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      className={s.agent}
      data-mood={mood}
      style={{ '--a': me.accent[0], '--b': me.accent[1], '--d': `${-me.phase.toFixed(2)}s`, '--t': me.tempo.toFixed(2) } as CSSProperties}
    >
      <g className={s.all}>
        <path d="M-7.5 -13V-5M7.5 -13V-5" stroke={INK} strokeWidth={7.6} />
        <path d="M-7.5 -13V-5M7.5 -13V-5" stroke="#4a5680" strokeWidth={4.6} />
        <path d="M-14 0V-3Q-14 -7.6 -7.8 -7.6T-1.4 -3V0ZM1.4 0V-3Q1.4 -7.6 7.8 -7.6T14 -3V0Z" fill={kit.boot} stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
        <g transform={`rotate(${(kit.lean ?? 0) + pose.lean} 0 -8)`}>
          {kit.back}
          <Solid shape={kit.body} fill={bodyFill} shade={bodyShade} />
          {kit.outfit}
          <g transform={`translate(${nodX} ${nodY}) rotate(${tilt} 0 ${sy - 7})`}>
            <g className={s.head}>
              {kit.antenna && (
                <g transform={`translate(${kit.antenna}) rotate(${me.tilt.toFixed(1)})`}>
                  <path d="M0 3V-6" stroke={INK} strokeWidth={4} />
                  <path d="M0 3V-6" stroke="#8a96b8" strokeWidth={1.4} />
                  {me.antenna === 'flag' ? (
                    <path d="M-1 -11L7 -8.2L-1 -5.4Z" fill={me.tip} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
                  ) : (
                    <circle cx={0} cy={-7.6} r={2.7} fill={me.antenna === 'ring' ? INK : me.tip} stroke={me.antenna === 'ring' ? me.tip : INK} strokeWidth={1.5} />
                  )}
                </g>
              )}
              {!kit.noEars && me.ears === 'bolts' && <path d={`M${-w - 3.2} ${fy - 4}h${2 * w + 6.4}v8h${-2 * w - 6.4}z`} fill="#8a96b8" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />}
              {!kit.noEars && me.ears === 'discs' && <path d={`M${-w} ${fy - 6.5}a4 6.5 0 0 0 0 13M${w} ${fy - 6.5}a4 6.5 0 0 1 0 13`} fill={kit.shade} stroke={INK} strokeWidth={1.6} />}
              <Solid shape={kit.head} fill={kit.fill} shade={kit.shade} />
              <path d={kit.screen} fill={me.plate} stroke={INK} strokeWidth={1.2} />
              <path d={`M${fx + 7} ${fy - 9}h5l-8 18h-5z`} fill="#fff" fillOpacity={0.06} />
              <g transform={`translate(${fx - (FACE_W * PX) / 2} ${fy - (FACE_H * PX) / 2}) scale(${PX})`} fill={kit.glow} opacity={asleep ? 0.55 : 1}>
                {face.eyes && <path className={s.eyes} d={face.eyes} />}
                {face.mouth && <path d={face.mouth} />}
                {face.faint && <path d={face.faint} opacity={0.35} />}
                {mood === 'planning' && (
                  <g className={s.dots}>
                    <rect x={5} y={8} width={2} height={2} />
                    <rect x={9} y={8} width={2} height={2} />
                    <rect x={13} y={8} width={2} height={2} />
                  </g>
                )}
                {mood === 'testing' && <rect className={s.runner} x={4} y={8} width={4} height={2} />}
              </g>
              <path d={`M${2.8 - w} ${fy - 1}v6`} stroke="#fff" strokeOpacity={0.55} strokeWidth={1.8} strokeLinecap="round" />
              {me.chin === 'led' && <circle cx={fx + cx} cy={cy} r={1.4} fill={me.tip} />}
              {me.chin === 'grille' && <path d={`M${fx + cx - 4} ${cy}h2M${fx + cx} ${cy}h2`} stroke={INK} strokeOpacity={0.55} strokeWidth={1.8} />}
              {me.chin === 'screws' && <path d={`M${fx - cx - 2} ${cy}h.01M${fx + cx + 2} ${cy}h.01`} stroke={INK} strokeOpacity={0.45} strokeWidth={2.2} strokeLinecap="round" />}
              {kit.hat}
              {me.sticker && (
                <g transform={`translate(${fx - 17} ${fy + 8}) rotate(-12)`}>
                  <rect x={-4.4} y={-4.4} width={8.8} height={8.8} rx={2} fill="#fff" stroke={INK} strokeWidth={1.2} />
                  <path d={ICONS[me.sticker].ink} fill={kit.shade} transform="translate(-3.3 -3.3) scale(0.55)" />
                </g>
              )}
            </g>
          </g>
          <g transform="scale(-1 1)">
            <Arm from={[sx, sy]} to={hand(pose.left)} sleeve={kit.sleeve} glove={kit.glove} className={s.armL} />
          </g>
          {mood === 'review' && (
            <g className={s.sheet}>
              <path d={`M-12 ${sy - 5}H7L12 ${sy}V${sy + 14}H-12Z`} fill="#fff" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
              <path d={`M-8.5 ${sy - 0.4}H3M-8.5 ${sy + 10}H4`} stroke="#aab4cf" strokeWidth={1.8} />
              <path d={`M-8.5 ${sy + 4.8}H7.5`} stroke="#2da565" strokeWidth={2.4} />
            </g>
          )}
          <Arm from={[sx, sy]} to={inspecting ? [7, -32] : hand(pose.right, kit.reach)} sleeve={kit.sleeve} glove={kit.glove} className={s.armR}>
            {prop && <g transform={`rotate(${inspecting ? -12 : pose.tool * (kit.sway ?? 1)})`}>{prop}</g>}
          </Arm>
          {kit.over}
          {mood === 'repairing' && (
            <g className={s.bits} fill="#52dc8f" stroke={INK} strokeWidth={1.6} paintOrder="stroke">
              <rect x={-sx - 7} y={sy + 1} width={2.6} height={2.6} />
              <rect x={-sx - 13} y={sy - 3} width={3.2} height={3.2} />
              <rect x={-sx - 9} y={sy - 9} width={2.2} height={2.2} />
            </g>
          )}
        </g>
        {asleep && <path className={s.zed} d="M23 -74h6v2l-3.4 3h3.4v2h-6v-2l3.4 -3h-3.4z" fill={kit.glow} stroke={INK} strokeWidth={2.4} paintOrder="stroke" />}
      </g>
    </g>
  );
}

/** Standalone portrait: head and shoulders, square. */
export const AgentAvatar = memo(function AgentAvatar({ size = 48, className, ...look }: AgentLook & { size?: number; className?: string }) {
  return (
    <svg viewBox="-30 -76.5 60 60" width={size} height={size} className={className} role="img" aria-label={AGENTS[look.type].name}>
      <AgentSprite {...look} />
    </svg>
  );
});
