---
name: write-docs
description: Use when the user wants to write new user-facing project docs or improve existing ones: the README, a docs folder, or only the pages that the user names ("write the docs", "improve the quickstart", "the README is too long"). Gives changed pages, committed one step at a time, and a report of the changes and open points.
---

# Write Docs

Write docs for human readers. Add agent aids (a setup prompt, `llms.txt`, `.md` pages) only if the project has them or the user asks. Skip generated API docs, translations, and older versions of versioned docs, and say so in the plan. If a step fails, try one quick alternative. Else tell the user and ask what to do. If a reviewer fails, ask whether to retry or skip the pass.

1. **Find the docs.** Find `README.md`, the docs folders, the docs tooling (Docusaurus, VitePress, Mintlify, and others), the sidebar and navigation files, versioned and generated folders, and any style guide of the project. If `git status` shows changes, tell the user and ask before the first commit. Use the current branch.
2. **Set the scope.** Use the page paths or names from the user. Default: all user-facing docs. If a named page does not exist, ask the user. Note the user goal, for example "the quickstart is too long".
3. **Plan.** Give one row for each page in scope: path, page type (from [page types](references/page-types.md)), one short and specific goal, and the change (new, rewrite, improve, split, merge, move, remove). Example goal: "Take a new user from install to a first passing test." List gaps, such as "no quickstart". With no docs and no README, plan a minimal set: README and quickstart.
4. **Get approval.** Show the plan, and wait for the user to approve. After approval, commit moves and removes, if any.
5. **Draft.** For each page, read [page types](references/page-types.md) and [style rules](references/style.md). Write or improve the page from the template of its type, to reach its goal. Follow the docs tooling of the project. With no docs tooling, write plain Markdown: `README.md` and `docs/`. Commit: `docs: draft quickstart`.
6. **Start a reviewer.** Run the passes one at a time, in this order. For each pass, start one fresh subagent with the model and effort below. Fill the [reviewer brief](references/reviewer-brief.md) with the page goals, the page paths, and the text of the pass file. The reviewer returns findings and does not edit files.
   - Accuracy: strong (`opus` / `sol`), high effort. File: `references/passes/accuracy.md`.
   - Structure: standard (`sonnet` / `terra`), high effort. File: `references/passes/structure.md`.
   - Examples: standard, high effort. File: `references/passes/examples.md`.
   - Plain style: standard, high effort. File: `references/passes/plain-style.md`. Also run `node scripts/docs-stats.mjs <page paths>` from the skill folder, and add the output to the brief.
   - Cross-page: standard, high effort. File: `references/passes/cross-page.md`.
7. **Apply the findings** that you agree with. Reject a finding that is wrong, and note the reason. If the code does not give the needed information, do not guess: keep the finding as open.
8. **Commit the pass**, for example `docs: apply plain style pass`. Then go back to step 6 for the next pass.
9. **Report.** List each changed page with its goal and a one-line summary. List the rejected findings, the findings that you could not fix, and the open points, each with the reason.
10. **Offer a second round.** Let the user pick which passes to run again.
