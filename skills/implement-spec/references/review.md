# Review rules

Use these rules in step 4 when a fresh reviewer is needed.

- Give the reviewer the spec, the start point, and the hard parts to focus on. Do not give it the builder's report: the report can bias the review.
- Tier: the builder's tier or higher, at high effort. If you built the change yourself, use standard (`sonnet` / `terra`) at high effort, or strong for a hard spec.
- Give it a progress file outside the repo, as for a builder.
- The reviewer does not edit project files. It returns deviations, unmet criteria, and bugs, each with a file and line or a check it ran. Findings it cannot check are uncertain.
- Run the full checks and any smoke test while the reviewer works. Read only failures and summaries.
