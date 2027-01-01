---
name: factory
description: Use when the user wants a spec built end to end and taken to a clean branch while they are away (AFK), with all questions at the start ("factory this spec", "build SPEC.md AFK"). Takes `SPEC.md`, a spec file, a paste, or a GitHub issue. Gives a draft or ready PR with verified, reviewed, and fixed commits, and one report. To check a change that is already built, use `review-own` or `review-pr`.
---

# Factory

- **Questions:** ask only in step 1, then run to the end: the user is away. Tell each skill this, so that it records its choices in its report and does not ask. If a skill still asks, do not guess: stop and report the question.
- **State:** use other skills only by name, input, and output. Do not pass the build report to the checks in step 3: it can bias them.
- **Narration:** start each step with its **Say** line. When a skill finishes, say `<what finished>. Next: <next>`.
- **Limits:** if a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Never report a failed check as passed. Write to shared systems (GitHub, issue trackers, shared data) only for the branch from step 1 and its PR.

## 1. Intake (the only user stop)

- **Say** `Intake: <input>`. Pick the input:
  - A spec file, a paste, or a GitHub issue: use it. No input: use `SPEC.md` at the repo root.
  - No spec: ask for it. If the user wants to check a finished change, name `review-own` and `review-pr`, and stop.
- Ask about the design gaps in the spec, and what `implement-spec` asks about current changes and a new branch. Wait for the answers. Do not ask about the PR, checks, target, or review level: the build always opens a draft, and step 3 picks the others.
- If one question dialog is too small, use more: do not drop or merge questions. Each question must stand alone, because the user may see only the dialog.

## 2. Build

- **Say** `Building: implement-spec`. Do the Intake answers for changes and branch first, then record `HEAD` as the start point. Reason: earlier work must stay out of the checked diff.
- Run `implement-spec` with the spec. Give it the gap answers as decisions, "the changes and branch are done", and "open a draft PR". If it fails or reports a blocker, stop and report. Record its builder difficulty, model, effort, and PR.

## 3. Check

- **Say** `Verifying and reviewing (<level>)`. Run both at the same time, on the change since the start point, and show both results:
  - **Verify:** a subagent in the background with the [verify brief](references/verify-brief.md). Without subagent support, run `verify-in-practice` yourself after the review, and note the lost isolation in the report.
  - **Review:** `builtin-review` in this session, because it can start its own subagents. Give it the start point and the review level that the user named, else by builder difficulty: simple → `low`, moderate → `medium`, hard → `high`.
- If the change does not build or start, wait for the review, then go to step 5.

## 4. Fix

- **Say** `Fixing <n> issues`. Merge the verify **Problems** and the review findings into one list, without duplicates. Leave out **Bugs already there** and **Not proven**: they go to the report. If the list is empty, go to step 5.
- Run `fix-issues` once on the list, and tell it "the changes and branch are done". Mark each item as an unverified claim to check against the code. Reason: a finding can be false.
- Tell `fix-issues` to defer NEEDS_DECISION items to its table. An item is NEEDS_DECISION if its fix changes the public API in a way that the spec does not settle, stored data, or the scope of the spec.
- If the fixes changed code, start a new verify subagent with the same brief for the checks that failed or that the fixes can affect. If unsure, repeat the check. The new result replaces the old one. Do not start a second fix round.

## 5. Push and report

- **Say** `Reporting`. Run the full checks (lint, typecheck, tests) once on the final branch, unless they passed on this `HEAD`. Push the fix commits to the PR once.
- Mark the PR ready only if all of these are true. Else keep the draft, and say why.
  - The remote PR head is the local `HEAD` that the checks ran on, and the tree is clean.
  - All full checks pass, at least one new-behavior check passed, and the last result of every verify check that ran is a pass.
  - The review finished, and no `fix-issues` item is FAILED or an open NEEDS_DECISION.
- Give one report:
  - **PR:** link and state. If a step stopped the run, put its reason first.
  - **Build:** builder difficulty, model, and effort, and the deviations from the spec.
  - **Verify:** the verdict line, and one ✅ / ❌ / ❔ line for each check.
  - **Review:** the reviewer, the level, and the finding count.
  - **Fixes:** the `fix-issues` table, and **Needs decision** with options and a recommendation.
  - **Not proven**, **Bugs already there**, **Checks**, **State left behind**.
