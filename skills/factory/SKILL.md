---
name: factory
description: Use when the user wants a change taken to a clean branch while they are away (AFK), with all questions at the start. Two intents - build a spec end to end ("factory this spec", "build SPEC.md AFK"), or check a finished change: check for agent drift, verify it in practice, review it, and fix the problems ("factory check", "factory review", "factory check + critique", "factory this PR"). Takes `SPEC.md`, a spec file, a paste, a GitHub issue, a PR, a branch, or the current change. Gives verified, reviewed, and fixed commits and one report.
---

# Factory

- **Questions:** ask only in step 1, then run to the end: the user is away. Tell each skill this, so that it records its choices in its report and does not ask. If a skill or subagent still asks, do not guess: stop and report the question.
- **State:** use other skills only by name, input, and output. Do not pass a full report from one skill to the next: it can bias the next one. Between steps, keep the run settings (mode, spec path, start point, PR, critique on or off, builder difficulty, model, and effort, and any checks, target, or review level that the user named) and the results that steps 4 and 5 use (problems, drift findings, review findings, fix verdicts, full checks, critique verdict and arguments, and the other report items). For each verify check, keep its full line, target, and last result.
- **Narration:** start each step with its **Say** line. When a skill or subagent finishes, say `<what finished>. Next: <next>`.
- **Limits:** if a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Keep the stop conditions of each step. Never report a failed check as passed. Write to shared systems (GitHub, issue trackers, shared data) only for the branch from step 1, the draft PR, and the push and ready mark of step 5.

## 1. Intake (the only user stop)

- **Say** `Intake: <mode>, <input>`. Mode:
  - A mode word wins, also when `SPEC.md` exists: `build` or `implement` is **build mode**; `check`, `checks`, `review`, or `verify` is **check mode**. The rest of the request is the input. Without an input, build mode uses `SPEC.md` and check mode uses the current change.
  - No mode word: a spec (`SPEC.md`, a file, a paste, or a GitHub issue) is build mode. A PR, a branch, or the current change is check mode.
  - No mode word and no input: build mode if `SPEC.md` exists at the repo root, else check mode on the current change. Unclear: ask.
- Check mode always checks for drift, verifies in practice, reviews, and fixes. `factory review` is not a request for only a code review. Do not ask which parts to run. Skip a part only if the user says so in plain words, for example "do not fix".
- Run the `critique` skill only in check mode, and only if the user asks for it (`/factory checks + critique`). Never offer it. If the user asks for it in build mode, build without it, and recommend the `critique` skill on the spec in the report.
- Check mode: on the default branch with no changes, say "no changes" and stop. If the target is not checked out, say so and stop. Do not check out or switch branches.
- Ask the questions below that apply, and wait. Do not ask about checks, target, or review level: step 3 picks them. If one question dialog is too small, use more: do not drop or merge questions. Each question must stand alone, because the user may see only the dialog.
  - Build mode: the design gaps in the spec, and what `implement-spec` asks about current changes and a new branch. Do not ask about the PR: the build always opens a draft.
  - Check mode with uncommitted changes or on the default branch: what to do with the changes, and a new branch name. Reason: `fix-issues` asks both.

## 2. Build (build mode only)

- **Say** `Building: implement-spec`. Do the Intake answers for changes and branch first, then record `HEAD` as the start point. Reason: earlier work must stay out of the verify and review diff.
- Run `implement-spec` with the spec. Give it the gap answers as decisions, "the changes and branch are done", and "open a draft PR". If it fails or reports a blocker, stop and report. Record its builder difficulty, model, effort, and PR.

## 3. Check for drift, then verify and review in parallel

- **Say** `Checking for agent drift`. Check mode: fetch, then the start point is the merge-base of `HEAD` with the remote PR base (for example `origin/main`), else with the remote default branch. Reason: a stale local base gives the wrong diff.
- **Drift:** in both modes, run `agent-drift` in this session before starting verify or review. Give it the user request, Intake decisions, spec if any, and two targets: this session, for the actions of this run, and the local change since the start point. If unavailable or incomplete, record the gap and continue.
- Review level, unless the user named one (`xhigh` and `max` only then):
  - Build mode, by builder difficulty: simple → `low`, moderate → `medium`, hard → `high`.
  - Check mode, the first that fits: subtle logic, security, data, or concurrency → `high`; usual logic → `medium`; small or familiar → `low`.
- **Verify:** say `Verifying (<model>, <effort>) and reviewing (<level>)`. Start a subagent in the background with the [verify brief](references/verify-brief.md). If it returns **doesn't work** and no check could run because the change does not build or start, stop before fixes. Wait for the review and any critique, then report all results.
- **Review:** at the same time, run `code-review` in the main session, because it starts its own subagents, and some agents do not let a subagent do that. Review the PR if the local `HEAD` is the PR head and the tree is clean, else the local diff from the start point. Reason: a PR review reads only the pushed diff. Always pass the level, because `code-review` reuses the last level otherwise. Never pass `--fix`: `fix-issues` does the fixes.
  - No `code-review` skill: start a fresh reviewer subagent with the [reviewer brief](references/reviewer-brief.md). No subagent support: run the verify yourself after the review, and note the lost isolation in the report.
- **Critique**, if it is on: start a fresh subagent in the background (strong `opus` / `sol`, high effort). Tell it to run the `critique` skill on the change since the start point, and not to ask the user. Wait for it before step 4: the fixes change the code that it reads. If the skill is not installed, say so in the report: do not write your own critique.

## 4. Fix

- **Say** `Fixing <n> issues`. Merge the verify **Problems** and the review findings into one list, and remove duplicates. Leave out **Bugs already there**, **Not proven**, drift findings, and the critique: they go to the report. If the list is empty, skip `fix-issues`.
- Run `fix-issues` once on the list, on the current branch, with the Intake answers for changes and branch. Ask it to defer NEEDS_DECISION items to its table. Mark each item as an unverified claim to check against the code. Reason: a checker that trusts the claim can accept a false finding.
- Run the full checks (lint, typecheck, tests) once on the final branch. If the fixes changed code, also start a new verify subagent with the same brief. Repeat only the checks that failed or that the fixes can affect. If unsure, repeat the check. The new result replaces the old one, also when the check did not finish. Do not start a second fix round: report what fails now.

## 5. Push and report

- **Say** `Reporting`. If there is a PR and its author is the current `gh` user, push the fix commits once. Else do not push or open a PR, and list the local commits in the report. Reason: a push to another author's branch is a shared write the user did not approve.
- Mark a draft PR ready only if all full checks pass, at least one new-behavior check passed, the last result of every verify check that ran is a pass, no NEEDS_DECISION item is open, and critique did not return `rethink` or `drop`. Else say why it stays a draft. Do not change the state of a PR that is already ready.
- Report in your response:
  - **Mode** (in build mode, with the builder difficulty, model, and effort) and **Review** (level and finding count).
  - **Verify:** the verdict line, and one ✅ / ❌ / ❔ line per check.
  - **Fixes:** the `fix-issues` verdict table. **Needs decision:** each item with its options and the recommendation.
  - **Drift:** findings with evidence and corrections, no drift found, or the gap. **Critique** (if it ran): the verdict, reason, and main arguments, or that it did not finish.
  - **Not proven:** user-only checks, checks left out of the plan or not finished, and fixes that no repeated check covers.
  - **Bugs already there**, **Checks** (lint, typecheck, tests), **State left behind**, **PR** link and state (ready or draft).
