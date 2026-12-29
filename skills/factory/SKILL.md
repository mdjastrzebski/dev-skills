---
name: factory
description: Use when the user wants a change taken to a clean branch while they are away (AFK), with all questions at the start. Two intents - build a spec end to end ("factory this spec", "build SPEC.md AFK"), or check a finished change: verify it in practice, review it, and fix the problems ("factory check", "factory review", "factory check + critique", "factory this PR"). Takes `SPEC.md`, a spec file, a paste, a GitHub issue, a PR, a branch, or the current change. Gives verified, reviewed, and fixed commits and one report.
---

# Factory

Ask only the questions of step 1, then run to the end with no user stops: the user is away. Use other skills only by name, input, and output. Tell each skill that the user is away, so it records choices in its report and does not ask. If a skill or subagent still asks the user after step 1, do not guess an answer: stop and report the question. Between steps, keep only the state block: mode, spec path, start point, PR, builder difficulty, critique (yes or no), and any checks, target, or review level that the user named. Do not pass a report from one skill to the next. Narrate in one-line updates: start each step with its **Say** line, and when a skill or subagent finishes, say `<what finished>. Next: <next>`. If a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Keep the stop conditions of each step. Never report a failed check as passed. Do not write to shared systems (GitHub, issue trackers, shared data) beyond the branch from step 1, the draft PR, and the push and ready mark of step 5.

## 1. Intake (the only user stop)

- **Say** `Intake: <mode>, <input>`. Mode:
  - A mode word sets the mode, also when `SPEC.md` exists: `build` or `implement` is **build mode**; `check`, `checks`, `review`, or `verify` is **check mode**. The rest of the request is the input. Without an input, build mode uses `SPEC.md` and check mode uses the current change.
  - No mode word: a spec (`SPEC.md`, a file, a paste, or a GitHub issue) is build mode. A PR, a branch, or the current change is check mode.
  - No mode word and no input: build mode if `SPEC.md` exists at the repo root, else check mode on the current change. Unclear: ask.
- Check mode always verifies in practice, reviews, and fixes. `factory review` is not a request for only a code review: do not skip the verify or the fixes, and do not ask which parts to run. Skip a part only if the user says so in plain words, for example "do not fix".
- Critique is off by default, and only for check mode. Turn it on only if the user asks for it in the request, for example `/factory checks + critique`. `critique` is then an extra, not the input or a mode. Never offer it or ask about it. If the user asks for it in build mode, build without it, and say in the report that `critique` on the spec before a build is the better time.
- Check mode: on the default branch with no changes, say "no changes" and stop. If the target is not checked out, say so and stop. Do not check out or switch branches.
- Do not ask about checks, target, or review level: step 3 picks them, unless the user named them.
- Ask the questions below that apply in one message, with your question tool if you have one, and wait. If none applies, continue. Make each question stand alone: the user may see only the question dialog.
  - Build mode: the design gaps in the spec, and the questions of `implement-spec` about current changes and a new branch (if on the default branch). Do not ask about the PR: the build always opens a draft PR.
  - Check mode with uncommitted changes or on the default branch: what to do with the changes, and a new branch name. Reason: `fix-issues` asks both.

## 2. Build (build mode only)

- **Say** `Building: implement-spec`. Do the Intake answers for changes and branch first (commit, new branch), then record `HEAD` as the start point. Reason: earlier work must stay out of the verify and review diff.
- Run `implement-spec` with the spec. Give it the gap answers as decisions, "the changes and branch are done", and "open a draft PR". If it fails or reports a blocker, stop and report.
- Record its builder difficulty, model, effort, and PR.

## 3. Verify and review (in parallel)

- **Say** `Verifying (<model>, <effort>) and reviewing (<level>)`. Check mode: fetch, then the start point is the merge-base of `HEAD` with the remote PR base (for example `origin/main`), else with the remote default branch. Reason: a stale local base gives the wrong diff.
- Review level, unless the user named one. Use `xhigh` or `max` only if the user names it.
  - Build mode: from the builder difficulty (simple → `low`, moderate → `medium`, hard → `high`).
  - Check mode: from the first case that fits: subtle logic, security, data, or concurrency → `high`, also for a small diff; usual logic → `medium`; small or familiar → `low`.
