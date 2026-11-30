# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Website: Astro with Starlight for docs, static, in `site/` with its own `package.json`, hosted on Cloudflare Pages. Interactive parts are Astro components with vanilla JS, no React.

## Users

Developers who already work in Claude Code and also have a Gemini subscription through Google's `agy` CLI, from either side equally: Claude Code users who want Gemini to code alongside, and Gemini users who want Opus to orchestrate. They work in a terminal, on their own repos, and judge tools by what they do to their workflow and their usage limits.

## Product Purpose

cg-harness makes Claude and Gemini one team inside the official, unmodified Claude Code. Opus plans a task, splits it into packages, and Sonnet subagents and Gemini code them in parallel git worktrees. Opus reviews every diff and merges. Success: a user types `/cg:go <task>` and gets reviewed, merged work built by both models.

## Positioning

Two models, one team. It is not a new agent or a new TUI: it is a plugin plus a small launcher (`cg`) for the official Claude Code. The launcher never talks to a model and never touches credentials; everyone uses their own subscriptions.

## Operating Context

- `cg` opens a launcher menu: start, settings, sync-skills, setup check.
- `/cg:go <task>` runs check, plan, build, review, fix, merge.
- Work packages live as Markdown files in `.agents/tasks/`, one branch `cg/<id>` and one worktree each.
- A task panel mod inside Claude Code shows each package, its implementer and status.
- Skills are shared between Claude Code and agy through `~/.cg/`.
- Requirements: Node, Claude Code, git, `agy` logged in once; `gh` only for the `pr` end mode.

## Capabilities and Constraints

- Gemini is switched off until Google confirms that calling `agy` from other tools is allowed; Sonnet takes its roles until then. The site goes live together with the public release.
- Not on npm yet. Planned install: `curl -fsSL https://cg-harness.com/install.sh | sh`, `irm https://cg-harness.com/install.ps1 | iex`, `npm i -g cg-harness`, `pnpm add -g cg-harness`, `bun add -g cg-harness`.
- Site pages: Home, Docs (Starlight), Changelog. English only.

## Brand Commitments

- Name `cg` / cg-harness. Wordmark: two-letter half-block pixel `cg` with one gradient from Claude orange `#D97757` to Gemini blue `#4796E4` (`assets/cg-wordmark.svg`, DESIGN.md "Zwilling Verlauf").
- The website keeps the launcher's color scheme and design language (user requirement).
- Voice: plain, short, technical. No marketing speak, no hype.
- Must not feel like a generic AI template, and must not feel dry: it may have personality (reference: pi.dev).

## Evidence on Hand

- README text, launcher screens and task panel specs in DESIGN.md, the wordmark SVG.
- No users, testimonials, benchmarks, stars or download numbers exist. Do not invent any.

## Product Principles

1. Official tools stay untouched: we add a plugin and a launcher, nothing more.
2. Never touch credentials or talk to a model from our own code.
3. Opus stays in charge: every package is reviewed before it is merged.
4. Show the real thing (the real launcher, the real panel) instead of describing it.
