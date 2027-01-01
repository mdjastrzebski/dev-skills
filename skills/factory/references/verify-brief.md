# Verify brief

In steps 3 and 4, start one fresh subagent per step (standard `sonnet` / `terra`, high effort). Include any spec as a claim source. Withhold build and critique reports to avoid bias.

- **Step 3:** use the user’s checks and target when given. Defaults:
  - **Checks:** "all checks in your ranked plan, not only the recommended ones".
  - **Target:** "the cheapest local one that can run the checks".
- **Step 4:**
  - **Checks:** give each full check line. Numbers can change between plans.
  - **Target:** reuse each check’s original target. A pass elsewhere cannot replace a failure. If the check cannot run there, mark it incomplete.

```text
Run `verify-in-practice` on the change since [start point]. Repo root: [repo root]. Claims: [spec path or text, or "the PR or commit messages"].

Checks: [checks]. Target: [target]. These are the answers to your questions about checks and target, and they approve the start of the target. The user is away: do not ask questions.

You can add local checks that the diff needs. List them apart.
In the report, give the full line and the target of each check.
Do not write to shared systems: dry-run only.
Put each check that needs the user (physical device, OAuth, manual settings) in "Not proven".
```

If the subagent ends without a verdict, or with a question, put its checks in **Not proven**. Do not retry.
