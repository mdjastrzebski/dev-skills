---
name: factory
description: Use when the user wants a change taken to a clean branch while they are away (AFK), with all questions at the start. Two intents - build a spec end to end ("factory this spec", "build SPEC.md AFK"), or check a finished change: verify it in practice, review it, and fix the problems ("factory check", "factory review", "factory this PR"). Takes `SPEC.md`, a spec file, a paste, a GitHub issue, a PR, a branch, or the current change. Gives verified, reviewed, and fixed commits and one report.
---

# Factory

Ask every question in step 1, then run to the end with no user stops: the user is away. Use other skills only by name, input, and output. Tell each skill that the user is away, so it records choices in its report and does not ask. If a skill or subagent still asks the user after step 1, do not guess an answer: stop and report the question. Between steps, keep only the state block: mode, spec path, start point, PR, review level, picked checks, target. Do not pass a report from one skill to the next. Narrate in one-line updates: start each step with its **Say** line, and when a skill or subagent finishes, say `<what finished>. Next: <next>`. If a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Keep the stop conditions of each step. Never report a failed check as passed. Do not write to shared systems (GitHub, issue trackers, shared data) beyond the branch from step 1, the draft PR, and the push and ready mark of step 5.

## 1. Intake (the only user stop)

- **Say** `Intake: <mode>, <input>`. Mode:
  - A mode word sets the mode, also when `SPEC.md` exists: `build` or `implement` is **build mode**; `check`, `review`, or `verify` is **check mode**. The rest of the request is the input. Without an input, build mode uses `SPEC.md` and check mode uses the current change.
  - No mode word: a spec (`SPEC.md`, a file, a paste, or a GitHub issue) is build mode. A PR, a branch, or the current change is check mode.
  - No mode word and no input: build mode if `SPEC.md` exists at the repo root, else check mode on the current change. Unclear: ask.
- Check mode always verifies in practice, reviews, and fixes. `factory review` is not a request for only a code review: do not skip the verify or the fixes, and do not ask which parts to run. Skip a part only if the user says so in plain words, for example "do not fix".
- Check mode: on the default branch with no changes, say "no changes" and stop. If the target is not checked out, say so and stop. Do not check out or switch branches.
- Get the check plan, ranked (new behavior, old path, edge cases), one line per check:
  - Build mode: read the spec and note the design gaps. Write the plan from the acceptance criteria and claims of the spec. Reason: `verify-in-practice` stops with "no changes" before code exists.
  - Check mode: start a fresh verify subagent (standard `sonnet` / `terra`, high effort). It runs `verify-in-practice` on the target up to its questions about checks and target, and returns the plan and those questions word for word instead of asking. If it returns a checkout warning, stop and say so.
  - Mark user-only checks (physical device, OAuth, manual settings). Leave them out of the choices: they go to **Not proven**.
- Ask in one message, with your question tool if you have one, and wait. If the tool takes fewer questions than you have, use more calls one after the other, checks and target first. Do not drop or merge questions. Make each question stand alone: the user may see only the question dialog.
  - **Checks and target:** check mode: ask the questions of the verify subagent unchanged, except that you leave out the user-only checks. Build mode: ask in the same form, one option per check in rank order, with the new-behavior checks recommended. Ask about a target only if more than one target (browser, emulator, simulator) can run the checks, and recommend the cheapest local one. The answer approves you to start that target.
  - **Review level:** build mode default is "follow builder difficulty" (simple → `low`, moderate → `medium`, hard → `high`). Check mode default comes from diff size and risk: small or familiar → `low`, usual logic → `medium`, subtle logic, security, data, or concurrency → `high`. Use `xhigh` or `max` only if the user names it.
  - Build mode: the design gaps, and the questions of `implement-spec` about current changes and a new branch (if on the default branch). Do not ask about the PR: the build always opens a draft PR.
  - Check mode with uncommitted changes or on the default branch: what to do with the changes, and a new branch name. Reason: `fix-issues` asks both.

