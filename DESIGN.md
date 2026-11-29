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
y6    settings      merge · 2 fix rounds · theme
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
- The settings description shows the live values from `config.json` (end mode, fix rounds).
- `cg` syncs skills silently before the menu. Only its warnings show, as `! <warning>` lines above the launcher.

## Settings screen

Same header as the start screen. The rows replace the menu at y 5, one per setting, and work like Claude Code's `/config`.

```
y5   [ end mode ]   merge
y6    fix rounds    2
y7    orchestrator  opus
y8    claude coder  sonnet
y9    claude agents 3
y10   gemini coder  neon
y11   gemini bulk   hydrogen
y12
y13  ↑↓ move · enter change · esc back
```

| Element | Position  | Style                                 |
| ------- | --------- | ------------------------------------- |
| Labels  | x 3       | same pill and idle states as the menu |
| Values  | x 18      | `fg` when selected, `dim` otherwise   |
| Footer  | x 2, y 13 | `faint` key hints                     |

- **Keys:** `↑`/`↓` and `k`/`j` move and wrap around. `Enter`, `Space` and `→` cycle to the next value, `←` to the previous one. `Esc` or `q` goes back to the menu with `settings` selected.
- **claude agents** is a number with no upper limit (default 3): `Enter`, `Space` and `→` add one, `←` subtracts one, never below 1.
- Every change is saved to `~/.cg/config.json` right away. The file is only written on the first change.
- The theme is not listed here, it lives only in `config.json`.

## Implementation notes (Ink)

- Draw the wordmark one `<Text color>` per glyph (or per run of equal color). The gradient goes by column, not per letter.
- The glyphs used here (`▄ ▀ █ × · ↑ ↓ → ✓ ✗`) render reliably in Cascadia Mono. Do not add emoji or `✻`-style dingbats, which can render double-width.
- The theme name for `config.json` is `zwilling-verlauf`.
