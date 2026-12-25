# Evaluate a swap

The branch of the PR is the experiment. Do the real migration there, so that the work is ready to merge if the result is good. Do not do a separate trial first.

## Steps

1. **Baseline:** run the current checks once for each run of the skill, on the base of the first PR. Report their failures apart from the failures that a swap causes. For a stacked PR, the result of the PR below is the baseline.
2. Migrate, and remove the old tool, its packages, and its config. Then run the checks one time. Find what still installs the old tool (`why`).
3. Do only the checks for the type of swap:
   - **Formatter:** count the changed files, and look for changes that are not only layout.
   - **Linter:** compare the active rules and the linted files before and after. Put one defect for each important rule and each custom rule in the code, and confirm that the new tool detects it.
   - **Package manager:** compare the resolved versions before and after.
   - **Test runner:** put one defect for each kind of test in the code, and confirm that the tests fail. Compare the test names and the skipped tests, because equal counts do not prove equal coverage. Compare the coverage numbers with the limits in CI, because tools count in different ways. Assertions can be stricter, for example `toThrow` with a promise: find the cause before you change a test.
   - **Bundler of a published package:** do the [package check](#package-check).
   - **Unused package:** the checks pass without it. A shared config can need a package that looks unused.
4. Record each lost rule, plugin, or option with its effect in this repo.
5. **Only when speed is a reason for the swap:** measure the time before and after, as the median of three runs under the same cache conditions.

Remove the test defects before you commit.

Stop early when you find a problem that has no cheap fix. Do not finish the other checks: [block the PR](build.md#blocked-prs) and continue with the next one.

## Package check

Build, type check, and tests can all pass with a broken package, because tests often import from `src/`. Do this check on the old build first, and then on the new build. Use a temporary folder outside the repo for the packed files:

1. Pack the package. Check that each path in `main`, `module`, `types`, `exports`, and `bin` is in the packed file.
2. Install the packed file in an empty folder. Load each entry point in each format that the package gives (ESM, CJS), run each `bin`, and compare the exported names.
3. Run the public API tests against the built package. If they import from `src/`, change the import, and do not commit that change.
4. Compare the type declarations. Look for unexpected differences in the JS, such as a new syntax level or bundled dependencies.
5. Run `publint`.

If no CI step uses the built package, say so in the PR. Do not add a step to the PR unless the user asks.
