# Interface: Phase 1 (rev 0 terminal)

The whole game is drawn as one CRT terminal screen. Everything is clickable; nothing requires the keyboard.

## Theme tokens: `rev0`

Apply as CSS custom properties on the root element. Components use only these variables.

| Token | Value | Use |
| --- | --- | --- |
| `--bezel` | `#1A1A17` | Page background around the screen |
| `--bezel-edge` | `#262622` | 10 px ring around the screen |
| `--screen-bg` | `radial-gradient(ellipse at center, #0A120D 0%, #050806 70%, #020302 100%)` | Screen |
| `--fg` | `#8FDCA4` | All text, borders of active things, inverse-video fills |
| `--fg-inverse` | `#050806` | Text on inverse-video fills |
| `--line` | `#2F5A3C` | Pane borders, palette key borders |
| `--muted` | `#5E9A70` | Hints and locked features (meets 4.5:1 on the screen background) |
| `--select` | `rgba(143,220,164,.14)` | Selected program line |
| `--glow` | `0 0 6px rgba(143,220,164,.28)` | `text-shadow` on all text |
| `--font` | `'VT323', monospace` (Google Fonts) | Everything, 24 px base |

Screen effects, all disabled under `prefers-reduced-motion` and by a Settings toggle:

- Scanlines: `repeating-linear-gradient(180deg, rgba(0,0,0,.18) 0 2px, transparent 2px 4px)` overlay with `pointer-events: none`.
- Vignette: `inset 0 0 120px rgba(0,0,0,.75)` overlay.
- Flicker: opacity between 0.97 and 1 on a 0.15 s loop.

Keep it soft. No harsh neon, no strong bloom.

Hover and focus on any clickable element: inverse video (background `--fg`, text `--fg-inverse`, no glow). Visible focus ring for keyboard users.

## Screens

