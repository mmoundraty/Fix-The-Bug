// Collects what a room is made of: ground, floor, walls, and a depth-sorted list of everything standing in it.
import { Pen, type Light, type Shape, type V2, type V3 } from './kit';
import type { OfficeHotspot } from './scene';

/** Furniture is drawn in its own space, inside [0, w] x [0, d] x [0, h], with its front towards +y. */
export interface Prop {
  size: V3;
  draw: (p: Pen) => void;
  /** Flat things and things on walls cast none. */
  shadow?: boolean;
}

export interface Box {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}
export interface Item {
  box: Box;
  shapes: Shape[];
  spot?: OfficeHotspot;
  /** Agent number `seat` stands here (no `frame`), or has their screen here (with one). */
  seat?: number;
  frame?: string;
}

const EPS = 0.001;
const behind = (a: Box, b: Box) => a.x1 <= b.x0 + EPS || a.y1 <= b.y0 + EPS || a.z1 <= b.z0 + EPS;

/**
 * Painter's order for boxes that do not intersect, seen from (+, +, +). If each of two boxes is behind the other on some
 * axis they cannot overlap on screen, so only one-sided pairs constrain the order.
 */
export function depthSort<T extends { box: Box }>(items: readonly T[]): T[] {
  const far = (b: Box) => b.x0 + b.y0 + b.z0;
  const order = [...items].sort((a, b) => far(a.box) - far(b.box));
  const out: T[] = [];
  const seen = new Set<T>();
  const visit = (item: T) => {
    if (seen.has(item)) return;
    seen.add(item);
    for (const other of order) {
      if (!seen.has(other) && behind(other.box, item.box) && !behind(item.box, other.box)) visit(other);
    }
    out.push(item);
  };
  order.forEach(visit);
  return out;
}

export interface PutOptions {
  z?: number;
  /** Turn the object so its front faces +x instead of +y. */
  flip?: boolean;
  spot?: OfficeHotspot;
}

export class Stage {
  readonly items: Item[] = [];
  /** Outside the building. */
  readonly ground: Pen;
  readonly floor: Pen;
  readonly walls: Pen;
  /** Drawn over everything: things hanging in the air near the camera. */
  readonly air: Pen;
  private shadows: Pen;

  /** The point each label plate is pinned to. */
  readonly pins: Record<OfficeHotspot, V3> = { desk: [0, 0, 0], contracts: [0, 0, 0], shop: [0, 0, 0], team: [0, 0, 0], career: [0, 0, 0] };
  /** Floor size, set by the shell. Shadows stop at its edge. */
  room: [w: number, d: number] = [99, 99];

  constructor(readonly light: Light) {
    this.ground = new Pen(light);
    this.floor = new Pen(light);
    this.walls = new Pen(light);
    this.air = new Pen(light);
    this.shadows = new Pen(light);
  }

  put({ size: [w, d, h], draw, shadow = true }: Prop, x: number, y: number, { z = 0, flip = false, spot }: PutOptions = {}): this {
    const pen = new Pen(this.light);
    pen.at(x, y, z, draw, flip);
    const [dx, dy] = flip ? [d, w] : [w, d];
    this.items.push({ box: { x0: x, y0: y, z0: z, x1: x + dx, y1: y + dy, z1: z + h }, shapes: pen.shapes, spot });
    if (shadow && z === 0) this.cast(x, y, dx, dy, h);
    return this;
  }

  /** The shadow of a box: the light comes from the upper left, so it falls towards +x and a little towards -y. */
  cast(x: number, y: number, w: number, d: number, h: number): this {
    const s = Math.min(h, 1.6) * 0.42;
    const t = s * 0.35;
    const pts: V2[] = [[x, y], [x, y + d], [x + w, y + d], [x + w + s, y + d - t], [x + w + s, y - t], [x + s, y - t]];
    this.shadows.poly(null, pts.map(([a, b]) => [Math.min(a, this.room[0]), Math.max(b, 0), 0]), this.light.shade, { op: this.light.shadow }, false);
    return this;
  }

  /** Marks the face of the last object as the screen of agent number `seat`. Arguments as for Face.frame, in its space. */
  wire(seat: number, x: number, y: number, z: number, flip: boolean, u: number, front: number, v: number, w: number, h: number): this {
    const item = this.items[this.items.length - 1]!;
    item.seat = seat;
    new Pen(this.light).at(x, y, z, (p) => (item.frame = p.on('y', 0, front, 0).frame(u, v, w, h)), flip);
    return this;
  }

  /** Reserves the place where agent number `seat` stands. */
  stand(seat: number, x: number, y: number, z = 0): this {
    this.items.push({ box: { x0: x - 0.22, y0: y - 0.22, z0: z, x1: x + 0.22, y1: y + 0.22, z1: z + 1.2 }, shapes: [], seat });
    this.shadows.on('z', x + 0.05, y - 0.02, z).disc(0, 0, 0.3, this.light.shade, { op: this.light.shadow });
    return this;
  }

  get shadowShapes(): Shape[] {
    return this.shadows.shapes;
  }
}