- Verify in the background: start a fresh verify subagent (standard `sonnet` / `terra`, high effort). In build mode, give it the spec as a source of claims, but not the build report: the build story can bias the verify.
- Tell the verify subagent: run `verify-in-practice` on the change since the start point, with all checks in its ranked plan that do not need the user, on the cheapest local target, unless the user named others. Reason: it recommends only new-behavior checks, and the user is not there to add a check of the old path. The user approves the start of that target. It can add automatable local checks that the diff needs, listed apart. It never asks the user: a check that needs the user (physical device, OAuth, manual settings) is not proven. It never writes to shared systems: dry-run only. If it ends with a question and no verdict, its checks go to **Not proven**. Do not retry.
- At the same time, run `code-review` in the main session on the PR if the local `HEAD` is the PR head and the tree is clean, else on the local diff from the start point. Reason: a PR review reads only the pushed diff. Always pass the level, because `code-review` reuses the last level otherwise. Never pass `--fix`: `fix-issues` does the fixes. Reason for the main session: `code-review` starts its own subagents, and some agents do not let a subagent start subagents.
- No `code-review` skill: start a fresh reviewer subagent with the [reviewer brief](references/reviewer-brief.md). No subagent support: run the verify yourself after the review, and note the lost isolation in the report.
- Only if critique is on: at the same time, start a fresh critique subagent (strong `opus` / `sol`, high effort). It runs `critique` on the change since the start point, does not ask the user, and returns the report. Reason for the subagent: this session can be the author of the change. Wait for the critique before step 4, because the fixes change the code that it reads.
- If verify returns **doesn't work** and no check could run because the change does not build or start, stop before fixes. Wait for the review and the critique (if on), then report all results.

## 4. Fix

- **Say** `Fixing <n> issues`. Merge the verify **Problems** and the review findings into one list, and remove duplicates. Leave out **Bugs already there**, **Not proven**, and the critique: they go to the report. Reason: a change of approach is the decision of the user. If the list is empty, skip `fix-issues`.
- Run `fix-issues` once on the list, on the current branch, with the Intake answers for changes and branch. Ask it to defer NEEDS_DECISION items to its table, because the user is away. Mark each item as an unverified claim to check against the code. Reason: a checker that trusts the claim can accept a false finding.
- Run the full checks (lint, typecheck, tests) once on the final branch, and keep the results for step 5. If the fixes changed code, also start a fresh verify subagent, as in step 3, to repeat only the checks that failed or that the fixes can affect. If you are not sure, repeat the check. Give it the full lines of these checks. The new result replaces the old one. Do not start a second fix round: a check that fails now goes to the report.

## 5. Push and report

- **Say** `Reporting`. If there is a PR and its author is the current `gh` user, push the fix commits once. Else do not push or open a PR, and list the local commits in the report. Reason: a push to another author's branch is a shared write the user did not approve.
- Mark a draft PR ready for review only if all full checks pass, at least one new-behavior check passed in practice, the last result of every verify check that ran is a pass, no NEEDS_DECISION item is open, and the critique verdict, if any, is not `rethink` or `drop`. Else leave it a draft and say why. Do not change the state of a PR that is already ready.
- Report in your response:
  - **Mode** (in build mode, with the builder difficulty, model, and effort) and **Review** (level and finding count).
  - **Verify:** the verdict line, and one ✅ / ❌ / ❔ line per check.
  - **Fixes:** the `fix-issues` verdict table. **Needs decision:** each item with its options and the recommendation.
  - **Critique** (only if it ran): the verdict, its reason, and the main arguments. If it did not finish, say so.
  - **Not proven:** user-only checks, checks left out of the plan, checks that did not finish, and fixes that no repeated check covers.
  - **Bugs already there**, **Checks** (lint, typecheck, tests), **State left behind**, **PR** link and state (ready or draft).
