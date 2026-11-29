# AGENTS.md

## Project

cg-harness lets Claude and Gemini work together inside the official Claude Code: Opus orchestrates, Gemini joins through the official `agy` CLI. Our own code is only the `cg` launcher (TypeScript + Ink) plus plugin files (skills, rules as Markdown). The launcher never talks to a model and never touches credentials.

The launcher's look and layout are specified in [DESIGN.md](DESIGN.md). Follow it exactly.

## Commands

- `npm run check`: Biome lint/format check and `tsc --noEmit`. Must pass before every commit.
- `npm test`: unit tests (`node --test`).
- `npm run build`: compile `src/` to `dist/`.
- `npm run fix`: apply Biome format and lint fixes.

## Code rules

- Everything in this repo is English: code, docs, commit messages.
- Comments only when the _why_ is not clear from the code. No what-comments, no mandatory docstrings, no commented-out code.
- No unused abstractions, no scaffolding "for later", no placeholder files.
- `ponytail:` comments are allowed to mark a deliberate shortcut and its upgrade path.
- Strict TypeScript. No `any`, `@ts-ignore` or `biome-ignore` without a reason next to it.
- Do not add a `GEMINI.md`; it can shadow this file. All agent rules live here.
