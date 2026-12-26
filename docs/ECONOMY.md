# Economy

Three resources: **money** buys, **XP** unlocks, **compute tokens** limit how much agents can do at once. All numbers are in
`src/game/config`; nothing is hardcoded elsewhere.

**Prices are minutes of work.** `price(level, minutes)` is what a player of that level earns in that time, so changing income
moves every price with it. XP per level works the same way (`PACE` in `levels.ts`).

**Why nothing dominates**
- Agents earn by volume. Hands earn more per bug, speed up running agents and refund tokens.
- Agent repairs give a fifth of the XP, so automation cannot race through the levels alone.
- Old contracts pay 12% less per tier, tokens cap agent throughput, desks cap the team.
- Training costs grow about threefold per step.

## Simulation (`npm run sim`, real engine, 26 December 2026)

Simulated players, not people. *Active* plays 2.5 h a day, *automation* 1 h in four check-ins, *casual* 20 minutes.

| After | Active | Automation | Casual |
|---|---|---|---|
| 5 min | level 4, $1.08K | 4, $867 | 4, $801 |
| 15 min | 6, $5.34K | 6, $3.28K | 6, $4.48K |
| 30 min | 9, $22.1K | 7, $9.46K | 8, $15.8K |
| 1 h | 13, $102K | 10, $38.5K | 12, $63.0K |
| 3 h | 13, $102K | 10, $38.5K | 12, $63.0K |
| 10 h | 16, $322K | 13, $85.5K | 12, $63.0K |
| 24 h | 23, $1.84M | 15, $198K | 13, $109K |
| 7 days | 49, $300M | 28, $7.13M | 20, $728K |
| 30 days | 100, $157B | 68, $4.65B | 34, $24.0M |

Times are by the calendar, so 3 h equals 1 h: the first session is over and only a few agents worked on. Money is earned in total.

- **Share earned by hand** (active): 84% at level 5, 47% at 40, 14% at 60, 4% at 90.
- **Longest play without buying anything:** 44 minutes for automation and casual; 363 minutes for active, at level 86, saving for the last things in the game.
- The numbers grow large on purpose, as in every incremental game. Prices grow with them.

Two problems this found, now fixed: a two-week standstill around level 40 because early hires filled every desk (agents can
now leave), and automation overtaking active play once contracts were accepted automatically (agent XP was lowered).
