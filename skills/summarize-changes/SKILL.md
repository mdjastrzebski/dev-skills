---
name: summarize-changes
description: Use when the user asks to summarize, explain, or get an overview of a PR, branch, git range, or their current changes ("what does this PR do", "summarize my branch", "is this the right approach"). Takes a PR number or URL, a branch, or `A..B`; defaults to the current branch plus uncommitted changes, against the PR base when one exists. Gives a short summary for a human reviewer: what changes and why, then the decisions and assumptions behind the code, each with the place to review. Not for line-level code review.
---

# Summarize Changes

Work back from the code to a short PR description and the spec behind it, so that the reader can decide if they agree with the change. Give evidence and let the human judge; give no overall verdict. Read only: do not edit files, commit, push, post to GitHub, or use subagents.

1. **Collect.** Run `node <skill-dir>/scripts/collect-changes.mjs [target]`. On error, show the message and stop; if `gh` failed for a PR, ask for the branch name. If a sandbox or blocked network caused a `gh` error (also in `prLookup`), run the command again one time with network access. If `files` is empty, say "no changes" and stop; report other `prLookup` errors. `gh_missing` is not an error: continue without PR data. Show `baseRef` as `<base>` in the template, even when it is not the default branch.
2. **Find the intent.** Use the spec or issue the user names, else `pr` (title, body, `linkedIssues`), else local `*SPEC*` or `PLAN*` files at the repo root (even if git ignores them), else changesets, ADRs, or docs in the diff, else issue keys in the branch name or commits, else commit messages. If none, write "intent inferred from code".
3. **Read.** Read the diff with `node <skill-dir>/scripts/collect-changes.mjs --diff [target] -- <path>...`, with the same target as step 1, in batches of about 4,000 tokens (estimate from `added` and `removed`). Split a large file with `--lines <start>-<end>`; a last line `[diff continues: ...]` gives the rest. Read implementation first, then tests in separate calls; go in depth on risky paths. Track which files you read, skimmed, or skipped.
4. **Large change** (`totals` over ~30 files or ~1,500 lines): read by priority: public interfaces, types, schemas, deleted code, entry points, core logic. Spot-check each mechanical pattern (renames, codemods, import moves), then collapse it into one line. Read in depth the files that break the pattern.
5. **Find the decisions and assumptions.** They are the main part of the summary, because they are what the reader must agree with.
   - A decision is a choice where a good developer could choose differently, and the other choice gives different behavior, API, data, or maintenance cost. Keep at most 5, most impact first. Leave out choices that only follow the repo's patterns.
   - For each decision, find the alternative and the reason. If no source gives the reason, write "reason not stated": do not invent one.
   - An assumption is something that the code needs to be true but does not check. Keep at most 3, and say what goes wrong if it is false.
   - Find each place in the code where a decision or assumption lives, as `file:line`.
6. **Compare with the intent.** Note what the intent promises and the diff does not do, what the diff does and the intent does not mention, and topics that do not belong together. If the diff is much larger than its goal suggests, find what makes it large.
7. **Verify.** Check the main claims with quick read-only commands (for example, run the tests) when repo rules permit. If a claim is wrong, correct the summary.
8. **Print** the template, in 300 words or less. For a large change, keep the limit and leave out the items with the least impact. Then answer the user's follow-up questions.
   - Write for a developer who knows the project but did not read the diff. Say what the code does, and explain a new term where you first use it.
   - Say each fact one time, in the section where the reader needs it.
   - Leave out a section or line that has nothing to say, except **Checked**. Do not write "none", "matches intent", or "follows the patterns".
   - Add a mermaid `flowchart` only if the user asks for one.

```text
## <what the change does, as a PR title>
`<PR # / branch / range>` · base `<base>` · N files, +X/−Y · uncommitted <included | not included>

<Why: the problem, then how the change solves it. 2-3 sentences. If no source gives the problem, add "(intent inferred from code)".>

**What changes**
- <behavior, API, or data: before → after> (2-5 bullets)

**Decisions to review**
1. **<the choice>**, not <the alternative>. <The reason, or "Reason not stated."> <What it costs or can break.> `file:line`

**Assumptions**
- <what must be true>. If not: <what goes wrong>. `file:line`

**Gaps**
- <missing from the change, not in the intent, or unrelated topic>

**Size:** <what makes the diff large, only if the size is surprising>
**Risk:** <low | medium | high>: <the worst realistic result, and what protects against it>
**Checked:** <what you ran and the result>. Not checked: <claims that rest on reading, files not read>.
```
