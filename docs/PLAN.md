# Plan

Phase 1 (single-player MVP, M0 to M7) is done. Phase 2 (multiplayer, P0 to P8) is below it.

# Phase 1 plan: single-player MVP

Goal: a playable single-player game with 9 tier 0 levels in the terminal interface, built on a deterministic core that Phase 2 can run on a server unchanged.

Work through the milestones in order. Each ends with `pnpm typecheck && pnpm test && pnpm build` passing and a commit (or pull request) for that milestone.

## M0: Scaffold

- Vite + React 18 + TypeScript (strict), pnpm, ESLint, Vitest, fast-check.
- Folders: `src/core/` (engine), `src/worker/` (Web Worker entry), `src/ui/` (React), `src/ui/themes/`.
- ESLint `no-restricted-imports` rule: `src/core/**` may not import `react`, `react-dom`, or anything under `src/ui/` or `src/worker/`.
- ESLint rule or test that fails if `Math.random` or `Date` appears in `src/core/`.
- GitHub Actions workflow running typecheck, lint, test, and build on push.

**Done when:** `pnpm dev` shows a placeholder page and CI is green.

## M1: ISA, interpreter, assembler, scoring

- `src/core/isa.ts`: types and the `OP_SPEC` table from ISA.md.
- `src/core/machine.ts`: `initialMachine(input)`, pure `step(machine, program)`, `run(program, input, cap)`.
- `src/core/assembler.ts`: `assemble(text) -> { program } | { errors }` and `disassemble(program) -> text`.
- `src/core/edit.ts`: `insertAfter`, `remove`, `move`, `setOperand`, all with jump-target remapping as defined in ISA.md.
- `src/core/score.ts`: run a program against a list of tests; return pass or first failure, and cycles, size, cost.

**Done when:**
- The worked example in ISA.md gives exactly 21 cycles, size 4, cost 4.
- Unit tests cover every instruction, wraparound at both ends, halting on empty `IN`, running past the end, `HALT`, and the cycle cap.
- Property test: `assemble(disassemble(p))` equals `p` for random valid programs.
- Property test: random edit sequences never leave an invalid jump target.

## M2: Generator

- `src/core/rng.ts`: `cyrb128` and `sfc32`, integer-only API.
- `src/core/generator/`: maps, structures, levels 1 to 9, and test generation exactly as in GENERATOR.md.
- `pnpm gen --level 3 --seed foo` script that prints a puzzle (spec, example, reference program, par) for inspection.

**Done when:** every test listed under "Required tests" in GENERATOR.md exists and passes.

## M3: Submission runner

- `src/worker/submit.worker.ts`: receives `{ program, tests }`, runs them in order, posts progress per test, and stops at the first failure.
- `src/ui/runner.ts`: promise-based wrapper with cancellation.

**Done when:** a program with an infinite loop returns `timeout` without freezing the page, and progress messages arrive per test.

## M4: Interface shell and theme

- `rev0` theme as CSS custom properties, the VT323 font, and screen effects (UI.md), all switchable off.
- Screens: Boot, Level list, Puzzle (layout only, using a fixed puzzle), Result, Settings. Simple in-app screen state; no router library.

**Done when:** every screen renders at 1440 × 900 and stays usable at 1280 × 720. Screen effects turn off under reduced motion.

## M5: Editor and debugger

- Mouse-first editor exactly as in UI.md: select, palette insert, clickable operand fields with number entry, breakpoints, move, delete, drag to reorder.
- Machine pane and tapes driven by real machine state.
- Step, step back, run and pause at the chosen speed, reset.

**Done when:** starting from an empty program, the level 1 puzzle can be solved entirely with the mouse, and the debugger shows the correct path, values, and tape status at every step.

## M6: Submission, results, and progress

- `RUN WITHOUT DEBUGGER` flow with progress, failure handling (failing test becomes the example), and the Result screen with par ratios.
- Level unlocking, best scores, best program, and failure counts saved in `localStorage`.
- ~~Free play with a seed field and a random seed button.~~ Built, then removed (see "Decisions made").

**Done when:** all 9 campaign levels can be played in order and progress survives a reload.

## M7: Polish and release

- Settings screen complete. Optional sound (UI.md).
- Text view (stretch).
- PWA: manifest and offline caching (`vite-plugin-pwa`).
- Accessibility pass: every control is a real button, has a visible focus state, and meets contrast. Click targets at least 44 px.
- Deploy as a static site to GitHub Pages, as an unannounced preview (see "Decisions made" below).

