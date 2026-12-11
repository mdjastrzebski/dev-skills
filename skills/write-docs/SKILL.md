---
name: write-docs
description: Use when the user wants to write new user-facing project docs or improve existing ones: the README, a docs folder, or only the pages that the user names ("write the docs", "improve the quickstart", "the README is too long"). Gives changed pages, committed one step at a time, and a report of the changes and open points.
---

# Write Docs

Write docs for human readers. If a step fails, try one quick alternative. Else tell the user and ask what to do.

1. **Find the docs.** Find `README.md`, the docs folders, the docs tooling (Docusaurus, VitePress, Mintlify, and others), the sidebar and navigation files, versioned and generated folders, and any style guide of the project.
2. **Check the working tree.** If `git status` shows changes, tell the user and ask before the first commit.
3. **Set the scope.** Use the page paths or names from the user. Default: all user-facing docs. If a named page does not exist, ask the user. Note the user goal, for example "the quickstart is too long".
4. **Plan.** Show the user one row for each page in scope: path, page type (from [page types](references/page-types.md)), one short and specific goal, and the change (new, rewrite, improve, split, merge, move, remove). Example goal: "Take a new user from install to a first passing test." List gaps, such as "no quickstart". Skip generated API docs, translations, and older versions of versioned docs, and say so in the plan. With no docs and no README, plan a minimal set: README and quickstart.
5. **Get approval.** Wait for the user to approve the plan. After approval, commit moves and removes, if any.
6. **Draft.** For each page, read [page types](references/page-types.md) and [style rules](references/style.md). Write or improve the page in the files, from the template of its type, to reach its goal. Follow the docs tooling of the project, or write plain Markdown with no tooling. Add agent aids (a setup prompt, `llms.txt`, `.md` pages) only if the project has them or the user asks. Commit: `docs: draft quickstart`.
7. **Fill the brief.** Do steps 7 to 11 for each pass, one pass at a time, in this order: accuracy, structure, examples, plain style, cross-page. Fill the [reviewer brief](references/reviewer-brief.md) with the absolute path of this skill folder, the page goals, the page paths, and the text of the pass file `references/passes/<pass>.md`.
8. **Add the stats (plain style pass only).** From the project root, run `node <skill-dir>/scripts/docs-stats.mjs <page paths>`, with paths relative to the root. Add the output to the brief.
9. **Start the reviewer.** Start one fresh subagent with the brief. Accuracy: strong (`opus` / `sol`), high effort. Other passes: standard (`sonnet` / `terra`), high effort. The reviewer returns its findings to you and does not edit files. If the reviewer fails, tell the user, and ask whether to retry or skip the pass.
10. **Apply the findings** that you agree with. Reject a finding that is wrong, and note the reason. If the code does not give the needed information, do not guess: keep the finding as an open point.
11. **Commit the pass**, for example `docs: apply plain style pass`. If the pass changed no file, skip the commit and say so in the report.
12. **Report.** Show the user each changed page with its goal and a one-line summary. List the rejected findings, the findings that you could not fix, and the open points, each with the reason.
13. **Offer a second round.** Let the user pick the passes to run again. Repeat steps 7 to 11 for each pass that the user picks.
