# Trials

## Temporary copy

Clone the repo into a new folder outside it, on the commit that the PRs start from. That is the current remote default branch, unless the user names another base. With no remote, use the local default branch.

```sh
git clone <repo-path> <temp-folder>
cd <temp-folder>
git remote set-url --push origin no_push
git fetch "$(git -C <repo-path> remote get-url origin)" <base-branch>
git switch --detach FETCH_HEAD
```

Do not add a git worktree or fetch in the repo of the user, because both change the repo. Install in the copy with the package manager of the repo and its lockfile. Start each trial from a clean copy. Create and delete files only inside the temporary folder.

## Steps

1. Run the current checks. Their failures are the baseline: report them apart from the failures that the swap causes.
2. Migrate with the official tool, if one exists. Then run the new tool and the checks.
3. Remove the packages and config of the old tool, install, and run the checks again. Find what still installs the old tool (`why`), and give it in the plan.
4. Record each lost rule, plugin, or option with its effect in this repo, and the number of changed files.
5. **Linter or test runner:** put the same few defects in the code for both tools, and confirm that both detect them. Use one defect for each kind of test or each important rule.
6. **Test runner:** compare the test names and the skipped tests. Equal counts do not prove equal coverage. Compare the coverage numbers with the limits in CI, because tools count in different ways. Assertions can be stricter, for example `toThrow` with a promise: find the cause before you change a test.
7. **Bundler of a published package:** do the [package check](#package-check).
8. **Only when speed is a reason for the swap:** measure the time before and after, as the median of three runs under the same cache conditions.

## Package check

Build, type check, and tests can all pass with a broken package, because tests often import from `src/`. Do this check on the old build first, and then on the new build:

1. Pack the package. Check that each path in `main`, `module`, `types`, `exports`, and `bin` is in the packed file.
2. Install the packed file in an empty folder. Load each entry point in each format that the package gives (ESM, CJS), run each `bin`, and compare the exported names.
3. Run the public API tests against the built package. If they import from `src/`, change the import in the temporary copy.
4. Compare the type declarations. Look for unexpected differences in the JS, such as a new syntax level or bundled dependencies.
5. Run `publint`.

If no CI step uses the built package, say so in the plan. Do not add a step to the PR unless the user asks.
