---
name: implement-spec
description: Use when the user has a spec and wants it built ("implement the spec", "build SPEC.md"). Takes `SPEC.md` at the working tree root, a pasted spec or file, or a GitHub issue. Gives the verified change as commits, an optional draft PR, and a short report.
---

# Implement Spec

Build the spec in a sized subagent, then verify. Do not write the code yourself. Do not re-open the spec. If a step fails, fix it when the fix is cheap, local, and reversible (for example `nvm use`), and note it in the report. Stop and ask the user when the fix changes the scope or behavior, touches shared or external systems, needs a decision, or skips or weakens a check. Never report a failed check as passed.

Narrate in one-line updates. The user sees your text, not your tool calls.

- Start each step with its **Say** line, before any tool call.
- When a subagent report or notification arrives, say `<what finished>. Next: <next>`.
- Run subagents in the background. On each turn while one runs, read its progress file and say `<role> (<model>, <effort>) [<elapsed>]: <new lines | no new step>`.

## 1. Prepare

- **Say** `Preparing: <spec source>`.
- Spec: the pasted text, named file, or GitHub issue (`gh issue view <n> --comments`), else `SPEC.md` at the repo root. If none, stop.
- Read the spec. Ask the user only about gaps that change the design. Decide small gaps and record them.
- Find the test, lint, and typecheck commands (`AGENTS.md`, `README`, package scripts). Do not run them yet.
- Ask the user in one question and wait: commit current changes (if any)? New branch `<type>/<short-slug>` (e.g. `feat/`, `fix/`, `refactor/`), if on the default branch? Draft PR? Then do what the user chose (commit, branch) and record `HEAD` as the start point.

## 2. Pick the builder

- **Say** `Builder: <difficulty>, <model>, <effort>`.
- Tiers: **light** = `haiku` / `luna`, **standard** = `sonnet` / `terra`, **strong** = `opus` / `sol`, **frontier** = `fable` / `astra`. Use only standard or strong: light is too weak, frontier costs too much.
- Size by the hardest logic in the spec, not by the number of files. A good spec makes most builds standard. A user choice wins. Set model and effort explicitly.
- **Simple** (1–2 files, a pattern to copy): standard, medium effort.
- **Moderate** (many files, moves, familiar refactors, usual logic, new tests): standard, high effort.
- **Hard** (subtle new logic, concurrency, data migrations, security): strong, high effort.
- For a spec with phases or one too large for one builder, use one builder per phase, in sequence, and verify each.

## 3. Brief the builder

- **Say** `Starting builder (<model>, <effort>)`, plus `: <phase>` for a phased spec. Give it:
- the spec path ("read it in full first") or the pasted text, plus your gap decisions and its phase
- the check commands: run focused checks while building and the full checks once before finishing
- the rules: stay in scope, do not change the spec, push only for the PR, do not do risky actions the spec does not ask for (migrations, new dependencies), do not ask questions
- commits: commit after each major step, when its focused checks pass. If the user wants a PR, open a draft PR after the first commit, and push after each later commit.
- progress: when it starts and finishes each major step, append a line of under ~10 words to a new temp file outside the repo
- the return: summary, deviations with reasons, check results, how to try it

## 4. Review

- **Say** `Reviewing: <me | reviewer (<model>, <effort>)>`.
- If the builder fails or reports a blocker, do not retry. Tell the user. Else measure the diff from the start point, with untracked files.
- Small diff: read it yourself. Large diff (over ~500 lines or 10 files) or a hard build: start a fresh reviewer. Give it the spec, the start point, and the hard parts to focus on, not the builder's report. Use the builder's tier or higher, at high effort. Give it a progress file too.
- The reviewer does not edit project files. It returns deviations, unmet criteria, and bugs, each with a file and line or a check it ran. Findings it cannot check are uncertain.
- Run the full checks and any smoke test while the reviewer works. Read only failures and summaries.

## 5. Fix and verify

- **Say** `Fixing <n> bugs` or `Verifying`.
- Send concrete bugs to the same builder, in one fix round, with focused regression tests.
- Ask the user only about deviations or fixes that change behavior or scope.
- Run the full checks again only if the fix round changed code. Then check each acceptance criterion.

Report: **Changed** (key files), **Deviations**, **Builder** and **Reviewer** (difficulty, model, effort), **Review fixes**, **Checks**, **Criteria** (met or not), **Try it**, **PR** (link). If there is a PR, update its body to describe the final change. Do not mark it ready unless asked.
