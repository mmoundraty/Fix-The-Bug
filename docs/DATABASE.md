# Database

PostgreSQL through Prisma 7. Schema with comments: `prisma/schema.prisma`. Migrations: `prisma/migrations`. Seed: `prisma/seed.ts`
(copies the definition tables from the config, safe to repeat).

- `User`, `Session`, `RateLimit`: accounts. Sessions store a hash of the token and are renewed while somebody plays. With
  Supabase Auth, `User` holds its id only (`authId`); the email address and the password stay there.
- `PlayerProfile` is the root of everything a player owns and the row that is locked. `PlayerProgression`, `PlayerWallet`,
  `PlayerSettings`, `TutorialProgress` are one-to-one with it.
- `PlayerContract` → `ProjectFile`, `BugInstance` → `BugRepair`.
- `PlayerAgent` → `AgentAssignment`. Agents who leave get `leftAt`; the row stays because old repairs refer to it.
- `PlayerEquipment`, `OfficeUpgrade`, `PlayerAchievement`, `BugMastery`, `PersonalRecord`, `WeeklyChallenge`.
- `EconomyTransaction`: every change of money with the balance after it. `GameplayEvent`: analytics.
- `*Definition`, `Achievement`: reference data.

**Guards that hold even if the code is wrong:** money and tokens can never be negative; level stays within 1 to 100; one repair
per bug; one live assignment per bug; one player per user.

Local: `npm run dev` runs a bundled PostgreSQL on 127.0.0.1:54329 with data in `.data/pg`. New migration: change the schema, then `npm run db:migrate`.
Every `db:` command works on that local database only. With a hosted `DATABASE_URL` in `.env` it stops with an error, and a hosted
`DIRECT_URL` is ignored. The exception is `npm run db:deploy`, which is meant for it.
