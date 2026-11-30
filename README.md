<p align="center">
  <img src="assets/cg-wordmark.svg" alt="cg" width="176">
</p>

<p align="center">
  <strong>Claude and Gemini, one team, inside the official Claude Code.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-work_in_progress-D97757" alt="status: work in progress">
  <img src="https://img.shields.io/badge/claude_code-2.1.332+-847ACE" alt="Claude Code 2.1.332+">
  <img src="https://img.shields.io/badge/node-24-4796E4" alt="node 24">
  <img src="https://img.shields.io/badge/license-MIT-7A7A7A" alt="license MIT">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#using-cggo">Using /cg:go</a> ·
  <a href="#the-cg-launcher">Launcher</a> ·
  <a href="#task-panel">Task panel</a> ·
  <a href="#reference">Reference</a>
</p>

# cg-harness

Opus plans the work. Sonnet subagents and Gemini (through Google's official `agy` CLI) code it in parallel git worktrees. Opus reviews and merges.

Everything runs in the unmodified Claude Code. This project only ships a plugin and a small launcher. It never talks to a model and never touches credentials: everyone uses their own subscriptions.

> [!NOTE]
> **Gemini is switched off for now.** It stays off until Google confirms that calling `agy` from other tools is allowed (expected early December 2026). Until then Sonnet takes all Gemini roles.
>
> The repo is private and not on npm yet, so install from source.

## Quick start

You need Node 24, Claude Code, `git`, and `agy` logged in once. `gh` only for the `pr` end mode.

```sh
git clone https://github.com/sokrateqq/cg-harness.git
cd cg-harness
npm install && npm run build && npm link
```

Then, in any project:

1. Run `cg` and pick **setup check** once.
2. Pick **start**. Claude Code opens with the plugin.
3. Type `/cg:go <what you want built>`.

Keep the clone where it is: the launcher loads the plugin from it. After pulling changes, run `npm run build` again. Once published, `npm install -g cg-harness` replaces all of this.

## How it works

```mermaid
flowchart LR
  you([You]) -->|/cg:go task| opus[Opus<br/>plans · reviews · merges]
  opus -->|package| sonnet[Sonnet subagents]
  opus -->|package| gemini[Gemini via agy]
  sonnet -->|branch cg/id| opus
  gemini -->|branch cg/id| opus
```

| Who              | Job                                                     |
| ---------------- | ------------------------------------------------------- |
| Opus             | Clarifies, plans, splits into packages, reviews, merges |
| Sonnet subagents | Code packages, one git worktree each                    |
| Gemini via `agy` | Same, in parallel with Sonnet, and cross-reviews (off)  |

Each package is a small Markdown file in `.agents/tasks/`. It is built on its own branch `cg/<id>` in its own worktree. Findings go back to the author for a few fix rounds, then Opus merges.

## Using `/cg:go`

```
/cg:go <task>
```

1. **Check.** Stops if the folder is not a git repo or has uncommitted changes.
2. **Plan.** Unclear tasks get a few questions first. Big features get a spec and a plan.
3. **Build.** Packages run in parallel, each in its own worktree.
4. **Review.** Per package or once at the end, depending on `review`: cross-review by the other side, then Opus checks the diff and tests.
5. **Fix.** Findings go back to the author, up to `fixRounds` rounds.
6. **Merge.** Approved packages are merged, worktrees and branches removed.

| End mode | Result                                                       |
| -------- | ------------------------------------------------------------ |
| `merge`  | Merged into your current branch. Nothing is pushed           |
| `pr`     | Merged into a branch `cg/<task-slug>`, pushed, one PR opened |

<details>
<summary>Details</summary>

- Only you start it, Claude never runs it on its own. Your project's `AGENTS.md` or `CLAUDE.md` and anything you say win over the skill.
- Uncommitted changes are never stashed or committed for you. Without a task, it offers to resume unfinished packages.
- `.agents/tasks/` and `.agents/worktrees/` go into the repo's `info/exclude`, not `.gitignore`.
- Big features: the spec lands in `.agents/tasks/spec.md`, the plan in `.agents/tasks/plan.md`.
- Sonnet packages use the `claudeCoder` model, at most `claudeAgents` at once.
- Merges use `git merge --no-ff`. Mechanical conflicts Opus resolves itself, real ones it asks you about.
- Package files stay with `Status: done`. At the end the project's full check runs once.
- If the Claude limit is hit, it stops. Run `/cg:go` again after the reset, the state is in `.agents/tasks/`.
- No commit or PR gets a `Co-Authored-By` or other agent attribution.

</details>

## The `cg` launcher

`cg` opens a small menu. Arrow keys or `j`/`k` to move, `enter` to select, `q` to quit. Before the menu it syncs skills quietly and shows only warnings.

| Entry         | What it does                                                                      |
| ------------- | --------------------------------------------------------------------------------- |
| `start`       | Starts `claude` with the `cg` plugin and your orchestrator model                  |
| `settings`    | Change settings, saved right away                                                 |
| `sync-skills` | Shares your skills between Claude Code and agy                                    |
| `setup check` | Shows which of `claude`, `agy`, `gh`, `git` are installed and fixes missing setup |

From the terminal:

| Command                                | What it does                                     |
| -------------------------------------- | ------------------------------------------------ |
| `cg`                                   | Opens the menu                                   |
| `cg --help`                            | Shows the usage                                  |
| `cg sync-skills`                       | Same as the menu entry                           |
| `cg skills add <github-url> [--force]` | Installs skills from GitHub into `~/.cg/skills/` |
| `cg skills remove <name>`              | Removes a skill from `~/.cg/skills/`             |

<details>
<summary>What setup check fixes</summary>

Each fix is offered only when missing, one at a time with `y`/`n`:

1. Create an empty `~/.cg/AGENTS.md`.
2. Add `@~/.cg/AGENTS.md` to the top of `~/.claude/CLAUDE.md`.
3. Add `@[shared](~/.cg/AGENTS.md)` to the top of `~/.gemini/AGENTS.md`.
4. Add `~/.cg/skills.json` (absolute path) to `inherits` in `~/.gemini/config/skills.json`.

It also warns when Claude Code is too old for the task panel. It does not check that `agy` is logged in.

</details>

<details>
<summary>How <code>cg skills add</code> works</summary>

- Takes `github.com/<owner>/<repo>` (with or without `https://` or `.git`) or `.../tree/<branch>[/<folder>]`. Branch names must not contain `/`.
- Shallow-clones into a temp folder and finds every `SKILL.md`. With more than one, pick by number (`1,3` or `all`).
- Shows each skill's description and files, marks scripts with `! <file>  (script)`, and asks `install? (y/n)`. Read it before you say yes.
- An installed skill is skipped unless you pass `--force`. Afterwards it syncs.

</details>

## Task panel

A pane beside the chat lists every task with its implementer and status, plus `<d> of <n> done`. A row above the prompt sums it up:

```
cg  4 tasks · 1 at gemini-coder · 1 in fix · 1 open
```

- **Reassign:** every open task has a button (or digit `1` to `9`) that asks Opus to move it to the other side.
- **Toggle:** `/cg-panel` opens and closes the pane.
- **Width:** it docks beside the chat in Claude Code's fullscreen layout and opens on its own from 144 columns (110 once you have had it open).

<details>
<summary>Details</summary>

- Reads only `.agents/tasks/*.md` (heading, `Implementer:`, `Status:`), every 2 seconds. It changes no file.
- Colors: `in progress` and `fix (round n)` orange, `review` bright, `open` dim, `done` faint.
- Reassign sends ``Reassign task `<id>` to <target>.`` `sonnet` goes to `gemini-coder`, `gemini-coder` and `gemini-bulk` go to `sonnet`. While Gemini is off, Opus gives packages to Sonnet anyway.
- The row above the prompt shows while at least one task is not done. Parts with zero are left out.
- Needs Claude Code 2.1.332 or newer, the version it was built and tested on. Older versions get a warning in setup check. Skills and `/cg:go` work either way.
- The exact look is in [DESIGN.md](DESIGN.md).

</details>

## Reference

### Config

`~/.cg/config.json`. A missing file, field or invalid value means the default. The file is written on the first change in **settings**.

| Field               | Values                    | Default                    | Meaning                                       |
| ------------------- | ------------------------- | -------------------------- | --------------------------------------------- |
| `endMode`           | `merge`, `pr`             | `merge`                    | Merge locally or open one PR                  |
| `review`            | `package`, `auto`, `end`  | `auto`                     | Review every package, by risk, or once at end |
| `fixRounds`         | `0` to `5`                | `2`                        | Fix rounds per review before Opus decides     |
| `orchestrator`      | `opus`, `sonnet`          | `opus`                     | Model `start` passes to `claude --model`      |
| `claudeCoder`       | `sonnet`, `opus`, `haiku` | `sonnet`                   | Model for Claude coder subagents              |
| `claudeAgents`      | integer, 1 or more        | `3`                        | Most Claude subagents at once                 |
| `geminiCoder`       | Gemini slug, see below    | `gemini-4-neon-high`       | agy model for code packages and cross-reviews |
| `geminiCoderAgents` | integer, 1 or more        | `2`                        | Most `geminiCoder` runs at once               |
| `geminiBulk`        | Gemini slug, see below    | `gemini-4-hydrogen-medium` | agy model for bulk work: boilerplate, tests   |
| `geminiBulkAgents`  | integer, 1 or more        | `2`                        | Most `geminiBulk` runs at once                |

Gemini slugs are the Google models `agy models` lists, effort included: `gemini-4-neon-{low,medium,high,xhigh}`, `gemini-4-carbon-{low,medium,high}`, `gemini-4-argon-{low,medium,high}`, `gemini-4-hydrogen-{low,medium,high,xhigh}` and `gemini-3.8-flash-{low,medium,high}`. Carbon needs Google AI Ultra.

### `~/.cg/` and skill sharing

```
~/.cg/
  config.json   settings
  AGENTS.md     rules shared by Claude and agy
  skills/       your shared skills, one folder each
  skills.json   generated for agy on every sync
```

| What                                             | Claude Code                        | agy                                                     |
| ------------------------------------------------ | ---------------------------------- | ------------------------------------------------------- |
| Rules                                            | `~/.claude/CLAUDE.md` imports them | `~/.gemini/AGENTS.md` includes them                     |
| `~/.cg/skills/`                                  | Linked into `~/.claude/skills/`    | Listed in `skills.json`, inherited by agy's config      |
| `~/.claude/skills/`                              | Unchanged                          | Listed in `skills.json` as well                         |
| Skills of the `cg` plugin and of enabled plugins | Unchanged                          | Copied to `~/.gemini/skills/`, marked with `.cg-source` |

<details>
<summary>Sync details</summary>

- Paths cg does not manage are never overwritten, only skipped with a warning.
- Copies in `~/.gemini/skills/` are removed when the plugin is disabled or moves. Only folders with a `.cg-source` marker are touched.
- agy has a built-in `/grill-me`, so a skill named `grill-me` is copied as `grill-me-matt`.
- If the current folder has `.agents/skills/` and no `.claude/skills`, the sync links them.
- Claude Code gets the `cg` plugin from `start`, agy gets copies of its skills from the sync.

</details>

### Task file

One file per package, `.agents/tasks/<nn>-<slug>.md`:

```md
# <id>: <title>

Implementer: gemini-coder | gemini-bulk | sonnet
Review: package | end
Skills: <e.g. tdd, ponytail>
Goal: <what this package delivers and why>
Files: <files it will likely touch>
Acceptance criteria:

- <specific, testable condition>

Test command: <command that proves the criteria>
Status: open | in progress | review | fix (round n) | done
```

## Development

```sh
npm run check   # Biome + tsc --noEmit, must pass before every commit
npm test        # unit tests
npm run build   # compile src/ to dist/
npm run fix     # apply Biome fixes
```

Rules for contributors and agents are in [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
