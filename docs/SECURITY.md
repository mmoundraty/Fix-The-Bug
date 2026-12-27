# Security

The browser is untrusted. It sends intentions ("here is my answer to bug X"), never results.

| Threat | Answer |
|---|---|
| Made-up rewards | Pay, XP and prices are computed on the server. No command carries an amount |
| Fake or instant repairs | The bug must be open and claimed, the answer must solve the regenerated puzzle, and a minimum time must have passed since it was opened and since the last repair, so opening many at once gains nothing |
| Paying twice | Row lock per player, repeatable commands, unique repair per bug |
| Racing purchases, negative balance | Same lock, plus a database check |
| Changed device clock | Only the database clock is used |
| Someone else's things | Everything is loaded through the session's own player. Answers of the API are never stored by browsers or proxies |
| Double offline earnings | `settledAt` moves in the same transaction that pays |
| Forged requests | Same-origin check, JSON only, SameSite=Lax and HttpOnly cookies, with Supabase as well |
| Password guessing | scrypt hashes, rate limits stored in PostgreSQL, per address and per account |
| Stolen sessions | The database holds a hash of the token, never the token. Signing in or out ends it, and so does half a year to a year without a visit |
| Floods | Reading stops after 32 KB, command budget and a single queue per player (per server process) |
| Injected script | Content Security Policy (the page may only talk to its own server), no user HTML, no code execution. All code on screen is fictional text |
| Tests and tools reaching real data | The `db:` commands except `db:deploy`, the tests and the script that stages players touch the local database only. The tests ignore Supabase settings |

**Known limits.** A bot that solves puzzles at human speed cannot be told from a player; the minimum times bound what it gains.
The policy allows inline scripts because Next.js needs them without per-request rendering. The command budget is per process.
Somebody who keeps guessing the password for an email address keeps its owner from signing in on a new device, for ten minutes
at a time; whoever is signed in already does not notice. Visitors are told apart by `X-Forwarded-For`, so the proxy has to set it.

Analytics hold a player id, event name, level and game facts. No address, device or browser details. The records behind the rate
limits hold network and email addresses and are deleted after a day.
