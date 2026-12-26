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

- **One command, one transaction.** `src/server/game.ts` locks the player's row, so commands from any tab or server run one at a time.
- **Commands are safe to repeat.** Buying tier 3 twice buys it once. The client retries through network trouble without special cases.
- **Time is settled, not simulated live.** Agent jobs store start, end and seed. Whenever a player is loaded, `settle` plays
  the company forward to now. No background workers exist.
- **The database clock is the only clock.**
- **Seeds are stored, content is recomputed.** Files, code and puzzles come from a seed on both sides.
- **Repairs show at once.** The client marks a bug fixed and queues the command. The server checks the actual answer with the
  same puzzle module and pays; its snapshot replaces the guess.
- **First visits need no server.** A newcomer plays a local copy of the tutorial. The first touch creates the guest account.

Adding a bug type: a puzzle in `src/game/puzzles`, a component in `src/features/minigames`, a solver in `tests/e2e/solvers`
and a row in `src/game/config/bugs.ts`. Rules are in [BUG_TYPES](BUG_TYPES.md).
