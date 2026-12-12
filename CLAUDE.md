# Duel Core

Browser game: two players write assembly for the same tiny CPU to solve the same procedurally generated puzzle. Fewest cycles (or smallest program, or lowest cost) wins. The CPU gains hardware across 11 tiers (plus a 12th, satirical "Cloud LLM" epilogue), and the interface moves forward through computing eras with it, starting as a 1970s terminal.

**Current scope: Phase 1 only.** Single player, hardware tier 0, terminal interface. No backend, no multiplayer, no other tiers. See `docs/PLAN.md`.

## Read before working

| File | What it defines |
| --- | --- |
| `docs/BRIEF.md` | Vision, full roadmap, and decisions already made. Context only; do not build beyond Phase 1. |
| `docs/ISA.md` | Machine model, tier 0 instructions, cycle and cost weights, text syntax, program data model. **Authoritative.** |
| `docs/GENERATOR.md` | Procedural puzzle generator, seeds, tests, par, and the 9 tier 0 levels. **Authoritative.** |
| `docs/UI.md` | Screens, mouse-first editor behaviour, and the terminal theme tokens. |
| `docs/PLAN.md` | Milestones with acceptance criteria. Work through them in order. |
| `docs/reference/rev0-terminal-mockup.dc.html` | Design mockup of the puzzle screen. A design-tool file, not runnable here. Use it for layout, wording, and editor behaviour. |

If the docs conflict, ISA.md and GENERATOR.md win over UI.md, and all docs win over the mockup.

## Stack

- TypeScript (strict), Vite, React 18, pnpm.
- Vitest for unit and property tests (fast-check for property tests).
- Plain CSS with custom properties for theming. No CSS framework.
- No backend in Phase 1. Progress saved to `localStorage`, wrapped in try/catch.

## Architecture rules

- `src/core/` is the game engine: ISA, assembler, interpreter, generator, scoring, RNG. It must not import React, the DOM, or anything from `src/ui/`. It will later run on a server unchanged.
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
```

Run `pnpm typecheck && pnpm test` before every commit.
