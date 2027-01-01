---
name: review-pr
description: Fully review another person’s PR (number or URL) or branch ("review PR 123", "review this PR for me"). Report a summary and critique, then practical verification and code review if the approach holds. For the user’s work use `review-own`. For one check use its skill.
---

# Review PR

- Report only. Do not fix, commit, push, or post to GitHub.
- Run in order, in this session, on one target. Show each full result before the next step.
- Honor requests to skip, add, or run individual steps.
- Report missing or incomplete skills and continue, subject to step 3.

1. Run `summarize-changes`.
2. Run `critique`.
3. **Gate.**
   - `keep`, `adjust`, or user skipped critique → continue.
   - `rethink` or `drop` → stop, give the verdict, and ask whether to continue.
   - Otherwise, if there is no verdict, stop.
4. Run `verify-in-practice`. It requires a PR checkout and asks which checks to run.
5. Run `builtin-review`.
6. **Report** in chat in 200 words or less. Do not repeat earlier outputs.
   - **Recommendation:** approve, request changes, or discuss the approach. Give the reason in one sentence.
   - **Problems:** all steps, deduplicated, most severe first. Include each source step and `file:line`. Mark unverified review findings "not checked".
   - **Not done:** skipped or incomplete steps and why.
   - For review findings, offer `verify-review-findings`.
