# Economy

Three resources: **money** buys, **XP** unlocks, **compute tokens** limit how much agents can do at once. All numbers are in
`src/game/config`; nothing is hardcoded elsewhere.

**Prices are minutes of work.** `price(level, minutes)` is what a player of that level earns in that time, so changing income
moves every price with it. XP per level works the same way (`PACE` in `levels.ts`).

**Why nothing dominates**
- Agents earn by volume. Hands earn more per bug, speed up running agents and refund tokens.
- Agent repairs give a fifth of the XP, so automation cannot race through the levels alone.
- Old contracts pay 12% less per tier, tokens cap agent throughput, desks cap the team.
- Each step of training costs 1.75 to 2.4 times the one before, a second pair of hands 6 times.

## Simulation (`npm run sim`, real engine, 27 December 2026)

Simulated players, not people. *Active* plays 2.5 h a day, *automation* 1 h in four check-ins, *casual* 20 minutes.

| After | Active | Automation | Casual |
|---|---|---|---|
| 5 min | level 4, $1.08K | 4, $867 | 4, $801 |
| 15 min | 6, $5.37K | 6, $3.28K | 6, $4.32K |
| 30 min | 8, $15.2K | 8, $10.5K | 8, $13.3K |
| 1 h | 12, $91.0K | 11, $42.0K | 11, $61.7K |
| 3 h | 12, $91.0K | 11, $42.0K | 11, $61.7K |
| 10 h | 16, $293K | 13, $99.1K | 11, $61.7K |
| 24 h | 23, $1.81M | 15, $215K | 13, $108K |
| 7 days | 49, $320M | 29, $8.44M | 20, $731K |
| 30 days | 100, $167B | 73, $7.97B | 34, $26.0M |

Times are by the calendar, so 3 h equals 1 h: the first session is over and only a few agents worked on. Money is earned in total.

- **Share earned by hand** (active): 84% at level 5, 42% at 40, 15% at 60, 4% at 90.
- **Longest play without buying anything:** 60 minutes for automation, 41 for casual; 349 minutes for active, at level 86, saving for the last things in the game.
- The numbers grow large on purpose, as in every incremental game. Prices grow with them.

Two problems this found, now fixed: a two-week standstill around level 40 because early hires filled every desk (agents can
now leave), and automation overtaking active play once contracts were accepted automatically (agent XP was lowered).
