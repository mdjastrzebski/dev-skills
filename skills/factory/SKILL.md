---
name: factory
description: Build a spec end to end to a clean branch while the user is away (AFK), with questions only at intake ("factory this spec", "build SPEC.md AFK"). Accepts `SPEC.md`, a spec file, pasted text, or a GitHub issue. Returns a draft or ready PR with verified, reviewed, and fixed commits and one report. For finished changes use `review-own` or `review-pr`.
---

# Factory

- **Questions:** ask only in step 1, then run to the end: the user is away. Tell each skill this, so that it records its choices in its report and does not ask. If a skill still asks, do not guess: stop and report the question.
- **State:** use skills only by name, input, and output.
- **Narration:** start each step with its **Say** line. When a skill finishes, say `<what finished>. Next: <next>`.
- **Limits:** if a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Never report a failed check as passed. Write to shared systems (GitHub, issue trackers, shared data) only for the branch from step 1 and its PR.

## 1. Intake (the only user stop)

- **Say** `Intake: <input>`. Pick the input:
  - A spec file, a paste, or a GitHub issue: use it. No input: use `SPEC.md` at the repo root.
  - No spec: ask for one. For a finished change to check, name `review-own` and `review-pr`, then stop.
- Ask about design gaps and `implement-spec` questions on current changes and a new branch. Wait for answers.
- Do not ask about the PR, checks, target, or review level.
- If one question dialog is too small, use more: do not drop or merge questions. Each question must stand alone, because the user may see only the dialog.

## 2. Build

- **Say** `Building: implement-spec`. Do the Intake answers for changes and branch first, then record `HEAD` as the start point. Reason: earlier work must stay out of the checked diff.
- Run `implement-spec` with the spec. Give it the gap answers as decisions, "the changes and branch are done", and "open a draft PR". If it fails or reports a blocker, stop and report. Record its builder difficulty, model, effort, and PR.

## 3. Check

- **Say** `Verifying and reviewing` in Codex or `Verifying and reviewing (<level>)` in Claude Code. Record the post-build `HEAD` before starting both checks in parallel. Show both results. Withhold the build report to avoid bias.
  - **Verify:** start a background subagent with the [verify brief](references/verify-brief.md). Without subagents, run `verify-in-practice` after review and report lost isolation.
  - **Review:** run `builtin-review` in this session so it can start subagents. Pass only the committed range `<start point>..<post-build HEAD>` to exclude verification scratch files.
  - **Claude Code only:** pass the user’s level or use builder difficulty: simple → `low`, moderate → `medium`, hard → `high`.
- If build or startup fails, wait for review, then go to step 5.

## 4. Fix

- **Say** `Fixing <n> issues`. Merge verify **Problems** and review findings. Remove duplicates. Reserve **Bugs already there** and **Not proven** for the report. If the list is empty, go to step 5.
- Run `fix-issues` once on the list. Tell it "the changes and branch are done". Mark each claim unverified and require a check against the code.
- Tell `fix-issues` to defer NEEDS_DECISION items to its table. These fixes change stored data, spec scope, or the public API in a way the spec leaves open.
- If fixes changed code, give a fresh verify subagent the same brief. Repeat checks that failed or could be affected. If unsure, repeat. Replace prior results. No second fix round.

## 5. Push and report

- **Say** `Reporting`. Run lint, typecheck, and tests once on the final branch unless they passed on this `HEAD`. Push fix commits to the PR once.
- Mark ready only if all conditions hold. Otherwise keep the draft and explain why.
  - The remote PR head matches the tested local `HEAD`. The tree is clean.
  - All full checks pass. At least one new-behavior check passed. The latest result of each verify check that ran is a pass.
  - Review finished. No `fix-issues` item is FAILED or an open NEEDS_DECISION.
- Give one report:
  - **PR:** link and state. Lead with any stop reason.
  - **Build:** builder difficulty, model, effort, and deviations from the spec.
  - **Verify:** verdict line and one ✅ / ❌ / ❔ line per check.
  - **Review:** reviewer, Claude Code level if used, and finding count.
  - **Fixes:** `fix-issues` table and **Needs decision** with options and a recommendation.
  - **Not proven**, **Bugs already there**, **Checks**, **State left behind**.
