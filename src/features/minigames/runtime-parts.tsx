import { useId } from 'react';
import { ICONS } from '@/components/icons';
import type { Part, PartKind } from '@/game/puzzles/runtime';

/** Paints carry a pattern as well as a colour, so nobody has to rely on the colour. */
const PAINTS: Record<string, [cap: string, ink: string]> = {
  coral: ['#ff8a73', '#a8402c'], sky: ['#7cc0ff', '#2c69a6'], lemon: ['#ffd76a', '#a87a1c'], mint: ['#7fdcb5', '#2f7f5f'], grape: ['#b09cff', '#5a45b3'],
};
const PATTERNS: Record<string, React.ReactNode> = {
  coral: <path d="M1 1h4v4H1zM6 6h4v4H6z" />,
  sky: <path d="M0 2h10v3H0z" />,
  lemon: <path d="M0 0h5v5H0zM5 5h5v5H5z" />,
  mint: <path d="M0 10L10 0h-5L0 5zM10 10V5l-5 5z" />,
  grape: <path d="M0 0h10v2.5H2.5V10H0z" />,
};
/** Rendered once; every picture below refers to it. */
export const Paints = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
    <defs>
      {Object.entries(PAINTS).map(([name, [cap, ink]]) => (
        <pattern key={name} id={`rt-${name}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill={cap} />
          <g fill={ink} opacity="0.3">{PATTERNS[name]}</g>
        </pattern>
      ))}
    </defs>
  </svg>
);

interface Shape {
  body: string;
  handle?: string;
  /** Height of the rim, and where it starts and ends. */
  rim: [y: number, from: number, to: number];
  /** From the middle to its widest point. */
  half: number;
  /** Middle of the print. */
  print: number;
}
/** Drawn on a floor at y = 58, around x = 30. */
const SHAPES: Record<string, Shape> = {
  mug: { body: 'M14 22h30v27q0 9-9 9H23q-9 0-9-9z', handle: 'M44 29h5q6 0 6 8t-6 8h-5', rim: [22, 14, 44], half: 25, print: 38 },
  glass: { body: 'M12 11h36l-5 41q-.8 6-7 6H24q-6.2 0-7-6z', rim: [11, 12, 48], half: 18, print: 32 },
  jar: { body: 'M20 16h20v6q11 4 11 15v11q0 10-10 10H19Q9 58 9 48V37q0-11 11-15z', rim: [16, 20, 40], half: 21, print: 40 },
  bowl: { body: 'M5 29h50q0 29-17 29H22Q5 58 5 29z', rim: [29, 5, 55], half: 25, print: 42 },
};
const STRETCH: Record<string, [x: number, y: number]> = { tall: [0.88, 1.26], wide: [1.26, 0.82], small: [0.62, 0.62] };
const HEADROOM: Record<string, number> = { lid: 12, dome: 17, straw: 24, flag: 26 };
const INK = '#26315a';
const CHALK = '#e8ebf5';
const BANDS: Record<string, React.ReactNode> = {
  single: <path d="M-10 51.5h90" strokeWidth="6" />,
  double: <path d="M-10 48h90M-10 54.5h90" strokeWidth="3.6" />,
  zigzag: <path d="M0 55l5-7 5 7 5-7 5 7 5-7 5 7 5-7 5 7 5-7 5 7 5-7 5 7" strokeWidth="3.6" />,
};
const TOPS: Record<string, (y: number, from: number, to: number) => React.ReactNode> = {
  lid: (y, a, b) => (
    <>
      <rect x={a - 3} y={y - 5} width={b - a + 6} height="9" rx="3" fill="#8b94b8" />
      <rect x={a - 3} y={y - 7} width={b - a + 6} height="8" rx="3" fill="#f4f0e4" />
      <rect x={(a + b) / 2 - 5} y={y - 12} width="10" height="6" rx="2" fill="#f4f0e4" />
    </>
  ),
  dome: (y, a, b) => (
    <>
      <path d={`M${a - 2} ${y + 1}A${(b - a) / 2 + 2} 17 0 0 1 ${b + 2} ${y + 1}z`} fill="#f4f0e4" />
      <path d={`M${a - 2} ${y - 1}h${b - a + 4}v4h-${b - a + 4}z`} fill="#8b94b8" />
      <path d={`M${a + 5} ${y - 4}q3-7 9-8`} fill="none" stroke="#fff" strokeWidth="3" />
    </>
  ),
  straw: (y, a, b) => {
    const x = (a + b) / 2 + 2;
    const line = `M${x} ${y + 1}l7-23h10`;
    return (
      <>
        <path d={line} fill="none" stroke="#f4f0e4" strokeWidth="5.5" strokeLinejoin="round" />
        <path d={line} fill="none" stroke="#e2574a" strokeWidth="5.5" strokeDasharray="4 5" />
      </>
    );
  },
  flag: (y, a, b) => {
    const x = (a + b) / 2 - 3;
    return (
      <>
        <path d={`M${x} ${y + 1}v-25`} stroke="#f4f0e4" strokeWidth="3.5" />
        <path d={`M${x + 1} ${y - 25}h19l-5 6 5 6h-19z`} fill="#e2574a" />
      </>
    );
  },
};
const CLAY = '#d6cbb6';

export type Made = Partial<Record<PartKind, string>>;
/** The square a finished product fills. For a small one that includes the outline of how big it could have been. */
export function frame({ shape, stretch, top }: Made) {
  const { rim, half } = SHAPES[shape!]!;
  const [sx, sy] = STRETCH[stretch ?? ''] ?? [1, 1];
  const body = 58 - rim[0];
  const high = Math.max((body + (HEADROOM[top ?? ''] ?? 0)) * sy, stretch === 'small' ? body : 0);
  const size = Math.max(high, 2 * half * Math.max(1, sx)) + 11;
  return { x: 30 - size / 2, y: 58 - high / 2 - size / 2, size };
}
/** The product so far. Without a shape it is still a lump of clay. */
export function Product({ made, broken = false, ruler = false }: { made: Made; broken?: boolean; ruler?: boolean }) {
  const clip = useId();
  const shape = SHAPES[made.shape ?? ''];
  if (!shape) return <path d="M12 58q-5-14 5-20 3-10 13-9 11-2 15 8 9 5 4 21z" fill={CLAY} />;
  const paint = made.paint ? `url(#rt-${made.paint})` : CLAY;
  const drawn = (
    <g transform={made.stretch && `translate(30 58) scale(${STRETCH[made.stretch]!.join(' ')}) translate(-30 -58)`}>
      <clipPath id={clip}>
        <path d={shape.body} />
      </clipPath>
      {shape.handle && <path d={shape.handle} fill="none" stroke={made.paint ? PAINTS[made.paint]![0] : CLAY} strokeWidth="6.5" />}
      <path d={shape.body} fill={paint} />
      <g clipPath={`url(#${clip})`}>
        {made.band && <g fill="none" stroke={INK}>{BANDS[made.band]}</g>}
        <path d={`M${shape.rim[1] - 9} 0h15v64h-15z`} fill="#fff" opacity="0.26" />
        <path d={`M${shape.rim[1] - 9} ${shape.rim[0]}h80v3.5h-80z`} fill="#fff" opacity="0.4" />
        <path d="M0 55h70v6H0z" fill="#141a30" opacity="0.2" />
      </g>
      {made.print && <Badge name={made.print} y={shape.print} />}
      {made.top && TOPS[made.top]!(...shape.rim)}
      {broken && <path d="M22 24l7 8-6 7 9 6-5 7M42 30l-7 7 6 6" fill="none" stroke="#1a0c10" strokeWidth="2.5" />}
    </g>
  );
  if (!ruler || made.stretch !== 'small') return drawn;
  // How big it would have been otherwise.
  return (
    <>
      <path d={shape.body} fill="none" stroke="#7f8fc4" strokeWidth="1.5" strokeDasharray="4 3" />
      {drawn}
    </>
  );
}
const Badge = ({ name, y }: { name: string; y: number }) => (
  <g transform={`translate(29.5 ${y})`}>
    <circle r="11.5" fill="#fff" />
    <path d={ICONS[name as keyof typeof ICONS].ink} fill={INK} transform="translate(-8.4 -8.4) scale(1.4)" />
  </g>
);

/** What a cartridge does, in one picture on its dark label. */
export function Pictogram({ part: { kind, value } }: { part: Part }) {
  return (
    <svg viewBox="0 0 48 40" aria-hidden>
      {kind === 'shape' && <g transform="translate(4 -3.5) scale(0.68)"><Product made={{ shape: value }} /></g>}
      {kind === 'stretch' && (value === 'small'
        ? <><path d="M9 5h30v30H9z" fill="none" stroke="#7f8fc4" strokeWidth="2.5" strokeDasharray="5 4" /><path d="M17 20h14v15H17z" fill={CHALK} /></>
        : <path d="M24 2l10 11h-6v14h6L24 38 14 27h6V13h-6z" fill={CHALK} transform={value === 'wide' ? 'rotate(90 24 20)' : undefined} />)}
      {kind === 'paint' && <path d="M24 2q14 15 14 22a14 14 0 0 1-28 0Q10 17 24 2z" fill={`url(#rt-${value})`} />}
      {kind === 'band' && (
        <svg x="7" y="5" width="34" height="30" viewBox="0 37 30 27">
          <path d="M0 37h30v27H0z" fill={CLAY} />
          <g fill="none" stroke={INK}>{BANDS[value]}</g>
        </svg>
      )}
      {kind === 'print' && <g transform="translate(-20.25 -40) scale(1.5)"><Badge name={value} y={40} /></g>}
      {kind === 'top' && <><path d="M13 30h22v8H13z" fill={CLAY} />{TOPS[value]!(29, 14, 34)}</>}
    </svg>
  );
}
