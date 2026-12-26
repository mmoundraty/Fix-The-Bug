// What the dial is made of.
import { createRng, float, int } from '@/game/rng';
import css from './infinite_loop.module.css';

/** A ring with a straight-sided gap on its right. Drawn 3px small, because its outline is stroked round. */
export function ringPath(inner: number, outer: number, half: number): string {
  const [i, o, h] = [inner + 3, outer - 3, half + 3];
  const [a, b] = [i, o].map((r) => Math.sqrt(r * r - h * h).toFixed(2));
  return `M${b} ${h}A${o} ${o} 0 1 1 ${b} ${-h}L${a} ${-h}A${i} ${i} 0 1 0 ${a} ${h}Z`;
}
export const spoke = (angle: number, from: number, to: number) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return `M${(c * from).toFixed(1)} ${(s * from).toFixed(1)}L${(c * to).toFixed(1)} ${(s * to).toFixed(1)}`;
};
/** Everything solid is the same outline stacked from its shadow up to its lit top edge. */
export const Side = ({ d }: { d: string }) => [11, 8, 6, 4, 2].map((z) => <path key={z} d={d} className={z === 11 ? css.shadow : css.edge} style={{ '--z': `${z}px` } as React.CSSProperties} />);
export const Top = ({ d }: { d: string }) => (
  <>
    <path d={d} className={css.lit} />
    <path d={d} className={css.cap} style={{ '--z': '1.5px' } as React.CSSProperties} />
  </>
);

/** Flecks of bit rot on a ring, in patches near its edges. They burn off when it runs free. */
export function rust(seed: number, inner: number, outer: number): string {
  const rng = createRng(seed);
  return Array.from({ length: 3 }, () => {
    const angle = float(rng, 0.5, Math.PI * 2 - 0.5);
    return Array.from({ length: int(rng, 3, 7) }, () => {
      const [a, r] = [angle + float(rng, -9, 9) / outer, float(rng, inner + 5, outer - 9)];
      const size = int(rng, 3, 5);
      return `M${Math.round(Math.cos(a) * r)} ${Math.round(Math.sin(a) * r)}h${size}v${size}h-${size}z`;
    }).join('');
  }).join('');
}

/** Bolted to one ring, gripping its neighbour: a strap takes it along, a cog turns it back. */
export function Clamp({ from, to, angle, back }: { from: number; to: number; angle: number; back: boolean }) {
  const [a, b] = [Math.min(from, to), Math.max(from, to)];
  const teeth = Array.from({ length: 8 }, (_, k) => <rect key={k} x={8} y={-3} width={6} height={6} rx={1} transform={`rotate(${k * 45})`} />);
  return (
    <g transform={`rotate(${angle})`}>
      {back ? (
        <g transform={`translate(${(a + b) / 2} 0)`}>
          <g className={css.cog}>
            <circle r={10.5} />
            {teeth}
          </g>
          <circle r={3.5} className={css.bolt} />
        </g>
      ) : (
        <>
          <rect x={a - 9} y={-8} width={b - a + 18} height={16} rx={5} />
          <circle cx={from} r={4} className={css.bolt} />
          <path d={`M${to} -4v8`} className={css.claw} />
        </>
      )}
    </g>
  );
}
