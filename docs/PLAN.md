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

Multiplayer, accounts, backend, replays, tiers 1 and above, other eras' themes, hints, and the GPU and FPGA editors. Do not build them. Do keep the seams described in CLAUDE.md (pure core, `OP_SPEC` table, theme tokens) so they can be added later.

## Decisions for the owner (ask, do not guess)

- Licence.

## Decisions made

- **No public release with a single-player mode** (owner, 2026-12-11). Duel Core is a multiplayer game. Phase 1's single-player mode is a development stage: Phase 2 multiplayer replaces it. Phase 1 builds may be deployed only as a private preview, and the first public release waits for multiplayer.
- **Phase 1 preview hosting: GitHub Pages** (owner, 2026-12-11). A Pages site can be opened by anyone with its URL, so the preview is unannounced rather than private: no links, listings or announcements. Deploys run only when started by hand (the `deploy` workflow), never on every push.
- **No free play** (owner, 2026-12-12). The free play bar on the level list (seed field, `RANDOM`, level picker) is removed. The seeded puzzle code it used stays, because multiplayer needs it: any seed other than `campaign` gives a fresh puzzle that is not saved (`isCampaign`, `PuzzleRef.campaignSeed`), and `src/ui/randomSeed.ts` makes match seeds. These are kept but have no UI in Phase 1.
