# Fix the Bug

A browser game: PowerWash Simulator meets an incremental tycoon, set inside a code editor. The player scrubs
corrupted code clean, repairs bugs with tactile minigames, ships projects, then hires simulated AI agents until the
company runs itself. **It is a video game that happens to take place in a code editor, never a dashboard.** The
moment that matters most is broken becoming whole.

## Commands
```
npm run dev               # starts embedded Postgres, migrates, seeds, runs Next on :3000. No setup needed
npm run typecheck | lint | test:unit | test:integration | test:e2e
npm run sim               # 30-day economy simulation using the real game engine
npx tsx scripts/shot.ts "route=lab/office|out=a.png" "stage=level=30|nav=team|out=b.png"   # screenshots; starts its own server
```
This is Next.js 16.5: read `node_modules/next/dist/docs/` before relying on memory of its APIs.

## How it fits together
- `src/game/` is the pure core: config tables, puzzles, engine. No React, DOM, Node, `Date.now()` or `Math.random()`.
  Time and randomness are passed in, so the server, the client, the tests and the economy simulator share one implementation.
- `src/server/` is the shell: lock the player row, load the world, settle elapsed time, run one command, save, return a snapshot.
- `src/stores/game.ts` holds the latest server snapshot and sends commands. The client animates; the server decides.
- `src/features/*` are the screens and minigames. `src/lib/` holds audio, particles and drag helpers.
- `docs/ARCHITECTURE.md` lists every folder, who owns which state, what each error means, and the places that need care. Read it
  before touching the store, the agents or the server. `docs/TESTING.md` says what to run for which change.

## Rules
- The browser is untrusted. Rewards, prices, timers and agent outcomes are computed on the server only.
- Balance numbers live in `src/game/config/`, nowhere else.
- Every command can be repeated without harm. The page repeats them after a lost answer, so a new one must stay that way.
- What the player is looking at (open bug, receipt, urgent job, sheets) lives in the store, never in a component.
- Puzzles are generated from a seed. Each one has `generate`, `validate` and `solve`, and a test proves every seed is solvable.
- Never show progress that did not happen. Agent activity on screen comes from a real assignment.
- A fixed bug leaves a test behind that fails without the fix.
- No new dependencies unless a few lines cannot do the job. No abstraction with one user. Comments say why, not what.

## Deciding what the game does
Please the player, keep it stupid simple, make it very satisfying and very engaging. In doubt, take the choice that rewards the
player, needs no new screen or setting, and shows what happened.

## Look and feel
- Tokens are in `src/app/globals.css`. Clean is deep navy, cool and crisp. Dirt is warm rust and maroon pixels (`rot-1..5`).
- Green = repaired, red = broken, amber = warning, violet = AI agents, blue = data flow, gold = money.
- Anything pressable is a `.keycap`. HUD text and numbers use `.hud` (Departure Mono, pixel). Sentences use Onest. Code uses JetBrains Mono.
- Icons come from `src/components/icons.tsx` (pixel icons). Never emoji.
- No glassmorphism, no neon glow, no decorative gradients, no walls of rounded cards.
- Copy is short, plain and dry-witted. Sentence case. A button says exactly what it does.

## Motion
- React to pointer-down immediately, never after a server call. No animation may block the next input.
- Hover 80 ms, grab 100 ms, snap 180 ms with about 8% overshoot, panels 200-300 ms. Ease out. Exits faster than entrances.
- Animate `transform` and `opacity` only. Anything that runs per frame writes to refs or canvas, never React state.
- Pause loops when hidden or idle, also while a sheet covers them (`unseen` in `src/lib/motion.ts`). Never more than three flashes per second.
- `html[data-motion="reduced"]` turns CSS motion off globally; JS and canvas motion must check it through `prefersReducedMotion()` in `src/lib/motion.ts`. Shakes and hops go through `nudge`, which does.
- Sound goes through `audio.sfx(name)` only. The list of names is in `src/lib/audio/types.ts`.

## Mindset
A task is not complete simply because the requested implementation works. Every implementation must be clean, maintainable, type-safe, independently reviewed, and regression-tested. All previously verified functionality must remain intact. Agents must not introduce technical debt for convenience, and no changes may be deployed until the required quality gates pass.