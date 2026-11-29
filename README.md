# cg-harness

![The cg launcher start screen: a half-block "cg" wordmark with a gradient from Claude orange to Gemini blue, above the menu start, settings, sync-skills and setup check](assets/cg-launcher.svg)

Claude and Gemini work together inside the unmodified official Claude Code. Opus orchestrates, Sonnet subagents and Gemini (through Google's official `agy` CLI) code in parallel git worktrees, and Opus reviews and merges the result.

The project ships only a Claude Code plugin (skills and a mod with a task panel) and the `cg` launcher. It never talks to a model itself and never touches credentials. Everyone uses their own subscriptions.

## Status

- **Gemini is disabled for now.** It stays off until Google confirms that calling `agy` from other tools is allowed (announcement expected early December 2026). Until then Sonnet takes all Gemini roles, including cross-reviews. The Gemini settings are stored but have no effect yet.
- **Private repo, not on npm yet.** Install from source (see [Install](#install)). Once published, `npm install -g cg-harness` replaces the clone and build steps.

## How it works

| Role         | Who              | Job                                                     |
| ------------ | ---------------- | ------------------------------------------------------- |
| Orchestrator | Opus             | Clarifies, plans, splits into packages, reviews, merges |
| Coder        | Sonnet subagents | Implement packages, one git worktree each               |
| Coder        | Gemini via `agy` | Same, in parallel with Sonnet (disabled for now)        |

A task is split into small packages. Each package is a Markdown file in `.agents/tasks/`, built on its own branch `cg/<id>` in its own worktree under `.agents/worktrees/<id>`. Opus reviews every package, sends findings back to the author for a limited number of fix rounds, and merges approved packages.

What is in the repo:

| Part          | Where     | What it does                                                                                                               |
| ------------- | --------- | -------------------------------------------------------------------------------------------------------------------------- |
| `cg` launcher | `src/`    | Terminal menu: starts Claude Code with the plugin, settings, skill sync, setup check                                       |
| `cg` plugin   | `plugin/` | Skills `/cg:go`, `/cg:grilling`, `/cg:spec-driven-development`, `/cg:planning-and-task-breakdown`, plus the task panel mod |

## Requirements

| Tool        | Version / notes                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------ |
| Node.js     | 24 (what CI runs on; `package.json` sets no `engines` field)                                     |
| Claude Code | `claude` on the PATH. The task panel needs 2.1.332 or newer, skills and `/cg:go` work without it |
| `agy`       | On the PATH and logged in once interactively. Not used until Gemini is enabled                   |
| `git`       | Always (worktrees, and `cg skills add` clones with it)                                           |
| `gh`        | Only for the `pr` end mode                                                                       |

The 2.1.332 minimum is the version the panel was built and tested on. It is not confirmed to be the oldest that runs mods.

## Install

```sh
git clone https://github.com/sokrateqq/cg-harness.git
cd cg-harness
npm install
npm run build
npm link
```

`npm link` puts `cg` (`dist/cli.js`) on the PATH. Keep the clone where it is: the launcher loads the plugin from the `plugin/` folder next to `dist/`. After pulling changes, run `npm run build` again.

Then run `cg` in any project and pick `setup check` once.

## The `cg` launcher

`cg` opens a menu. Move with the arrow keys or `k`/`j`, select with `enter`, quit with `q`. Before the menu appears it syncs skills silently and prints only warnings as `! <warning>` lines.

| Entry         | What it does                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `start`       | Runs `claude --model <orchestrator> --plugin-dir <clone>/plugin` in the current directory. `cg` hands over the terminal and exits with Claude Code's exit code                       |
| `settings`    | Opens the settings screen: `enter`, `space` or `right` changes a value to the next one, `left` to the previous one, `esc` or `q` goes back. Every change is saved right away         |
| `sync-skills` | Links and copies shared skills for Claude and agy (see [`~/.cg/` layout](#cg-layout)) and shows how many skills were synced, plus warnings                                           |
| `setup check` | Shows which of `claude`, `agy`, `gh`, `git` are on the PATH, warns when Claude Code is too old for the panel, then offers the missing setup pieces below, one at a time (`y` or `n`) |

The setup check offers these fixes, each only when it is missing:

1. Create an empty `~/.cg/AGENTS.md`.
2. Add `@~/.cg/AGENTS.md` to the top of `~/.claude/CLAUDE.md`.
3. Add `@[shared](~/.cg/AGENTS.md)` to the top of `~/.gemini/AGENTS.md`.
4. Add `~/.cg/skills.json` (as an absolute path) to `inherits` in `~/.gemini/config/skills.json`.

It does not check that `agy` is logged in.

### Terminal commands

| Command                                | What it does                                                                           |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `cg`                                   | Opens the menu                                                                         |
| `cg sync-skills`                       | Same as the menu entry; prints `synced <n> skills for claude and agy` and any warnings |
| `cg skills add <github-url> [--force]` | Installs skills from a GitHub repo or folder into `~/.cg/skills/`, then syncs          |
| `cg skills remove <name>`              | Deletes `~/.cg/skills/<name>`, then syncs                                              |

Any other command prints the usage and exits with code 1.

`cg skills add`:

- Accepts `github.com/<owner>/<repo>` (with or without `https://` or `.git`) and `.../tree/<branch>[/<folder>]`. A branch name must not contain `/`.
- Shallow-clones the repo into a temp folder and finds every `SKILL.md` in it. With more than one, you pick by number (`1,3` or `all`).
- For each skill it shows the description and all files, marks script files with `! <file>  (script)`, and asks `install? (y/n)`. Read it before you say yes.
- A skill that is already installed is skipped unless you pass `--force`.

## `~/.cg/` layout

```
~/.cg/
  config.json   settings, created on the first change in the settings screen
  AGENTS.md     rules shared by Claude and agy
  skills/       your shared skills, one folder each (filled by `cg skills add`)
  skills.json   generated for agy on every sync, do not edit
```

One place for rules and skills, picked up by both tools:

| What                                          | Claude Code                                                    | agy                                                                                                    |
| --------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Rules                                         | `~/.claude/CLAUDE.md` imports `@~/.cg/AGENTS.md`               | `~/.gemini/AGENTS.md` includes `@[shared](~/.cg/AGENTS.md)`                                            |
| Skills in `~/.cg/skills/`                     | Junctions `~/.claude/skills/<name>`, dangling ones are removed | Listed in `~/.cg/skills.json`, which `~/.gemini/config/skills.json` inherits                           |
| Your own Claude skills in `~/.claude/skills/` | Unchanged                                                      | Listed in `~/.cg/skills.json` as well                                                                  |
| Skills of enabled Claude plugins              | Unchanged                                                      | Real copies in `~/.gemini/skills/<name>`, each marked with a `.cg-source` file holding the source path |

Details of the sync:

- Existing paths that cg does not manage are never overwritten. They are skipped with a warning.
- Copies in `~/.gemini/skills/` are removed again when the plugin is disabled or its path changes. Only folders with a `.cg-source` marker are touched.
- agy has a built-in `/grill-me` that cannot be shadowed, so a skill named `grill-me` is copied as `grill-me-matt`.
- Project skills: if the current folder has `.agents/skills/` and no `.claude/skills`, the sync links `.claude/skills` to it. A real `.claude/skills` folder is left alone with a warning.
- Skills of the `cg` plugin itself are loaded by `start` through `--plugin-dir`, not through this sync.

## Config reference

Settings live in `~/.cg/config.json`. A missing file, a missing field or an invalid value means the default. The launcher reads `orchestrator`; `/cg:go` reads the rest.

| Field          | Settings label  | Values                    | Default            | Meaning                                                           |
| -------------- | --------------- | ------------------------- | ------------------ | ----------------------------------------------------------------- |
| `endMode`      | `end mode`      | `merge`, `pr`             | `merge`            | `merge`: merge into the current branch. `pr`: open one PR         |
| `fixRounds`    | `fix rounds`    | `0` to `5`                | `2`                | Fix rounds per package before Opus decides itself                 |
| `orchestrator` | `orchestrator`  | `opus`, `sonnet`          | `opus`             | Model `start` passes to `claude --model`                          |
| `claudeCoder`  | `claude coder`  | `sonnet`, `opus`, `haiku` | `sonnet`           | Model for Claude coder subagents                                  |
| `claudeAgents` | `claude agents` | integer, 1 or more        | `3`                | Most Claude subagents running at once                             |
| `geminiAgents` | `gemini agents` | integer, 1 or more        | `2`                | Most agy runs at once                                             |
| `geminiCoder`  | `gemini coder`  | `neon`, `hydrogen`        | `neon`             | agy model for code packages and cross-reviews                     |
| `geminiBulk`   | `gemini bulk`   | `hydrogen`, `neon`        | `hydrogen`         | agy model for bulk packages: boilerplate, tests, search           |
| `theme`        | none            | `zwilling-verlauf`        | `zwilling-verlauf` | Launcher theme. Only one exists. Not shown in the settings screen |

- The Gemini slugs `neon` and `hydrogen` are placeholders until `agy models` names the real ones. The `gemini` fields have no effect while Gemini is disabled.
- `claudeAgents` has no upper limit. In the settings screen `right` adds one and `left` subtracts one, never below 1.
- The settings screen rewrites the whole file with the known fields only. The file is first written on the first change.

## Using `/cg:go`

Start Claude Code with `cg` (`start`) and run:

```
/cg:go <task>
```

Only you can start it; Claude does not invoke it on its own. The project's own `AGENTS.md` or `CLAUDE.md` and anything you say win over the skill, for example a different merge style.

1. **Preflight.** It stops and asks if the folder is not a git repo (offers `git init`) or has uncommitted changes (it never stashes or commits them). Without a task and with unfinished packages in `.agents/tasks/`, it offers to resume them. It adds `.agents/tasks/` and `.agents/worktrees/` to the repo's `info/exclude` (not `.gitignore`).
2. **Clarify and plan.** An unclear task goes through `cg:grilling` first. A large feature goes through `cg:spec-driven-development` and `cg:planning-and-task-breakdown`, with the spec saved as `.agents/tasks/spec.md` and the plan as `.agents/tasks/plan.md`. Opus writes the package files `.agents/tasks/<nn>-<slug>.md`, orders them so independent ones run first, shows the list, and starts.
3. **Dispatch.** For each package whose prerequisites are merged: create the worktree `.agents/worktrees/<id>` on branch `cg/<id>`, set `Status: in progress`, start the implementer in the background. Sonnet packages run as subagents with the `claudeCoder` model, at most `claudeAgents` at once.
4. **Review.** A cross-review by the other side (a fresh Sonnet subagent for now), then Opus reads the diff, checks the acceptance criteria and runs the package's test command.
5. **Fix loop.** Findings go back to the original author for up to `fixRounds` rounds. After that Opus fixes it or cuts the package anew.
6. **Merge.** Approved packages are merged with `git merge --no-ff cg/<id>`. The package is set to `done`, its worktree and branch are removed, the package file stays. At the end it runs the project's full check once and gives a summary.

Mechanical merge conflicts are resolved by Opus. Conflicts that touch what the code does are put to you first.

End modes:

| Mode    | Result                                                                                                                       |
| ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `merge` | Packages are merged into the base branch in the main checkout. Nothing is pushed                                             |
| `pr`    | Packages are merged into a collect branch `cg/<task-slug>`. At the end it is pushed and one PR is opened with `gh pr create` |

If the Claude limit is reached, `/cg:go` stops. The state lives in `.agents/tasks/`, so run `/cg:go` again after the reset. No commit, merge commit or PR gets a `Co-Authored-By` or other agent attribution.

### Task file format

One file per package, `.agents/tasks/<nn>-<slug>.md`, numbered on from the highest existing number:

```md
# <id>: <title>

Implementer: neon | hydrogen | sonnet
Skills: <skills the implementer loads, e.g. tdd, ponytail>
Goal: <what this package delivers and why, plus any package it builds on>
Files: <files it will likely touch>
Acceptance criteria:

- <specific, testable condition>

Test command: <command that proves the criteria>
Status: open | in progress | review | fix (round n) | done
```

The task panel reads only the heading, `Implementer:` and `Status:`.

## Task panel

A mod in the plugin draws a pane beside the chat and one row above the prompt. Both read `.agents/tasks/*.md` and refresh every 2 seconds. The panel changes no file.

The pane lists every task with its id, title, implementer and status, and the count `<d> of <n> done` at the top. Tasks are sorted by id. Status colors: `in progress` and `fix (round n)` orange, `review` bright, `open` dim, `done` faint. Without tasks it shows `no tasks yet · /cg:go plans them`.

Every task that is not `done` has a `reassign` button. Click it, or press its digit `1` to `9` while the pane has focus. That sends Opus the prompt ``Reassign task `<id>` to <target>.``, where the target is the other side: `sonnet` becomes `neon`, `neon` and `hydrogen` become `sonnet`. While Gemini is disabled, Opus gives packages to Sonnet anyway.

The row above the prompt shows only while at least one task is not `done`:

```
cg  4 tasks · 1 at neon · 1 in fix · 1 open
```

Parts are `<n> tasks`, `<k> at <implementer>` (per implementer with a task in progress), `<r> in review`, `<f> in fix` and `<o> open`. A part with zero is left out.

Commands and layout:

- `/cg-panel` opens and closes the pane at any width.
- The pane opens on its own at session start, 40 columns wide (you can drag it).
- Claude Code docks the pane beside the transcript only in its fullscreen layout, and honors the automatic opening from 144 columns (110 once you have had it open). On narrower terminals the same tree sits inline above the prompt.
- It needs Claude Code 2.1.332 or newer. With an older version the setup check warns, and skills and `/cg:go` still work.

The exact look is specified in [DESIGN.md](DESIGN.md).

## Development

```sh
npm run check   # Biome lint/format check and tsc --noEmit, must pass before every commit
npm test        # unit tests
npm run build   # compile src/ to dist/
npm run fix     # apply Biome format and lint fixes
```

Rules for contributors and agents are in [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
