// Bought machinery. Each function takes the owned tier and returns what stands on the floor for it, or null for tier 0
// items that live on the desk or do not exist yet.
import { slab } from './furniture';
import { mix, type Pen } from './kit';
import type { Prop } from './stage';
import css from './office.module.css';

const LED = [css.ledA!, css.ledB!, css.ledC!];

export interface RackLook {
  body: string;
  bay: string;
  unit: string;
  led: string;
  led2: string;
  /** A light bar down one side of the front. */
  bar?: string;
}
/** Looks by `server` tier. Tiers 0 and 1 are not racks yet. */
export const RACKS: Record<number, RackLook> = {
  2: { body: '#a59b85', bay: '#4a4540', unit: '#8f8672', led: '#ffb640', led2: '#52dc8f' },
  3: { body: '#3a4568', bay: '#141a2e', unit: '#28314f', led: '#58b0ff', led2: '#52dc8f' },
  4: { body: '#46557c', bay: '#10182c', unit: '#24304f', led: '#66dcd4', led2: '#58b0ff', bar: '#66dcd4' },
  5: { body: '#2b2f52', bay: '#12142b', unit: '#262a4d', led: '#9d92ff', led2: '#f0a8c8', bar: '#9d92ff' },
  6: { body: '#cdd6ea', bay: '#1a2440', unit: '#33426a', led: '#66dcd4', led2: '#ffffff', bar: '#58b0ff' },
  7: { body: '#e3b85c', bay: '#2a2036', unit: '#4a3a52', led: '#ffd35e', led2: '#ffffff', bar: '#fff1c4' },
};

/**
 * A bank of `n` cabinets side by side from x on, fronts on +y. Drawn layer by layer, not cabinet by cabinet, so every
 * colour ends up as a single path: a row of thirteen costs as many nodes as one.
 */
export function racks(p: Pen, x: number, n: number, pitch: number, d: number, h: number, k: RackLook, seed: number, gap = 0.125) {
  if (n < 1) return;
  p.box(x, 0, 0, n * pitch - 0.02, d, h, k.body);
  const f = p.on('y', x, d, 0);
  const rows = Math.floor((h - 0.2) / gap);
  const w = pitch - 0.02;
  const units = (draw: (u: number, v: number, n: number) => void) => {
    for (let c = 0; c < n; c++) {
      for (let r = 0; r < rows; r++) {
        // The odd unit is missing in the second-hand rack.
        if (k === RACKS[2] && (r * 5 + seed) % 7 === 3) continue;
        draw(c * pitch, 0.1 + r * gap, c * 2 + r + seed);
      }
    }
  };
  for (let c = 1; c < n; c++) f.rect(c * pitch - 0.02, 0, 0.02, h, k.bay);
  for (let c = 0; c < n; c++) f.rect(c * pitch + 0.05, 0.07, w - 0.1, h - 0.14, k.bay);
  units((u, v) => f.rect(u + 0.08, v, w - 0.16, gap - 0.03, k.unit));
  LED.forEach((cls, phase) => {
    units((u, v, i) => i % 3 === phase && f.rect(u + 0.11, v + 0.03, 0.035, 0.035, k.led, { raw: true, cls }));
    units((u, v, i) => i % 3 === phase && (i * 3) % 4 === 2 && f.rect(u + 0.17, v + 0.03, 0.035, 0.035, k.led2, { raw: true, cls }));
  });
  units((u, v, i) => (i * 3) % 4 === 3 && f.rect(u + 0.17, v + 0.03, 0.035, 0.035, k.led2, { raw: true }));
  if (k.bar) for (let c = 0; c < n; c++) f.rect(c * pitch + w - 0.125, 0.1, 0.03, h - 0.2, k.bar, { raw: true });
}

