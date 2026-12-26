// The ten characters. Shared anatomy lives in ../avatar.tsx; this file is what makes each one recognisable in silhouette.
// Units: 64 wide, 72 tall, feet at y = 0, light from the top left.
import type { ReactNode } from 'react';
import type { AgentType } from '@/game/config/agents';

export const INK = '#141a2e';
const CREAM = '#f4efe2';
const SLATE = '#4a5680';

type Point = readonly [number, number];
/** An outline and the part of it the light reaches. */
type Shape = readonly [string, string];

/** Polygon with every corner rounded by up to r. */
function poly(r: number, ...points: Point[]) {
  const near = ([x, y]: Point, [u, v]: Point) => {
    const d = Math.hypot(u - x, v - y), k = Math.min(r, d / 2) / d;
    return `${(x + (u - x) * k).toFixed(1)} ${(y + (v - y) * k).toFixed(1)}`;
  };
  return points.map((p, i) => `${i ? 'L' : 'M'}${near(p, points.at(i - 1)!)}Q${p} ${near(p, points[(i + 1) % points.length]!)}`).join('') + 'Z';
}
/** Tapered box. */
const slab = (top: number, bottom: number, wTop: number, wBottom: number, r: number): Shape => {
  const at = (t: number, b: number, w: number, v: number, x: number, q: number) => poly(q, [x - w / 2, t], [x + w / 2, t], [x + v / 2, b], [x - v / 2, b]);
  return [at(top, bottom, wTop, wBottom, 0, r), at(top + 0.8, bottom - 3, wTop - 6, wBottom - 6, -2.2, r - 1.5)];
};
/** Marshmallow: a squircle whose widest point sits a little below the middle. k = 0.55 is an ellipse, 1 is nearly a box. */
const blob = (top: number, bottom: number, w: number, k: number, cx = 0): Shape => {
  const at = (t: number, b: number, h: number, x: number) => {
    const m = t + (b - t) * 0.54, c = h * k;
    return `M${x} ${t}C${x + c} ${t} ${x + h} ${m - (m - t) * k} ${x + h} ${m}S${x + c} ${b} ${x} ${b}S${x - h} ${m + (b - m) * k} ${x - h} ${m}S${x - c} ${t} ${x} ${t}Z`;
  };
  return [at(top, bottom, w / 2, cx), at(top + 0.8, bottom - 3.6, w / 2 - 3, cx - 2.2)];
};

/** One flat colour, one darker shade for form, one outline. */
export const Solid = ({ shape: [outline, lit], fill, shade }: { shape: Shape; fill: string; shade: string }) => (
  <>
    <path d={outline} fill={shade} stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
    <path d={lit} fill={fill} />
  </>
);
/** A line with an ink edge: straps, sticks, frames. */
const Rod = ({ d, color, w }: { d: string; color: string; w: number }) => (
  <>
    <path d={d} fill="none" stroke={INK} strokeWidth={w + 2.8} strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </>
);
/** The two tones of whatever this individual chose to wear; see `accents`. */
const [A, B] = ['var(--a)', 'var(--b)'];
const inked = { stroke: INK, strokeWidth: 1.5, strokeLinejoin: 'round' } as const;
const seam = { fill: 'none', stroke: INK, strokeWidth: 1.4, strokeLinecap: 'round' } as const;

export interface Kit {
  fill: string;
  shade: string;
  /** Hats, scarves and cardigans come in a few colours, so three interns are three people. The two pink types share none. */
  accents: readonly (readonly [string, string])[];
  /** Pixels on the screen. */
  glow: string;
  sleeve: string;
  glove: string;
  boot: string;
  head: Shape;
  screen: string;
  /** Centre of the face, and half the width of the head there. */
  face: Point;
  wide: number;
  /** Something else grows out of the sides of this head. */
  noEars?: true;
  /** Where the LED, grille or screws go: distance from the face's middle line, height. */
  chin?: Point;
  body: Shape;
  /** Clothes that cover the body, if any. */
  cloth?: readonly [string, string];
  /** Shoulder: distance from the middle, height. */
  shoulder: Point;
  lean?: number;
  /** Layers from back to front: behind everything, on the body, on the head, over the arms. */
  back?: ReactNode;
  outfit?: ReactNode;
  hat?: ReactNode;
  over?: ReactNode;
  /** Held in the right hand, drawn around (0, 0). */
  prop?: ReactNode;
  /** How far the prop tips with the hand: 1 by default, 0 for anything with coffee in it. */
  sway?: number;
  /** Extra distance between the right hand and the body, for long props. */
  reach?: number;
  /** Foot of the antenna, for those with room for one. */
  antenna?: Point;
}

