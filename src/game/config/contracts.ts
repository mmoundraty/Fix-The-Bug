export const CONTRACT_KEYS = [
  'calculator',
  'personal_site',
  'todo',
  'weather',
  'restaurant',
  'inventory',
  'mobile_app',
  'multiplayer_game',
  'ecommerce',
  'social',
  'chatbot',
  'cloud',
  'agent_platform',
  'operating_system',
  'enterprise',
] as const;
export type ContractKey = (typeof CONTRACT_KEYS)[number];

export interface ContractDef {
  name: string;
  level: number;
  files: readonly [number, number];
  bugs: readonly [number, number];
  difficulty: readonly [number, number];
  /** Brand colour of the finished product, used by the live preview. */
  accent: string;
  clients: readonly { client: string; brief: string }[];
  /** File names the generator can use. */
  paths: readonly string[];
  /** Words the generator writes code with. */
  words: { thing: string; things: string; acts: readonly string[]; fields: readonly string[] };
}

export const CONTRACTS: Record<ContractKey, ContractDef> = {
  calculator: {
    name: 'Calculator',
    level: 1,
    files: [1, 2],
    bugs: [3, 5],
    difficulty: [1, 1],
    accent: '#ff9f43',
    clients: [
      { client: 'Mrs. Pemberton, 4th grade', brief: 'My class keeps getting 2 + 2 = NaN. Report cards go out Friday.' },
      { client: 'Dale’s Discount Tile', brief: 'It quotes every floor at negative eleven dollars. Customers love it. I do not.' },
      { client: 'The Abacus Club', brief: 'We swallowed our pride and went digital. We would like our pride back.' },
    ],
    paths: ['calculator.ts', 'keypad.ts', 'display.ts', 'memory.ts'],
    words: { thing: 'digit', things: 'digits', acts: ['calculate', 'press', 'clear', 'round'], fields: ['total', 'operator', 'display', 'memory'] },
  },
  personal_site: {
    name: 'Personal website',
    level: 2,
    files: [2, 3],
    bugs: [4, 6],
    difficulty: [1, 1],
    accent: '#58b0ff',
    clients: [
      { client: 'Theo Marsh, trombonist', brief: 'The page only says “trombone”. Four hundred times.' },
      { client: 'The Great Alonzo (retired)', brief: 'Everything on my site has vanished. For once, not on purpose.' },
      { client: 'Ingrid’s Bees', brief: 'The contact form replies “no”.' },
    ],
    paths: ['pages/home.tsx', 'pages/about.tsx', 'components/header.tsx', 'components/gallery.tsx', 'lib/contact.ts'],
    words: { thing: 'photo', things: 'photos', acts: ['render', 'load', 'publish', 'greet'], fields: ['title', 'bio', 'theme', 'width'] },
  },
  todo: {
    name: 'To-do list',
    level: 3,
    files: [2, 3],
    bugs: [5, 7],
    difficulty: [1, 2],
    accent: '#52dc8f',
    clients: [
      { client: 'Procrastinators Anonymous', brief: 'We meant to report this in March.' },
      { client: 'The Okafor family', brief: 'Ticking off “dishes” adds three more dishes.' },
      { client: 'Crane 4, East Dock', brief: 'Finished jobs keep coming back to life.' },
    ],
    paths: ['tasks/list.ts', 'tasks/reminders.ts', 'tasks/sort.ts', 'components/checkbox.tsx', 'lib/storage.ts'],
    words: { thing: 'task', things: 'tasks', acts: ['complete', 'add', 'remind', 'sort'], fields: ['done', 'dueDate', 'label', 'priority'] },
  },
  weather: {
    name: 'Weather app',
    level: 5,
    files: [2, 4],
    bugs: [6, 8],
    difficulty: [1, 2],
    accent: '#7ad7ff',
    clients: [
      { client: 'Harbour Radio 88.3', brief: 'It forecast snow. Indoors. We read it out on air.' },
      { client: 'Coastal Kite Club', brief: 'Wind speed currently reads “yes”.' },
      { client: 'Field & Furrow Co-op', brief: 'It has been Tuesday’s weather since Tuesday.' },
    ],
    paths: ['forecast/daily.ts', 'forecast/radar.ts', 'forecast/wind.ts', 'components/sky.tsx', 'lib/units.ts', 'lib/location.ts'],
    words: { thing: 'reading', things: 'readings', acts: ['forecast', 'measure', 'convert', 'refresh'], fields: ['temperature', 'windSpeed', 'humidity', 'city'] },
  },
  restaurant: {
    name: 'Restaurant site',
    level: 8,
    files: [3, 4],
    bugs: [7, 10],
    difficulty: [1, 2],
    accent: '#ff7b5c',
    clients: [
      { client: 'Nonna Lucia’s', brief: 'The menu loads upside down and the soup costs nine thousand dollars.' },
      { client: 'Noodle Theory', brief: 'Every booking is for one chair. Not one person. One chair.' },
      { client: 'The Drowsy Goat', brief: 'Our map sends people into the lake. Two have ordered from there.' },
    ],
    paths: ['menu/dishes.ts', 'menu/prices.ts', 'booking/tables.ts', 'booking/confirm.ts', 'components/map.tsx', 'lib/hours.ts'],
    words: { thing: 'dish', things: 'dishes', acts: ['book', 'price', 'serve', 'seat'], fields: ['price', 'seats', 'tableId', 'allergens'] },
  },
  inventory: {
    name: 'Inventory system',
    level: 12,
    files: [3, 5],
    bugs: [8, 11],
    difficulty: [1, 3],
    accent: '#ffc875',
    clients: [
      { client: 'Fenwick Hardware', brief: 'We apparently own minus forty hammers.' },
      { client: 'Museum of Small Spoons', brief: 'It lost count at spoon eleven and refuses to discuss it.' },
      { client: 'Polar Station K', brief: 'It says we have plenty of food. We have looked. We do not.' },
    ],
    paths: ['stock/count.ts', 'stock/reorder.ts', 'stock/barcode.ts', 'warehouse/shelves.ts', 'reports/monthly.ts', 'lib/csv.ts'],
    words: { thing: 'item', things: 'items', acts: ['restock', 'count', 'ship', 'audit'], fields: ['quantity', 'sku', 'shelf', 'weight'] },
  },
  mobile_app: {
    name: 'Mobile app',
    level: 17,
    files: [4, 5],
    bugs: [9, 13],
    difficulty: [2, 3],
    accent: '#ff9ecb',
    clients: [
      { client: 'StepSprout', brief: 'It counts a step every time somebody nearby sneezes.' },
      { client: 'Purrfect Match Cat Rescue', brief: 'Swipe right and the app closes. The cats are taking it personally.' },
      { client: 'TinyBank', brief: 'The button says Deposit. The button is lying.' },
    ],
    paths: ['screens/home.tsx', 'screens/profile.tsx', 'screens/onboarding.tsx', 'gestures/swipe.ts', 'lib/notifications.ts', 'lib/sync.ts'],
    words: { thing: 'screen', things: 'screens', acts: ['swipe', 'notify', 'sync', 'open'], fields: ['badge', 'token', 'offset', 'isVisible'] },
  },
  multiplayer_game: {
    name: 'Multiplayer game',
    level: 23,
    files: [4, 6],
    bugs: [11, 15],
    difficulty: [2, 3],
    accent: '#a8d672',
    clients: [
      { client: 'Moss Giant Games', brief: 'Players keep spawning inside each other. Reviews call it “intimate”.' },
      { client: 'Turbo Snail League', brief: 'First place goes to whoever disconnects.' },
      { client: 'Castle Night Live', brief: 'The dragon is lagging. The dragon is also furious about it.' },
    ],
    paths: ['net/lobby.ts', 'net/snapshot.ts', 'world/spawn.ts', 'world/physics.ts', 'ui/scoreboard.tsx', 'audio/mixer.ts', 'ai/dragon.ts'],
    words: { thing: 'player', things: 'players', acts: ['spawn', 'broadcast', 'collide', 'respawn'], fields: ['health', 'position', 'ping', 'score'] },
  },
  ecommerce: {
    name: 'Online store',
    level: 30,
    files: [5, 7],
    bugs: [13, 18],
    difficulty: [2, 4],
    accent: '#52dcc8',
    clients: [
      { client: 'Sock Republic', brief: 'Carts hold exactly one sock.' },
      { client: 'Lamp Lamp Lamp', brief: 'Checkout works. It checks out other people’s lamps.' },
      { client: 'Grandpa’s Hot Sauce', brief: 'The mild is shipping as the lethal. Please hurry.' },
    ],
    paths: ['cart/add.ts', 'cart/totals.ts', 'checkout/payment.ts', 'checkout/address.ts', 'catalog/search.ts', 'catalog/product.tsx', 'orders/refund.ts', 'lib/currency.ts'],
    words: { thing: 'order', things: 'orders', acts: ['checkout', 'discount', 'refund', 'pack'], fields: ['subtotal', 'coupon', 'address', 'stock'] },
  },
  social: {
    name: 'Social network',
    level: 38,
    files: [6, 8],
    bugs: [15, 21],
    difficulty: [3, 4],
    accent: '#74c4ff',
    clients: [
      { client: 'Nextdoor-ish', brief: 'Everyone is somehow friends with Gary. Nobody knows Gary.' },
      { client: 'Birdwatchers United', brief: 'The feed is sorted by beak length. It was an accident. Mostly.' },
      { client: 'Reunion ’98', brief: 'It tagged our whole year as “potted plant”.' },
    ],
    paths: ['feed/rank.ts', 'feed/timeline.tsx', 'friends/suggest.ts', 'friends/block.ts', 'posts/compose.tsx', 'posts/likes.ts', 'media/upload.ts', 'inbox/threads.ts', 'lib/mentions.ts'],
    words: { thing: 'post', things: 'posts', acts: ['share', 'rank', 'follow', 'mention'], fields: ['likes', 'author', 'audience', 'pinned'] },
  },
  chatbot: {
    name: 'AI chatbot',
    level: 46,
    files: [6, 8],
    bugs: [17, 24],
    difficulty: [3, 4],
    accent: '#9d92ff',
    clients: [
      { client: 'Helpful Harold Support', brief: 'It apologises, then hangs up.' },
      { client: 'City Transit Desk', brief: 'It tells every passenger to walk.' },
      { client: 'Museum of Tomorrow', brief: 'It has started asking visitors for advice.' },
    ],
    paths: ['chat/reply.ts', 'chat/history.ts', 'chat/tone.ts', 'intent/classify.ts', 'intent/router.ts', 'widgets/bubble.tsx', 'lib/tokens.ts', 'lib/moderation.ts', 'handoff/human.ts'],
    words: { thing: 'message', things: 'messages', acts: ['reply', 'classify', 'summarize', 'escalate'], fields: ['intent', 'tone', 'context', 'confidence'] },
  },
  cloud: {
    name: 'Cloud platform',
    level: 55,
    files: [7, 9],
    bugs: [20, 28],
    difficulty: [3, 5],
    accent: '#58d0ff',
    clients: [
      { client: 'Nimbus & Daughters', brief: 'Scaled to zero. Will not scale back. It says it likes the quiet.' },
      { client: 'Big Weather', brief: 'Three data centers think they are the same data center.' },
      { client: 'Cirrus Freight', brief: 'We are paying for 40,000 servers. We use one.' },
    ],
    paths: ['scale/autoscaler.ts', 'scale/balancer.ts', 'regions/failover.ts', 'regions/replicate.ts', 'billing/meter.ts', 'health/probe.ts', 'deploy/rollout.ts', 'deploy/rollback.ts', 'net/gateway.ts', 'lib/retry.ts'],
    words: { thing: 'server', things: 'servers', acts: ['provision', 'scale', 'replicate', 'drain'], fields: ['region', 'load', 'uptime', 'capacity'] },
  },
  agent_platform: {
    name: 'Agent platform',
    level: 65,
    files: [8, 10],
    bugs: [23, 32],
    difficulty: [4, 5],
    accent: '#c08bff',
    clients: [
      { client: 'Delegate Inc.', brief: 'Our agents have started delegating to us.' },
      { client: 'Hive Works', brief: 'Two agents have been in a meeting since April.' },
      { client: 'Butler & Butler', brief: 'It booked the holiday, packed, and went.' },
    ],
    paths: ['agents/planner.ts', 'agents/memory.ts', 'agents/tools.ts', 'queue/dispatch.ts', 'queue/retry.ts', 'eval/score.ts', 'eval/replay.ts', 'policy/limits.ts', 'ui/trace.tsx', 'lib/context.ts', 'lib/budget.ts'],
    words: { thing: 'agent', things: 'agents', acts: ['delegate', 'plan', 'dispatch', 'review'], fields: ['budget', 'memory', 'goal', 'priority'] },
  },
  operating_system: {
    name: 'Operating system',
    level: 75,
    files: [9, 11],
    bugs: [26, 36],
    difficulty: [4, 5],
    accent: '#7fe0b0',
    clients: [
      { client: 'Doorframe 12', brief: 'Shutting down opens more windows.' },
      { client: 'Orbital Lab 3', brief: 'It wants to restart for updates. We are using it to breathe.' },
      { client: 'Penguin & Sons', brief: 'The recycle bin has become load-bearing.' },
    ],
    paths: ['kernel/scheduler.ts', 'kernel/memory.ts', 'kernel/interrupts.ts', 'fs/journal.ts', 'fs/paths.ts', 'drivers/printer.ts', 'drivers/display.ts', 'shell/windows.tsx', 'shell/taskbar.tsx', 'net/stack.ts', 'boot/startup.ts', 'lib/locks.ts'],
    words: { thing: 'process', things: 'processes', acts: ['schedule', 'allocate', 'mount', 'interrupt'], fields: ['pid', 'pages', 'handle', 'quantum'] },
  },
  enterprise: {
    name: 'Enterprise suite',
    level: 90,
    files: [10, 12],
    bugs: [30, 42],
    difficulty: [4, 5],
    accent: '#ffb87a',
    clients: [
      { client: 'Global Synergy Holdings', brief: 'Nobody knows what it does. It has forty thousand users.' },
      { client: 'Department of Departments', brief: 'Approving a form creates a form to approve the form.' },
      { client: 'Consolidated Everything', brief: 'It merged with a rival company over the weekend. We found out from the news.' },
    ],
    paths: ['ledger/post.ts', 'ledger/reconcile.ts', 'payroll/run.ts', 'payroll/overtime.ts', 'approvals/chain.ts', 'approvals/escalate.ts', 'reports/quarterly.ts', 'reports/pivot.tsx', 'identity/roles.ts', 'identity/audit.ts', 'integrations/legacy.ts', 'integrations/export.ts', 'lib/fiscal.ts'],
    words: { thing: 'record', things: 'records', acts: ['approve', 'reconcile', 'escalate', 'export'], fields: ['amount', 'approver', 'quarter', 'status'] },
  },
};

export const contractTier = (key: ContractKey) => CONTRACT_KEYS.indexOf(key) + 1;

/** Where a player sits between product unlocks, so pay improves a little with every level. */
export function fractionalTier(level: number): number {
  const reached = CONTRACT_KEYS.filter((k) => CONTRACTS[k].level <= level).length;
  const from = CONTRACTS[CONTRACT_KEYS[reached - 1]!].level;
  const next = CONTRACT_KEYS[reached];
  const to = next ? CONTRACTS[next].level : 101;
  return reached + ((level - from) / (to - from)) * 0.9;
}
