# QA report

26 December 2026. Windows 10, Node 26, Chrome, 8 cores, 280 Hz screen. All testing was done by programs that drive the real
game, and by looking at screenshots. **No person has played the game yet, and nobody has listened to its sound.**

## Final runs

| Check | Result |
|---|---|
| Unit tests | 213 passed |
| Integration tests, real PostgreSQL | 34 passed |
| Browser tests, production build | 83 passed |
| TypeScript strict, ESLint | No errors, no warnings |
| `npm run build` without any configuration | Works |
| `npm run dev` | Every screen, dialog and puzzle opened once: no warnings from React, no errors |

## Implemented and verified
- **All fifteen repair mechanics**, solved with real pointer input: mouse at difficulty 1, 3 and 5, emulated touch on a phone size at 2 and 4,
  through a pane only 180 px high, and after turning the phone with a piece in hand.
- **Every puzzle can be solved**, over many generated seeds per type and difficulty.
- **Whole sessions:** first contract from a fresh start, three contracts in a row, complete contracts at levels 14 and 30 with agents working alongside.
- **Saving:** reload, sign-up, sign-out, sign-in from a separate browser session, two tabs, a repair made without network and paid once afterwards.
- **Cheating and races** (real PostgreSQL): repeated and simultaneous requests pay once, purchases cannot be raced, clock changes have no effect, players cannot reach each other's data, the ledger matches the wallet.
- **Bad connections:** answers that are late, cut off, lost or refused; the database gone for a while. The page waits, repeats and carries on.
- **Agents:** assignment, stopping, specialties, tokens, training, failures, reviews, regressions, orchestrator, automatic delivery and intake, dismissal, time away.
- **Screens** from 1920 down to 360 px and phones held sideways: nothing is cut off or covered. At 320 px the first contract can be finished.
- **Keyboard** finishes all fifteen puzzles, at difficulty 2 and 5, and reaches every main screen; Escape closes screens and benches. Reduced motion is applied. Volume settings persist.
- **Pressing everything at random** for minutes, with two tabs and a failing network: money on screen, on the server and after a reload always agreed.
- **Workbench pages** answer 404 in production.

## Implemented, only partly verified
- **Sound:** synthesised and recorded effects, three volume groups. Checked for level, clipping and wiring by measurement only.
- **Supabase sign-in and hosting:** the real library is tested against a stand-in, never against a real project. Built-in accounts are tested.
- **Touch:** emulated, not on a device.
- **Late game (level 60 and up):** simulated and seen in screenshots, not played through in a browser.
- **Screen readers:** roles and labels are set, never tried with one.
- **Difficulty and par times:** estimates.

## Questions for the game's owner
These work as built, but not as the game says or as a player would expect. Each one changes the game, so none was decided here.
- **The daily contract is hard to get with automatic intake** (from level 35, on by default). The team fills every free place at
  once, so the player has to drop a job or switch the intake off first. Either a daily may lie on top of a full desk (`accept`
  in `commands.ts`, `board.tsx`), or the team takes it (`automate` in `agents.ts`).
- **Uncertain patches of senior agents always wait for the player,** also with an orchestrator, whose file says "Uncertain patches
  are checked before they reach you". With automatic approval off, as it is at first, they block one contract after the other:
  a level 60 team with three seniors delivered 21 contracts in three nights, and 396 with it on (`resolveRepair` in `agents.ts`).
- An orchestrator without a tester never has anything tested. No agent specialises in broken functions.
- A decoration earned with a trophy waits in the shop to be put out. A bought one goes into the office at once.
- Weekly rewards that nobody collected are gone when the week ends.
- A patch the player sends back does not count among an agent's failures.
- A guest whose session is gone is asked to sign in, which a guest cannot. Reloading the page starts a new company.

## Known limitations
- Firefox and Safari are untested.
- Built-in accounts have no password reset. Supabase Auth would provide one, but the game has no screen for it yet.
- On phones, the middle rings of the hardest infinite loop are about 33 px wide, below the 40 px goal.
- In the busiest offices on phones, the leftmost desks are cropped. Everybody can be reached through "Team".
- At 320 px the names of contracts are cut short.
- Signing in or out in one tab does not tell the other tabs. They notice with their next action.
- Whoever tells an agent to stop and then repairs that bug has the time since "Stop" counted, so a personal best can be missed.
- A bug held open for more than three minutes can be taken by an agent. The player's answer counts all the same if it comes first.
- Up to about 1% of repairs change nothing visible in the client's product picture.
- The request budget per player is kept per server process.
- `npm audit` lists four high-severity advisories, all in Prisma's command-line tool (`effect`, `mysql2`). They are in neither the
  server's bundle nor its traced files. The offered fix is a breaking Prisma upgrade.

## Performance (production build, `npx tsx scripts/perf.ts`)

| | This computer | CPU slowed 4x |
|---|---|---|
| First visit playable | about 0.4 s | about 1.5 s |
| Downloaded | 452 KB | 452 KB |
| Frame while scrubbing, median | 3.6 ms | 10.7 ms |
| 95% of frames under | 3.7 ms | 21.4 ms |
| Worst frame (at the first touch) | 125 ms | 161 ms |

Untouched screens, share of the main thread at 280 Hz: office 3 to 7%, code screen 2 to 60% depending on the puzzle that lies open.
A 60 Hz screen draws far fewer frames and should need less; that was not measured. Memory stays at 9 MB after 24 trips round all
screens.

## Economy
Results and method are in [ECONOMY](ECONOMY.md). In short, after 30 simulated days: active player level 100, automation-focused 69, casual 34.
No standstill for automation and casual players (at most 41 minutes of play between purchases). The active player saves for up to seven hours of play at level 86.

## Recommended next
See the end of the [roadmap](DEVELOPMENT_ROADMAP.md). First: let a few people play the first ten minutes, with sound on.
