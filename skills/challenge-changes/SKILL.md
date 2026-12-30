---
name: challenge-changes
description: Use when the user wants a finished change fully checked and fixed in one run, with all questions at the start ("challenge my changes", "challenge this PR", "run all PR checks", "factory check"). Fixes the user's own change, and only reports on the change of another person. Takes a PR or a branch, already checked out; defaults to the current branch plus uncommitted changes. Gives a summary and a critique first, and stops there if the critique rejects the approach or the agent drifted from the user's goal. Else verifies it in practice, reviews it, and gives one report. For the user's own change, also commits fixes, pushes them to the PR, and can mark it ready. Not for only one of these checks.
---

# Challenge Changes

Decide if the change is worth it, then prove it, review it, and fix it or report the problems.

- **Questions:** ask only in step 1, then run to the end: the user can be away. Tell each skill this, so that it records its choices in its report and does not ask. If a skill or subagent still asks, do not guess: stop and report the question.
- **State:** use other skills only by name, input, and output. Do not pass a full report from one skill to the next: it can bias the next one. For each verify check, keep its full line, target, and last result for steps 5 and 6.
- **Narration:** start each step with its **Say** line. When a skill or subagent finishes, say `<what finished>. Next: <next>`.
- **Output:** show the output of each stage in your response when the stage ends, before the next stage's output: summary, critique, drift, gate, verify, review, fixes, final report. Do not hold outputs for the final report: the user reads along. Stages that run in parallel can end in another order: show them in this order.
- **Limits:** if a step fails, fix it when the fix is cheap, local, and reversible and does not skip or weaken a check, and note it in the report. Else stop and report. Never report a failed check as passed. Write to shared systems (GitHub, issue trackers, shared data) only for the push and ready mark of step 6.

## 1. Intake (the only user stop)

- **Say** `Intake: <target>`. The user or a calling skill can also give a spec, a start point, checks, a verify target, a review level, and answers to the questions below. Use what they give, and do not ask about it again. If the target is not checked out, say so and stop. Do not check out or switch branches.
- Start point, if not given: fetch, then use the merge-base of `HEAD` with the remote PR base (for example `origin/main`), else with the remote default branch. Reason: a stale local base gives the wrong diff. If nothing changed since the start point, say "no changes" and stop.
- **Mode:** say which one and why. The user's words win ("fix", "only report", "do not fix"). Else:
  - **fix:** the change is the user's. The PR author is the current `gh` user, or there is no PR and the local `git` user made the commits since the start point, or there are only uncommitted changes.
  - **only report:** all other cases, also when the author is not clear. Do not edit, commit, push, post to GitHub, or change the PR state. If the target is a PR, and the tree is not clean or `HEAD` is not the PR head, say so and stop. Reason: local edits must not go into the report on the PR.
- In fix mode, with uncommitted changes or on the default branch, ask what to do with the changes, and a new branch name. Do the answers before step 2. Reason: all stages must see the same change, and `fix-issues` asks both. Do not ask which parts to run: skip a part only if the user says so in plain words, for example "skip the critique".

## 2. Summarize, critique, and check for drift

- **Say** `Summarizing, critiquing, and checking for agent drift`. Use the change since the start point for all three.
- **Critique:** start a fresh subagent in the background (strong `opus` / `sol`, high effort). Tell it to run the `critique` skill, and not to ask the user. Give it the user's request word for word, the spec if any, and the user's decisions, without your reasons. Reason: it must not reject a choice that the user already made. No subagent support: run `critique` in this session, and note the lost isolation in the report.
- **Summary:** at the same time, run `summarize-changes` in this session. Show the summary immediately, then the critique when it ends.
- **Drift:** after the critique is shown, run `agent-drift` in this session. Show its report as response text before any other tool call, also when it found nothing. Give it the user request, the decisions, the spec if any, and two targets: this session, for the actions of this run and of the build before it, and the change since the start point.

## 3. Gate

