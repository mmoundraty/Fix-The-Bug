# QA report

26 December 2026. Windows 10, Node 26, Chrome, 8 cores, 280 Hz screen. All testing was done by programs that drive the real
game, and by looking at screenshots. **No person has played the game yet, and nobody has listened to its sound.**

## Final runs

| Check | Result |
|---|---|
| Unit and integration tests | 149 passed |
| Browser tests, production build | 44 passed |
| TypeScript strict, ESLint | No errors |
| `npm run build` without any configuration | Works |
| `npm run dev` | Serves the game after 6 s with the database already created |

## Implemented and verified
- **All fifteen repair mechanics**, solved with real pointer input: mouse at difficulty 1, 3 and 5, emulated touch on a phone size at 2 and 4.
- **Every puzzle can be solved**, over many generated seeds per type and difficulty.
- **Whole sessions:** first contract from a fresh start, three contracts in a row, complete contracts at levels 14 and 30 with agents working alongside.
- **Saving:** reload, sign-up, sign-out, sign-in from a separate browser session, two tabs, a repair made without network and paid once afterwards.
- **Cheating and races** (real PostgreSQL): repeated and simultaneous requests pay once, purchases cannot be raced, clock changes have no effect, players cannot reach each other's data, the ledger matches the wallet.
- **Agents:** assignment, cancelling, specialties, tokens, training, failures, reviews, regressions, orchestrator, automatic delivery and intake, dismissal, time away.
- **Screens** at 1920, 1366, 820, 390 and 360 px: nothing overflows sideways, no console errors.
- **Keyboard** reaches every main screen; Escape closes screens and benches. Reduced motion is applied. Volume settings persist.
- **Workbench pages** answer 404 in production.

## Implemented, only partly verified
- **Sound:** synthesised and recorded effects, three volume groups. Checked for level, clipping and wiring by measurement only.
- **Supabase sign-in and hosting:** written to its documentation, never run against a real project. Built-in accounts are tested.
- **Touch:** emulated, not on a device.
- **Keyboard inside minigames:** played for most mechanics during development, not part of the automatic suite.
- **Late game (level 60 and up):** simulated and seen in screenshots, not played through in a browser.
- **Screen readers:** roles and labels are set, never tried with one.
- **Difficulty and par times:** estimates.

## Known limitations
- Firefox and Safari are untested.
- Built-in accounts have no password reset. Supabase Auth would provide one, but the game has no screen for it yet.
- On phones, the middle rings of the hardest infinite loop are about 33 px wide, below the 40 px goal.
- In the busiest offices on phones, the leftmost desks are cropped.
- Up to about 1% of repairs change nothing visible in the client's product picture.
- The request budget per player is kept per server process.
- `npm audit` lists four high-severity advisories, all in Prisma's command-line tool (`effect`, `mysql2`). The game server does not load them. The offered fix is a breaking Prisma upgrade.

## Remaining bugs
- None known to be reproducible.
- Seen once in development and never again: React's "hasn't mounted yet" message in the office.

## Performance (production build, `npx tsx scripts/perf.ts`)

| | This computer | CPU slowed 4x |
|---|---|---|
| First visit playable | about 0.5 s | about 1.6 s |
| Downloaded | 452 KB | 452 KB |
| Frame while scrubbing, median | 3.6 ms | 10.7 ms |
| 95% of frames under | 3.7 ms | 21.5 ms |
| Worst frame (at the first touch) | 129 ms | 143 ms |

Untouched screens, share of the main thread at 280 Hz: office 3 to 6%, code screen about 15% with no bench open and 34 to 47%
with one open. A 60 Hz screen draws far fewer frames and should need less; that was not measured.

## Economy
Results and method are in [ECONOMY](ECONOMY.md). In short, after 30 simulated days: active player level 100, automation-focused 68, casual 34.
No standstill for automation and casual players (at most 44 minutes of play between purchases). The active player saves for up to six hours of play at level 86.

## Found and fixed in the last round
- Quick drags could end on an outdated position and drop the piece. Affected every dragging mechanic.
- Runtime errors ignored a second grab while the first cartridge was still landing.
- Closing a bench at the wrong moment could throw an error.
- An agent's progress marker in the code ran ahead of its real work.
- No receipt appeared when agents delivered the project the player was watching.
- Returning players could not find sign-in on a new computer without skipping the intro.
- The production build failed without a database address.
- The code screen kept the processor busy while nothing happened.

## Recommended next
See the end of the [roadmap](DEVELOPMENT_ROADMAP.md). First: let a few people play the first ten minutes, with sound on.