/** The compute corner. `room` is how many racks fit side by side. */
export function compute(tier: number, room: number): Prop {
  if (tier === 0) {
    // A router on a milk crate. The cloud does the rest, eventually.
    return {
      size: [0.5, 0.42, 0.75],
      draw(p) {
        p.box(0.02, 0.02, 0, 0.46, 0.38, 0.34, '#8a5a4a');
        p.on('y', 0.02, 0.4, 0).rect(0.05, 0.1, 0.16, 0.06, '#4a3038').rect(0.26, 0.1, 0.16, 0.06, '#4a3038').rect(0.05, 0.22, 0.16, 0.06, '#4a3038').rect(0.26, 0.22, 0.16, 0.06, '#4a3038');
        for (const x of [0.12, 0.38]) p.poly(null, [[x, 0.12, 0.4], [x + (x - 0.25) * 0.3, 0.1, 0.72]], '#aab4cf', { w: 1.3 });
        slab(p, 0.07, 0.08, 0.34, 0.36, 0.24, 0.07, '#d9dfee');
        p.on('y', 0.07, 0.32, 0.34).rect(0.05, 0.025, 0.03, 0.025, '#52dc8f', { raw: true, cls: css.ledA }).rect(0.11, 0.025, 0.03, 0.025, '#52dc8f', { raw: true, cls: css.ledC }).rect(0.17, 0.025, 0.03, 0.025, '#ffb640', { raw: true });
      },
    };
  }
  if (tier === 1) {
    return {
      size: [0.46, 0.5, 0.66],
      draw(p) {
        slab(p, 0, 0, 0.03, 0.46, 0.5, 0.62, '#4a5678');
        const f = p.on('y', 0, 0.5, 0.03).rect(0.05, 0.08, 0.36, 0.46, '#161c31');
        for (let i = 0; i < 4; i++) f.rect(0.07, 0.1 + i * 0.11, 0.32, 0.085, '#2d3857').rect(0.33, 0.13 + i * 0.11, 0.03, 0.03, '#52dc8f', { raw: true, cls: LED[i % 3] });
      },
    };
  }
  const look = RACKS[tier]!;
  const n = Math.min(room, [0, 0, 1, 1, 2, 3, 4, 5][tier]!);
  const h = tier === 2 ? 1.35 : 2.05;
  const top = tier >= 6 ? 0.42 : tier >= 4 ? 0.16 : 0;
  return {
    size: [n * 0.64, 0.76, h + top],
    draw(p) {
      racks(p, 0, n, 0.64, 0.76, h, look, tier);
      if (tier === 2) p.on('y', 0, 0.76, 0).line([[0.4, 1.02], [0.5, 0.7], [0.36, 0.5], [0.46, 0.25]], '#c65a3c', 1.1);
      if (tier >= 4) {
        // Cable tray, then cooling pipes once things get serious.
        p.box(0.04, 0.24, h, n * 0.64 - 0.1, 0.28, 0.07, '#5a6483').on('z', 0.04, 0.24, h + 0.07).rect(0.03, 0.06, n * 0.64 - 0.16, 0.05, '#ffb640').rect(0.03, 0.15, n * 0.64 - 0.16, 0.05, '#58b0ff');
      }
      if (tier === 6) for (let i = 0; i < n; i++) p.cyl(i * 0.64 + 0.31, 0.38, h + 0.07, 0.07, 0.22, '#66dcd4');
      if (tier === 7) dish(p, n * 0.32, 0.38, h + 0.05);
    },
  };
}

/** Uplink dish for the orbital cluster. */
function dish(p: Pen, x: number, y: number, z: number) {
  p.box(x - 0.05, y - 0.05, z, 0.1, 0.1, 0.12, '#5a6483');
  p.sprite(x, y, z + 0.1, 'M-13 -7C-13 1 2 6 9 1C4 -1 -6 -8 -9 -14C-12 -13 -13 -10 -13 -7Z', '#d9dfee');
  p.sprite(x, y, z + 0.1, 'M9 1C4 -1 -6 -8 -9 -14C-5 -15 0 -13 4 -9C8 -5 10 -1 9 1Z', '#aab4cf');
  p.sprite(x, y, z + 0.1, 'M0 -6L7 -13', '#e8ebf5', { w: 1 }).sprite(x, y, z + 0.1, 'M6 -14L8.4 -14L8.4 -11.6L6 -11.6Z', '#ff6358', { cls: css.ledB });
}

