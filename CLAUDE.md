# Duel Core

Browser game: two players write assembly for the same tiny CPU to solve the same procedurally generated puzzle. Fewest cycles (or smallest program, or lowest cost) wins. The CPU gains hardware across 11 tiers (plus a 12th, satirical "Cloud LLM" epilogue), and the interface moves forward through computing eras with it, starting as a 1970s terminal.

**Current scope: Phase 2.** Asynchronous head-to-head matches on hardware tier 0, with a small Node server, GitHub/Google sign-in, and a 3-level offline tutorial in place of the single-player campaign. Still no other tiers or eras. See `docs/PLAN.md` (Phase 1 is done; work through the Phase 2 milestones in order).

## Read before working

| File | What it defines |
| --- | --- |
| `docs/BRIEF.md` | Vision, full roadmap, and decisions already made. Context only; do not build beyond Phase 2. |
| `docs/ISA.md` | Machine model, tier 0 instructions, cycle and cost weights, text syntax, program data model. **Authoritative.** |
| `docs/GENERATOR.md` | Procedural puzzle generator, seeds, tests, par, and the 9 tier 0 levels. **Authoritative.** |
| `docs/UI.md` | Screens, mouse-first editor behaviour, and the terminal theme tokens. |
| `docs/PLAN.md` | Milestones with acceptance criteria, Phase 1 (done) and Phase 2 (match rules, API, data model). Work through them in order. |
| `docs/SERVER.md` | Running the server, its configuration, and putting it on the Tailscale Funnel (from P3). |
| `docs/reference/rev0-terminal-mockup.dc.html` | Design mockup of the puzzle screen. A design-tool file, not runnable here. Use it for layout, wording, and editor behaviour. |

If the docs conflict, ISA.md and GENERATOR.md win over UI.md, and all docs win over the mockup.

## Stack

- TypeScript (strict), Vite, React 18, pnpm.
- Vitest for unit and property tests (fast-check for property tests).
- Plain CSS with custom properties for theming. No CSS framework.
- Tutorial progress saved to `localStorage`, wrapped in try/catch.
- Server (`server/`, from Phase 2): Node 22 + TypeScript run with `tsx`, Hono, and the built-in `node:sqlite`. It serves the built client and `/api/*` from one origin.

## Architecture rules

- `src/core/` is the game engine: ISA, assembler, interpreter, generator, scoring, RNG, match rules. It must not import React, the DOM, Node APIs, or anything from `src/ui/` or `server/`. The server runs it unchanged.
- The server is the authority: it re-runs every locked-in program from the match seed before recording it, and never reveals an opponent's result for a level until both players have locked in.
- Secrets (OAuth client secrets, session keys) live only in a git-ignored `.env`. Never commit them or paste them into chat.
- Core code is **deterministic**: no `Math.random`, no `Date`, no floating point in simulation or generation. All randomness comes from the seeded RNG in `src/core/rng.ts`.
- `GENERATOR_VERSION` lives in `src/core/generator/version.ts`. Any change that alters generated puzzles for an existing seed must bump it. Golden tests enforce this.
- The interpreter is a pure `step(machine, program, input) -> machine` function. The UI never mutates machine state directly.
- Submissions run in a Web Worker so a long run never blocks the page.
- Themes are sets of CSS custom properties plus fonts, applied at the root. Components never hard-code era colours. Only the `rev0` theme exists in Phase 1, but nothing should assume it is the only one.

## Conventions

- British English in all user-facing text and docs.
- All user-facing text in the terminal theme is upper case (done in CSS with `text-transform`, not in strings).
- Every interaction must work with the mouse alone. Keyboard shortcuts are optional extras. Click targets are at least 44 px.
- Respect `prefers-reduced-motion`: disable flicker, glow pulsing, and animated transitions.
- Tests live next to the code they test as `*.test.ts`.
- Small, focused commits. One milestone per pull request.

## Commands

```
pnpm install
pnpm dev          # local dev server
pnpm test         # vitest, all tests
pnpm typecheck    # tsc --noEmit
pnpm lint         # eslint
pnpm build        # production build
pnpm server       # API + built client on http://localhost:8787 (from P3)
pnpm backup       # copy the server database to backups/ (docs/SERVER.md)
```

Run `pnpm typecheck && pnpm test` before every commit.
