# Clean-up and bug report

26 December 2026. All of it is on the branch `cleanup-and-bugfixes`. `main` is untouched, nothing was pushed or deployed.

## In short

- **The game was built well.** It mostly follows its own rules, so it got repairs and small clean-ups, not a rewrite.
- **129 bugs were found and fixed**, 10 of them serious, none critical. All of them are older than this work. It also caused seven
  bugs of its own, of which one small one is left: see [regressions](#regressions-caused-by-this-work).
- **Looks, prices, rewards, routes and the shape of the API are the same,** apart from what was a bug. Old and new version were compared
  pixel by pixel, and with random commands. Because long nights now pay what they should, players earn more reputation than before.
- **Some things could not be tested here:** real phones, Safari, Firefox, a real Supabase project, the sound, and people.
- **Eight questions about the game were left open here.** They were decided and built afterwards, on 27 December 2026: see [QA_REPORT](QA_REPORT.md).

---

# Part 1. Engineering report

## What was wrong with the structure

| Problem | What it caused | What was done |
|---|---|---|
| What the player is looking at (receipt, urgent job, night report, agent file) was split between the store and single components | Most of the bugs in the interface: empty receipts, lost jobs, buttons that did nothing | The store owns all of it (`40e2f75`) |
| Refused commands asked for the truth outside the command queue | Old answers overwrote newer ones | Everything goes through one queue (`4e9b30a`) |
| Puzzles were tied to things that change while they are open: lists, positions, positions on screen | Puzzles restarted, held pieces were dropped or drifted | Fixed identity, measured fresh (`bce3459`, `3617516`, `a6b5dc0`) |
| A long night was paid by a shortened calculation that did not know about newer features | Lost reputation, training and statistics | The shortcut covers everything (`72c1df2`), and the docs warn about it |
| About fifty balance numbers stood in the engine, some twice | Page and server could disagree | All in `src/game/config` (`0e0b4cf`) |
| Local database commands believed the settings for production | Tests could have changed production | They only accept the local database (`bd9d6eb`, `1793ea4`) |
| An outage and "signed out" looked the same | Guests could lose their company | Told apart, answered with 503 and repeated (`4171430`, `0f8f30d`) |
| Layouts were only checked for a page that is too wide | Content cut off inside the screens stayed unnoticed | The tests look inside (`283233b`) |

There are no circular imports, no `any`, no `@ts-ignore`, no debug output and no unused dependencies, and there were none before
except one import cycle that was avoided along the way.

## What changed

| | Files changed, lines |
|---|---|
| Source (`src`) | 118 files, +1,525 −971 |
| of it: screens and puzzles (`src/features`, `src/components`, `src/lib`, `src/stores`) | 87 files, +1,067 −716 |
| of it: rules of the game (`src/game`) | 19 files, +297 −211 |
| of it: server and pages (`src/server`, `src/app`) | 12 files, +161 −44 |
| Tests (`tests`) | 20 files, +1,985 −25 |
| Documentation (`docs`, `README.md`, `CLAUDE.md`), without this report | 15 files, +217 −76 |

- **Refactoring** (10 commits): balance numbers in the config, shared helpers instead of five copies, colours and formulas written down once, options
  nobody used removed, exports only where needed, `src/lib` no longer knows about the game.
- **Proof that refactoring changed nothing:** 77,250 random commands left the same worlds and events, bit by bit. 7.7 million combinations of
  agents have the same powers. 342 pictures of the offices are the same byte by byte. The thirty day simulation printed the same tables.
- **Removed after checking that nothing reads it:** a text per kind of bug, a style, a getter, a line flash that never played, two class names
  that never existed, the office's unused options, needless exports.
- **Kept on purpose:** 13 icons and one sound without a use (a set to choose from), and the command `assign_bug`, which the page does not use
  but which belongs to the API.
- **Dependencies:** none added, removed or upgraded. The minimum version of Node is now stated correctly (22.15).
- **Database:** no change to the schema, no migration.

## Speed

Same computer, same players, old and new in turns.

| | Before | After |
|---|---|---|
| First visit playable | 0.43–0.51 s | 0.35–0.40 s |
| First visit playable, CPU slowed 4x | 1.2–1.7 s | 1.3–1.6 s |
| Downloaded on the first visit | 452 KB | 452 KB |
| Scripts and styles, unpacked | 1,271 KB | 1,282 KB (+0.9%) |
| Frame while scrubbing, median / 95% | 3.6 / 3.7 ms | 3.6 / 3.7 ms |
| Untouched code screen, share of the main thread (median of 6) | 27% | 25% |
| Answer to a command at level 8 / 30 / 90, median | 50 / 20 / 22 ms | 42 / 19 / 21 ms |
| A 14 hour night of 24 agents, calculated | 0.94 s | 0.65 s |
| Memory after 24 trips round all screens | 9.3 MB | 9.3 MB |
| Requests in 15 s while an urgent call rings | 12 | 0 |

The differences in time are within what repeated runs vary by. The last row is a fixed bug.

## Tests

| | Before | After |
|---|---|---|
| Unit | 138 passed | 213 passed |
| Integration (real PostgreSQL) | 11 passed | 34 passed |
| Browser | **41 passed, 3 failed** | 83 passed |
| Types, lint | clean, 1 warning | clean |

105 of the 129 bugs have a test in the same commit. The others were checked by hand or by a script, mostly small visual things.

## In the browser

- Robots that press everything at random, alone, in two tabs, and with a network that keeps failing: the money on screen, on the server and
  after a reload always agreed.
- All fifteen puzzles by mouse, by touch, through a pane 180 px high, and after turning the phone with a piece in hand.
- 17 window sizes from 320 to 2560 px, all screens.
- Every screen, dialog and puzzle once in development mode: no warning from React, no hydration error.

## Looks compared

The same player at the same moment in both versions, 23 screens in three sizes and 33 puzzles and pictures in two:

- **Desktop and laptop:** the same pixel by pixel, except "a industry" → "an industry" and single pixels at the edge of letters.
- **Phone:** the contract board and the career page differ. Both were repaired on purpose.
- **Puzzles:** those that move by themselves differ as much as the old version differs from itself. The others are the same.

## Security

Nothing critical. No secrets in the repository or its history, players are kept apart, prices and rewards are computed on the server.

Fixed:

- A script could hand in 122 repairs after six seconds (`7f55cf2`)
- A malformed origin was answered with 500 and a stack trace in the log (`fd613c7`)
- Bodies of any size were read into memory before the limit applied (`fd613c7`)
- With Supabase, scripts and plain http could read the session cookie (`5333a75`)
- Rate-limit records stayed for ever (`78e0097`)
- A made-up address of 11 KB gave an error (`78e0097`)
- A handmade request made the server draw a closed test page, 3.5 MB each (`6262c7a`)
- API answers could be stored by browsers and proxies (`5d62791`)

Left as they are: `npm audit` names four packages of Prisma's command-line tool. They do not reach the server that players talk to, and the
offered fix is a major version. Further hardening that a public launch could use: HSTS, deleting abandoned guests and old
analytics, a time limit for idle transactions.

## Remaining debt

- The five files with the client products (`preview/*.tsx`, 540 to 800 lines) are long lists of drawings. Splitting them would not make them clearer.
- `BeforeAfter` in `delivery.tsx` writes React state while the slider moves, against the project's own rule. It is one small component. Its speed
  was not measured.
- A long night is calculated in the server process itself. The largest team costs it about 0.65 s, during which other players wait.
- The request budget per player is kept per server process, so it multiplies with the number of processes.
- The index on `PlayerProgression.level` is not used by any query.

## Going back

`git checkout main` or the tag `baseline-before-cleanup` is the state before. Every commit passes the type check by itself, and most are about one
thing only, so single ones can be taken back with `git revert`. A few fix several related bugs at once.

## Ready for production?

**For a small, private test: yes.** Nothing known stands in the way.

**For a public launch: not yet.** These come first:

1. Play it on real phones, and in Safari and Firefox.
2. Try sign-up, sign-in and sign-out with the real Supabase project.
3. Let a few people play the first ten minutes, with sound on.
4. Done on 27 December 2026: the eight open questions are decided.

---

# Part 2. Bug report

| | Critical (P0) | High (P1) | Medium (P2) | Low (P3) | Total |
|---|---|---|---|---|---|
| Found and fixed, older than this work | 0 | 10 | 50 | 69 | **129** |
| Caused by this work, fixed | 0 | 0 | 2 | 4 | 6 |
| Caused by this work, still there | 0 | 0 | 0 | 1 | 1 |

No critical or high bug that can be reproduced is known to be open. That is not a promise that there are none.

## Regressions caused by this work

Found by three independent reviews at the end, not by the tests that existed then.

| | What went wrong | Caused by | Fixed in | Test |
|---|---|---|---|---|
| P2 | Escape in an urgent job threw the job away instead of starting the puzzle over | `d47d83f` | `edddbb7` | browser |
| P2 | After the server's clock was set back, every repair was refused until it had caught up | `7f55cf2` | `e53a287` | unit |
| P3 | "Take the job" and verdicts on patches left up to 0.4 s late, and were lost if the page was closed in that moment | `d0a8a8a` | `fb06e6c` | browser |
| P3 | Signing up again with another password was reported as saved | `740c574` | `8f9dbec` | integration |
| P3 | A repair begun before the clock was set back left a best time below zero | `e53a287` | `e407fbe` | unit |
| P3 | A repeated sign-up whose answers were lost twice left the browser signed out | `8f9dbec` | `1b2aa4d` | integration |
| P3 | Whoever tells an agent to stop and then repairs that bug has the time since "Stop" counted for their personal best | `5ae9fae` | **open** | – |

The last one costs at most a personal best. Telling the two kinds of reservation apart needs a new column in the database, which it is not worth.

## Every bug

"Test" names the kind of test that was added in the same commit.

### Puzzles and the work in hand

| | What went wrong | Why | Commit | Test |
|---|---|---|---|---|
| P1 | A bug that turned up in the open file restarted the puzzle in hand | The list of known bugs was part of the puzzle's identity on screen | `bce3459` | browser |
| P1 | A bug that turned up above the open one made the player drop the piece in hand | The code between two bugs was matched by position | `3617516` | unit |
| P1 | Escape in mid-stroke or a refused answer left the first block looking clean but broken, with nothing to press | The bug was let go before its repair was sent | `a23777f` | unit, browser |
| P1 | The sorting puzzle could become unsolvable | One record could be filed twice, by mouse and number key or by two fingers | `1b01bf1` | browser |
| P2 | An urgent job was lost when another screen covered it | The job was drawn only while nothing covered it | `ebc15ee` | browser |
| P3 | A job finished too late said "is back up" and paid nothing |  | `ebc15ee` | browser |
| P2 | The combo bar showed 29 seconds for every bug, the server gives 21.5 to 41 | The page had its own idea of how long a streak lasts | `cfb005e` | unit |
| P2 | Keys went to the work behind an urgent job | An urgent job was not treated as a dialog | `d47d83f` | browser |
| P2 | Escape closed the hidden bug instead of the job |  | `d47d83f` | browser |
| P2 | Fast typing lost characters and did nothing in urgent jobs | Input was ignored while a piece was landing | `6105209` | browser |
| P3 | With strong magnets a tap chose the wrong gap |  | `6105209` | browser |
| P2 | The brush drifted off when the code scrolled or a second finger came | Positions were measured once, at the press; no key handling at all | `8829d2e` | browser |
| P2 | Corrupted code could not be repaired from the keyboard |  | `8829d2e` | browser |
| P2 | A second finger, a right click or a release outside the window left pieces hanging | Every pointer was taken for the one that holds the piece | `ff4d694` | browser |
| P2 | A piece at the edge was out of reach once the window became narrower | The place was kept in pixels | `9c273b4` | browser |
| P2 | Held cables and workers drifted while the page scrolled | The hand was compared with positions measured at the press | `a6b5dc0` | browser |
| P2 | Quick presses on the assembly line were lost | Presses during a 170 ms flight were thrown away | `8703052` | browser |
| P2 | Carrying a piece out and back counted as a tap | A tap was recognised by where the pointer went up | `5e7a0e5` | browser |
| P3 | With strong magnets a tap could seat a package |  | `5e7a0e5` | browser |
| P3 | A package moved with the arrow keys stayed hovering |  | `5e7a0e5` | browser |
| P2 | Enter on a part of a puzzle left the puzzle and lost the work | Enter is also the key for the next bug | `60b3978` | – |
| P2 | Covered puzzles went on moving, humming and sparking on top of the screen in front | Loops only looked at the browser tab, not at what covered them | `22d0e65` | browser |
| P3 | "Less motion" was ignored in many places | Movement started by scripts did not look at the setting | `2b36320` | – |
| P3 | The hum of a machine did not come back | The level was set once, when the puzzle opened | `2be9036` | – |
| P3 | A cable counted as plugged in while its plug was moved elsewhere | Four separate small faults | `1a5b0e9` | – |
| P3 | A second finger left a copy of a code slab floating over the page |  | `1a5b0e9` | – |
| P3 | The product stood 9 px beside its step, and holding Enter swapped parts back and forth |  | `1a5b0e9` | – |
| P3 | Turning a phone put the welding torch out while it was still drawn |  | `1a5b0e9` | – |
| P3 | Generated code used `export` as a name and `price` twice | Word lists and one time limit were not thought through | `f8d538d` | unit |
| P3 | The minimum time for missing characters ignored what tools fill in |  | `f8d538d` | unit |
| P3 | Brackets typed with the Option key were refused |  | `f8d538d` | unit |
| P3 | Particles were blurred on dense screens | The canvas ignored pixel density and was looked up once | `d02f5c3` | – |
| P3 | Particles vanished for good when their canvas was replaced |  | `d02f5c3` | – |
| P3 | One interface piece counted twice when mouse and key moved it together | Nothing kept a second hand off a piece that was already held | `2e2c2bf` | browser |
| P3 | Two fingers on one cartridge put it in and took it out again |  | `2e2c2bf` | browser |
| P3 | Of two thumbs on one joint, lifting one ended the weld |  | `2e2c2bf` | browser |

### Screens and controls

| | What went wrong | Why | Commit | Test |
|---|---|---|---|---|
| P1 | No way back to the code once the open contract was gone | What the player is looking at was split between the store and single components | `40e2f75` | unit, browser |
| P2 | A lost answer left an empty receipt that could not be closed |  | `40e2f75` | unit, browser |
| P2 | The shop opened underneath a receipt |  | `40e2f75` | unit, browser |
| P2 | Pressing "Code" while already there threw the puzzle in hand away |  | `40e2f75` | unit, browser |
| P3 | A delivery could be celebrated twice |  | `40e2f75` | unit, browser |
| P3 | A bug an agent had finished stayed open |  | `40e2f75` | unit, browser |
| P1 | "Is it any good?" threw the agent's patch away | The press also reached the code underneath | `abaaf50` | unit, browser |
| P2 | Work waiting for a verdict was handed out as the next bug |  | `abaaf50` | unit, browser |
| P2 | On touch screens every scroll that began on broken code picked that bug up |  | `abaaf50` | unit, browser |
| P2 | On slow connections money came back and repaired bugs broke again for a while | After a refusal the page asked for the truth outside its queue | `4e9b30a` | unit |
| P2 | After one server error an idle page never synchronised again |  | `4e9b30a` | unit |
| P2 | An open urgent call made the page ask the server every 1.2 seconds | A moment in the past was taken for "something is due now" | `71bc959` | unit |
| P2 | A connection that broke in mid-answer left the page unusable | Half an answer was treated as an answer | `a8fdf45` | unit |
| P2 | "Deliver" flashed up too early after a test run | The answer and the walk along the lights did not wait for each other | `f1056ea` | unit, browser |
| P2 | The lights judged bugs by how things stood at the start |  | `f1056ea` | unit, browser |
| P2 | The jump to the next bug ignored what the player did meanwhile |  | `f1056ea` | unit, browser |
| P2 | No top bar after skipping the intro, so no settings and no sign-in | The bar waited for a first repair | `83c12f6` | browser |
| P2 | The last button was cut off between 760 and 800 px |  | `83c12f6` | browser |
| P3 | Screen readers heard numbers without names |  | `83c12f6` | browser |
| P2 | One lost puzzle file ended in the browser's error page | A failed download was final | `3ced2e7` | browser |
| P2 | A double click dropped a contract or asked for new offers twice | Two presses, two orders | `d0a8a8a` | browser |
| P3 | Stamps vanished before anybody could see them |  | `d0a8a8a` | browser |
| P3 | The fuse of an urgent job burned faster than its clock | The start was measured again every second | `06ec402` | browser |
| P3 | Closing an agent's file or the away report sent keyboard users to the top of the page | Only the large screens handed the focus back | `d57b5f3` | browser |
| P3 | A volume set just before leaving was lost | Changes were sent late, and answers moved the faders | `be4a012` | browser |
| P3 | Faders jumped back while being dragged |  | `be4a012` | browser |
| P3 | No sound after a quick return to the page |  | `be4a012` | browser |
| P3 | Agents gave wrong reasons for being idle | Reasons were guessed from the token counter | `a36d89e` | – |
| P3 | Theme and less motion came one frame late | Applied in an effect after painting | `247ead0` | – |
| P3 | An agent who left passed their mood on to the next | Matched by position in the list | `df0ec4f` | – |
| P3 | Portraits were drawn again with every tick |  | `df0ec4f` | – |
| P3 | Of two decorations switched quickly only one counted | Both presses started from the same list | `f7adf1f` | – |
| P3 | The before and after slider followed the mouse without a button held | One flag had two meanings | `d1d19b4` | – |
| P3 | 999,999 read as 1000K | Rounding, grammar and a wrong field | `f13b60f` | unit |
| P3 | "a industry name" |  | `f13b60f` | unit |
| P3 | A promotion named the wrong level |  | `f13b60f` | unit |
| P3 | "Sign in" did not put the cursor into the email field | The sheet took the focus from the form inside it | `373bb7a` | browser |
| P3 | Escape did not close the night report once the focus had left it | The page did not know that the report was on top | `edddbb7` | browser |
| P3 | Closing an agent's file opened from the desk left the keyboard nowhere | The place to return to was looked up too late | `a6b32a3` | browser |

### Small screens

| | What went wrong | Why | Commit | Test |
|---|---|---|---|---|
| P1 | Below about 1260 px half of the career page was out of reach, weekly rewards included | A grid column took the width of its widest child, and the page hides what is cut off | `283233b` | browser |
| P2 | On a phone held sideways the code was 0 to 1 px high | The code got what was left below everything else | `1aae2b7` | – |
| P2 | Puzzles taller than their window could not be finished by touch | Nothing moved the page while a piece was held | `1aed62d` | browser |
| P2 | At 320 px a newcomer got stuck at 94% of the first puzzle | Part of the dirt lay outside | `2e01232` | browser |
| P3 | On phones the note on the contract board pushed "New offers" under "esc" | The note could shrink to one word per line | `53876a2` | – |
| P3 | In low windows the status pane was drawn across the bar below | No scrolling in the side panes | `cdb1c0d` | – |

### Agents, pay and time

| | What went wrong | Why | Commit | Test |
|---|---|---|---|---|
| P1 | After long nights big teams lost about three quarters of their reputation and training | Past 5,000 events only money, XP, repairs and contracts were added up | `72c1df2` | unit |
| P2 | Compute tokens were lost when a contract was called off | Only single cancellations gave a refund | `411af7c` | unit |
| P2 | With compute short, the same agents kept losing their turn: up to 281 minutes | Two things shared one counter | `e03fa78` | unit |
| P2 | An agent told to stop started the same bug again | The bug was free again within the same command | `5ae9fae` | unit |
| P2 | Approving a patch ignored the limits on new bugs | The rules were only applied to agents, not to the player's verdict | `df8b15f` | unit |
| P2 | Switching on automatic approval left the waiting patches where they were | Only new patches were looked at | `fd17bf7` | unit |
| P2 | A script could hand in 122 repairs after six seconds (security) | The minimum time counted from opening a bug | `7f55cf2` | unit |
| P2 | Closing a background tab used up the report about the time away | A closing page was treated like an open one | `4b9ea1b` | unit |
| P3 | Batch repair skipped bugs forgotten in a closed tab | A claim never ran out for this tool | `e2daf3f` | unit |
| P3 | An urgent call could ring the second a player without a team came back | Absence was read from a report only teams get | `2c51ae5` | unit |
| P3 | Contracts taken overnight lost their time bonus | Contracts were not moved to the real clock | `d00c824` | unit |
| P3 | Extra tokens of slow jobs were missing in the statistics | Not counted | `b69653c` | – |
| P3 | XP was announced at the highest level, where there is none | Announced before the cap | `da9cfdf` | unit |
| P3 | A clock set back over midnight would have blocked saving until the next day | "Another date" was taken for "a later date" | `55e8245` | unit |
| P3 | Some daily contracts promised hidden bugs they did not have | One combination was not excluded | `bb9ddb8` | unit |
| P3 | A challenge could ask for more daily contracts than the week had days | Days left were not considered | `2dfa3d9` | unit |
| P3 | Contracts taken on a night too long to play out lost their time bonus | d00c824 had left these nights out | `73073e7` | unit |
| P3 | A weekly challenge could still ask for one daily contract too many | 2dfa3d9 counted today as a day that is left | `eed1d24` | unit |

### Server, accounts and data

| | What went wrong | Why | Commit | Test |
|---|---|---|---|---|
| P1 | With production in `.env`, local database and test commands would have changed production | Prisma prefers `DIRECT_URL`, and only `DATABASE_URL` was replaced | `bd9d6eb` | unit |
| P1 | With Supabase, a guest lost the company when a refresh failed | An outage was read as "signed out" | `0f8f30d` | integration |
| P3 | "Wrong password" during an outage |  | `0f8f30d` | integration |
| P2 | The tests would have created players in a real Supabase project | Settings from `.env` were passed on | `1793ea4` | integration |
| P2 | Every visitor, crawler and link preview became a player in the database | The first bug claims itself, which created an account | `adba77a` | unit, browser |
| P2 | A short outage undid what the player had just done | A database that is away counted as an error of ours | `4171430` | integration |
| P2 | One player's requests could keep everybody else waiting | Commands of one player held all shared connections | `10d6357` | integration |
| P2 | Players were signed out after a year although they kept playing | The end was fixed at sign-in | `5a70bd5` | integration |
| P2 | With Supabase, an address that moved to another account locked its owner out | Accounts were matched by email address | `4f01c4b` | integration |
| P2 | A malformed origin was answered with 500 and a stack trace in the log (security) | `new URL` throws; the size was checked after reading | `fd613c7` | integration |
| P2 | Bodies of any size were read into memory before the limit applied (security) |  | `fd613c7` | integration |
| P2 | With Supabase, scripts and plain http could read the session cookie (security) | Defaults of the library | `5333a75` | integration |
| P2 | After a crash the browser scripts could stop an unrelated program | Process ids are used again | `9dc40a6` | – |
| P3 | Two sign-ups for one address at once: one got an error page | Checked first, written later | `911fb4d` | browser |
| P3 | Two sign-ups at once for one guest: the last one won silently | No lock | `e7e67dd` | integration |
| P3 | A sign-up whose answer got lost was reported as a failure | A repeat was taken for a conflict | `740c574` | integration |
| P3 | Signing in ended the old session before the new one existed | Wrong order | `937e61e` | integration |
| P3 | With Supabase, signing out failed silently during an outage | Waited for the service, for all devices | `011656e` | integration |
| P3 | With Supabase, a guest was still called a guest after signing up | The flag was not updated | `151c04b` | integration |
| P3 | A pasted company name with a zero character gave an error | PostgreSQL stores no zero characters | `ec65eda` | unit |
| P3 | A puzzle left open for 25 days could not be repaired | A 32 bit column for milliseconds | `94585a4` | unit |
| P3 | Rate-limit records stayed for ever (security) | No clean-up, no length limit | `78e0097` | integration |
| P3 | A made-up address of 11 KB gave an error (security) |  | `78e0097` | integration |
| P3 | A page opened during a save could show a mixture for a moment | Fifteen reads without a common moment | `b95aa49` | integration |
| P3 | Hiring did nothing over plain http in a local network | `crypto.randomUUID` is missing there | `2e9f326` | browser |
| P3 | A handmade request made the server draw a closed test page, 3.5 MB each (security) | The guard sits in a layout, which a request can leave out | `6262c7a` | – |
| P3 | API answers could be stored by browsers and proxies (security) | Headers were not set | `5d62791` | – |
| P3 | A late answer could put a player who had just signed in into an empty company | Sign-in did not wait for the guest being created | `5920398` | browser |
| P3 | Test scripts could mistake another website on the same port for the game | Any answer was taken for ours | `def76ed` | – |
| P3 | `package.json` allowed Node versions on which the tools do not start | Wrong minimum version | `8ddf75b` | – |

## Where they came from

Most of them share a few causes. The places where they strike are listed under "Handle with care" in [ARCHITECTURE](ARCHITECTURE.md).

1. **Two owners for one fact:** store and component, page and server, engine and config.
2. **Measured once, used later:** positions, lists and answers that had changed by then.
3. **Two hands:** a second finger, or mouse and key together, on a piece that was already held.
4. **A lost answer taken for a refusal,** or an outage for "signed out".
5. **Shortcuts that did not learn about new features,** such as the calculation of long nights.

## How it was checked

- Most bugs were reproduced by a test or a script before they were fixed, a few follow from the code alone. The reviewers took 34 fixes in the
  engine and the server out again: 29 were noticed by the tests there, two by browser tests, and for two of the other three tests were added.
  The third (`5d62791`) is now covered in part.
- Three reviewers who had not written the code tried to refute the result: one compared about 98,700 random commands in the old and the new
  engine and found no difference beyond the described fixes; one played in the browser and finished all fifteen puzzles by keyboard alone;
  one repeated every check, read the commits, and built the game from a clean copy.
- They said "accept with remarks". What they found is in the tables above. Two of them then checked the fixes: the interface was accepted. In the engine and the
  accounts they found two gaps in the fixes themselves, which are closed too (`e407fbe`, `1b2aa4d`). Those last two were checked by tests only.
- Three small things from that check were left: Escape does nothing on a receipt once the focus has left it (as before this work), after an
  agent's file is closed the Team screen needs a click or Escape before the keyboard goes on, and an order waits up to 0.4 s if another one is
  just being stamped.

In simulated careers of 30 days, reputation is about 43% higher than before, because long nights now pay it, and an active player's
money about 5% higher. The money was not traced to a single fix. The levels reached are the same.

## Known and left open

Listed in [QA_REPORT](QA_REPORT.md), under "Known limitations" and "Decided on 27 December 2026".

## Not checked

Real phones and tablets, Safari and Firefox, a real Supabase project, a public server, the sound by ear, screen readers, and people playing.
