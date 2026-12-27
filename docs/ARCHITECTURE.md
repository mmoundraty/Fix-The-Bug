# Architecture

**Functional core, imperative shell.** `src/game` is pure TypeScript: no React, DOM, Node, clock or `Math.random`. Time and
ids are passed in as `Ctx`. The server, the browser, the tests and the economy simulator all run this same code.

```
browser                          server                               PostgreSQL
useGame (last snapshot)  POST →  /api/game → runCommand            →  lock player row
minigame, animation               load world → settle elapsed time
optimistic repair marks           execute(world, ctx, command)
                         ←        snapshot + events                ←  save the difference, ledger, analytics
```

- **One command, one transaction.** `src/server/game.ts` locks the player's row, so commands from any tab or server run one at a
  time. Within a server they also wait in one line per player, so that somebody who sends a lot does not use up the shared connections.
- **Commands are safe to repeat.** Buying tier 3 twice buys it once. The client retries through network trouble without special cases.
- **Time is settled, not simulated live.** Agent jobs store start, end and seed. Whenever a player is loaded, `settle` plays
  the company forward to now. No background workers exist.
- **The database clock is the only clock.**
- **Seeds are stored, content is recomputed.** Files, code and puzzles come from a seed on both sides.
- **Repairs show at once.** The client marks a bug fixed and queues the command. The server checks the actual answer with the
  same puzzle module and pays; its snapshot replaces the guess.
- **First visits need no server.** A newcomer plays a local copy of the tutorial. The first touch creates the guest account.
  Looking at the page stores nothing.
- **The game is drawn in the browser only** (`game-loader.tsx`). The server sends the last saved state with the page and never
  settles time while doing so.

## Where things are

| Folder | Holds |
|---|---|
| `src/game/config` | Every balance number, plus names and texts of bugs, agents, products, tools and rewards |
| `src/game/engine` | The rules. `commands.ts`: one entry per command. `agents.ts`: automation and time away. `world.ts`: contracts, days, weeks. `rewards.ts`: everything that changes money, XP and counters. `project.ts`: seed to files and bugs. `schema.ts`: what a command may look like. `snapshot.ts`: what the browser may know |
| `src/game/puzzles` | One file per kind of bug: `generate`, `validate`, `solve`, `code` |
| `src/server` | `http.ts`: checks before, errors after. `game.ts`: the transaction. `persist.ts`: world to tables and back. `auth.ts`: sessions, built-in accounts, Supabase. `limits.ts` |
| `src/stores/game.ts` | The browser's one store |
| `src/features` | Screens and minigames, each with its own CSS module |
| `src/components` | What several screens share: top bar, icons, keys with a price, sheets |
| `src/lib` | Sound, particles, dragging, keys, focus, motion. Knows nothing about the game |
| `src/app` | The page, the API routes, global styles, and `lab`: workbenches for single pieces |
| `src/game/code` | The fictional code on screen |
| `prisma`, `public` | [Database](DATABASE.md), recordings |
| `scripts`, `tests` | See [TESTING](TESTING.md) |

Dependencies point one way: `features` and `components` → `stores` → `game`, and `server` → `game`. `src/game` and `src/lib`
import nothing from the others. There are no import cycles.

## Who owns what

| State | Owner |
|---|---|
| Money, XP, bugs, contracts, agents, settings | The database. `snap` in the store is a copy that only an answer from the server replaces |
| A repair the server has not confirmed yet | `pending` in the store |
| What the player is looking at: screen, overlay, contract, file, open bug, receipt, urgent job, night report, agent file | The store. `goTo`, `openContract`, `openFile`, `openBugAt`, `closeBug` and `openOverlay` move the player about. Keep none of it in a component: split between two owners it caused most of the interface bugs so far |
| A puzzle in progress | The puzzle's component, in refs. It tells the store how far it is through `onProgress` |
| What sounds, moves or glows | Refs and canvas, never React state per frame |

Orders wait in one queue. An order may be a function that looks at the newest snapshot when its turn comes, which is how a
double click asks for one thing only.

## The interface to the server

`POST /api/game` takes one command (`schema.ts`) and answers `{ snapshot, events }`. `POST /api/auth` takes `guest`, `sign_up`,
`sign_in` or `sign_out`. `GET /api/agents/[id]` is an agent's history, `GET /api/health` says that the server runs.
Refusals are `{ error: { code, message, retryMs? } }`:

| Status | Code | What the page does |
|---|---|---|
| 400, 413, 415, 403 | `invalid`, `forbidden` | Never happens to the page itself: broken JSON, more than 32 KB, no JSON, another origin |
| 401 | `signed_out` | Opens the account screen |
| 403, 404, 409, 422 | `locked`, `not_found`, `not_allowed`, `cannot_afford`, `stale`, `invalid` | Shows the message, takes back what it showed too early and asks for the truth |
| 425 | `too_fast` | Sends a repair again after `retryMs`. Shows up in the console as a failed request and is none |
| 429 | `slow_down` | Repeats commands after `retryMs`; forms show the message |
| 500 | `server` | As 403. The error is in the server's log |
| 502 and up, no answer, half an answer | | "Reconnecting. Your work is kept." and tries again for as long as it takes. When the database or Supabase is out of reach the server answers 503 for this reason |

## Handle with care

- **`settle` and `advance` in `agents.ts`.** They pay out hours at a time. Whatever a job or a delivery changes also has to be
  listed where a very long night is shortened.
- **The queue and `accept` in the store.** An old answer must never replace a newer one.
- **`persist.ts`.** A new field needs a column, a migration, and both directions here.
- **Claims.** A bug in the player's hand is closed to agents for three minutes, and the claim is what the shortest possible
  time is counted from.
- **Minigames while something else happens:** another file, a sheet on top, a second finger, a scrolling page, an agent who
  finishes the bug. The browser tests in `tests/e2e` hold these cases.
- **Escape and focus.** `useUpkeep` in `game.tsx` alone decides what Escape closes, from the top down; a puzzle that uses the key
  stops it first. What opens on top takes the focus with `useFocus`, which also gives it back.
- **Times from the database.** A clock can be set back, so a stored time may lie in the future. It must not block anybody.
- **Small screens.** The page itself never scrolls (`overflow: hidden`), so whatever a sheet cuts off is lost to the player
  without any scrollbar to tell. The size tests in `game.spec.ts` look inside the sheets for this reason.

Adding a bug type: a puzzle in `src/game/puzzles`, a component in `src/features/minigames`, a solver in `tests/e2e/solvers`
and a row in `src/game/config/bugs.ts`. The compiler asks for the rest: the registries `index.ts` and `index.tsx` beside them and an
icon in `src/components/icons.tsx`. It does not ask for agents: without the type in some `specialties` or `canFix` in
`src/game/config/agents.ts`, nobody but the player repairs it. Rules are in [BUG_TYPES](BUG_TYPES.md).
Adding a command: a shape in `schema.ts`, an entry in `commands.ts`, a test in `tests/unit/engine.test.ts`.
