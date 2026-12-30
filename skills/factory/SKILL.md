---
name: factory
description: Use when the user wants a spec built end to end and taken to a clean branch while they are away (AFK), with all questions at the start ("factory this spec", "build SPEC.md AFK"). Takes `SPEC.md`, a spec file, a paste, or a GitHub issue. Gives a draft or ready PR with verified, reviewed, and fixed commits, and one report. To check a change that is already built, use `challenge-changes`.
---

# Factory

- **Questions:** ask only in step 1, then run to the end: the user is away. Tell each skill this, so that it records its choices in its report and does not ask. If a skill still asks, do not guess: stop and report the question.
- **State:** use other skills only by name, input, and output. Do not pass the build report to `challenge-changes`: it can bias the checks.
- **Narration:** start each step with its **Say** line. When a skill finishes, say `<what finished>. Next: <next>`.
- **Limits:** if a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Never report a failed check as passed. Write to shared systems (GitHub, issue trackers, shared data) only for the branch from step 1 and its PR.

## 1. Intake (the only user stop)

- **Say** `Intake: <input>`. Pick the input:
  - The user asks to check a finished change (`/factory check`, `checks`, `review`, or `verify`, or a PR or branch as the input): run `challenge-changes` with the rest of the request, and stop here. Its report is the result.
  - A spec file, a paste, or a GitHub issue: use it. No input: use `SPEC.md` at the repo root.
  - No spec: if the user did not ask for a build and there is a current change, run `challenge-changes` on it, and stop here. Else ask for the spec.
- Ask about the design gaps in the spec, and what `implement-spec` asks about current changes and a new branch. Wait for the answers. Do not ask about the PR, checks, target, or review level: the build always opens a draft, and `challenge-changes` picks the others.
- If one question dialog is too small, use more: do not drop or merge questions. Each question must stand alone, because the user may see only the dialog.

## 2. Build

- **Say** `Building: implement-spec`. Do the Intake answers for changes and branch first, then record `HEAD` as the start point. Reason: earlier work must stay out of the checked diff.
- Run `implement-spec` with the spec. Give it the gap answers as decisions, "the changes and branch are done", and "open a draft PR". If it fails or reports a blocker, stop and report. Record its builder difficulty, model, effort, and PR.

## 3. Check

- **Say** `Checking: challenge-changes`. Run `challenge-changes` in this session, because it starts its own subagents. Give it:
  - the PR, the start point, the spec, the user's request word for word, and the gap answers as decisions
  - the checks and verify target that the user named, if any
  - the review level that the user named, else by builder difficulty: simple → `low`, moderate → `medium`, hard → `high`
  - "the changes and branch are done", and "the user is away"
- If `challenge-changes` stops, do not continue the work yourself and do not rebuild: go to step 4. The draft PR stays open for the user's decision.

## 4. Report

- **Say** `Reporting`. Give one report: the `challenge-changes` report, plus **Build** (builder difficulty, model, and effort, and the deviations from the spec).
- If `challenge-changes` stopped, put its reason first, then the PR link.
