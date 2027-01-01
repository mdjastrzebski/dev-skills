---
name: review-pr
description: Use when the user wants a full review of another person's PR or branch ("review PR 123", "review this PR for me"). Takes a PR number or URL, or a branch. Gives a summary and a critique, and stops there if the approach is wrong. Else also proves the change in practice and reviews the code. Only reports. For the user's own work, use `review-own`. For one of these checks, use its own skill.
---

# Review PR

Run the skills below in this order, in this session, on the same target. Show the full output of each skill before you start the next one.

- Report only: do not fix, commit, push, or post to GitHub.
- If the user names steps to skip, add, or run alone, do that.
- If a skill is missing or does not finish, say so in the report and continue. Exception: without a critique verdict, stop at step 3.

1. **Summary.** Run `summarize-changes`.
2. **Critique.** Run `critique`.
3. **Gate.** On `rethink` or `drop`, stop: a check of code that must change is waste. Give the verdict, and ask if the user wants to continue. On `keep` or `adjust`, or if the user skipped the critique, continue.
4. **Verify.** Run `verify-in-practice`. It needs the PR checked out, and it asks the user which checks to run.
5. **Review.** Run `builtin-review`.
6. **Report** in your response, in 200 words or less. Do not repeat the outputs above.
   - **Recommendation:** approve, request changes, or discuss the approach, with the reason in one sentence.
   - **Problems:** from all steps, without duplicates, most severe first, each with its source step and `file:line`. Review findings are claims: mark each one that you did not check as "not checked".
   - **Not done:** steps that were skipped or did not finish, and why.
   - If there are review findings, offer `verify-review-findings`.