- **Say** `Critique: <verdict>. Drift: <n findings | none | not checked>. <Continuing | Stopping>`. Write this line as response text before any other tool call.
- Stop if one of these is true. Reason: more work on a wrong approach or a wrong goal is waste, and the user must decide.
  - The critique says `rethink` or `drop`: report the verdict, its reason, the main arguments, the strongest argument against it, and the better option or workaround.
  - `agent-drift` gives one or more findings: report each finding with its evidence, its effect on the user's goal, and the correction. Do not apply the correction.
  - The critique has no verdict (`critique` is not installed or did not finish): report why. Do not write your own critique. If the user skipped the critique, do not stop for it.
- On a stop, do not verify, review, fix, push, or change the PR state. Put what the user must decide first in the report.
- Else (`keep` or `adjust`, and no drift findings): continue. If `agent-drift` is unavailable or incomplete and gives no findings, record the gap and continue. After a stop, if the user says to continue, go to step 4. Repeat step 2 only if the code changed.

## 4. Verify and review in parallel

- **Review level**, if not given, the first that fits: subtle logic, security, data, or concurrency → `high`; usual logic → `medium`; small or familiar → `low`. Use `xhigh` and `max` only if the user named them.
- **Verify:** say `Verifying (<model>, <effort>) and reviewing (<level>)`. Start a subagent in the background with the [verify brief](references/verify-brief.md). If it returns **doesn't work** and no check could run because the change does not build or start, wait for the review, then skip step 5 and report all results.
- **Review:** at the same time, run `code-review` in this session. If it ends first, say only that it is done, and show its findings after the verify result. Run it in this session because it starts its own subagents, and some agents do not let a subagent do that. Review the PR if the local `HEAD` is the PR head and the tree is clean, else the local diff from the start point. Reason: a PR review reads only the pushed diff. Always pass the level, because `code-review` reuses the last level otherwise. Never pass `--fix`: `fix-issues` does the fixes. No `code-review` skill: start a fresh reviewer subagent with the [reviewer brief](references/reviewer-brief.md). No subagent support: run the verify yourself after the review, and note the lost isolation in the report.

## 5. Fix, or check the findings

- **Only report mode:** say `Checking <n> findings`. Run `verify-review-findings` on the review findings. Give it the target (the PR, or the range from the start point), and tell it to verify all batches without a question, also when there are more than its limit. Show its table, and go to step 6. Reason: no fix step checks the findings. If the review has no findings, say so and do not run the skill, because it asks for a list. Skip the rest of this step.
- **Fix mode:** say `Fixing <n> issues`. Merge the verify **Problems**, the review findings, and the changes that an `adjust` critique asks for into one list, and remove duplicates. Leave out **Bugs already there** and **Not proven**: they go to the report. If the list is empty, skip `fix-issues`.
- Run `fix-issues` once on the list, on the current branch, and tell it "the changes and branch are done". Mark each item as an unverified claim to check against the code. Reason: a checker that trusts the claim can accept a false finding. Ask `fix-issues` to defer NEEDS_DECISION items to its table. Tell it that an item is NEEDS_DECISION if its fix changes the public API (also CLI flags, accepted input, and error behavior) in a way that the request or spec does not settle, stored data, or the scope of the request or spec. Reason: the user must choose these.
- Run the full checks (lint, typecheck, tests) once on the final branch. If the fixes changed code, also start a new verify subagent with the same brief. Repeat only the checks that failed or that the fixes can affect. If unsure, repeat the check. The new result replaces the old one, also when the check did not finish. Show the fix table, the checks, and the repeated results. Do not start a second fix round: report what fails now.

## 6. Push and report

- **Say** `Reporting`. In only report mode, go to the last item. If there is a PR and its author is the current `gh` user, push the fix commits once. Else do not push or open a PR, and list the local commits in the report. Reason: a push to another author's branch is a shared write the user did not approve.
- Mark a draft PR of the current `gh` user ready only if a fresh read shows that the remote PR head is the local `HEAD` that the checks ran on, the tree is clean, all full checks pass, at least one new-behavior check passed, the last result of every verify check that ran is a pass, no `fix-issues` item is FAILED or an open NEEDS_DECISION, and no stop from step 3 is open. A stop is closed when the user says to continue. Else say why it stays a draft. Do not change the state of a PR that is already ready.
- Report in your response, in the [report format](references/report.md).
