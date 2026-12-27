# Fix the Bug

A browser game about repairing broken software. Scrub corrupted code clean, repair fifteen kinds of bug by hand, ship
projects, buy better tools, hire AI agents, and end up running a company that fixes itself. No programming knowledge needed.

## Play it locally

Needs Node 22.15 or newer. No database, Docker or account required.

```
npm install
npm run dev
```

Open http://localhost:3000. The first start creates a real PostgreSQL in `.data/`, migrates and seeds it.
`npm run db:reset` starts over with an empty database. `npm run db:stop` stops the database, which otherwise keeps running.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server with its own database |
| `npm run build`, then `npm run preview` | Production build, served locally |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run test:unit` | Engine, puzzles, previews, audio, the browser's store |
| `npm run test:integration` | The server against a real PostgreSQL |
| `npm run test:e2e` | Builds, then plays the game in Chrome |
| `npm run sim` | Thirty days of three kinds of player, using the real engine |
| `npm run funnel` | Where players stop, from the analytics table |

## Where things are

`src/game` rules and numbers · `src/server` database and accounts · `src/features` screens and minigames ·
`src/lib` audio, particles, dragging · `tests` · `docs` · `references` research notes.

Start with [ARCHITECTURE](docs/ARCHITECTURE.md) and [GAME_DESIGN](docs/GAME_DESIGN.md). To put it online, see
[DEPLOYMENT](docs/DEPLOYMENT.md). What was tested and what was not is in [QA_REPORT](docs/QA_REPORT.md),
what the clean-up of December 2026 changed in [CLEANUP_REPORT](docs/CLEANUP_REPORT.md).
