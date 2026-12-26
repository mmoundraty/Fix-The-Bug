import type { Shape } from '@/game/puzzles/broken_function';
import type { Paint } from './broken_function-cables';

/** Colours for connectors. No green and no red: those mean repaired and broken. */
export const PAINTS: readonly Paint[] = [
  { body: '#58b0ff', dark: '#2a5f9e', light: '#c4e4ff', dull: '#4a6a90' },
  { body: '#ffd35e', dark: '#a0741c', light: '#fff1c4', dull: '#94804f' },
  { body: '#ff9ecb', dark: '#a84f7c', light: '#ffdcec', dull: '#92677d' },
  { body: '#5fe0d6', dark: '#2a7d77', light: '#cffcf8', dull: '#4c8583' },
  { body: '#ff9f43', dark: '#a3581b', light: '#ffdcb5', dull: '#936a4b' },
  { body: '#b8a0ff', dark: '#6a53b5', light: '#e9e1ff', dull: '#73699c' },
  { body: '#ebe5d6', dark: '#8f866f', light: '#ffffff', dull: '#8b8779' },
];
export const paintVars = ({ body, dark, light }: Paint) => ({ '--body': body, '--dark': dark, '--light': light }) as React.CSSProperties;

type Points = [number, number][];
/** Corners on a circle. A second radius for every other one makes a star. */
const ring = (corners: number, turn: number, outer: number, inner = outer): Points => {
  const count = inner === outer ? corners : corners * 2;
  return Array.from({ length: count }, (_, i) => {
    const a = ((turn + (i * 360) / count) * Math.PI) / 180;
    const r = i % 2 ? inner : outer;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
};
const CORNERS: Record<Exclude<Shape, 'circle'>, Points> = {
  octagon: ring(8, 22.5, 14),
  square: [[-11.5, -11.5], [11.5, -11.5], [11.5, 11.5], [-11.5, 11.5]],
  trapezoid: [[-7, -11], [7, -11], [14, 11], [-14, 11]],
  triangle: [[0, -13.5], [14, 11], [-14, 11]],
  wedge: [[-11.5, -13], [13, 11.5], [-11.5, 11.5]],
  diamond: [[0, -15], [15, 0], [0, 15], [-15, 0]],
  kite: [[0, -15], [13, -5], [0, 16], [-13, -5]],
  star: ring(5, -90, 16, 8.2),
  burst: ring(4, -90, 17, 7),
  hexagon: ring(6, -90, 14.5),
  pentagon: ring(5, -90, 15),
};
const path = (points: Points) => `M${points.map((p) => p.map((n) => +n.toFixed(2)).join(' ')).join('L')}z`;
const PATHS = {
  ...Object.fromEntries(Object.entries(CORNERS).map(([shape, points]) => [shape, path(points)])),
  circle: 'M-13 0a13 13 0 1 0 26 0a13 13 0 1 0 -26 0z',
} as Record<Shape, string>;

/** One silhouette. A thick round-jointed outline in the same colour softens the corners. */
const Layer = ({ shape, color, y = 0, grow = 5, scale }: { shape: Shape; color: string; y?: number; grow?: number; scale?: number }) => (
  <path d={PATHS[shape]} fill={color} stroke={color} strokeWidth={grow} strokeLinejoin="round" transform={`translate(0 ${y})${scale ? ` scale(${scale})` : ''}`} />
);
const VIEW = '-22 -22 44 44';

/** A chunky peg, like the ones from a shape sorter. */
export const Peg = ({ shape }: { shape: Shape }) => (
  <svg viewBox={VIEW} aria-hidden>
    <Layer shape={shape} color="var(--dark)" y={4.5} />
    <g>
      <Layer shape={shape} color="var(--light)" y={-1.5} />
      <Layer shape={shape} color="var(--body)" />
      <Layer shape={shape} color="var(--dark)" scale={0.3} y={0.5} grow={6} />
    </g>
  </svg>
);
/** The hole it belongs in: a painted rim, a wall on the far side, darkness below. */
export const Hole = ({ shape }: { shape: Shape }) => (
  <svg viewBox={VIEW} aria-hidden>
    <Layer shape={shape} color="var(--rim)" grow={10} />
    <Layer shape={shape} color="#2c1520" />
    <Layer shape={shape} color="var(--color-void)" y={1.6} grow={2.6} />
  </svg>
);
