# DESIGN.md: cg launcher

Default theme of the `cg` launcher (Ink TUI in Windows Terminal), named **Zwilling Verlauf**.
A two-letter half-block wordmark with one gradient running from Claude orange to Gemini blue, and a quiet menu where the selected item is an orange pill.

## Principles

- One effect only: the wordmark gradient. Everything else is neutral greys.
- Hierarchy comes from brightness (bright, dim, faint), not from extra colors.
- No boxes, no emoji, no animated spinners on the start screen.

## Colors

Truecolor hex. Ink/chalk falls back to 256 colors on its own when truecolor is missing.

| Token    | Hex       | Use                                                                                        |
| -------- | --------- | ------------------------------------------------------------------------------------------ |
| `orange` | `#D97757` | Pill background, first gradient stop                                                       |
| `blue`   | `#4796E4` | Last gradient stop                                                                         |
| `fg`     | `#D6D6D6` | `cg` name                                                                                  |
| `dim`    | `#7A7A7A` | Version, `claude × gemini`, idle menu items, description of the selected item, status line |
| `faint`  | `#4A4A4A` | cwd, key hints                                                                             |
| `ghost`  | `#363636` | Descriptions of idle items                                                                 |
| `ink`    | `#0C0C0C` | Pill text (Windows Terminal Campbell background)                                           |

Gradient stops: `#D97757 → #C3677F → #847ACE → #4796E4`, spread evenly across banner columns 0-10 (`t = col / 10`).
Precomputed per-column colors:

| col | 0         | 1         | 2         | 3         | 4         | 5         | 6         | 7         | 8         | 9         | 10        |
| --- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- |
| hex | `#D97757` | `#D27263` | `#CC6D6F` | `#C5697B` | `#B66B8F` | `#A471A7` | `#9176BE` | `#7E7DD0` | `#6C85D7` | `#598EDD` | `#4796E4` |

Column 5 is the gap between the letters and holds no glyph.

## Layout

52 columns × 11 rows, origin top-left, x/y in character cells.

```
y0
y1   ▄▀▀▀▀ ▄▀▀▀▀   cg 0.1.0
y2   █     █  ▀█   claude × gemini
y3   ▀▄▄▄▄ ▀▄▄▄▀   ~/code/cg_harness
y4
y5   [ start ]      open claude with the cg plugin
y6    settings      merge · review auto · 2 fix rounds
y7    sync-skills   link shared skills for both
y8    setup check   claude, agy, gh, git
y9
y10  ↑↓ move · enter select · q quit
```

| Element                  | Position      | Style                                  |
| ------------------------ | ------------- | -------------------------------------- |
| Wordmark `c`             | x 2-6, y 1-3  | gradient cols 0-4                      |
| Wordmark `g`             | x 8-12, y 1-3 | gradient cols 6-10                     |
| `cg`                     | x 16, y 1     | `fg`, bold                             |
| version                  | x 19, y 1     | `dim`                                  |
| `claude × gemini`        | x 16, y 2     | `dim`                                  |
| cwd (shortened with `~`) | x 16, y 3     | `faint`                                |
| Menu items               | y 5-8         | see states                             |
| Descriptions             | x 18          | `dim` when selected, `ghost` otherwise |
| Footer                   | x 2, y 10     | `faint` key hints, or the status line  |

Wordmark rows (spaces are empty cells, not colored):

```
c: "▄▀▀▀▀"  "█    "  "▀▄▄▄▄"
g: "▄▀▀▀▀"  "█  ▀█"  "▀▄▄▄▀"
```

## Menu states

- **Selected:** pill `<label>` starting at x 2, text `ink` and bold on `orange` background, one space of padding on each side.
- **Idle:** label at x 3 in `dim`, so the text lines up with the label inside the pill.
- **Keys:** `↑`/`↓` and `k`/`j` move and wrap around. `Enter` runs the item. `q` quits.
- **Status line:** after `Enter` the footer shows the result in `dim` for about 2.6 s, then the key hints come back:
  - start: `→ launching claude with the cg plugin…`, then claude takes over the terminal.
  - settings: no status line, opens the settings screen.
  - sync-skills: `→ synced 12 skills for claude and agy`, followed by one `! <warning>` line per warning.
  - setup check: `→ claude ✓  agy ✓  gh ✓  git ✓` (real results, `✗` for missing tools). Below it, each missing setup piece asks `<question> (y/n)` in `fg`, one at a time. The 2.6 s start after the last answer.
- The settings description shows the live values from `config.json` (end mode, review, fix rounds).
- `cg` syncs skills silently before the menu. Only its warnings show, as `! <warning>` lines above the launcher.

## Settings screen

