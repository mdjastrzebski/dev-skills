# Trials

## Temporary copy

Clone the repo into a new folder outside it (`git clone <repo-path> <temp-folder>`). Do not add a git worktree, because that changes the repo. Never push from the copy, because its remote is the repo of the user. Build and push from that repo after approval.

Install there with the package manager of the repo and its lockfile. Use one copy for each trial, or reset it between trials.

## What to try

- The top tool swaps, 3 at most. `pnpm` and `bun` count as one trial.
- Smaller replacements need no trial. Read their use in the code.

## Steps

1. Run the current checks without the swap. These failures are the baseline, and the swap did not cause them.
2. Use the official migration tool, if one exists.
3. Run the new tool and the checks again.
4. Test the gaps:
   - **Linter or test runner:** put a few deliberate defects in the code, and confirm that both tools detect each one. Use representative cases, for example one for each kind of test or each important rule. Do this only in the copy.
   - **Test runner:** compare the names of the tests and the skipped tests, before and after. Equal counts do not prove equal coverage.
5. Measure time only when speed is a reason for the swap: the median of three runs under the same cache conditions, before and after.

## Trial record

Write one record for each trial to a file in the temporary folder, and give its path with the plan. Keep baseline failures apart from new failures.

```text
<from> → <to>: pass | fail
Baseline failures: <checks, or none>
New failures: <checks, or none>
Lost: <rule, plugin, or option>: <effect in this repo, or none>
Files changed: <count and main files>
Defects: <case>: old <detected | missed>, new <detected | missed>
Tests: <names missing or added, skipped before and after>
Time: <before> → <after>
```

Leave out lines that do not apply.
