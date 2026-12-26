// What the monitors show. Drawn flat in centimetres and mapped onto a face with Face.frame().
import type { CSSProperties, ReactNode } from 'react';
import type { Pen } from './kit';
import css from './office.module.css';

export const OFF = '#0b1020';
const INK = { k: '#b8a0ff', f: '#74c4ff', s: '#93e2a8', n: '#ffc875', t: '#66dcd4', p: '#6f7da6' } as const;
type InkKey = keyof typeof INK;

/** Source lines: leading spaces indent, then <colour><length> tokens. */
const SOURCE = ['k4 f9 p2', ' t5 p2 n4', ' k3 f7 p3', '  s12 p2', '  k5 n3 p2', ' p3', 'k6 t8', ' f5 s9 p2', ' f7 p2 n3 p2', '  k4 f6', ' p2 s6', 'p2'];
const ROWS = SOURCE.length;
const GAP = 5;

/** Code that scrolls one line at a time, or holds still. One path per colour. */
export function sourceArt(h: number, seed: number, live: boolean): ReactNode {
  const out: Partial<Record<InkKey, string>> = {};
  for (let i = 0; i < (live ? ROWS : 0) + Math.ceil(h / GAP); i++) {
    const line = SOURCE[(seed + i) % ROWS]!;
    let at = 4 + (line.length - line.trimStart().length) * 4;
    for (const token of line.trim().split(' ')) {
      const key = token[0] as InkKey;
      const len = Number(token.slice(1)) * 1.4;
      out[key] = `${out[key] ?? ''}M${at.toFixed(1)} ${5 + i * GAP}h${len.toFixed(1)}`;
      at += len + 3;
    }
  }
  return (
    <g className={live ? css.scroll : undefined} style={{ '--to': `${-ROWS * GAP}px`, '--n': ROWS, animationDelay: `${-((seed * 1.7) % 14)}s` } as CSSProperties} strokeWidth={2.4} strokeLinecap="butt">
      {(Object.keys(out) as InkKey[]).map((k) => (
        <path key={k} d={out[k]} stroke={INK[k]} />
      ))}
    </g>
  );
}

/** A list with a coloured mark in front of every row. The last mark is still thinking. */
export function Lines({ rows, mark, ink }: { rows: readonly (readonly [number, number])[]; mark: string; ink: string }) {
  return (
    <g strokeWidth={3.2} strokeLinecap="butt">
      <path d={rows.map(([x, w], i) => `M${x} ${8 + i * 7.5}h${w}`).join('')} stroke={ink} />
      <path d={rows.slice(0, -1).map((_, i) => `M6 ${8 + i * 7.5}h4`).join('')} stroke={mark} />
      <path className={css.ledA} d={`M6 ${8 + (rows.length - 1) * 7.5}h4`} stroke="#ffb640" />
    </g>
  );
}

export type Art = 'code' | 'graph' | 'site' | 'tests' | 'map';

function artwork(art: Art, w: number, h: number, seed: number): ReactNode {
  switch (art) {
    case 'code':
      return sourceArt(h, seed, true);
    case 'graph':
      return (
        <>
          <path d={`M5 ${h - 6}H${w - 5}M5 ${h * 0.62}H${w - 5}M5 ${h * 0.38}H${w - 5}`} stroke="#24345c" strokeWidth={1.2} />
          <path d={`M5 ${h - 7}L${w * 0.25} ${h * 0.7}L${w * 0.42} ${h * 0.76}L${w * 0.6} ${h * 0.45}L${w * 0.75} ${h * 0.5}L${w - 6} ${h * 0.16}`} stroke="#52dc8f" strokeWidth={2.6} fill="none" />
        </>
      );
    case 'site':
      return (
        <>
          <path d={`M0 0H${w}V6H0Z`} fill="#2d3857" />
          <path d={`M5 11H${w * 0.52}V${h - 5}H5Z`} fill="#58b0ff" />
          <path d={`M${w * 0.6} 13H${w - 5}M${w * 0.6} 19H${w - 12}M${w * 0.6} 25H${w - 7}`} stroke="#aab4cf" strokeWidth={2.4} />
        </>
      );
    case 'tests':
      return <Lines rows={[[14, w * 0.4], [14, w * 0.6], [14, w * 0.32], [14, w * 0.5]]} mark="#52dc8f" ink="#8fb5a8" />;
    case 'map':
      return (
        <>
          <path d={`M4 ${h * 0.3}L${w * 0.2} ${h * 0.14}L${w * 0.36} ${h * 0.3}L${w * 0.28} ${h * 0.6}L${w * 0.18} ${h * 0.5}ZM${w * 0.45} ${h * 0.2}L${w * 0.7} ${h * 0.12}L${w * 0.92} ${h * 0.3}L${w * 0.8} ${h * 0.55}L${w * 0.62} ${h * 0.5}L${w * 0.55} ${h * 0.86}L${w * 0.46} ${h * 0.55}Z`} fill="#2b4a78" />
          <path className={css.ledB} d={`M${w * 0.22} ${h * 0.3}h3M${w * 0.6} ${h * 0.34}h3`} stroke="#ffb640" strokeWidth={3} />
          <path className={css.ledC} d={`M${w * 0.78} ${h * 0.3}h3M${w * 0.52} ${h * 0.6}h3`} stroke="#52dc8f" strokeWidth={3} />
        </>
      );
  }
}

/** Puts a lit screen on a +y face at (x, z), w by h metres. */
export function screen(p: Pen, x: number, y: number, z: number, w: number, h: number, art: Art, seed = 0, bg = '#101a33') {
  const [W, H] = [Math.round(w * 100), Math.round(h * 100)];
  p.node(
    <g transform={p.on('y', x, y, z).frame(0, 0, w, h)}>
      <svg width={W} height={H}>
        <rect width={W} height={H} fill={bg} />
        {artwork(art, W, H, seed)}
      </svg>
    </g>,
  );
}
