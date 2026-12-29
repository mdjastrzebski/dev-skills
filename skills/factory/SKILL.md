---
name: factory
description: Use when the user wants a change taken to a clean branch while they are away (AFK), with all questions at the start. Two intents - build a spec end to end ("factory this spec", "build SPEC.md AFK"), or check a finished change: verify it in practice, review it, and fix the problems ("factory check", "factory review", "factory this PR"). Takes `SPEC.md`, a spec file, a paste, a GitHub issue, a PR, a branch, or the current change. Gives verified, reviewed, and fixed commits and one report.
---

# Factory

Ask only the questions of step 1, then run to the end with no user stops: the user is away. Use other skills only by name, input, and output. Tell each skill that the user is away, so it records choices in its report and does not ask. If a skill or subagent still asks the user after step 1, do not guess an answer: stop and report the question. Between steps, keep only the state block: mode, spec path, start point, PR, review level, and the checks and target that the user named. Do not pass a report from one skill to the next. Narrate in one-line updates: start each step with its **Say** line, and when a skill or subagent finishes, say `<what finished>. Next: <next>`. If a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Keep the stop conditions of each step. Never report a failed check as passed. Do not write to shared systems (GitHub, issue trackers, shared data) beyond the branch from step 1, the draft PR, and the push and ready mark of step 5.

## 1. Intake (the only user stop)

- **Say** `Intake: <mode>, <input>`. Mode:
  - A mode word sets the mode, also when `SPEC.md` exists: `build` or `implement` is **build mode**; `check`, `review`, or `verify` is **check mode**. The rest of the request is the input. Without an input, build mode uses `SPEC.md` and check mode uses the current change.
  - No mode word: a spec (`SPEC.md`, a file, a paste, or a GitHub issue) is build mode. A PR, a branch, or the current change is check mode.
  - No mode word and no input: build mode if `SPEC.md` exists at the repo root, else check mode on the current change. Unclear: ask.
- Check mode always verifies in practice, reviews, and fixes. `factory review` is not a request for only a code review: do not skip the verify or the fixes, and do not ask which parts to run. Skip a part only if the user says so in plain words, for example "do not fix".
- Check mode: on the default branch with no changes, say "no changes" and stop. If the target is not checked out, say so and stop. Do not check out or switch branches.
- Do not ask about the checks, the target, or the review level. Use the recommended choice for each. If the user named one in the request, use that one.
  - **Checks and target:** `verify-in-practice` recommends the checks in step 3. For the target (browser, emulator, simulator), use the cheapest local one that can run them. The `/factory` request approves you to start that target.
  - **Review level:** in build mode, follow the builder difficulty (simple → `low`, moderate → `medium`, hard → `high`). In check mode, use diff size and risk: small or familiar → `low`, usual logic → `medium`, subtle logic, security, data, or concurrency → `high`. Use `xhigh` or `max` only if the user names it.
- Ask only the questions below that apply, in one message, with your question tool if you have one, and wait. If the tool takes fewer questions than you have, use more calls one after the other. Do not drop or merge questions. Make each question stand alone: the user may see only the question dialog. If no question applies, continue without a stop.
  - Build mode: read the spec and ask about its design gaps. Also ask the questions of `implement-spec` about current changes and a new branch (if on the default branch). Do not ask about the PR: the build always opens a draft PR.
  - Check mode with uncommitted changes or on the default branch: what to do with the changes, and a new branch name. Reason: `fix-issues` asks both.

## 2. Build (build mode only)

- **Say** `Building: implement-spec`. Do the Intake answers for changes and branch first (commit, new branch), then record `HEAD` as the start point. Reason: earlier work must stay out of the verify and review diff.
- Run `implement-spec` with the spec. Give it the gap answers as decisions, "the changes and branch are done", and "open a draft PR". If it fails or reports a blocker, stop and report.
- Record its builder difficulty, model, effort, and PR. Set the review level from the difficulty, unless the user named a level.

## 3. Verify and review (in parallel)

- **Say** `Verifying (<model>, <effort>) and reviewing (<level>)`. Check mode: fetch, then the start point is the merge-base of `HEAD` with the remote PR base (for example `origin/main`), else with the remote default branch. Reason: a stale local base gives the wrong diff.
- Verify in the background: start a fresh verify subagent (standard `sonnet` / `terra`, high effort). In build mode, also give it the spec as a source of claims, but not the build report: the build story can bias the verify.
- Tell the verify subagent: run `verify-in-practice` on the change since the start point. Do not ask which checks or target to use: run the recommended checks on the cheapest local target, or the checks and target that the user named. It can add automatable local checks that the diff needs, listed apart. It never asks the user: a check that needs the user (physical device, OAuth, manual settings) is not proven. It never writes to shared systems: dry-run only. If it ends with a question and no verdict, its checks go to **Not proven**. Do not retry.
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
  - **Not proven:** user-only checks, checks that were not recommended, checks that did not finish, and the note that the final fixes were not verified in practice.
  - **Bugs already there**, **Checks** (lint, typecheck, tests), **State left behind**, **PR** link and state (ready or draft).
