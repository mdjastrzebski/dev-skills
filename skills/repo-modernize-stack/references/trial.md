# Trials

## Temporary copy

Clone the repo into a new folder outside it (`git clone <repo-path> <temp-folder>`). Do not add a git worktree, because that changes the repo. Never push from the copy, because its remote is the repo of the user.

Install there with the package manager of the repo and its lockfile. Start each trial from a clean copy.

## Steps

1. Run the current checks. Their failures are the baseline: report them apart from the failures that the swap causes.
2. Migrate with the official tool, if one exists. Then run the new tool and the checks.
3. Record each lost rule, plugin, or option with its effect in this repo, and the number of changed files.
4. **Linter or test runner:** put the same few defects in the code for both tools, and confirm that both detect them. Use one defect for each kind of test or each important rule.
5. **Test runner:** compare the test names and the skipped tests. Equal counts do not prove equal coverage.
6. **Only when speed is a reason for the swap:** measure the time before and after, as the median of three runs under the same cache conditions.