const fan = (f: ReturnType<Pen['on']>, u: number, v: number, r: number, rim: string) => {
  f.disc(u, v, r, rim).disc(u, v, r * 0.8, '#141a2e').disc(u, v, r * 0.26, rim);
  for (const [a, b] of [[0.7, 0.2], [-0.2, 0.7], [-0.7, -0.2], [0.2, -0.7]] as const) f.line([[u + a * r * 0.35, v + b * r * 0.35], [u + a * r, v + b * r]], '#3a4568', 1);
};

export function gpuRig(tier: number): Prop | null {
  if (tier === 0) return null;
  if (tier <= 2) {
    // Cards on an open bench.
    return {
      size: [0.62, 0.4, 0.4 + tier * 0.24],
      draw(p) {
        for (const x of [0, 0.57]) p.box(x, 0, 0, 0.05, 0.05, 0.3 + tier * 0.24, '#5a6483');
        p.box(0, 0, 0.1, 0.62, 0.4, 0.04, '#5a6483');
        for (let i = 0; i < tier; i++) {
          const z = 0.16 + i * 0.26;
          slab(p, 0.03, 0.08, z, 0.56, 0.2, 0.2, '#2a3250');
          const f = p.on('y', 0.03, 0.28, z);
          fan(f, 0.14, 0.1, 0.085, '#8f9abb');
          fan(f, 0.36, 0.1, 0.085, '#8f9abb');
          f.rect(0.49, 0.03, 0.04, 0.14, '#52dc8f', { raw: true });
        }
        for (const x of [0, 0.57]) p.box(x, 0.35, 0, 0.05, 0.05, 0.3 + tier * 0.24, '#5a6483');
      },
    };
  }
  if (tier <= 4) {
    const n = tier === 3 ? 2 : 4;
    return {
      size: [0.5, 0.55, 0.14 + n * 0.36],
      draw(p) {
        slab(p, 0, 0, 0.04, 0.5, 0.55, 0.08 + n * 0.36, tier === 3 ? '#3a4568' : '#2b2f52');
        const f = p.on('y', 0, 0.55, 0.04);
        for (let i = 0; i < n; i++) fan(f, 0.22, 0.22 + i * 0.36, 0.155, tier === 3 ? '#ffb640' : '#9d92ff');
        f.rect(0.43, 0.06, 0.03, n * 0.36 - 0.04, tier === 3 ? '#ffb640' : '#9d92ff', { raw: true });
      },
    };
  }
  if (tier === 5) {
    return {
      size: [1, 0.45, 1.75],
      draw(p) {
        for (const x of [0, 0.95]) p.box(x, 0, 0, 0.05, 0.05, 1.75, '#5a6483');
        for (let r = 0; r < 4; r++) {
          const z = 0.1 + r * 0.42;
          p.box(0, 0, z, 1, 0.45, 0.03, '#5a6483');
          for (let c = 0; c < 4; c++) {
            p.box(0.07 + c * 0.225, 0.08, z + 0.03, 0.18, 0.28, 0.24, '#2b2f52');
            const f = p.on('y', 0.07 + c * 0.225, 0.36, z + 0.03);
            f.disc(0.09, 0.14, 0.065, '#6b62b8').disc(0.09, 0.14, 0.03, '#141a2e').rect(0.03, 0.02, 0.12, 0.025, '#9d92ff', { raw: true, cls: LED[(r + c * 2) % 3] });
          }
        }
        for (const x of [0, 0.95]) p.box(x, 0.4, 0, 0.05, 0.05, 1.75, '#5a6483');
      },
    };
  }
  // Custom silicon: one wafer, exhibited like a jewel.
  return {
    size: [0.74, 0.74, 1.75],
    draw(p) {
      slab(p, 0, 0, 0, 0.74, 0.74, 0.62, '#e4e8f4');
      p.on('y', 0, 0.74, 0).rect(0.12, 0.2, 0.5, 0.06, '#ffd35e', { raw: true }).rect(0.12, 0.34, 0.3, 0.04, '#aab4cf');
      p.box(0.3, 0.32, 0.62, 0.14, 0.1, 0.16, '#8f9abb');
      const f = p.on('y', 0.02, 0.37, 0.7);
      f.disc(0.35, 0.44, 0.33, '#b8862f').disc(0.35, 0.45, 0.31, '#ffd35e', { raw: true });
      for (let i = -2; i <= 2; i++) {
        const r = Math.sqrt(0.31 ** 2 - (i * 0.105) ** 2) - 0.02;
        f.line([[0.35 + i * 0.105, 0.45 - r], [0.35 + i * 0.105, 0.45 + r]], '#a8702a', 0.8).line([[0.35 - r, 0.45 + i * 0.105], [0.35 + r, 0.45 + i * 0.105]], '#a8702a', 0.8);
      }
      f.rect(0.4, 0.5, 0.09, 0.09, '#fff6d8', { raw: true, cls: css.ledB });
      glassCase(p, 0.03, 0.03, 0.62, 0.68, 0.68, 1.1);
    },
  };
}

