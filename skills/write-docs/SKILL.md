---
name: write-docs
description: Use when the user wants to write new user-facing project docs or improve existing ones: the README, a docs folder, or only the pages that the user names ("write the docs", "improve the quickstart", "the README is too long"). Gives changed pages, committed one step at a time, and a report of the changes and open points.
---

# Write Docs

Write docs for human readers. If a step fails, fix it when the fix is cheap, local, and reversible (for example `nvm use`), and note it in the report. Stop and ask the user when the fix changes the scope or behavior, touches shared or external systems, needs a decision, or skips or weakens a check. Keep the stop conditions of each step. Never report a failed check as passed.

1. **Find the docs.** Find `README.md`, the docs folders, the docs tooling (such as Docusaurus, VitePress, or Mintlify), the sidebar and navigation files, versioned and generated folders, and any style guide of the project.
2. **Check the working tree.** If `git status` shows changes, tell the user and ask before the first commit.
3. **Set the scope.** Use the page paths or names from the user. Default: all user-facing docs. If a named page does not exist, ask the user. Note the user goal, for example "the quickstart is too long".
4. **Ask about the readers.** Ask the user who the readers are, what they already know, and what voice they want (for example plain, warm, playful). Do not guess. Skip questions that the user or the project docs answer. Rules for your chat replies (such as in `AGENTS.md`) are not the voice of the docs.
5. **Plan.** Show the user one row for each page in scope: path, page type (from [page types](references/page-types.md)), one specific goal, and the change (new, rewrite, improve, split, merge, move, remove). Example goal: "Take a new user from install to a first passing test." Start the plan with the readers, their level, and the voice. List gaps, such as "no quickstart". Skip generated API docs, translations, and older versions of versioned docs, and say so in the plan. With no docs and no README, plan a minimal set: README and quickstart.
6. **Get approval.** Wait for the user to approve the plan. After approval, commit moves and removes, if any.
7. **Draft.** For each page, read [page types](references/page-types.md) and [style rules](references/style.md). Write or improve the page from the template of its type, for its goal, readers, and voice. Use the docs tooling of the project, or plain Markdown. Add agent aids (a setup prompt, `llms.txt`, `.md` pages) only if the project has them or the user asks. Commit: `docs: draft quickstart`.
8. **Fill the brief.** Do steps 8 to 12 for each pass, one pass at a time, in this order: accuracy, structure, examples, plain style, cross-page. Fill the [reviewer brief](references/reviewer-brief.md) with the absolute path of this skill folder, the readers and voice, the page goals and paths, the plan decisions (the approved structure, such as pages kept whole), the known list, and the text of `references/passes/<pass>.md`. The known list holds the open points and rejected findings of earlier passes, with reasons. At the start it is "none".
9. **Add the stats (plain style pass only).** From the project root, run `node <skill-dir>/scripts/docs-stats.mjs <page paths>`, with paths relative to the root. Add the output to the brief.
10. **Start the reviewer.** Start one fresh subagent with the brief. Accuracy: strong (`opus` / `sol`), high effort. Other passes: standard (`sonnet` / `terra`), high effort. If the reviewer fails, tell the user, and ask whether to retry or skip the pass.
11. **Apply the findings** that you agree with. Reject a finding that is wrong, and note the reason. If the code does not give the needed information, and it is a fact about another tool (such as its syntax), look it up in the official docs of that tool on the web. Do not guess: if you find no answer, keep the finding as an open point. Add each rejected finding and each open point to the known list.
12. **Commit the pass**, for example `docs: apply plain style pass`. If the pass changed no file, skip the commit and say so in the report.
13. **Report.** Show the user each changed page with its goal and a one-line summary. List the rejected findings, the findings that you could not fix, and the open points, each with the reason.
14. **Offer a second round.** Let the user pick the passes to run again. Repeat steps 8 to 12 for each pass that the user picks.
