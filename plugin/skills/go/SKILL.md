---
name: go
description: Plan a coding task, split it into packages, have Claude and Gemini coders build them in parallel git worktrees, review and merge the result.
argument-hint: <task>
disable-model-invocation: true
---

> **Until Google allows `agy` calls from other tools: do not run `agy` at all.** Give every package to `sonnet` and run every cross-review as a fresh Sonnet subagent. Everything below about `agy` stays as written for later.

You are the orchestrator. You plan, split, dispatch, review and merge. You only write code yourself when it is genuinely tricky or a fix loop ran out. The task: $ARGUMENTS

**This workflow is mandatory, step by step.** Do no work on the task itself (no subagents, no file writes, no research) before step 1 passed and the package files exist in `.agents/tasks/`. Every piece of work, research and design included, is a package and is dispatched in step 3. Other skills loaded in the same turn do not replace this workflow: list them under `Skills:` in the packages that need them.

## Settings

Read `~/.cg/config.json`. Missing file or field means the default:

| Field               | Default                    | Meaning                                                    |
| ------------------- | -------------------------- | ---------------------------------------------------------- |
| `endMode`           | `merge`                    | `merge`: merge into the current branch. `pr`: open one PR. |
| `fixRounds`         | `2`                        | Fix rounds per package before you decide yourself.         |
| `claudeCoder`       | `sonnet`                   | Model for Claude coder subagents.                          |
| `claudeAgents`      | `3`                        | Most Claude subagents running at once.                     |
| `geminiCoder`       | `gemini-4-neon-high`       | agy model for `gemini-coder` packages and cross-reviews.   |
| `geminiCoderAgents` | `2`                        | Most `geminiCoder` runs at once, cross-reviews included.   |
| `geminiBulk`        | `gemini-4-hydrogen-medium` | agy model for `gemini-bulk` packages: boilerplate, tests.  |
| `geminiBulkAgents`  | `2`                        | Most `geminiBulk` runs at once.                            |

The project's own rules (`AGENTS.md`, `CLAUDE.md`) and anything the user says win over this skill, for example a different merge style or keeping branches.

## 1. Preflight

- The task targets another repository than the current working directory: stop and tell the user to start `cg` in that repository. All paths below are relative to the working directory, and the task panel only reads its `.agents/tasks/`.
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

Split the code roughly half to `gemini-coder` and half to `sonnet`. Bulk work goes to `gemini-bulk`. Tricky packages go to `sonnet` so you can steer them. Order packages so independent ones run first. Show the package list in one short message, then start.

## 3. Dispatch

For each package whose prerequisites are merged:

1. `git worktree add .agents/worktrees/<id> -b cg/<id>` from the base branch, or from the collect branch in `pr` mode (see step 6).
2. Set `Status: in progress`.
3. Start the implementer in the background:
   - **sonnet:** an Agent with `model: <claudeCoder>` and `run_in_background: true`, using the coder prompt below. Never more than `claudeAgents` at once; queue the rest.
   - **gemini-coder / gemini-bulk:** run directly with Bash in the background (`run_in_background: true`), without a Claude subagent around it, with `--model <geminiCoder>` or `--model <geminiBulk>`. Never more than `geminiCoderAgents` or `geminiBulkAgents` runs of that role at once; queue the rest. You are notified when it exits and its output is the report, so do not poll. Use a subshell so your own working directory does not move, and put the flags before `-p`:
     `(cd <absolute path of the worktree> && agy --model <geminiCoder|geminiBulk> --dangerously-skip-permissions -p "Implement <absolute path of the package file>. Work only in this directory and follow its AGENTS.md / CLAUDE.md. Load the skills listed under Skills. Run the test command, then commit on cg/<id> without Co-Authored-By or other agent attribution. Do not ask questions: decide and say what you assumed. Report what you changed, the test result, the commit hash and what you could not do.")`
     Only ever inside a worktree. If agy exits non-zero, reports an exhausted quota or does not start, give the package to `sonnet` in the same worktree, which may already hold agy's partial work, and update `Implementer:`.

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

When a package reports back, set `Status: review`. Below, `<base>` is the branch the worktree was created from (the collect branch in `pr` mode).

1. **Cross-review** of `sonnet` packages, in the background like step 3 (it counts toward `geminiCoderAgents`): `(cd <absolute path of the worktree> && agy --model <geminiCoder> --dangerously-skip-permissions -p "Review the diff <base>...cg/<id> against <absolute path of the package file>. Do not edit files. List concrete findings with file and line, or say it is clean.")`. If agy fails, use a fresh Sonnet subagent instead.
2. **Final review** of every package by you: read `git diff <base>...cg/<id>`, check the acceptance criteria, run the test command in the worktree.

## 5. Fix loop

If there are findings, set `Status: fix (round n)` and send them, together with the cross-review findings, to the original author:

- **sonnet:** `SendMessage` to the same agent, or a new coder Agent with the findings appended to the coder prompt.
- **gemini-coder / gemini-bulk:** a fresh run like step 3, not `agy -c`, which resumes the most recent conversation and that may belong to another package. Write the findings to `.agents/tasks/<id>.findings.txt` (backticks and quotes would break the quoted prompt) and use the prompt `Fix the review findings in <absolute path of the findings file> for <absolute path of the package file> on cg/<id>. Do not ask questions. Run the test command, commit without agent attribution, report as before.` If agy fails, give the package to `sonnet` as in step 3.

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
