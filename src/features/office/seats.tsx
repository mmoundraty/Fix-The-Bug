// Where agents work: one small desk each, and a screen that says how it is going.
import type { AgentMood } from '@/features/agents/avatar';
import { slab } from './furniture';
import { mix, type Pen } from './kit';
import { Lines, OFF, sourceArt } from './screens';
import type { Stage } from './stage';
import css from './office.module.css';

export interface SeatLook {
  top: string;
  leg: string;
  /** Boxes in the bedroom, trestles at home, then frames, then solid pods. */
  base: 'box' | 'trestle' | 'frame' | 'pod';
  case: string;
  accent: string;
}
const [W, D, H] = [1.2, 0.58, 0.7];
const SCREEN = { x: 0.12, z: H + 0.12, w: 0.6, h: 0.37 };

/** Agent number `i` works at (x, y). The desk is there before the hire is; the computer arrives with the agent. */
export function seat(s: Stage, i: number, x: number, y: number, look: SeatLook, taken: boolean, o: { flip?: boolean; z?: number } = {}) {
  const { flip = false, z = 0 } = o;
  const desk = (p: Pen) => {
    const dark = mix(look.leg, p.light.shade, 0.3);
    if (look.base === 'box') {
      p.box(0.08, 0.04, 0, W - 0.2, D - 0.08, H - 0.06, look.leg);
      p.on('y', 0.08, D - 0.04, 0).rect((W - 0.2) / 2 - 0.05, 0.36, 0.1, 0.28, mix(look.leg, '#fff3d6', 0.4)).line([[0.12, 0.12], [0.3, 0.12]], dark, 1).line([[0.12, 0.18], [0.24, 0.18]], dark, 1);
    } else if (look.base === 'pod') {
      p.box(0.03, 0.05, 0, W - 0.06, D - 0.1, H - 0.05, look.leg);
      p.on('y', 0.03, D - 0.05, 0).rect(0, 0.08, W - 0.06, 0.035, look.accent, { raw: true });
    } else {
      const spread = look.base === 'trestle' ? 0.08 : 0;
      for (const lx of [0.1, W - 0.15]) {
        for (const [ly, k] of [[0.05, 1], [D - 0.1, -1]] as const) {
          p.poly('x', [[lx + 0.05, ly, 0], [lx + 0.05, ly + 0.05, 0], [lx + 0.05, ly + 0.05 + spread * k, H - 0.04], [lx + 0.05, ly + spread * k, H - 0.04]], look.leg);
          p.poly('y', [[lx, ly + 0.05, 0], [lx + 0.05, ly + 0.05, 0], [lx + 0.05, ly + 0.05 + spread * k, H - 0.04], [lx, ly + 0.05 + spread * k, H - 0.04]], look.leg);
        }
        p.box(lx, 0.1, 0.2, 0.05, D - 0.2, 0.04, look.leg);
      }
    }
    slab(p, 0, 0, H - 0.05, W, D, 0.05, look.top);
    if (!taken) return;
    const { x: sx, w, h } = SCREEN;
    p.on('z', sx, 0, H).rect(w / 2 - 0.1, 0.12, 0.2, 0.18, look.case).rect(0.08, 0.38, 0.36, 0.13, mix(look.case, '#ffffff', 0.25));
    p.on('y', sx, 0.21, H).rect(w / 2 - 0.04, 0, 0.08, 0.12, look.case);
    p.box(sx - 0.03, 0.16, H + 0.09, w + 0.06, 0.055, h + 0.06, look.case);
    if (i % 3 === 0) p.cyl(W - 0.12, 0.14, H, 0.04, 0.09, ['#c65a3c', '#e8ebf5', '#4f7f8f'][i % 4 % 3]!, { top: '#3b2420' });
    if (i % 3 === 1) p.box(W - 0.3, 0.1, H, 0.2, 0.26, 0.03, '#f2ead6').box(W - 0.29, 0.12, H + 0.03, 0.18, 0.24, 0.02, '#cfe3f2');
    if (i % 4 === 2) p.cyl(W - 0.13, 0.15, H, 0.045, 0.08, '#d9dfee').sprite(W - 0.13, 0.15, H + 0.08, 'M0 0C-4 -1 -4 -5 -3 -7C-1 -5 0 -3 0 -8C2 -5 1 -3 3 -6C4 -3 3 -1 0 0Z', '#4f9a62');
  };
  s.put({ size: [W, D, taken ? H + 0.55 : H], draw: desk }, x, y, { z, flip });
  if (!taken) return;
  s.wire(i, x, y, z, flip, SCREEN.x, 0.215, SCREEN.z, SCREEN.w, SCREEN.h);
  const [ax, ay] = [1.02, 0.92];
  s.stand(i, x + (flip ? ay : ax), y + (flip ? ax : ay), z);
}

const [SW, SH] = [SCREEN.w * 100, SCREEN.h * 100];

/** What is on an agent's screen for each mood. Working moods move, the rest hold still. */
export function SeatScreen({ frame, mood, seed }: { frame: string; mood: AgentMood; seed: number }) {
  const [bg, art] = view(mood, seed);
  return (
    <g transform={frame}>
      <svg width={SW} height={SH}>
        <rect width={SW} height={SH} fill={bg} />
        {art}
      </svg>
    </g>
  );
}

function view(mood: AgentMood, seed: number): [string, React.ReactNode] {
  switch (mood) {
    case 'sleeping':
      return [OFF, null];
    case 'idle':
      return ['#16203a', <path key="i" d="M8 10L14 15L8 20M18 21H28" stroke="#7f8bab" strokeWidth={3} fill="none" />];
    case 'happy':
      return ['#14532f', <path key="h" d="M18 19L27 28L43 9" stroke="#8bf5b8" strokeWidth={6} fill="none" />];
    case 'sad':
      return ['#5a1f22', <path key="s" d="M21 9L39 28M39 9L21 28" stroke="#ff8a80" strokeWidth={6} />];
    case 'review':
      return [
        '#3d2d10',
        <g key="r" strokeWidth={4}>
          <path d="M7 9H34M7 16H26" stroke="#ff8a80" />
          <path d="M7 23H40M7 30H31" stroke="#7fe8a9" />
          <path d="M51 7V21M51 27V31" stroke="#ffb640" strokeWidth={6} strokeLinecap="butt" />
        </g>,
      ];
    case 'testing':
      return ['#0f2130', <Lines key="t" rows={[[14, 24], [14, 34], [14, 19], [14, 30]]} mark="#52dc8f" ink="#8fb5a8" />];
    case 'planning':
      return [
        '#1c1b3d',
        <g key="p">
          <path d="M30 11V18M14 25V18H46V25" stroke="#7a72c9" strokeWidth={2} fill="none" />
          <path d="M22 5H38V13H22ZM7 23H21V31H7ZM39 23H53V31H39Z" fill="#9d92ff" />
        </g>,
      ];
    case 'searching':
    case 'investigating':
      return [
        '#101a33',
        <g key="f">
          <g opacity={0.55}>{sourceArt(SH, seed, false)}</g>
          <path className={css.sweep} d={`M0 4H${SW}`} stroke={mood === 'searching' ? '#58b0ff' : '#ffb640'} strokeWidth={5} opacity={0.75} />
        </g>,
      ];
    case 'repairing':
      return ['#101a33', sourceArt(SH, seed, true)];
  }
}
