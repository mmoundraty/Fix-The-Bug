'use client';
// The browser's side of the game: the latest snapshot from the server, where the player is looking,
// and an ordered queue of commands. Nothing here decides a reward.
import { create } from 'zustand';
import { ECONOMY } from '@/game/config/economy';
import { EFFECTS } from '@/game/config/equipment';
import type { Command } from '@/game/engine/schema';
import { comboWindow } from '@/game/engine/rewards';
import { toSnapshot } from '@/game/engine/snapshot';
import { contractHealth, hotfixEnds, newWorld } from '@/game/engine/world';
import type { AwayReport, Bug, Contract, GameEvent, Hotfix, Snapshot } from '@/game/types';
import type { IconName } from '@/components/icons';
import { sleep } from '@/lib/sleep';

export type Screen = 'office' | 'workspace';
export type Overlay = 'contracts' | 'shop' | 'team' | 'career' | 'settings' | 'account';
export interface Account {
  email: string | null;
  isGuest: boolean;
}
export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'good' | 'bad' | 'ai' | 'gold';
  title?: string;
  icon?: IconName;
}
export interface CommandResult {
  snapshot: Snapshot;
  events: GameEvent[];
}
/** What a finished contract paid. */
export interface Receipt {
  contract: Contract;
  /** Null until the server has answered. */
  result: Extract<GameEvent, { type: 'delivered' }> | null;
  levels: readonly number[];
}
export class CommandError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

interface GameState {
  snap: Snapshot;
  /** False until the server knows this player; until then the opening contract runs locally. */
  live: boolean;
  account: Account | null;
  /** The server no longer knows this browser. Only signing in or reloading helps. */
  signedOut: boolean;
  /** Server clock minus this device's clock. */
  offset: number;
  link: 'ok' | 'lost';
  screen: Screen;
  overlay: Overlay | null;
  /** Whose file is open on the team screen. */
  agentId: string | null;
  // These lie on top of the screen, under any overlay. Going somewhere else puts them away.
  receipt: Receipt | null;
  /** The urgent job on the bench. */
  urgent: Hotfix | null;
  away: AwayReport | null;
  contractId: string | null;
  fileIndex: number;
  /** `index` of the bug being repaired. */
  openBug: number | null;
  /** Repairs shown as done while the server confirms them, by bugKey. */
  pending: Record<string, true>;
  /** Progress on the bug in hand, 0..1, by bugKey. Only ever drives visuals. */
  partial: { key: string; value: number } | null;
  toasts: Toast[];
}

/** Stable across the switch from the local opening world to the server's copy, unlike ids. */
export const bugKey = (contract: Pick<Contract, 'seed'>, bug: Pick<Bug, 'index'>) => `${contract.seed}:${bug.index}`;

