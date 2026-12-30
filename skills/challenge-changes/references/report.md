# Report format

Use these parts in this order. Leave out a part that does not apply, but name each check that was skipped or did not finish.

- **Critique:** the verdict and reason. List each change that an `adjust` verdict asks for. In fix mode, say if it is fixed, not fixed, or needs a decision.
- **Drift:** no drift found, the gap, or the findings that the user chose to continue with.
- **Verify:** the verdict line, and one ✅ / ❌ / ❔ line per check.
- **Review:** the level and the finding count.
- **Mode:** fix or only report, and why.
- **Fixes** (fix mode): the `fix-issues` verdict table.
- **Problems** (only report mode): the verify problems and the confirmed review findings, most severe first, each with a suggested fix. Then the other findings with their verdict.
- **Needs decision:** each item with its options and the recommendation.
- **Not proven:** user-only checks, checks left out of the plan or not finished, fixes that no repeated check covers, and the commits for `adjust` changes, because `code-review` ran before them.
- **Bugs already there**, **Checks** (lint, typecheck, tests), **State left behind**.
- **PR:** link and state (ready or draft), or the local commits.

The user already saw the output of each stage. Give the final results here, and do not repeat the summary, the critique arguments, or the review findings in full. On a stop in step 3, give the full reasons that step 3 lists.