## 2. Build (build mode only)

- **Say** `Building: implement-spec`. Do the Intake answers for changes and branch first (commit, new branch), then record `HEAD` as the start point. Reason: earlier work must stay out of the verify and review diff.
- Run `implement-spec` with the spec. Give it the gap answers as decisions, "the changes and branch are done", and "open a draft PR". If it fails or reports a blocker, stop and report.
- Record its builder difficulty, model, effort, and PR. Set the review level from the difficulty if the user chose "follow builder difficulty".

## 3. Verify and review (in parallel)

- **Say** `Verifying (<model>, <effort>) and reviewing (<level>)`. Check mode: fetch, then the start point is the merge-base of `HEAD` with the remote PR base (for example `origin/main`), else with the remote default branch. Reason: a stale local base gives the wrong diff.
- Verify in the background. Check mode: resume the verify subagent with the picks. If you cannot resume it, start a new one (same model and effort) with the plan. Build mode: start a fresh verify subagent (standard `sonnet` / `terra`, high effort). Do not give it the build report: the build story can bias the verify.
- Tell the verify subagent: run `verify-in-practice` on the change since the start point. The picks are the answers to its question about checks and target, so it runs them and reports. Give the picked checks as their full lines, not numbers. Reason: in build mode, its own plan numbers the checks in another way. It can add automatable local checks that the diff needs, listed apart. It never asks the user: a check that needs the user is not proven. It never writes to shared systems: dry-run only. If it ends with a question and no verdict, its checks go to **Not proven**. Do not retry.
- At the same time, run `code-review` in the main session on the PR if the local `HEAD` is the PR head and the tree is clean, else on the local diff from the start point. Reason: a PR review reads only the pushed diff. Always pass the level, because `code-review` reuses the last level otherwise. Never pass `--fix`: `fix-issues` does the fixes. Reason for the main session: `code-review` starts its own subagents, and some agents do not let a subagent start subagents.
- No `code-review` skill: start a fresh reviewer subagent with the [reviewer brief](references/reviewer-brief.md). No subagent support: run the verify yourself after the review, and note the lost isolation in the report.
- If verify returns **doesn't work** and no check could run because the change does not build or start, stop before fixes. Report the verify result and the review findings.

## 4. Fix

- **Say** `Fixing <n> issues`. Merge the verify **Problems** and the review findings into one list, and remove duplicates. Leave out **Bugs already there** and **Not proven**: they go to the report. If the list is empty, skip `fix-issues`.
- Run `fix-issues` once on the list, on the current branch, with the Intake answers for changes and branch. Ask it to defer NEEDS_DECISION items to its table, because the user is away. Mark each item as an unverified claim to check against the code. Reason: a checker that trusts the claim can accept a false finding.
- Run the full checks (lint, typecheck, tests) once on the final branch, and keep the results for step 5.

## 5. Push and report

- **Say** `Reporting`. If there is a PR and its author is the current `gh` user, push the fix commits once. Else do not push or open a PR, and list the local commits in the report. Reason: a push to another author's branch is a shared write the user did not approve.
- Mark a draft PR ready for review only if all full checks pass, every verify check passed or its problem is fixed, and no NEEDS_DECISION item is open. Else leave it a draft and say why. Do not change the state of a PR that is already ready.
- Report in your response:
  - **Mode** (in build mode, with the builder difficulty, model, and effort) and **Review** (level and finding count).
  - **Verify:** the verdict line, and one ✅ / ❌ / ❔ line per check.
  - **Fixes:** the `fix-issues` verdict table. **Needs decision:** each item with its options and the recommendation.
  - **Not proven:** user-only checks, checks left out of the choices, checks that did not finish, and the note that the final fixes were not verified in practice.
  - **Bugs already there**, **Checks** (lint, typecheck, tests), **State left behind**, **PR** link and state (ready or draft).