let ids = 0;
/** What a first-time visitor plays until the server has created their account. Same seed, same puzzles. */
function localSnapshot(): Snapshot {
  const uuid = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`;
  return toSnapshot(newWorld({ now: 0, uuid }, { id: uuid(), seed: 1 }), 0);
}

export const useGame = create<GameState>(() => {
  const snap = localSnapshot();
  return {
    snap, live: false, account: null, signedOut: false, offset: 0, link: 'ok', screen: 'workspace', overlay: null, agentId: null, receipt: null, urgent: null, away: null,
    contractId: snap.contracts.find((c) => c.status === 'active')?.id ?? null, fileIndex: 0, openBug: null,
    pending: {}, partial: null, toasts: [],
  };
});
const { getState: get, setState: set } = useGame;

export const serverNow = () => Date.now() + get().offset;

// ── Reading ─────────────────────────────────────────────────────────────────

export const activeContracts = (s: Pick<GameState, 'snap'>) => s.snap.contracts.filter((c) => c.status === 'active');
export const currentContract = (s: Pick<GameState, 'snap' | 'contractId'>) => s.snap.contracts.find((c) => c.id === s.contractId && c.status === 'active') ?? null;
export const isFixed = (s: Pick<GameState, 'pending'>, contract: Contract, bug: Bug) => bug.status === 'fixed' || bugKey(contract, bug) in s.pending;

/** A newcomer who has not repaired anything: only the dirt and the hand holding the eraser. The rest of the screen earns its place. */
export const isBare = ({ snap, pending }: Pick<GameState, 'snap' | 'pending'>) => !snap.tutorial.done && snap.player.stats.handFixes === 0 && Object.keys(pending).length === 0;

/** Health as the player should see it right now, including the repair in hand. */
export function shownHealth(s: Pick<GameState, 'pending' | 'partial'>, contract: Contract): number {
  const bugs = contract.bugs.map((b) => (isFixed(s, contract, b) ? { ...b, status: 'fixed' as const } : b));
  const health = contractHealth({ ...contract, bugs });
  if (!s.partial) return health;
  const inHand = bugs.find((b) => bugKey(contract, b) === s.partial!.key && b.status !== 'fixed');
  if (!inHand) return health;
  const after = contractHealth({ ...contract, bugs: bugs.map((b) => (b === inHand ? { ...b, status: 'fixed' as const } : b)) });
  return health + (after - health) * s.partial.value;
}

/** Tokens right now, extrapolated from the last snapshot. */
export function tokensNow({ snap }: Pick<GameState, 'snap'>, now = serverNow()): number {
  const tier = snap.equipment.server;
  return Math.min(EFFECTS.tokenCap[tier]!, snap.player.tokens + (Math.max(0, now - snap.now) / 60_000) * EFFECTS.tokensPerMinute[tier]!);
}

// ── Events ──────────────────────────────────────────────────────────────────

type Listener = (events: GameEvent[], result: CommandResult, before: Snapshot) => void;
const listeners = new Set<Listener>();
/** Called with everything that happened, in order, after each answer from the server. */
export function onEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ── Talking to the server ───────────────────────────────────────────────────

const post = (url: string, body: unknown) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Keeps trying through network trouble. Safe because every command can be repeated without harm. */
async function request<T>(url: string, body: unknown): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await post(url, body).catch(() => null);
    const json = response && (await response.json().catch(() => null));
    // Offline, nobody behind the proxy, or an answer that was cut off. The server may well have done it: asking again tells.
    if (!response || response.status >= 502 || (response.ok && !json)) {
      set({ link: 'lost' });
      await sleep(Math.min(15_000, 700 * 2 ** attempt));
      continue;
    }
    if (get().link !== 'ok') set({ link: 'ok' });
    if (response.ok) return json as T;
    const { code = 'server', message = 'Something went wrong.', retryMs } = json?.error ?? {};
    const command = body as { type?: string };
    if ((code === 'too_fast' && (command.type === 'repair' || command.type === 'fix_hotfix')) || (code === 'slow_down' && url === '/api/game')) {
      await sleep((retryMs ?? 500) + 40);
      continue;
    }
    throw new CommandError(code, message);
  }
}

let arrive!: () => void;
const arrived = new Promise<void>((resolve) => (arrive = resolve));
/** Somebody is really here. Until then a newcomer is only looking, and nothing about them is sent or stored. */
export function touch(): void {
  arrive();
  void begin().catch(() => {});
}

let beginning: Promise<void> | null = null;
/** Makes sure there is a player on the server. Commands wait for this, so on a first visit they wait for the first touch. */
function begin(): Promise<void> {
  if (get().live) return Promise.resolve();
  return (beginning ??= (async () => {
    await arrived;
    const { account } = await request<{ account: Account }>('/api/auth', { type: 'guest' });
    set({ account });
    accept(await request<CommandResult>('/api/game', { type: 'sync' }));
  })().catch((error) => {
    beginning = null;
    throw error;
  }));
}

/** The player's delivery fills in the receipt that is already open. The team's opens one if it was on screen: the player gets to see it work, too. */
function receiptAfter(s: GameState, events: readonly GameEvent[]): Receipt | null {
  const watched = s.screen === 'workspace' && !s.overlay && !s.urgent && !events.some((e) => e.type === 'away');
  const contract = s.receipt?.contract ?? (watched ? currentContract(s) : null);
  const result = events.find((e) => e.type === 'delivered' && e.contractId === contract?.id);
  if (!contract || result?.type !== 'delivered') return s.receipt;
  return { contract, result, levels: events.flatMap((e) => (e.type === 'level_up' ? [e.level] : [])) };
}

function accept(result: CommandResult, at = Date.now()): void {
  const before = get().snap;
  const { snapshot, events } = result;
  set((s) => {
    // Server caught up: drop optimistic marks it has confirmed or that belong to finished contracts.
    const open = new Set(snapshot.contracts.flatMap((c) => c.bugs.filter((b) => b.status !== 'fixed').map((b) => bugKey(c, b))));
    const pending = Object.fromEntries(Object.entries(s.pending).filter(([key]) => open.has(key)));
    const next: Partial<GameState> = { snap: snapshot, live: true, offset: snapshot.now - at, pending, receipt: receiptAfter(s, events) };
    const active = activeContracts({ snap: snapshot });
    // The first answer replaces the opening contract with the server's copy, which has another id.
    const contract = s.live ? active.find((c) => c.id === s.contractId) : active[0];
    if (!contract) return { ...next, screen: 'office', contractId: null, openBug: null, partial: null };
    next.contractId = contract.id;
    // An agent finished what the player was holding. If the player was finished too, the bug closes after its last flourish.
    const inHand = contract.bugs.find((b) => b.index === s.openBug);
    if (inHand?.status === 'fixed' && inHand.fixedBy !== 'player' && !(bugKey(contract, inHand) in s.pending)) Object.assign(next, { openBug: null, partial: null });
    return next;
  });
  if (events.length) for (const listener of listeners) listener(events, result, before);
  scheduleSync();
}

let queue: Promise<unknown> = Promise.resolve();
/** A command, or a function that writes it once everything before it in the queue has been answered. */
export type Order = Command | ((snap: Snapshot) => Command | null);

/**
 * Queues a command. Resolves with the answer, or null if it was refused (the player has been told why).
 * `after`: the order goes out at once, but its answer is not shown before this. For answers that would wipe an animation off the screen.
 */
export function send(order: Order, { quiet = false, after }: { quiet?: boolean; after?: Promise<void> } = {}): Promise<CommandResult | null> {
  const run = queue.then(async () => {
    try {
      await begin();
      const command = typeof order === 'function' ? order(get().snap) : order;
      if (!command) return null;
      const result = await request<CommandResult>('/api/game', command);
      const at = Date.now();
      await after;
      accept(result, at);
      return result;
    } catch (error) {
      if (!(error instanceof CommandError)) throw error;
      if (error.code === 'signed_out') set({ overlay: 'account', signedOut: true });
      else if (!quiet) toast(error.message, 'bad');
      if (error.code !== 'signed_out') refresh();
      return null;
    }
  });
  queue = run.catch(() => {});
  return run;
}
/** After a refusal, fetch the truth. Outside `send` so a refused sync can never loop, but in its queue, so an old answer never replaces a newer one. */
function refresh(): void {
  queue = queue.then(async () => {
    try {
      accept(await request<CommandResult>('/api/game', { type: 'sync' }));
    } catch {
      syncIn(IDLE_MS);
    }
  });
}

const IDLE_MS = 25_000;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Never while hidden: coming back to the page asks right away. */
function syncIn(ms: number): void {
  clearTimeout(timer);
  if (typeof document === 'undefined' || document.hidden) return;
  timer = setTimeout(() => void send({ type: 'sync' }, { quiet: true }), ms);
}
/** Next check-in: when the soonest agent job should be done or a call comes or goes, otherwise every 25 seconds. */
function scheduleSync(): void {
  const now = serverNow();
  const { jobs, player } = get().snap;
  const call = player.hotfix ? hotfixEnds(player.hotfix) : (player.nextHotfixAt ?? Infinity);
  const soonest = Math.min(...jobs.filter((j) => j.status === 'active').map((j) => j.endsAt), call, now + IDLE_MS);
  syncIn(Math.max(1200, soonest - now + 150));
}

/** Shows what the server already knew when it rendered the page. Call before the first paint. */
export function hydrate(initial: Snapshot | null, account: Account | null): void {
  if (!initial || get().live) return;
  const active = initial.contracts.find((c) => c.status === 'active');
  const wasAway = initial.now - initial.player.settledAt > ECONOMY.offlineAfterMs;
  set({ snap: initial, live: true, account, offset: initial.now - Date.now(), contractId: active?.id ?? null, screen: active && !wasAway ? 'workspace' : 'office' });
}

/** Starts background upkeep. Returns a cleanup function. */
export function connect(): () => void {
  if (get().live) void send({ type: 'sync' }, { quiet: true });
  let visibleSince = document.hidden ? 0 : Date.now();
  let seconds = 0;
  const pauseClock = () => {
    if (visibleSince) seconds += (Date.now() - visibleSince) / 1000;
    visibleSince = 0;
  };
  const onVisibility = () => {
    if (document.hidden) {
      pauseClock();
      clearTimeout(timer);
    } else {
      visibleSince = Date.now();
      if (get().live) void send({ type: 'sync' }, { quiet: true });
    }
  };
  const onLeave = () => {
    pauseClock();
    if (get().live && seconds >= 1) navigator.sendBeacon('/api/game', new Blob([JSON.stringify({ type: 'session', seconds: Math.round(seconds) })], { type: 'application/json' }));
    seconds = 0;
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onLeave);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onLeave);
  };
}

// ── Things the player does ──────────────────────────────────────────────────

export function toast(text: string, tone: Toast['tone'] = 'info', extra: Pick<Toast, 'title' | 'icon'> = {}): void {
  const id = ++ids;
  set((s) => ({ toasts: [...s.toasts.filter((t) => t.text !== text).slice(-2), { id, text, tone, ...extra }] }));
  setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3600);
}

const NOTHING_ON_TOP = { overlay: null, agentId: null, receipt: null, urgent: null, away: null } as const;

/** Whoever goes where they already are keeps the work in their hands. */
export function goTo(screen: Screen, overlay: Overlay | null = null): void {
  if (screen !== get().screen) closeBug();
  // The contract that was open may be finished. Carry on with another one.
  if (screen === 'workspace' && !currentContract(get())) set({ contractId: activeContracts(get())[0]?.id ?? null, fileIndex: 0 });
  set({ ...NOTHING_ON_TOP, screen, overlay });
}
/** `agentId` opens the team screen on that agent's file. */
export const openOverlay = (overlay: Overlay | null, agentId: string | null = null) => set({ overlay, agentId });
export function openContract(contractId: string): void {
  if (contractId !== get().contractId) {
    closeBug();
    set({ contractId, fileIndex: 0 });
  }
  set({ ...NOTHING_ON_TOP, screen: 'workspace' });
}
export function openFile(fileIndex: number): void {
  closeBug();
  set({ fileIndex });
}

/** A command about a contract, written when its turn comes. Until then the server's copy may have replaced the opening contract, ids and all. */
const onContract = (contract: Contract, write: (now: Contract) => Command | null): Order => (snap) => {
  const now = snap.contracts.find((c) => c.seed === contract.seed && c.status === 'active');
  return now ? write(now) : null;
};
const onBug = (contract: Contract, bug: Bug, write: (at: { contractId: string; bugId: string }, now: Bug) => Command | null): Order =>
  onContract(contract, (c) => {
    const now = c.bugs.find((b) => b.index === bug.index);
    return now ? write({ contractId: c.id, bugId: now.id }, now) : null;
  });

export const runTests = (contract: Contract) => send(onContract(contract, ({ id }) => ({ type: 'run_tests', contractId: id })));

/** Shows the finished product right away. What it paid is filled in once the server has answered. */
export function deliver(contract: Contract): void {
  set({ receipt: { contract, result: null, levels: [] } });
  // Still empty: it was refused, or the project had been shipped from somewhere else.
  void send(onContract(contract, ({ id }) => ({ type: 'deliver', contractId: id }))).then(() =>
    set(({ receipt }) => (receipt?.contract.id === contract.id && !receipt.result ? { receipt: null } : {})),
  );
}

export function openBugAt(contract: Contract, bug: Bug): void {
  if (get().openBug === bug.index) return;
  closeBug();
  set({ openBug: bug.index, partial: null });
  // Tells the server it is in hand, so agents leave it alone and its clock starts.
  void send(onBug(contract, bug, (at) => ({ type: 'claim', ...at })), { quiet: true });
}
/** Puts the current bug back without fixing it. */
export function closeBug(): void {
  const { openBug, pending } = get();
  const contract = currentContract(get());
  if (openBug === null) return;
  const bug = contract?.bugs.find((b) => b.index === openBug);
  set({ openBug: null, partial: null });
  if (!contract || !bug || bug.status === 'fixed' || bugKey(contract, bug) in pending) return;
  void send(onBug(contract, bug, (at) => ({ type: 'release', ...at })), { quiet: true });
}
/** Shows the repair as done right away and sends the answer. If the server disagrees, the damage returns. */
export function repairBug(contract: Contract, bug: Bug, solution: unknown): Promise<CommandResult | null> {
  const key = bugKey(contract, bug);
  set((s) => ({ pending: { ...s.pending, [key]: true }, partial: s.partial?.key === key ? null : s.partial }));
  // It may have been put back while it was being finished, here or in another tab. The work still counts.
  void send(onBug(contract, bug, (at, { claimedAt }) => (claimedAt === null ? { type: 'claim', ...at } : null)), { quiet: true });
  return send(onBug(contract, bug, (at) => ({ type: 'repair', ...at, solution }))).then((result) => {
    if (!result) set((s) => ({ pending: Object.fromEntries(Object.entries(s.pending).filter(([k]) => k !== key)) }));
    return result;
  });
}
export const setPartial = (key: string, value: number) => set({ partial: { key, value } });

/** When the streak lapses, as the server will count it for the bug in hand. */
export function comboEnds(s: Pick<GameState, 'snap' | 'contractId' | 'openBug'>): number {
  const inHand = currentContract(s)?.bugs.find((b) => b.index === s.openBug);
  return (s.snap.player.lastFixAt ?? 0) + comboWindow(s.snap, inHand?.type ?? null);
}
export const comboNow = (s: Pick<GameState, 'snap' | 'contractId' | 'openBug'>, now = serverNow()) => (s.snap.player.combo > 1 && now < comboEnds(s) ? s.snap.player.combo : 0);

export async function signOutAndReload(): Promise<void> {
  await request('/api/auth', { type: 'sign_out' });
  location.reload();
}
/** Throws CommandError with a message fit for the form. */
export async function authenticate(type: 'sign_in' | 'sign_up', email: string, password: string): Promise<{ confirmEmail: boolean }> {
  if (type === 'sign_up') await begin();
  // The first touch may still be creating a guest. Answered after the sign-in, it would sign this browser in as that guest.
  else await beginning?.catch(() => {});
  const result = await request<{ account: Account; confirmEmail: boolean }>('/api/auth', { type, email, password });
  if (type === 'sign_in') location.reload();
  else set({ account: result.account });
  return result;
}
