# Testing

| Suite | Covers |
|---|---|
| Unit | Engine rules, cheating attempts, agents, offline time, every puzzle generated and solved across difficulties and seeds, preview healing order, audio limits |
| Integration | Real PostgreSQL: twenty identical requests at once, racing purchases, several tabs returning, clock changes, save round trips, ledger equals wallet, players kept apart |
| Browser | Production build in Chrome: all fifteen mechanics by mouse and by touch, whole contracts at several levels, save and sign in elsewhere, two tabs, lost network, keyboard, reduced motion, five screen sizes |
| `npm run sim` | Economy over thirty days |

Minigame solvers in `tests/e2e/solvers` know the answer and act it out with real pointer input.

**Looking, not only asserting:** `scripts/shot.ts` takes screenshots of any screen as any player, for example
`npx tsx scripts/shot.ts "stage=level=30|nav=team|out=team.png"`. The browser suite leaves every screen in `.data/screens`.
Browser scripts start their own server, take turns and leave nothing running.
