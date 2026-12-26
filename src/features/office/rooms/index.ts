import { bedroom } from './bedroom';
import { datacenter } from './datacenter';
import { facility } from './facility';
import { headquarters } from './headquarters';
import { home } from './home';
import type { RoomPlan } from './plan';
import { startup } from './startup';
import { studio } from './studio';

/** Same order as OFFICE_TIERS. */
export const ROOMS: readonly RoomPlan[] = [bedroom, home, studio, startup, headquarters, facility, datacenter];