Same header as the start screen. The rows replace the menu at y 5, one per setting, and work like Claude Code's `/config`.

```
y5   [ end mode ]   merge
y6    review        auto
y7    fix rounds    2
y8    orchestrator  opus
y9    claude coder  sonnet
y10   claude agents 3
y11   gemini coder  gemini-4-neon-high
y12   coder agents  2
y13   gemini bulk   gemini-4-hydrogen-medium
y14   bulk agents   2
y15
y16  ↑↓ move · enter change · esc back
```

| Element | Position  | Style                                 |
| ------- | --------- | ------------------------------------- |
| Labels  | x 3       | same pill and idle states as the menu |
| Values  | x 18      | `fg` when selected, `dim` otherwise   |
| Footer  | x 2, y 16 | `faint` key hints                     |

- **Keys:** `↑`/`↓` and `k`/`j` move and wrap around. `Enter`, `Space` and `→` cycle to the next value, `←` to the previous one. `Esc` or `q` goes back to the menu with `settings` selected.
- **claude agents** (default 3), **coder agents** and **bulk agents** (default 2 each) are numbers with no upper limit: `Enter`, `Space` and `→` add one, `←` subtracts one, never below 1.
- A `gemini-4-carbon-*` value is followed by ` · needs Google AI Ultra` in the same color.
- Every change is saved to `~/.cg/config.json` right away. The file is only written on the first change.

## Implementation notes (Ink)

- Draw the wordmark one `<Text color>` per glyph (or per run of equal color). The gradient goes by column, not per letter.
- The glyphs used here (`▄ ▀ █ × · ↑ ↓ → ✓ ✗`) render reliably in Cascadia Mono. Do not add emoji or `✻`-style dingbats, which can render double-width.

## Task panel (mod)

A mod in the cg plugin draws inside the official Claude Code TUI. The chat keeps Claude Code's look. Ours is limited to a pane beside the chat and one row above the prompt. Both read only `.agents/tasks/*.md` (heading `# <id>: <title>`, `Implementer:`, `Status:`) and update on their own.

### Pane

Docked to the right of the transcript, 40 columns wide (the person can drag it). Claude Code docks a pane only in its fullscreen layout from 110 columns. Below that it sits inline above the prompt and shows the same tree.

```
y0   tasks  1 of 4 done
y1
y2   T1  config parser
y3       sonnet · done
y4   T2  launcher footer
y5       gemini-coder · in progress 1 reassign
y6   T3  settings screen
y7       sonnet · fix (round 1) 2 reassign
y8   T4  setup check
y9       gemini-bulk · open     3 reassign
```

| Element              | Position      | Style                                    |
| -------------------- | ------------- | ---------------------------------------- |
| `tasks`              | x 1, y 0      | `fg`, bold                               |
| `<d> of <n> done`    | after `tasks` | `dim`                                    |
| Task id              | x 1           | `dim`                                    |
| Task title           | x 5           | `fg`, cut off with `…` at the pane edge  |
| Implementer · status | x 5, next row | implementer `dim`, status by state below |
| `reassign` button    | right edge    | plain button, digit hotkey `1`-`9`       |

Status colors (hierarchy by brightness, orange only where work is happening):

| Status          | Color                  |
| --------------- | ---------------------- |
| `in progress`   | `orange`               |
| `fix (round n)` | `orange`               |
| `review`        | `fg`                   |
| `open`          | `dim`                  |
| `done`          | `faint`, the title too |

- **reassign** shows on every task that is not `done`. Pressing it (click, or its digit while the pane has focus) submits the prompt ``Reassign task `<id>` to <target>.`` to Opus, where the target is the other side: `sonnet` → `gemini-coder`, `gemini-coder`/`gemini-bulk` → `sonnet`. The panel itself changes no file.
- **Empty:** without `.agents/tasks/` or with no task in it, the pane shows one `dim` line: `no tasks yet · /cg:go plans them`.
- **Opening:** at session start the pane opens unasked, which Claude Code honors from 144 columns (110 once the person has had it open). `/cg-panel` opens and closes it at any width (mod commands cannot contain `:`).

### Row above the prompt

One line, only while at least one task is not `done`:

```
cg  4 tasks · 1 at gemini-coder · 1 in fix · 1 open
```

- `cg` in `fg` bold, the rest `dim`, parts joined with `·`.
- Parts in this order, each left out at zero: `<n> tasks` (`1 task`), `<k> at <implementer>` per implementer with a task `in progress`, `<r> in review`, `<f> in fix`, `<o> open`.

### Setup check

When the installed Claude Code is too old for mods, the setup check adds one `! claude <version> cannot run the cg panel (needs <min>), skills and /cg:go still work` line. The minimum version is pinned while building.