**Done when:** the game installs as a PWA, works offline, and a new player can finish level 1 without instructions.

## Out of scope for Phase 1

(Phase 2, below, now covers multiplayer, accounts, a backend and replays of the opponent's program.)


Multiplayer, accounts, backend, replays, tiers 1 and above, other eras' themes, hints, and the GPU and FPGA editors. Do not build them. Do keep the seams described in CLAUDE.md (pure core, `OP_SPEC` table, theme tokens) so they can be added later.

## Decisions for the owner (ask, do not guess)

- Licence.

## Decisions made

- **No public release with a single-player mode** (owner, 2026-12-11). Duel Core is a multiplayer game. Phase 1's single-player mode is a development stage: Phase 2 multiplayer replaces it. Phase 1 builds may be deployed only as a private preview, and the first public release waits for multiplayer.
- **Phase 1 preview hosting: GitHub Pages** (owner, 2026-12-11). A Pages site can be opened by anyone with its URL, so the preview is unannounced rather than private: no links, listings or announcements. Deploys run only when started by hand (the `deploy` workflow), never on every push.
- **No free play** (owner, 2026-12-12). The free play bar on the level list (seed field, `RANDOM`, level picker) is removed. The seeded puzzle code it used stays, because multiplayer needs it: any seed other than `campaign` gives a fresh puzzle that is not saved (`isCampaign`, `PuzzleRef.campaignSeed`), and `src/ui/randomSeed.ts` makes match seeds. These are kept but have no UI in Phase 1.

# Phase 2 plan: asynchronous head-to-head

Goal: two signed-in players play a whole tier 0 campaign against each other, level by level, in their own time. The server checks every program. Single player shrinks to a 3-level offline tutorial.

## Match rules

1. **A match is a campaign.** Both players start at tier 0, level 1, and play the levels in order (`levelSequence(tier)`). When later tiers exist, the match carries on into them.
2. **Fresh puzzles every match.** The server rolls a random match seed (`crypto.randomBytes`). Level n is `generatePuzzle({ level: n, campaignSeed: matchSeed })`, so both players get the same puzzle and no two matches are alike.
3. **A mode for each level,** picked deterministically from the match seed (`levelMode`). Both players see it on the ticket before they start.
   - **Race:** fewest cycles wins (total over the 21 tests).
   - **Golf:** fewest instructions wins.
   - **Budget:** lowest cost wins.

   A tie on the mode's metric goes to the others in the order cycles, size, cost. A tie on all three is a draw.
4. **Practice is free, lock-in is final.**
   - `RUN WITHOUT DEBUGGER` runs the hidden tests locally as often as the player likes, and counts for nothing.
   - `LOCK IN` sends the program text to the server, which assembles it, regenerates the puzzle and re-runs all 21 tests.
   - One lock-in per player per level. It must pass, and a failing program is refused while the player keeps editing.
5. **Own pace.** A player moves to the next level as soon as they lock in, so one player can be several levels ahead.
6. **Reveal.** A level's result appears only when both players have locked it in: both sets of metrics, the winner, and the opponent's program. Until then the server returns nothing about the opponent's attempt at that level beyond the fact that they have locked in.
7. **Points.** A level is worth 1 to its winner, or ½ each for a draw. The certification level is worth 2. The higher total after the last level wins the match.
8. **Resigning** ends the match at once, and the opponent wins. There is no timer in Phase 2.
9. **Invites.**
   - The creator gets a one-time invite link to share however they like.
   - The first signed-in player who opens it and accepts becomes the opponent.
   - There's no matchmaking with strangers.
10. **Preview access.** The server is reachable from the internet through the Tailscale Funnel, so sign-in is limited to an allowlist of GitHub and Google accounts (`ALLOWED_USERS` in `.env`). This keeps the "no public release yet" decision.

## Architecture

- **Server:** `server/` is a Node 22 TypeScript app (run with `tsx`) using Hono on `@hono/node-server` and the built-in `node:sqlite`.
  - It serves the built client (`dist/`) and `/api/*` from one origin, the Funnel URL.
  - The GitHub Pages build has no server: there, `Start Multiplayer` stays greyed out, and Pages stays a tutorial-only preview.
- **Auth:**
  - GitHub and Google OAuth through the `arctic` library.
  - A `sessions` table and an HTTP-only, `Secure`, `SameSite=Lax` session cookie.
  - The database stores only the provider, the provider's user ID, a display name and an avatar URL.
- **Verification:** the server assembles the program, regenerates the level from the match seed and runs `runTests` from `src/core/score.ts` on all 21 tests. It runs inline rather than in a worker thread: the 100,000-cycle cap per test bounds a run (21 tests to the cap take about 100 ms), and each player locks in each level only once.
- **Updates:** the client polls the match while its screen is open (every 10 s, and whenever the tab regains focus). There are no WebSockets.

### Data model

| Table | Columns |
| --- | --- |
| `users` | id, provider, provider_user_id, display_name, avatar_url, created_at |
| `sessions` | id, user_id, expires_at |
| `matches` | id, seed, created_by, opponent, state (`invited`, `active`, `finished`), invite_token, winner (NULL for a draw), resigned_by, created_at, finished_at |
| `submissions` | match_id, user_id, tier, level, mode, program, total_cycles, test_count, size, cost, locked_at. One row per player per level. |

### API (JSON, under `/api`)

| Route | Purpose |
| --- | --- |
| `GET /health` | Server and database check. |
| `GET /auth/:provider` and `GET /auth/:provider/callback` | OAuth sign-in for `github` or `google`. |
| `POST /auth/signout` | End the session. |
| `GET /me` | The signed-in player, or 401. |
| `GET /matches` | The player's matches. |
| `POST /matches` | Create a match, returning its invite link. |
| `GET /invites/:token` | What the invite is (who sent it). |
| `POST /invites/:token/accept` | Join as the opponent. |
| `GET /matches/:id` | Seed, players, each level's mode, who has locked in what, and the revealed results. |
| `POST /matches/:id/levels/:tier/:level/lock` | Lock in a program (`{ program }` as assembly text). The server verifies it before recording. |
| `POST /matches/:id/resign` | Resign. |
| `DELETE /matches/:id` | Withdraw your own open invite. |

## Milestones

Each milestone is one pull request, merged once CI is green.

### P0: Docs and scope

CLAUDE.md scope becomes Phase 2, and this section exists. **Done when:** the docs agree with each other.

### P1: Tutorial

- `Start Single Player` becomes `Tutorial`: tier 0 levels 1, 3 and 4 with the `campaign` seed, saved locally, with no best scores and no hardware intro.
- The hardware intro moves to the start of a match.

**Done when:** the menu shows `Tutorial` and a greyed `Start Multiplayer`, and all checks pass.

### P2: Core match logic

`src/core/match.ts`: `levelMode`, `compareResults`, `levelPoints`, `matchScore` and `levelSequence`. Tests come first, including a property test that every mode comes up often.

**Done when:** tests pass, and the existing core rules and golden puzzles are unchanged.

### P3: Server skeleton

- `server/` with Hono, `node:sqlite` migrations for the tables above, static serving of `dist/` with an SPA fallback, `GET /api/health`, and `pnpm server`.
- Server tests run against an in-memory database.
- A dev proxy from Vite to `/api`.
- `docs/SERVER.md`: running locally.

**Done when:** `pnpm build && pnpm server` serves the game on localhost, and CI runs the server tests.

### P4: Sign-in

- GitHub and Google OAuth, sessions, the allowlist, `GET /me` and sign-out.
- A BIOS-style sign-in screen, reached from `Start Multiplayer`.

The owner registers the OAuth apps and puts their secrets in `.env`.

**Done when:** sign-in works with both providers on localhost, and an account not on the allowlist is refused.

### P5: Invites and lobby

- Create a match, share the invite link, accept it, and list your matches.
- A "Matches" screen.

**Done when:** two accounts in two browsers can create and accept a match.

### P6: Play, lock in, verify, reveal

- The match screen shows both players' progress level by level.
- A level plays like the tutorial, with the mode on the ticket and a `LOCK IN` action.
- The server re-runs the program, and the reveal appears once both players are in. Then the player moves on to the next level.

**Done when:**
- Two accounts play a whole tier 0 match end to end.
- A failing or invented program posted straight to the lock-in route is refused.

### P7: Match end

The final standings screen, resigning, and finished matches in the list.

**Done when:** a match finishes or is resigned, and both players see the result.

### P8: Run it on the Funnel

`docs/SERVER.md` covers:
- setting up the OAuth apps, with callback URLs on the Funnel host;
- the `.env` file;
- `tailscale funnel`;
- backing up the SQLite file.

The owner turns on the Funnel.

**Done when:** a real match is played over the Funnel URL.

## Out of scope for Phase 2

Tiers 1 and above, other eras' themes, Draft/Contention/Core War modes, matchmaking with strangers, timers, chat, hints, and a public release.