/** Clear box: two faint panes, a lid, and bright edges. */
export function glassCase(p: Pen, x: number, y: number, z: number, w: number, d: number, h: number, tint = '#cfe6ff') {
  const [X, Y, Z] = [x + w, y + d, z + h];
  p.poly(null, [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], tint, { op: 0.1 }, false);
  p.poly(null, [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], tint, { op: 0.16 }, false);
  p.poly(null, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], tint, { op: 0.24 }, false);
  p.on('y', x, Y, z).path(`M${w * 0.12} ${h * 0.55}L${w * 0.45} ${h * 0.95}L${w * 0.58} ${h * 0.95}L${w * 0.12} ${h * 0.4}Z`, '#ffffff', { raw: true, op: 0.16 });
  const edge = mix(tint, '#ffffff', 0.4);
  p.poly(null, [[x, Y, z], [x, Y, Z], [X, Y, Z], [X, Y, z]], edge, { w: 0.7, op: 0.75 }, false);
  p.poly(null, [[X, Y, Z], [X, y, Z], [X, y, z]], edge, { w: 0.7, op: 0.75 }, false);
  p.poly(null, [[x, Y, Z], [x, y, Z], [X, y, Z]], edge, { w: 0.7, op: 0.5 }, false);
}

export function tower(tier: number): Prop | null {
  if (tier === 0) return null;
  if (tier === 1) {
    return {
      size: [0.24, 0.5, 0.52],
      draw(p) {
        slab(p, 0, 0, 0.02, 0.24, 0.5, 0.5, '#d6cbb0');
        p.on('y', 0, 0.5, 0.02).rect(0.03, 0.38, 0.18, 0.06, '#a99f88').rect(0.03, 0.3, 0.18, 0.04, '#6a6455').rect(0.04, 0.08, 0.03, 0.03, '#52dc8f', { raw: true, cls: css.ledB }).rect(0.1, 0.08, 0.1, 0.02, '#a99f88');
        p.on('x', 0.24, 0, 0.02).rect(0.08, 0.1, 0.3, 0.02, '#a99f88').rect(0.08, 0.15, 0.3, 0.02, '#a99f88').rect(0.08, 0.2, 0.3, 0.02, '#a99f88');
      },
    };
  }
  if (tier <= 3) {
    const wet = tier === 3;
    return {
      size: [0.28, 0.56, wet ? 0.74 : 0.62],
      draw(p) {
        const h = wet ? 0.7 : 0.58;
        slab(p, 0, 0, 0.03, 0.28, 0.56, h, wet ? '#39415f' : '#2f3856');
        p.on('y', 0, 0.56, 0.03).rect(0.03, 0.04, 0.22, h - 0.08, '#1a2036').rect(0.2, 0.06, 0.025, h - 0.12, wet ? '#66dcd4' : '#58b0ff', { raw: true });
        const f = p.on('x', 0.28, 0, 0.03).rect(0.05, 0.06, 0.46, h - 0.12, '#101628');
        if (wet) {
          f.line([[0.12, 0.12], [0.12, 0.5], [0.34, 0.5], [0.34, 0.34]], '#66dcd4', 2, { raw: true }).line([[0.2, 0.12], [0.2, 0.4], [0.27, 0.4], [0.27, 0.16], [0.44, 0.16], [0.44, 0.5]], '#ff9ecb', 2, { raw: true });
          f.disc(0.34, 0.3, 0.06, '#d9dfee', { raw: true });
        } else {
          f.disc(0.3, 0.3, 0.12, '#3a4568').disc(0.3, 0.3, 0.05, '#101628').rect(0.08, 0.12, 0.3, 0.05, '#58b0ff', { raw: true });
        }
      },
    };
  }
  if (tier === 4) {
    return {
      size: [0.62, 0.62, 1.25],
      draw(p) {
        slab(p, 0, 0, 0, 0.62, 0.62, 1.22, '#4c4390');
        const f = p.on('y', 0, 0.62, 0);
        f.rect(0.06, 0.08, 0.5, 0.42, '#231f4a').rect(0.06, 0.56, 0.5, 0.58, '#151231');
        for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if ((r * 5 + c * 3) % 7 < 5) f.rect(0.1 + c * 0.072, 0.62 + r * 0.08, 0.045, 0.045, (r + c) % 3 ? '#9d92ff' : '#ffd35e', { raw: true, cls: LED[(r * 2 + c) % 3] });
        for (let i = 0; i < 4; i++) f.rect(0.1, 0.14 + i * 0.09, 0.42, 0.03, '#4c4390');
        p.on('x', 0.62, 0, 0).rect(0.08, 0.1, 0.46, 1, '#3b3376').line([[0.16, 0.2], [0.46, 0.2]], '#231f4a', 1).line([[0.16, 0.32], [0.46, 0.32]], '#231f4a', 1).line([[0.16, 0.44], [0.46, 0.44]], '#231f4a', 1);
      },
    };
  }
  // Quantum bench: the gold chandelier under its gantry.
  return {
    size: [0.95, 0.8, 1.95],
    draw(p) {
      slab(p, 0, 0, 0, 0.95, 0.8, 0.1, '#d9dfee');
      for (const x of [0.02, 0.86]) p.box(x, 0.36, 0.1, 0.07, 0.07, 1.75, '#aab4cf');
      const discs = [[1.6, 0.3], [1.34, 0.26], [1.08, 0.22], [0.84, 0.18], [0.62, 0.13]] as const;
      for (let i = discs.length - 1; i >= 0; i--) {
        const [z, r] = discs[i]!;
        const next = discs[i - 1];
        p.cyl(0.475, 0.4, z, r, 0.045, '#ffd35e', { top: '#ffe9a8' });
        if (next) for (const a of [-0.7, 0, 0.7]) p.poly(null, [[0.475 + a * r * 0.8, 0.4 - a * r * 0.8, z + 0.045], [0.475 + a * next[1] * 0.7, 0.4 - a * next[1] * 0.7, next[0]]], a ? '#d99a3c' : '#fff1c4', { w: 1.1 });
      }
      p.cyl(0.475, 0.4, 0.34, 0.06, 0.24, '#ffd35e');
      slab(p, 0, 0.3, 1.8, 0.95, 0.2, 0.12, '#d9dfee');
      p.on('y', 0, 0.5, 1.8).rect(0.1, 0.04, 0.1, 0.04, '#66dcd4', { raw: true, cls: css.ledB });
    },
  };
}

