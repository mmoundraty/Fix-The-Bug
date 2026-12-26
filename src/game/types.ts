import type { AgentStat, AgentType, Quirk } from './config/agents';
import type { BugType } from './config/bugs';
import type { ContractKey } from './config/contracts';
import type { Modifier } from './config/economy';
import type { EquipmentKey } from './config/equipment';
import type { CosmeticKey } from './config/office';

/** Time and ids come from outside so the engine stays deterministic. */
export interface Ctx {
  now: number;
  uuid: () => string;
}

export type BugStatus = 'hidden' | 'open' | 'fixed';
export interface Bug {
  id: string;
  /** Position in the project; stable, also orders bugs inside a file. */
  index: number;
  fileIndex: number;
  type: BugType;
  difficulty: number;
  seed: number;
  status: BugStatus;
  /** When the player opened it. Agents keep their hands off for a while. */
  claimedAt: number | null;
  /** Failed agent attempts so far. */
  attempts: number;
  /** Introduced by an agent's mistake rather than shipped with the project. */
  regression: boolean;
  /** 'player' or an agent id. */
  fixedBy: string | null;
  fixedAt: number | null;
}

export interface ProjectFile {
  index: number;
  path: string;
  seed: number;
}

export type ContractKind = 'tutorial' | 'standard' | 'daily';
export type ContractStatus = 'offered' | 'active' | 'completed' | 'abandoned';
export interface Contract {
  id: string;
  key: ContractKey;
  kind: ContractKind;
  status: ContractStatus;
  /** Board position while offered. */
  slot: number;
  seed: number;
  tier: number;
  /** Player level when the offer was written; the project is generated from it. */
  level: number;
  client: number;
  modifier: Modifier | null;
  fileCount: number;
  bugCount: number;
  hiddenCount: number;
  /** Total effort units of the bugs it shipped with. */
  effort: number;
  /** Money and XP per effort unit, fixed when the offer is written. */
  payRate: number;
  xpRate: number;
  rep: number;
  /** Expected hands-on seconds; beating it earns a bonus, missing it costs nothing. */
  parSeconds: number;
  /** Day key for daily contracts. */
  periodKey: string | null;
  offeredAt: number;
  acceptedAt: number | null;
  completedAt: number | null;
  /** Every test passed and nothing changed since. */
  green: boolean;
  handFixes: number;
  agentFixes: number;
  critters: number;
  critterAt: number | null;
  /** Money paid out so far. */
  paid: number;
  files: ProjectFile[];
  bugs: Bug[];
}

export interface Agent {
  id: string;
  type: AgentType;
  name: string;
  seed: number;
  quirk: Quirk;
  level: number;
  xp: number;
  tiers: Record<AgentStat, number>;
  /** Only work on this contract; null means wherever help is needed. */
  contractId: string | null;
  paused: boolean;
  fixed: number;
  failed: number;
  hiredAt: number;
}

export type JobKind = 'repair' | 'search' | 'test';
export type JobStatus = 'active' | 'review' | 'done' | 'failed' | 'cancelled';
export interface Job {
  id: string;
  agentId: string;
  contractId: string;
  bugId: string | null;
  kind: JobKind;
  status: JobStatus;
  startedAt: number;
  endsAt: number;
  tokens: number;
  seed: number;
  /** Server only. A flawed patch causes a regression if approved. */
  flawed: boolean;
  resolvedAt: number | null;
}

export interface Stats {
  handFixes: number;
  agentFixes: number;
  contracts: number;
  critters: number;
  moneyEarned: number;
  bestCombo: number;
  reviews: number;
  hotfixes: number;
  dailies: number;
  regressions: number;
  awayFixes: number;
  tokensSpent: number;
  parBeaten: number;
}

export interface Player {
  id: string;
  company: string;
  /** Drives every random roll for this player, together with `rolls`. */
  seed: number;
  rolls: number;
  level: number;
  xp: number;
  reputation: number;
  money: number;
  tokens: number;
  officeTier: number;
  combo: number;
  lastFixAt: number | null;
  /** Hand repairs since the multi-file tool last fired. */
  multiFixCharge: number;
  rerolledAt: number | null;
  /** Day of the last daily contract put on the board. */
  dailyKey: string | null;
  autoApprove: boolean;
  autoDeliver: boolean;
  autoAccept: boolean;
  hotfix: Hotfix | null;
  nextHotfixAt: number | null;
  createdAt: number;
  /** World time has been simulated up to here. */
  settledAt: number;
  stats: Stats;
}

