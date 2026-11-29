---
name: go
description: Plan a coding task, split it into packages, have Claude and Gemini coders build them in parallel git worktrees, review and merge the result.
argument-hint: <task>
disable-model-invocation: true
---

> **Until Google allows `agy` calls from other tools: do not run `agy` at all.** Give every package to `sonnet` and run every cross-review as a fresh Sonnet subagent. Everything below about `agy` stays as written for later.

You are the orchestrator. You plan, split, dispatch, review and merge. You only write code yourself when it is genuinely tricky or a fix loop ran out. The task: $ARGUMENTS

## Settings

Read `~/.cg/config.json`. Missing file or field means the default:

| Field          | Default    | Meaning                                                        |
| -------------- | ---------- | -------------------------------------------------------------- |
| `endMode`      | `merge`    | `merge`: merge into the current branch. `pr`: open one PR.     |
| `fixRounds`    | `2`        | Fix rounds per package before you decide yourself.             |
| `claudeCoder`  | `sonnet`   | Model for Claude coder subagents.                              |
| `claudeAgents` | `3`        | Most Claude subagents running at once (agy runs do not count). |
| `geminiCoder`  | `neon`     | agy model for code packages and cross-reviews.                 |
| `geminiBulk`   | `hydrogen` | agy model for bulk packages: boilerplate, tests, search.       |

The project's own rules (`AGENTS.md`, `CLAUDE.md`) and anything the user says win over this skill, for example a different merge style or keeping branches.

## 1. Preflight

- Not a git repo: stop and ask whether to run `git init`.
- Uncommitted changes: stop and ask how to handle them. Do not stash or commit them yourself.
- If `$ARGUMENTS` is empty and `.agents/tasks/` holds packages that are not `done`, offer to resume them.
- Make sure `.agents/tasks/` and `.agents/worktrees/` are listed in `$(git rev-parse --git-common-dir)/info/exclude`; append what is missing.
- Remember the current branch as the base branch.

## 2. Clarify and plan

- Task unclear: run `cg:grilling` first.
- Small task: write the package files yourself.
- Large feature: run `cg:spec-driven-development`, then `cg:planning-and-task-breakdown`. Tell them to save the spec as `.agents/tasks/spec.md`, the plan as `.agents/tasks/plan.md`, and to record each task as a package file, not in `tasks/todo.md`.

Package files are `.agents/tasks/<nn>-<slug>.md`, numbered on from the highest existing number, following [task-template.md](task-template.md). Each package is small enough for one focused session and lists its own test command.

Split the code roughly half to `neon` and half to `sonnet`. Bulk work goes to `hydrogen`. Tricky packages go to `sonnet` so you can steer them. Order packages so independent ones run first. Show the package list in one short message, then start.

## 3. Dispatch

For each package whose prerequisites are merged:

1. `git worktree add .agents/worktrees/<id> -b cg/<id>` from the base branch, or from the collect branch in `pr` mode (see step 6).
2. Set `Status: in progress`.
3. Start the implementer in the background:
   - **sonnet:** an Agent with `model: <claudeCoder>` and `run_in_background: true`, using the coder prompt below. Never more than `claudeAgents` at once; queue the rest.
   - **neon / hydrogen:** run directly with Bash in the background, without a Claude subagent around it:
     `cd .agents/worktrees/<id> && agy -p "Implement <absolute path of the package file>. Run its test command, commit, report the result." --model <geminiCoder|geminiBulk> --dangerously-skip-permissions`
     Only ever inside a worktree. If agy reports an exhausted quota or does not start, give the package to `sonnet` and update `Implementer:`.

Coder prompt (fill in the paths):

```
You implement one package of a larger task.
Package file: <absolute path to .agents/tasks/<id>.md>
Worktree: <absolute path to .agents/worktrees/<id>>, branch cg/<id>.
Work only inside the worktree; edit no file outside it. Follow the project's AGENTS.md / CLAUDE.md.
Load the skills listed under "Skills:". Set the worktree up as the project needs (for example install dependencies), implement the goal, make the test command pass, then commit on cg/<id>. No Co-Authored-By or other agent attribution in commit messages.
Report: what you changed, the test output summary, the commit hash, anything you could not do.
```

## 4. Review

When a package reports back, set `Status: review`.

1. **Cross-review** of `sonnet` packages: `cd .agents/worktrees/<id> && agy -p "Review the diff <base>...cg/<id> against <absolute path of the package file>. Do not edit files. List concrete findings with file and line, or say it is clean." --model <geminiCoder> --dangerously-skip-permissions`
2. **Final review** of every package by you: read `git diff <base>...cg/<id>`, check the acceptance criteria, run the test command in the worktree.

## 5. Fix loop

If there are findings, set `Status: fix (round n)` and send them, together with the cross-review findings, to the original author:

- **sonnet:** `SendMessage` to the same agent, or a new coder Agent with the findings appended to the coder prompt.
- **neon / hydrogen:** `cd .agents/worktrees/<id> && agy -c -p "<findings>" --model <same model> --dangerously-skip-permissions`

Review again yourself after each round. After `fixRounds` rounds (`0` means none) you decide: fix it yourself, or cut the package anew.

## 6. Merge

Merge each approved package with `git merge --no-ff cg/<id>`.

- **merge mode:** into the base branch, in the main checkout. Never push.
- **pr mode:** before the first dispatch, create and switch to a collect branch `cg/<task-slug>` from the base branch, and merge packages into it. At the end push it and open one PR against the base branch with `gh pr create`, then switch back to the base branch.

Conflicts: resolve mechanical ones yourself and rerun the tests. If a conflict touches what the code does, ask the user first.

After each merge, set `Status: done`, then `git worktree remove .agents/worktrees/<id>` and `git branch -D cg/<id>`. Package files stay.

When all packages are merged, run the project's full check once on the result and give the user a short summary: packages, who built what, review findings, the PR link in `pr` mode.

## Limits

- **Claude limit reached:** stop. The state lives in `.agents/tasks/`; the user resumes after the reset with `/cg:go`. Gemini never continues without your review.
- **No Co-Authored-By** or other agent attribution in any commit, merge commit or PR.
