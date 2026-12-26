import { tracePixels } from '@/components/icons';
import type { Joint, Package } from '@/game/puzzles/dependency';
import { PAINTS, paintVars } from './broken_function-shapes';
import css from './dependency.module.css';

/** Each connector sticks out 13px from an edge at x = 0. Shape and colour always go together. */
const CONNECTORS: Record<Joint, { d: string; paint: (typeof PAINTS)[number] }> = {
  round: { d: 'M-3-10.5H2A10.5 10.5 0 0 1 2 10.5H-3z', paint: PAINTS[0]! },
  square: { d: 'M-3-10H12V10H-3z', paint: PAINTS[1]! },
  point: { d: 'M-3-13H-1L13 0L-1 13H-3z', paint: PAINTS[2]! },
  twin: { d: 'M-3-13H12V-4.5H-3zM-3 4.5H12V13H-3z', paint: PAINTS[3]! },
  step: { d: 'M-3-13H12V0H4V13H-3z', paint: PAINTS[4]! },
  dovetail: { d: 'M-3-5H0L12-13V13L0 5H-3z', paint: PAINTS[5]! },
  crown: { d: 'M-3-13H12L4 0L12 13H-3z', paint: PAINTS[6]! },
};
export const jointColors = (joint: Joint) => [CONNECTORS[joint].paint.body, CONNECTORS[joint].paint.light, '#fff'];

const Shape = ({ joint, color, y = 0 }: { joint: Joint; color: string; y?: number }) => (
  <path d={CONNECTORS[joint].d} fill={color} stroke={color} strokeWidth="2.4" strokeLinejoin="round" transform={`translate(0 ${y})`} />
);
/** The painted end of a package with a slot cut into it. `joined` closes the seam with whatever is next to it. */
export const Slot = ({ joint, joined }: { joint: Joint; joined?: boolean }) => (
  <i className={css.slot} data-joined={joined || undefined} style={paintVars(CONNECTORS[joint].paint)}>
    <svg viewBox="0 -24 20 48" aria-hidden>
      <Shape joint={joint} color="var(--dark)" />
      <g transform="translate(-1.4 1.8) scale(1 0.94)">
        <Shape joint={joint} color="var(--pit)" />
      </g>
    </svg>
  </i>
);
/** The other end, with a tab sticking out. */
export const Tab = ({ joint, joined }: { joint: Joint; joined?: boolean }) => (
  <i className={css.tab} data-joined={joined || undefined} style={paintVars(CONNECTORS[joint].paint)}>
    <svg viewBox="-1 -24 21 48" aria-hidden>
      <Shape joint={joint} color="var(--dark)" y={4.5} />
      <Shape joint={joint} color="var(--light)" y={-1.5} />
      <Shape joint={joint} color="var(--body)" />
    </svg>
  </i>
);
/** What every package looks like, bolted down or loose. */
export const Contents = ({ pack: { name, takes, gives }, left, right }: { pack: Package; left: boolean; right: boolean }) => {
  const at = name.lastIndexOf('-') + 1;
  return (
    <>
      <Slot joint={takes} joined={left} />
      <b className={css.name}>{name.slice(0, at)}<br />{name.slice(at)}</b>
      <Tab joint={gives} joined={right} />
    </>
  );
};

const FACES = {
  off: tracePixels(['#.#...#.#', '.#.....#.', '#.#...#.#', '.........', '..#####..', '.#.....#.'], '#'),
  on: tracePixels(['.#.....#.', '.#.....#.', '.........', '#.......#', '.#.....#.', '..#####..'], '#'),
};
export const Face = ({ on }: { on: boolean }) => (
  <svg className={css.face} viewBox="0 0 9 6" shapeRendering="crispEdges" aria-hidden>
    <path d={FACES[on ? 'on' : 'off']} fill="currentColor" />
  </svg>
);

/** What is left where a package used to be. */
const CRUMBS = ['..............#.....', '..#.....o....###..o.', '.###o..###..####.###'];
const [ink, tone] = [tracePixels(CRUMBS, '#'), tracePixels(CRUMBS, 'o')];
export const Crumbs = () => (
  <svg className={css.crumbs} viewBox="0 0 20 3" shapeRendering="crispEdges" aria-hidden>
    <path d={ink} />
    <path d={tone} />
  </svg>
);