export interface Hotfix {
  id: string;
  type: BugType;
  difficulty: number;
  seed: number;
  key: ContractKey;
  pay: number;
  xp: number;
  expiresAt: number;
  /** From then on the client waits `ECONOMY.claimMs`, several times what any repair takes. */
  takenAt: number | null;
}

export interface Mastery {
  fixed: number;
  /** Fastest hand repair in ms, from server timestamps. */
  bestMs: number | null;
}

export interface Challenge {
  periodKey: string;
  key: string;
  goal: number;
  progress: number;
  claimedAt: number | null;
}

export interface World {
  player: Player;
  equipment: Record<EquipmentKey, number>;
  cosmetics: CosmeticKey[];
  /** Offered and active contracts. */
  contracts: Contract[];
  agents: Agent[];
  /** Active jobs and patches awaiting review. */
  jobs: Job[];
  /** Contracts and jobs that ended while this world was in memory; the server writes them out and forgets them. */
  ended: { contracts: Contract[]; jobs: Job[] };
  mastery: Record<BugType, Mastery>;
  /** Achievement key to unlock time. */
  achievements: Record<string, number>;
  challenges: Challenge[];
  /** Fastest delivery per product, in seconds. */
  records: Partial<Record<ContractKey, number>>;
  settings: Settings;
  tutorial: Tutorial;
}

export interface Settings {
  music: number;
  sfx: number;
  ui: number;
  motion: 'auto' | 'reduced' | 'full';
  theme: CosmeticKey;
  trail: CosmeticKey;
  /** Office decorations on display. */
  decor: CosmeticKey[];
}
export interface Tutorial {
  /** Index into the onboarding steps; see features/tutorial. */
  step: number;
  done: boolean;
  /** Bug types whose one-line hint has been shown. */
  seen: BugType[];
}

/** What the browser receives: the world without its secrets, plus the server's clock. */
export interface Snapshot extends Omit<World, 'ended'> {
  now: number;
  /** Diffs for patches awaiting review, by job id. */
  patches: Record<string, { before: string[]; after: string[] }>;
}

/** What happened, in order. The client turns these into sound and motion; the ledger and analytics read them too. */
export type GameEvent =
  | { type: 'repaired'; bugId: string; contractId: string; by: string; bug: BugType; money: number; xp: number; combo: number; bonus?: boolean }
  | { type: 'agent_trouble'; agentId: string; bugId: string; kind: 'slow' | 'fail' | 'regression' | 'review'; newBugId?: string }
  | { type: 'revealed'; contractId: string; bugIds: string[]; by: string }
  | { type: 'tests'; contractId: string; green: boolean; by: string }
  | { type: 'delivered'; contractId: string; key: ContractKey; by: string; money: number; xp: number; rep: number; total: number; parBeaten: boolean; seconds: number; record: boolean }
  | { type: 'accepted'; contractId: string; by: string }
  | { type: 'level_up'; level: number }
  | { type: 'achievement'; key: string }
  | { type: 'money'; amount: number; reason: string }
  | { type: 'hotfix'; id: string }
  | { type: 'agent_level'; agentId: string; level: number }
  | { type: 'away'; report: AwayReport };

export interface AwayReport {
  awayMs: number;
  /** How much of that time counted, after the night-shift limit. */
  workedMs: number;
  rate: number;
  fixed: number;
  contracts: number;
  money: number;
  xp: number;
  tokens: number;
  levels: number;
  troubles: number;
  agents: { id: string; fixed: number; trouble: number }[];
}

export class GameError extends Error {
  constructor(
    readonly code: 'not_found' | 'not_allowed' | 'too_fast' | 'invalid' | 'cannot_afford' | 'locked' | 'stale',
    message: string,
    readonly retryMs?: number,
  ) {
    super(message);
  }
}