export function coffee(tier: number): Prop | null {
  if (tier === 0) return null;
  if (tier === 1) {
    return {
      size: [0.56, 0.46, 1.15],
      draw(p) {
        for (const [x, y] of [[0.03, 0.03], [0.48, 0.03], [0.03, 0.38], [0.48, 0.38]] as const) p.box(x, y, 0, 0.05, 0.05, 0.68, '#7a5148');
        slab(p, 0, 0, 0.68, 0.56, 0.46, 0.05, '#a9764f');
        // Kettle and dripper.
        p.cyl(0.16, 0.16, 0.73, 0.085, 0.14, '#4f7f8f', { r2: 0.06 });
        p.sprite(0.16, 0.16, 0.8, 'M-3 0C-7 -1 -6 -6 -8 -7M2 -3C7 -9 8 -1 4 1', '#4f7f8f', { w: 1.3 });
        p.cyl(0.38, 0.28, 0.73, 0.08, 0.12, '#6b3f2a', { r2: 0.045 });
        p.cyl(0.38, 0.28, 0.86, 0.035, 0.09, '#e8ebf5', { r2: 0.095, top: '#7a4a2e' });
      },
    };
  }
  if (tier === 2) {
    return {
      size: [0.92, 0.5, 1.45],
      draw(p) {
        slab(p, 0, 0, 0, 0.92, 0.5, 0.86, '#6d4a44');
        p.on('y', 0, 0.5, 0).rect(0.05, 0.08, 0.39, 0.68, '#5a3b3a').rect(0.48, 0.08, 0.39, 0.68, '#5a3b3a').rect(0.4, 0.4, 0.025, 0.14, '#ffd98a').rect(0.495, 0.4, 0.025, 0.14, '#ffd98a');
        espresso(p, 0.12, 0.06, 0.86, '#c84a3a');
        p.cyl(0.76, 0.18, 0.86, 0.045, 0.08, '#f2ead6').cyl(0.76, 0.18, 0.94, 0.045, 0.08, '#f2ead6').cyl(0.78, 0.36, 0.86, 0.045, 0.08, '#8fc1c4');
      },
    };
  }
  // The barista: a bar with an awning and a very steady arm.
  return {
    size: [1.35, 0.72, 2],
    draw(p) {
      for (const x of [0.02, 1.27]) p.box(x, 0.04, 1, 0.06, 0.06, 0.8, '#5a6483');
      p.box(0.02, 0.04, 0.98, 1.31, 0.05, 0.82, '#3a2c3c');
      p.on('y', 0.02, 0.09, 0.98).rect(0.12, 0.42, 1.07, 0.04, '#a9764f');
      for (let i = 0; i < 5; i++) p.cyl(0.26 + i * 0.13, 0.14, 1.44, 0.04, 0.09, ['#f2ead6', '#8fc1c4', '#c84a3a'][i % 3]!);
      slab(p, 0, 0, 0, 1.35, 0.66, 0.98, '#8a5a44');
      const f = p.on('y', 0, 0.66, 0).rect(0.05, 0.1, 1.25, 0.76, '#6d4438');
      f.disc(0.67, 0.5, 0.2, '#f2ead6').path('M.56 .42L.78 .42L.75 .58L.59 .58Z', '#6d4438').line([[0.78, 0.55], [0.83, 0.53], [0.77, 0.46]], '#6d4438', 1.2);
      espresso(p, 0.1, 0.1, 0.98, '#e8ebf5');
      // Arm: base, two segments, gripper with a cup.
      p.cyl(0.98, 0.3, 0.98, 0.1, 0.08, '#9d92ff');
      const arm: [number, number, number][] = [[0.98, 0.3, 1.06], [1.12, 0.26, 1.3], [0.88, 0.46, 1.5], [0.84, 0.5, 1.27]];
      p.poly(null, arm, '#5a4fbd', { w: 5 }).poly(null, arm, '#c9c3ff', { w: 3 });
      p.cyl(1.12, 0.26, 1.27, 0.055, 0.07, '#2b3558').cyl(0.88, 0.46, 1.47, 0.055, 0.07, '#2b3558');
      p.cyl(0.84, 0.5, 1.17, 0.045, 0.09, '#f2ead6', { top: '#3b2420' });
      for (let i = 0; i < 6; i++) p.poly('y', [[i * 0.225, 0.08, 1.98], [(i + 1) * 0.225, 0.08, 1.98], [(i + 1) * 0.225, 0.72, 1.7], [i * 0.225, 0.72, 1.7]], i % 2 ? '#f2ead6' : '#c84a3a', { raw: true });
      for (let i = 0; i < 6; i++) p.poly('y', [[i * 0.225, 0.72, 1.7], [(i + 1) * 0.225, 0.72, 1.7], [(i + 0.5) * 0.225, 0.72, 1.6]], i % 2 ? '#d6cbb0' : '#a3372c', { raw: true });
    },
  };
}

