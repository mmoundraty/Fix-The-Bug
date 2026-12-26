import type { CosmeticKey } from '@/game/config/office';
import type { Light } from '../kit';
import type { Stage } from '../stage';
import type { Gear } from '../station';

export interface RoomContext {
  s: Stage;
  eq: Gear;
  has: (decor: CosmeticKey) => boolean;
  /** Agents on the team, for deciding which seats are taken. */
  agents: number;
}
type View = readonly [x: number, y: number, w: number, h: number];
export interface RoomPlan {
  light: Light;
  /** Colour of the thin outline around every object. */
  line: string;
  /** What the camera shows, and the part of it a tall phone screen moves in on. */
  view: View;
  phone: View;
  /** Size of an agent, relative to its 72-unit artwork. */
  agent: number;
  /** Draws the room and sets `s.pins` (the desk pins itself). */
  build: (c: RoomContext) => void;
}
