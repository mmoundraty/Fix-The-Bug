# Testing

| Suite | Covers |
|---|---|
| `npm run test:unit` | Engine rules, cheating attempts, agents, offline time, every puzzle generated and solved across difficulties and seeds, preview healing order, office rooms, audio limits, the browser's store and queue against a pretend server that is slow, cut off or gone |
| `npm run test:integration` | Real PostgreSQL: twenty identical requests at once, racing purchases, several tabs and several server processes, clock changes, save round trips, ledger equals wallet, players kept apart, sessions, sign-up races, broken connections, and the real Supabase library against a stand-in |
| `npm run test:e2e` | Production build in Chrome: all fifteen mechanics by mouse and by touch, whole contracts at several levels, an agent's life, save and sign in elsewhere, two tabs, lost network, keyboard, reduced motion, eight screen sizes, puzzles through a pane lower than themselves, and every case in which something else happens while a puzzle is open |
| `npm run sim` | Economy over thirty days |

Before a change is done: types, lint, unit and integration tests, and the browser tests it can affect. Before a release: everything.

```
npm run test:e2e -- --no-build                 # the last build again
npm run test:e2e -- --no-build lab -g "runtime"  # one file, only matching names
npx vitest run --project unit store              # one unit test file
```

## Writing one

- **A bug gets a test that fails without the fix.** For the browser: keep the old build running somewhere and point
  `BASE_URL` at it, `BASE_URL=http://localhost:3300 DATABASE_URL=<the one that server uses> npx playwright test game -g "name"`.
  Without `DATABASE_URL` the staged players land in your own development database.
- `tests/unit/helpers.ts`: `Table`, a player whose clock the test controls. `store.test.ts` has `browser(table)`, the same
  behind the real store, with a network that can be slowed down, cut or lost.
- `tests/integration`: `cookies.ts` is a browser's cookie jar for the account functions.
- `tests/e2e/play.ts`: `stage(context, 'level=30', 'hotfix=1')` signs in as somebody further into the game (all options are in
  `scripts/stage.ts`), `complaints(page)` collects what the browser objects to, `retell` changes what the page is told, for
  tests that need a certain bug.
- `tests/e2e/solvers`: know the answer and act it out with real pointer input. `/lab/minigames?type=runtime&d=3&seed=7`
  opens any puzzle by itself; a production build shows it only with `LAB=1`. `&room=190` shows it through a pane that low, as on a phone.
- Order and luck: commands are spread over several "servers" in the integration tests, seeds are fixed everywhere.

## What to run for what

| Changed | At least |
|---|---|
| `src/game/engine`, `config` | Unit, integration, `npm run sim`. A refactoring must leave the simulation's tables exactly as they were |
| `src/game/puzzles`, `features/minigames` | Unit, `lab` in the browser |
| `src/stores`, `features/debugging` | Unit, `game` in the browser |
| `src/server`, `prisma` | Integration, the account tests in `game` |
| Styles, `components` | `game` in the browser (eight screen sizes), and look at the pictures |

**Looking, not only asserting:** `scripts/shot.ts` takes screenshots of any screen as any player, for example
`npx tsx scripts/shot.ts "stage=level=30|nav=team|out=team.png"`. The browser suite leaves every screen in `.data/screens`.
`npx tsx scripts/perf.ts` measures loading, scrubbing and idling. Browser scripts start their own server, take turns and leave
nothing running.