function espresso(p: Pen, x: number, y: number, z: number, color: string) {
  p.box(x, y, z, 0.5, 0.34, 0.05, '#39415f');
  p.box(x, y, z + 0.05, 0.5, 0.18, 0.2, mix(color, '#1a2036', 0.25));
  slab(p, x, y, z + 0.25, 0.5, 0.34, 0.15, color, 0.4);
  const f = p.on('y', x, y + 0.34, z + 0.25);
  f.disc(0.12, 0.08, 0.045, '#f2ead6').disc(0.25, 0.08, 0.02, '#39415f').disc(0.33, 0.08, 0.02, '#39415f').rect(0.41, 0.06, 0.03, 0.03, '#52dc8f', { raw: true });
  p.box(x + 0.2, y + 0.2, z + 0.19, 0.1, 0.08, 0.06, '#aab4cf');
  p.cyl(x + 0.25, y + 0.25, z + 0.05, 0.04, 0.07, '#f2ead6', { top: '#3b2420' });
  p.group(css.steam!, (q) => q.sprite(x + 0.25, y + 0.25, z + 0.44, 'M-3 0C-5 -3 -1 -5 -3 -9M3 -1C1 -4 5 -6 3 -10', '#e8ebf5', { w: 0.9, op: 0.45 }));
}

