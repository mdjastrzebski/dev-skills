---
name: review-own
description: Use when the user wants a second agent to review the user's own work, usually built by a different agent or session ("review my changes", "second opinion on my branch"). Takes a PR, a branch, or a start point, and optionally the transcript of the build session; defaults to the current branch plus uncommitted changes. Gives a critique, a check for agent drift, a code review, and one list of problems. Only reports. For another person's PR, use `review-pr`. For one of these checks, use its own skill.
---

# Review Own

Run the skills below in this order, in this session, on the same target. Show the full output of each skill before you start the next one.

- Report only: do not fix, commit, or push.
- If the user names steps to skip, add, or run alone, do that.
- If a skill is missing or does not finish, say so in the report and continue.

1. **Critique.** Run `critique`. Give it the spec or the original request, if the user names one. Continue on each verdict: the user wants all the results.
2. **Drift.** Run `agent-drift` on the change and on the build session:
   - The user gives a transcript: use it.
   - This session built the change: use this session.
   - Else: use only the change, and put "build session not checked" in the report. Do not use this session as the target, because it did not build the change.
3. **Review.** Run `builtin-review`.
4. **Report** in your response, in 200 words or less. Do not repeat the outputs above.
   - **Next step:** ship, fix, or rethink, with the reason in one sentence. If the critique says `rethink` or `drop`, put that first.
   - **Problems:** from all steps, without duplicates, most severe first, each with its source step and `file:line`.
   - **Not done:** steps that were skipped or did not finish, and why.
   - If there are problems to fix, offer `fix-issues`.
