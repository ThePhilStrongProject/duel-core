# Duel Core: brief (summary)

Context for the whole project. Phase 1 builds only a small part of this.

## The game

Two players write assembly for the same tiny CPU to solve the same puzzle. Each puzzle is an input stream and an expected output stream with a one-line spec. Players are scored on:

- **Cycles:** mean clock cycles across all tests (speed).
- **Size:** number of instructions.
- **Cost:** sum of instruction cost weights.

Each puzzle has a par for each metric, taken from the generator's reference solution. Scores show as a ratio of par.

## Core loop

1. The debugger is the default view. The player edits code and steps through it against one visible example.
2. When ready, they press **Run without debugger**. The program runs at full speed against hidden tests.
3. Pass: the level is complete and scores are recorded. Fail: the failing test is loaded into the debugger as the new visible example.

## Hardware tiers (12)

| Tier | Name | Adds | Interface era |
| --- | --- | --- | --- |
| 0 | Bare Metal | Registers A, B; 9 instructions | 1970s terminal, soft green on black |
| 1 | Comparator | Register C; compare-and-jump, NEG | 1970s terminal, split panes |
| 2 | Memory | Register D; 16 memory cells; LOAD, STORE | 1980s text UI |
| 3 | Stack | PUSH, POP, CALL, RET | 1980s text UI with mouse |
| 4 | ALU | Bitwise, shifts, MUL, DIV, MOD | Early 1990s desktop |
| 5 | Pipeline | Branch and load-use penalties | Late 1990s desktop |
| 6 | Cache | 256 cells, cache hit and miss timing | 2000s |
| 7 | Dual Core | Second core, shared memory, XCHG, CORE | 2010s flat dark UI |
| 8 | Von Neumann | Code in shared memory | 2010s flat dark UI |
| 9 | GPU | 16 lanes in lockstep, LANE, BAR | Modern |
| 10 | FPGA | Configure logic cells and wire them (last real tier) | Present day |
| 11 | Cloud LLM | Satirical epilogue: no CPU, just a chat box (see below) | Present day, chat app |

Tiers 0 to 10 each have 8 generated levels plus a fixed certification level (99 levels in total).

### Tier 11: Cloud LLM (satire)

A joke epilogue after the FPGA. The "hardware" is a chat box. The player wins by copying the puzzle's question and pasting it in. The interface then whirs away for a while: it counts tokens, shows a running bill, and makes satirical statements in the voice of an over-confident assistant. Then it hands over the whole answer. The joke is the contrast with ten tiers of earning every cycle.

- It's **purely simulated and scripted**. No real model and no network call is involved, which keeps the "No AI anywhere" decision below intact.
- It mocks the general trope of cloud AI assistants, not any real product, company or person, and uses no one else's branding.
- Still open: how many levels it has, how it is scored (if at all), and whether it appears in multiplayer.

## Decisions already made

- No AI anywhere in puzzle generation, checking, or scoring. Everything is deterministic.
- Procedural puzzles are built from primitives with known implementations, so every puzzle is solvable and has a par.
- Mouse first in every era. Typing assembly is an optional shortcut.
- The interface is themed by era. Layout zones (program, machine, tapes, controls) and controls never move between eras.
- Multiplayer is asynchronous: both players solve the same seed in their own time; results are revealed when both have submitted. The server re-runs every submission.
- Hints (future) cost score, not money. The pseudocode hint is generated from the reference solution, so it needs no AI.

## Roadmap

1. **Single-player MVP (this phase):** tier 0, debugger-first editor, generator, scoring, 9 levels.
2. Async head-to-head: accounts, invites, Race and Golf modes, server verification, replays.
3. Tiers 1 to 4, Draft mode.
4. Tiers 5 and 6 (timing).
5. Tiers 7 to 10, Contention and Core War modes, random mode per round.
6. Hints.
7. Tier 11, Cloud LLM: the satirical epilogue.