export function scanner(tier: number): Prop | null {
  if (tier < 2) return null;
  if (tier === 2) {
    return {
      size: [0.6, 0.6, 1.4],
      draw(p) {
        for (const [x, y] of [[0.06, 0.3], [0.42, 0.06], [0.44, 0.52]] as const) p.poly(null, [[0.3, 0.3, 0.92], [x, y, 0]], '#5a6483', { w: 1.8 });
        p.box(0.2, 0.16, 0.92, 0.2, 0.34, 0.24, '#d9dfee');
        p.on('x', 0.4, 0.16, 0.92).rect(0.04, 0.05, 0.2, 0.13, '#101628').line([[0.06, 0.09], [0.12, 0.14], [0.17, 0.08], [0.22, 0.13]], '#66dcd4', 0.9, { raw: true });
        const f = p.on('y', 0.2, 0.5, 0.92);
        f.disc(0.1, 0.12, 0.085, '#39415f').disc(0.1, 0.12, 0.06, '#66dcd4', { raw: true }).disc(0.08, 0.14, 0.02, '#ffffff', { raw: true });
        p.box(0.27, 0.28, 1.16, 0.06, 0.06, 0.1, '#5a6483').box(0.24, 0.25, 1.26, 0.12, 0.12, 0.05, '#ffb640', { raw: true });
      },
    };
  }
  return {
    size: [1.1, 0.6, 1.8],
    draw(p) {
      slab(p, 0, 0, 0, 1.1, 0.6, 0.12, '#aab4cf');
      p.box(0.02, 0.12, 0.12, 0.17, 0.36, 1.4, '#e4e8f4');
      p.box(0.24, 0.16, 0.12, 0.6, 0.28, 0.5, '#39415f');
      // What the beam sees: a parcel with something many-legged inside.
      const f = p.on('y', 0.2, 0.3, 0.7);
      f.rect(0, 0, 0.7, 0.72, '#0f2a38', { raw: true }).round(0.12, 0.1, 0.46, 0.46, 0.04, '#1f5a68', { raw: true });
      f.pixels(0.21, 0.2, 0.04, ['#.....#', '.#...#.', '.#####.', '##.#.##', '#######', '.#####.', '#.#.#.#'], '#a8fff4', { raw: true });
      p.box(0.91, 0.12, 0.12, 0.17, 0.36, 1.4, '#e4e8f4');
      slab(p, 0, 0.1, 1.52, 1.1, 0.4, 0.2, '#e4e8f4');
      p.on('y', 0, 0.5, 1.52).rect(0.1, 0.07, 0.5, 0.06, '#66dcd4', { raw: true }).rect(0.9, 0.06, 0.08, 0.08, '#ff6358', { raw: true, cls: css.ledB });
      p.on('y', 0.91, 0.48, 0.12).rect(0.05, 0.6, 0.07, 0.3, '#66dcd4', { raw: true });
      p.on('y', 0.02, 0.48, 0.12).rect(0.05, 0.6, 0.07, 0.3, '#66dcd4', { raw: true });
    },
  };
}
