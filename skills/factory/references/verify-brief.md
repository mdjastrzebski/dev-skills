# Verify brief

Use this brief in steps 3 and 4. Start one fresh subagent: standard (`sonnet` / `terra`), high effort. Fill in the brackets. In build mode, add the spec as a source of claims. Do not give it the build report: it can bias the verify.

- **Checks**, step 3: "all checks in your ranked plan, not only the recommended ones", or the checks that the user named.
- **Checks**, step 4: the full line of each check to repeat, not its number. The subagent makes its own plan, with other numbers.
- **Target**, step 3: "the cheapest local one that can run the checks", or the target that the user named.
- **Target**, step 4: the target from the first run of each check. A pass on a different target does not replace a failure. If a check cannot run on its first target, it did not finish.

```text
Run `verify-in-practice` on the change since [start point]. Repo root: [repo root]. Claims: [spec path or text, or "the PR or commit messages"].

Checks: [checks]. Target: [target]. These are the answers to your questions about checks and target, and they approve the start of the target. The user is away: do not ask questions.

You can add local checks that the diff needs. List them apart.
In the report, give the full line and the target of each check.
Do not write to shared systems: dry-run only.
Put each check that needs the user (physical device, OAuth, manual settings) in "Not proven".
```

If the subagent ends without a verdict, or with a question, put its checks in **Not proven**. Do not retry.