/** For repairs by anyone who does not bring their own tool. */
export const WRENCH = (
  <>
    <Rod d="M0 3V-6" color="#aab4cf" w={2.4} />
    <path d="M-3.8 -15L-1.7 -11.6H1.7L3.8 -15C7 -12 6 -7.4 2 -6.2H-2C-6 -7.4 -7 -12 -3.8 -15Z" fill="#dfe5f3" {...inked} />
  </>
);

export const KITS: Record<AgentType, Kit> = {
  intern: {
    fill: '#ffb640', shade: '#d98324', glow: '#fff1d0', sleeve: SLATE, glove: '#ffb640', boot: CREAM,
    accents: [['#4f8df0', '#2f63bd'], ['#ef6a5f', '#b8433f'], ['#45b3a6', '#2c8279'], ['#8a78e6', '#5f4fb8']],
    head: blob(-61, -27, 46, 0.86), screen: blob(-54.5, -32, 36, 0.88)[0], face: [0, -43.5], wide: 23,
    body: slab(-29, -9, 21, 25, 7), shoulder: [11.5, -21],
    outfit: (
      <>
        <path d="M-7 -28L1 -15L8 -28" fill="none" stroke={B} strokeWidth={2.6} strokeLinejoin="round" />
        <g transform="rotate(5 1 -14)">
          <rect x={-6.5} y={-16} width={15} height={14.5} rx={2} fill={CREAM} {...inked} />
          <path d="M-4 -12.5h5v6h-5z" fill={A} />
          <path d="M3 -11.5h3.5M3 -8.5h3.5M-4 -4h10" stroke="#a99f88" strokeWidth={1.4} />
        </g>
      </>
    ),
    hat: (
      <>
        <Solid shape={['M-22.4 -51.4C-24.6 -65 -13 -71 0 -71S24.6 -65 22.4 -51.4Q0 -58 -22.4 -51.4Z', 'M-21.5 -52.6C-22.8 -64.4 -12 -70.2 -1 -70.2C9 -70.2 16 -66 17.4 -54.6Q0 -58.8 -21.5 -52.6Z']} fill={A} shade={B} />
        <path d="M5 -56.6Q20 -60 32.4 -53.4Q33.4 -49.8 28 -50.2Q17 -53 6 -52.6Z" fill={B} {...inked} />
        <circle cx={0} cy={-71} r={1.8} fill={A} {...inked} />
      </>
    ),
    antenna: [-16, -62],
  },
  debugger: {
    fill: '#ff8a5c', shade: '#cf5b3b', glow: '#ffe6da', sleeve: '#d3a877', glove: '#ff8a5c', boot: '#5b3226',
    accents: [['#8a5239', '#5f3527'], ['#5f6a8c', '#424b69'], ['#77804a', '#545b32'], ['#a3483f', '#74302c']],
    head: blob(-61, -27, 46, 0.92), screen: blob(-54.5, -32, 36.5, 0.93)[0], face: [0, -43.5], wide: 23,
    body: slab(-29, -6, 23, 33, 5), cloth: ['#d3a877', '#a87d50'], shoulder: [12, -21],
    outfit: (
      <>
        <path d="M0 -28V-7M-14 -14.6H14.4" {...seam} />
        <path d="M-9 -29L-1 -18.6L0 -27L1 -18.6L9 -29Z" fill="#a87d50" {...inked} />
      </>
    ),
    hat: (
      <>
        <Solid shape={['M-15.5 -58C-18 -67 -14 -72 -8 -72Q-3 -72 0 -69.6Q3 -72 8 -72C14 -72 18 -67 15.5 -58Z', 'M-14.6 -59C-16.6 -66 -13 -71.2 -8 -71.2Q-3 -71.2 0 -68.6Q3 -71.2 6 -71.2C10 -70 11 -65 10 -59Z']} fill={A} shade={B} />
        <path d="M-16.4 -63.5Q0 -60.5 16.4 -63.5V-58H-16.4Z" fill="#ffd9a0" {...inked} />
        <Solid shape={['M-31 -53.5C-31 -59 -20 -60 0 -60S31 -59 31 -53.5Q16 -57 0 -55.4Q-16 -57 -31 -53.5Z', 'M-29.6 -55C-28 -58.6 -18 -59.2 0 -59.2Q14 -59 20 -57.6Q0 -58 -29.6 -55Z']} fill={A} shade={B} />
      </>
    ),
    prop: (
      <g transform="rotate(20)">
        <Rod d="M0 3V-7" color="#8a5239" w={2} />
        <circle cx={0} cy={-14} r={7} fill="#bfe6ff" fillOpacity={0.5} stroke={INK} strokeWidth={4.6} />
        <circle cx={0} cy={-14} r={7} fill="none" stroke="#e8ebf5" strokeWidth={2} />
        <path d="M-3.4 -14.5Q-3 -17.4 0 -17.6" fill="none" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" />
      </g>
    ),
    sway: 0.5,
  },
  tester: {
    fill: '#52dc8f', shade: '#2da565', glow: '#dcffe9', sleeve: '#eef1f8', glove: '#52dc8f', boot: '#2f7d55',
    accents: [['#9fd8ff', '#6f7dab'], ['#ffdf94', '#93805a'], ['#ffb9cb', '#9a6580'], ['#cdbdff', '#7467a8']],
    head: blob(-61, -27, 47, 0.76), screen: blob(-53.5, -32, 36, 0.8)[0], face: [0, -42.8], wide: 23.4,
    body: slab(-29, -7, 24, 30, 5), cloth: ['#eef1f8', '#b9c4dd'], shoulder: [12, -21],
    outfit: (
      <>
        <path d="M-7 -29L0 -17L7 -29Z" fill="#2da565" {...inked} />
        <path d="M0 -17V-8M-9 -13.5H-4" {...seam} />
      </>
    ),
    hat: (
      <>
        <path d="M-22 -50.5Q0 -60 22 -50.5" fill="none" stroke={INK} strokeWidth={7} />
        <path d="M-22.6 -50.3Q0 -60 22.6 -50.3" fill="none" stroke={SLATE} strokeWidth={4} />
        <path d="M-9 -68.6a7.2 7.2 0 1 0 .01 0ZM9 -68.6a7.2 7.2 0 1 0 .01 0Z" fill={A} stroke={INK} strokeWidth={5.4} />
        <path d="M-9 -68.6a7.2 7.2 0 1 0 .01 0ZM9 -68.6a7.2 7.2 0 1 0 .01 0Z" fill={A} stroke={B} strokeWidth={2.4} />
        <path d="M-12.6 -60.6L-8.4 -65M5.4 -60.6L9.6 -65" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
      </>
    ),
    prop: (
      <g transform="rotate(8)">
        <rect x={-6} y={-13} width={14} height={18} rx={1.6} fill="#c08a52" {...inked} />
        <path d="M-4 -10H6V3H-4Z" fill="#fff" />
        <path d="M-2.4 -6.6l1.2 1.2l2 -2.4M-2.4 -1.6l1.2 1.2l2 -2.4" fill="none" stroke="#2da565" strokeWidth={1.4} />
        <path d="M2.6 -6.4H5M2.6 -1.4H5" stroke="#a5b0cc" strokeWidth={1.4} />
        <path d="M-1.6 -14.4H3.6V-11H-1.6Z" fill="#e8ebf5" {...inked} />
      </g>
    ),
    sway: 0.2,
  },
  refactorer: {
    fill: '#f0a8c8', shade: '#c8779f', glow: '#ffeaf3', sleeve: SLATE, glove: '#f0a8c8', boot: B,
    accents: [['#3fb6ab', '#2a8a82'], ['#5b9cf5', '#3a6fc0'], ['#ffd35e', '#d39a35']],
    head: blob(-61, -27, 48, 0.86), screen: blob(-54, -32, 37, 0.88)[0], face: [0, -43.2], wide: 24,
    body: slab(-29, -8, 23, 29, 7), shoulder: [12, -21],
    outfit: (
      <>
        <path d="M-7 -28H7L8 -19H13V-9Q0 -5 -13 -9V-19H-8Z" fill={CREAM} {...inked} />
        <path d="M-5.5 -16.5H5.5V-13Q5 -10 0 -10T-5.5 -13Z" fill="#d9cdb3" />
      </>
    ),
    hat: (
      <>
        <path d="M-1 -63C-6 -72 -14 -73 -14 -68.5C-14 -64.5 -6 -62 -1 -63ZM1 -63C6 -72 14 -73 14 -68.5C14 -64.5 6 -62 1 -63Z" fill={B} {...inked} />
        <Solid shape={['M-23.8 -49C-25.4 -61 -14 -64.4 0 -64.4S25.4 -61 23.8 -49Q14 -57.6 0 -57.6T-23.8 -49Z', 'M-22.8 -51.6C-23 -60.4 -13 -63.6 -1 -63.6C9 -63.6 17 -61.4 19 -55.2Q10 -58.6 0 -58.6T-22.8 -51.6Z']} fill={A} shade={B} />
        <path d="M-15 -59.4h.01M-7.5 -61.4h.01M8.5 -61.2h.01M15.6 -59h.01" stroke={CREAM} strokeWidth={2.4} strokeLinecap="round" />
        <circle cx={0} cy={-64} r={2.8} fill={A} {...inked} />
      </>
    ),
    prop: (
      <>
        <Rod d="M0 -30V6" color="#c9a06a" w={2} />
        <path d="M-3 3H3L7 13.5H-7Z" fill="#ffd35e" {...inked} />
        <path d="M-2 8L-3 13M2 8L3 13" stroke="#c98f2c" strokeWidth={1.3} />
      </>
    ),
    reach: 5,
  },
  ui: {
    fill: '#ff9ecb', shade: '#d9679f', glow: '#ffe8f3', sleeve: CREAM, glove: '#ff9ecb', boot: B,
    accents: [['#5a489e', '#3b2f6e'], ['#e0544e', '#a63a39'], ['#46507a', '#2f385a']],
    head: slab(-63, -27, 43, 43, 7), screen: slab(-55.5, -32.5, 35, 35, 4)[0], face: [0, -43.8], wide: 21.5,
    body: slab(-29, -9, 21, 23, 6), cloth: [CREAM, '#d3c9b2'], shoulder: [11, -21],
    outfit: <path d="M-10.2 -24H10.2M-10.6 -19.5H10.6M-10.8 -15H10.8M-10.6 -10.8H10.6" stroke="#33407a" strokeWidth={2.1} />,
    hat: (
      <>
        <path d="M-3 -71.6Q-3.4 -74 -1 -75" fill="none" stroke={B} strokeWidth={3} strokeLinecap="round" />
        <Solid shape={['M-26 -55C-34 -64 -20 -72.5 -2 -72C14 -71.6 24 -65 20.6 -57.6Q0 -61 -26 -55Z', 'M-26 -56.4C-31 -64 -19 -71.4 -3 -71.2C7 -70.8 15 -66 15 -60.4Q-4 -61.6 -26 -56.4Z']} fill={A} shade={B} />
      </>
    ),
    prop: (
      <>
        {(['#58b0ff', '#52dc8f', '#ffd35e', '#ff6358'] as const).map((color, i) => (
          <rect key={color} x={-3} y={-19} width={6} height={19} rx={1.4} fill={color} {...inked} transform={`rotate(${i * 25 - 38})`} />
        ))}
      </>
    ),
    sway: 0.5,
    antenna: [19.5, -61],
  },
  database: {
    fill: '#a8d672', shade: '#79a84b', glow: '#f0ffdc', sleeve: SLATE, glove: '#a8d672', boot: B,
    accents: [['#c3ea92', '#4c6e31'], ['#ffe08a', '#946f1e'], ['#a4e8df', '#2c7a74'], ['#ddd2ff', '#6353b0']],
    head: ['M-23 -59V-33Q-23 -28 0 -28T23 -33V-59Q23 -65 0 -65T-23 -59Z', 'M-22.2 -58V-36Q-20 -31 -3 -30.6Q14 -31 16.4 -36V-58Z'],
    screen: slab(-52.5, -33, 36, 36, 6)[0], face: [0, -42.6], wide: 23,
    body: ['M-23 -29V-12Q-23 -6 0 -6T23 -12V-29Z', 'M-22.2 -29V-14Q-20 -9.4 -3 -9Q14 -9.4 16.4 -14V-29Z'], shoulder: [21, -20],
    outfit: (
      <>
        <path d="M-23 -20.5Q-20 -16 0 -16T23 -20.5" {...seam} strokeWidth={2} />
        <path d="M-15 -23.4h6M-15 -12.4h6" stroke={B} strokeWidth={2.4} />
        <path d="M11 -23.4h.01M11 -12.4h.01" stroke="#f0ffdc" strokeWidth={2.8} strokeLinecap="round" />
      </>
    ),
    hat: <ellipse cx={0} cy={-59.4} rx={23} ry={5.6} fill={A} {...inked} />,
    antenna: [10, -63],
  },
  performance: {
    fill: '#ffd35e', shade: '#dba233', glow: '#fff6d8', sleeve: CREAM, glove: A, boot: A,
    accents: [['#e5484d', '#b5343c'], ['#3f7be0', '#2c58a8'], ['#46527a', '#2f385a'], ['#35a56b', '#237a4c']],
    head: ['M-24 -40C-26 -60 -16 -70 2 -70C18 -70 27 -58 25 -40Q24 -27 12 -27H-13Q-23 -27 -24 -40Z', 'M-23.2 -40C-25 -59 -15 -69.2 0 -69.2C12 -69 20 -58 19 -42Q18 -31 8 -31H-14Q-22 -31 -23.2 -40Z'],
    screen: 'M-17 -53Q2 -57 22 -53Q25 -44 22 -34Q3 -31 -17 -34Q-20 -44 -17 -53Z', face: [3, -43.5], wide: 24.4, noEars: true,
    body: slab(-29, -9, 23, 20, 7), cloth: [CREAM, '#cfc4ac'], shoulder: [11, -21], lean: 7,
    back: <path d="M-6 -30C-16 -34 -20 -26 -31 -31L-29 -24L-33 -20C-22 -17 -16 -22 -6 -24Z" fill={B} {...inked} />,
    outfit: (
      <>
        <path d="M-1.6 -21h3v6.6h1.6v1.8h-6.2v-1.8h1.6v-3.4h-1.6v-1.6h1.6z" fill={INK} />
        <Rod d="M-11 -28Q0 -23 11 -28" color={A} w={3.2} />
      </>
    ),
    hat: <path d="M-7.6 -69.2Q-9 -61 -8 -54.8L-3 -55.2Q-4 -62 -2.6 -69.4ZM3.4 -69.4Q4.4 -62 3 -55.2L8 -54.9Q9.4 -62 8.4 -69Z" fill={A} />,
    antenna: [-20, -58],
  },
  security: {
    fill: '#b8a0ff', shade: '#8a70d6', glow: '#efe8ff', sleeve: '#5d549c', glove: '#b8a0ff', boot: '#413a73',
    accents: [['#b8a0ff', '#8a70d6'], ['#ffd35e', '#d39a35'], ['#dfe5f3', '#9aa6c6'], ['#ff8f86', '#c25650']],
    head: [poly(3, [-19, -64], [19, -64], [27, -56], [25, -35], [14, -27], [-14, -27], [-25, -35], [-27, -56]), poly(3, [-19, -63.2], [14, -63.2], [20.6, -56], [19, -37], [10, -30.6], [-14, -30.6], [-24, -36], [-26.2, -56])],
    screen: 'M-18 -56H18Q20 -56 20 -54V-44Q19 -34 0 -30Q-19 -34 -20 -44V-54Q-20 -56 -18 -56Z', face: [0, -44.4], wide: 26, chin: [13, -30.6],
    body: slab(-29, -9, 38, 26, 5), cloth: ['#5d549c', '#413a73'], shoulder: [21, -20],
    outfit: (
      <>
        <path d="M-8 -25H8V-18Q7 -13 0 -11Q-7 -13 -8 -18Z" fill={A} {...inked} />
        <path d="M0 -20.6v.01M0 -19V-16" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      </>
    ),
    over: (
      <>
        <path d="M-12.5 -20.5C-12 -32 -29 -33 -31 -20.5ZM12.5 -20.5C12 -32 29 -33 31 -20.5Z" fill={B} {...inked} />
        <path d="M-15.6 -22C-16.6 -29 -28 -29.6 -29.6 -22ZM14 -22C14.6 -28.6 22 -30 25.6 -26.4Q22 -23 18 -22Z" fill={A} />
      </>
    ),
    sway: -1.4, // across the chest, clear of the shoulder plate
  },
  senior: {
    fill: '#74c4ff', shade: '#4a93d0', glow: '#e4f4ff', sleeve: A, glove: '#74c4ff', boot: B,
    accents: [['#94574b', '#6b3932'], ['#4f8063', '#375c47'], ['#c08a3e', '#8e642b'], ['#6a6f8f', '#4b4f6b']],
    head: slab(-61, -27, 50, 50, 8), screen: blob(-55.5, -32.5, 36, 0.92, -4)[0], face: [-4, -45.6], wide: 25,
    body: slab(-29, -8, 25, 31, 8), cloth: [A, B], shoulder: [13, -21],
    back: <Rod d="M-3 -61L-15 -72M3 -61L13 -73" color="#aab4cf" w={1.4} />,
    outfit: (
      <>
        <path d="M-7 -29L0 -15L7 -29Z" fill={CREAM} {...inked} />
        <path d="M0 -15V-9" {...seam} />
        <path d="M-1.6 -28H1.6L2.4 -20L0 -17L-2.4 -20Z" fill="#ffd35e" stroke={INK} strokeWidth={1} />
      </>
    ),
    hat: (
      <>
        <path d="M19.4 -52.4a2.6 2.6 0 1 0 .01 0ZM19.4 -44.6a2.6 2.6 0 1 0 .01 0Z" fill="#e8ebf5" {...inked} />
        <path d="M17 -36.6H22M17 -33.8H22" stroke={INK} strokeWidth={1.4} />
        <path d="M-24.2 -56.5L-21 -58L-21.6 -55L-23 -54.4L-24.2 -51ZM8 -60.2L14 -60.2L12.6 -58L10 -58.4ZM21.6 -30L24.2 -34V-31Q24 -28.6 20 -27.8Z" fill="#2f6b9e" />
        {/* Rims underneath only: brows are where the mood is. */}
        <path d="M-20 -49.4v4.4q.6 4 6.6 4t6.6 -4v-4.4q2.8 -2 5.6 0v4.4q.6 4 6.6 4t6.6 -4v-4.4M-20 -48.6H-24.4M12 -48.6H14.4" fill="none" stroke="#ffd35e" strokeWidth={1.8} strokeLinejoin="round" />
      </>
    ),
    prop: (
      <>
        <Rod d="M6 -7.4h3q3 0 3 3.2t-3 3.2h-3" color={CREAM} w={1.8} />
        <path d="M-5 -10H7V1Q7 3 5 3H-3Q-5 3 -5 1Z" fill={CREAM} {...inked} />
        <path d="M-1.4 -13q-1.6 -2 0 -4M3 -13q-1.6 -2 0 -4" fill="none" stroke="#e8ebf5" strokeOpacity={0.6} strokeWidth={1.5} strokeLinecap="round" />
      </>
    ),
    sway: 0,
  },
  orchestrator: {
    fill: '#9d92ff', shade: '#6f63d6', glow: '#ebe8ff', sleeve: '#36407a', glove: CREAM, boot: CREAM,
    accents: [['#ff6358', '#6573c4'], ['#ffd35e', '#8a6fd0'], ['#52dc8f', '#4f8f9a'], ['#f7b3d0', '#a05a86']],
    head: blob(-72, -38.5, 45, 0.87), screen: blob(-65.6, -43.5, 35.5, 0.89)[0], face: [0, -54.6], wide: 22.4, noEars: true, chin: [9, -41.2],
    body: slab(-41, -9, 20, 24, 6), cloth: ['#3a4588', '#262e5c'], shoulder: [11, -33],
    back: (
      <>
        <path d="M-11 -22L-15 -2.5L-3 -9ZM11 -22L15 -2.5L3 -9Z" fill="#262e5c" {...inked} />
        <path d="M-18 -66C-27 -70 -31 -63 -27 -60C-33 -58 -32 -50 -27 -50C-30 -45 -24 -41 -19 -44ZM18 -66C27 -70 31 -63 27 -60C33 -58 32 -50 27 -50C30 -45 24 -41 19 -44Z" fill="#e8ebf5" {...inked} />
      </>
    ),
    outfit: (
      <>
        <path d="M-6 -41L0 -20L6 -41Z" fill="#f4f6fd" {...inked} />
        <path d="M-6.4 -41L-10.2 -34L-7 -32.4L0 -19.6L7 -32.4L10.2 -34L6.4 -41L0 -22Z" fill={B} {...inked} />
        <path d="M0 -34L-5.4 -37.4V-30.6ZM0 -34L5.4 -37.4V-30.6Z" fill={A} {...inked} />
        <path d="M-3 -15.6h.01M3 -15.6h.01" stroke="#ffd35e" strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
    prop: (
      <g transform="rotate(24)">
        <Rod d="M0 -2V-21" color="#fff" w={1.4} />
        <path d="M0 3V-2" stroke="#e88148" strokeWidth={3.4} strokeLinecap="round" />
      </g>
    ),
  },
};