1. **Boot:** a 2000s PC BIOS self test in the IBM VGA 8x16 font, on black, outside the terminal (about 3 seconds). Then `Duel Core` lifts out of the processor line and grows to fill the screen, turning the theme's text colour, holds for 2 seconds and fades to the setup menu. A click during the self test jumps to the grow; a click after that goes straight to the menu. With reduced motion the lines appear at once and the title appears full size without growing. Shown once per session. The font is credited on the Settings screen (CC BY-SA 4.0).
2. **Setup menu:** the game's home, styled as a 2000s BIOS setup utility (blue, VGA font, double-line frame, red highlight bar, help box at the bottom). Left column: `Start Multiplayer` (leads to the network logon; greyed out when the game server does not answer, as on the GitHub Pages build, and clicking it then says it is not installed) and `Tutorial` (leads straight to the tutorial's level list). Right column: the settings (`Screen Effects`, `Run Speed`, `Sound`, each changed by clicking), `Reset Progress` (with a Yes/No confirmation box) and `Credits`. Pointing at or focusing an item explains it in the help box. After the boot has been seen this session, the game opens here.
3. **Network logon:** the multiplayer sign-in, in the same BIOS style as the setup menu, one column. Signed out: `LOG ON WITH GITHUB` and `LOG ON WITH GOOGLE` (only those the server has set up), each a full-page trip to the provider and back, plus `DEV LOGON` players on a local test server. Signed in: `LOGGED ON AS <NAME>`, `MATCHES` and `LOG OFF`. `BACK` returns to the menu. Coming back from a provider, the help box says if the account was refused (not on the preview's allowlist) or the sign-in failed.
4. **Matches:** in the terminal. The player's matches, newest first: `VS <RIVAL>` or `INVITE OPEN: NO RIVAL YET`, with the state (`WAITING`, `ACTIVE`) or, once finished, the result (`WON`, `LOST`, `DRAW`). Clicking a started match opens it. `NEW MATCH` creates one and shows its one-time invite link (kept as typed, not upper case) with `COPY LINK` and `WITHDRAW`; clicking an open invite shows its link again. The list refreshes every 10 seconds and when the tab regains focus, so an accepted invite shows up. `[MENU]` returns to the setup menu.
5. **Invite:** opened from an invite link (`/?invite=…`). `<NAME> CHALLENGES YOU TO A MATCH`, then `ACCEPT CHALLENGE`, or `LOG ON` first when signed out (the invite is kept through the trip to GitHub or Google and shown again on return). Says so when the link is your own, or has been used or withdrawn.
6. **Match:** in the terminal. Header: `VS <RIVAL>: <YOUR POINTS>–<THEIRS>` (half points as ½). A line saying how many levels the rival has locked in, or the match result once it is over. Every level of the match in order: number, title, mode (`RACE`, `GOLF`, `BUDGET`, with `×2` on the certification level), `<RIVAL>: IN` when they have locked it in and you have not, and a status: `PLAY` (your next level), `WAITING` (you are in, they are not), `WON`, `LOST`, `DRAW`, or `LOCKED` (not reached yet). A result row opens the reveal. `PLAY LEVEL NN`, `[RESIGN]` and `[MATCHES]` at the bottom. `[RESIGN]` asks first in the status line (`YES, RESIGN` / `NO, PLAY ON`, the safe choice focused), then shows the final standings. Once the match is over the top line gives the verdict and `FINAL STANDINGS` appears. Refreshes every 10 seconds and on focus.
7. **Reveal:** a level both players have locked in. The ticket and mode, `YOU WIN THIS LEVEL` / `<RIVAL> WINS THIS LEVEL` / `A DRAW` with the points, a table of cycles, size and cost for both players with the mode's metric marked, and both programs side by side. `NEXT LEVEL` (your next level, if any) and `[MATCH]`.
8. **Final standings:** a finished match. Header `FINAL STANDINGS`. The verdict in inverse video (`YOU WIN THE MATCH`, `<RIVAL> WINS THE MATCH`, `THE MATCH IS DRAWN`, with `: YOU RESIGNED` or `: <RIVAL> RESIGNED`), both totals, then a table of every level: title, mode, result (`WON`, `LOST`, `DRAW`, `NOT PLAYED`) and each player's points, with totals. `LEVEL BY LEVEL` (the match screen) and `[MATCHES]`.
9. **Hardware intro:** shown when you first open a match's first level in a session (the tutorial skips it). The continue button says `CONTINUE TO LEVEL 1` and `[BACK]` returns to the match. Names the tier (`HARDWARE TIER 1 OF 12`, `BARE METAL`), shows a wireframe drawing of a period computer installation that draws itself in, lists the tier's operations and spec, and explains that each level is a task to pass before the next one opens. Buttons: `[BACK]` (menu) and `CONTINUE TO LEVELS`.
10. **Level list (tutorial):** the 3 tutorial levels (tier 0 levels 1, 3 and 4, campaign seed) as terminal lines: number, title, par cycles, status (`LOCKED`, `OPEN`, `PASSED`). They unlock in order. No best scores: scores matter in matches. Also `[MENU]` back to the setup menu. (There is no free play: see PLAN.md "Decisions made".)
11. **Puzzle:** see below. Matches `docs/reference/rev0-terminal-mockup.dc.html`.
12. **Result:** after a passing submission. Shows cycles, size, and cost, each with par and ratio. A `CERTIFIED` stamp on the certification level. Buttons: `RETRY FOR A BETTER SCORE`, `NEXT LEVEL`, `LEVEL LIST`. In a match the run is practice: the heading adds `(PRACTICE RUN)`, a line gives the mode and says lock-in is final, and the buttons are `LOCK IN`, `KEEP IMPROVING` and `[MATCH]`. A refused lock-in says why (the failing test, or the assembler's message). After lock-in the reveal opens if the rival is already in; otherwise the match screen says you are waiting.
13. **Settings:** reached from the puzzle screen; the same settings as the setup menu. Screen effects on or off, run speed, reset progress (with confirmation).

## Puzzle screen layout

Top to bottom inside the screen:

1. **Header:** game and tier title in inverse video on the left. In the tutorial the right side shows `TUTORIAL`; in a match, `VS <RIVAL>`, and `[LEVELS]` becomes `[MATCH]`. In a match the ticket line also shows the mode and its rule in inverse video, such as `GOLF: FEWEST INSTRUCTIONS WINS`.
2. **Ticket line:** `TICKET 0042: <SPEC>`, `PAR: <cycles>`.
3. **Three panes:**
   - **Program** (about 410 px): the editor.
   - **Machine** (flexible): text-art block diagram of IN, A, B, ALU, and OUT, with the clock, as in the mockup. The data path used by the current instruction is drawn with `=====>`, other paths with `----->`. The ALU shows the current operation. Locked hardware is listed in muted text (`MEMORY: LOCKED UNTIL REV 2`).
   - **Tapes** (about 250 px): two boxes side by side. `IN` is its own list, read in order. `OUT` and `WANT` share the second box and are compared line by line, and a note under the boxes says so. They are separate boxes because many puzzles give more or fewer outputs than inputs, so IN must not look paired with them. Consumed inputs are marked. Each output shows `OK` or `!!` against the expected value, and the first mismatch is highlighted.
4. **Instruction palette:** one key per unlocked instruction, then muted text for locked ones, then `MOVE ^`, `MOVE V`, `DELETE`.
5. **Status bar:** `CYCLE`, `PC`, `SIZE`, status text, then `[STEP]`, `[STEP BACK]`, `[RUN]`/`[PAUSE]`, `[RESET]`, and `[RUN WITHOUT DEBUGGER]` in inverse video.

## Editor behaviour (mouse first)

- Click a line to select it. The selected line has the `--select` background.
- Click a palette key to insert that instruction **after** the selected line (or at the end if nothing is selected). New instructions get default operands: `IN A`, `OUT A`, `MOV A, 1`, `ADD A, A`, `SUB A, 1`, `JMP` to the first line, `JZ A` / `JNZ A` to the first line, `HALT`.
- Each operand is shown as a bracketed field: `[A]`, `[1]`, `[@01]`. Clicking cycles through valid values:
  - registers: `A`, `B`
  - sources: one click opens a small number entry at once (click-to-type, with on-screen `+1`, `-1`, `+10`, `-10` buttons so the mouse alone can set any value, and `A` and `B` buttons to use a register instead). Cancel leaves the value unchanged.
  - jump targets: each line number in turn, plus `END`
- Click the gutter dot to toggle a breakpoint (`.` off, `*` on). `RUN` pauses when the next instruction is a breakpoint.
- `MOVE ^` / `MOVE V` / `DELETE` act on the selected line. Jump targets are remapped as defined in ISA.md.
- Lines can also be dragged to reorder (pointer events, works with touch).
- Any edit resets the machine to the start.
- **Text view (stretch goal):** a toggle that swaps the program pane for a plain text area using the ISA.md syntax, with inline assembler errors. Switching back re-parses; on error, stay in text view.
- Optional keyboard shortcuts: S step, R run or pause, Delete, arrow keys to move the selection. Never required.

## Debugger and submission

- The machine runs against the puzzle's **example** test while debugging. Run speed is adjustable (Settings).
- `STEP BACK` restores the previous machine state from a history of up to 10,000 states.
- When the example halts with correct output, the status reads `PASSES EXAMPLE: NOW RUN WITHOUT DEBUGGER`.
- `RUN WITHOUT DEBUGGER` sends the program and the puzzle's 21 tests to a Web Worker. Show a short terminal-style progress line (`TEST 07/21 OK`) as results come back. On the first failure, stop, load that test as the new visible example, show the failure reason in the status bar, and count a failed submission. On a full pass, go to the Result screen.

## Sound (optional, off by default)

Soft relay click per step, a low beep on failure, a short chime on pass. Use Web Audio with generated tones, no audio files.

## Persistence

`localStorage` key `duelcore.v1`: per level best cycles, size, cost, the best program, failed-submission count, and passed flag; settings; and the `GENERATOR_VERSION` the progress was saved under. When that version differs from the current one, the puzzles have been rerolled: passed levels stay passed, but best scores and best programs are dropped. Wrap every read and write in try/catch and fall back to in-memory state.
