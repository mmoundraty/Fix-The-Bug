# Security

The browser is untrusted. It sends intentions ("here is my answer to bug X"), never results.

| Threat | Answer |
|---|---|
| Made-up rewards | Pay, XP and prices are computed on the server. No command carries an amount |
| Fake or instant repairs | The bug must be open and claimed, the answer must solve the regenerated puzzle, and a minimum time must have passed |
| Paying twice | Row lock per player, repeatable commands, unique repair per bug |
| Racing purchases, negative balance | Same lock, plus a database check |
| Changed device clock | Only the database clock is used |
| Someone else's things | Everything is loaded through the session's own player |
| Double offline earnings | `settledAt` moves in the same transaction that pays |
| Forged requests | Same-origin check, JSON only, SameSite=Lax and HttpOnly cookies |
| Password guessing | scrypt hashes, rate limits stored in PostgreSQL |
| Floods | 32 KB body limit, command budget per player (per server process) |
| Injected script | Content Security Policy, no user HTML, no code execution. All code on screen is fictional text |

**Known limits.** A bot that solves puzzles at human speed cannot be told from a player; the minimum times bound what it gains.
The policy allows inline scripts because Next.js needs them without per-request rendering. The command budget is per process.

Analytics hold a player id, event name, level and game facts. No address, device or browser details.
