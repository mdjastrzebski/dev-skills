# Evaluate a swap

The branch of the PR is the experiment. Do the real migration there, so that the work is ready to merge if the result is good. Do not do a separate trial first.

## Before the migration

Collect all evidence from the old tool while it is still installed. Keep it in a temporary folder outside the repo.

1. **Install:** install with the current package manager and its lockfile, without a change to the lockfile (for example `npm ci`), because a fresh checkout has no dependencies and an old `node_modules` can be out of date. Do this on each new branch. If the install fails, stop and ask: without it, there is no baseline.
2. **Checks:** run the current checks on the base of the first PR, once for each run of the skill. Report their failures apart from the failures that a swap causes. For a stacked PR, the local result of the PR below is the baseline.
3. **Old tool:** save only what the type of swap needs:
   - **Linter:** the active rules (`--print-config`) for each type of file, the list of linted files, and the custom rules that detect their test defect. Get the list from the `filePath` values of `eslint . --format json`, with the paths and options of the lint script. Do not remove ESLint until the saved list has files in it.
   - **Package manager:** the resolved versions.
   - **Test runner:** the test names, the skipped tests, the coverage numbers, and the result with the test defects.
   - **Bundler of a published package:** the [package check](#package-check) on the old build, with the packed file.
   - **Formatter or unused package:** nothing more.
4. **Only when speed is a reason for the swap:** the time of the old tool, as the median of three runs. Write down the cache conditions.

Remove the test defects before you migrate.

## After the migration

1. Run the checks one time, after the old tool, its packages, and its config are removed. Find what still installs the old tool (`why`).
2. Do only the checks for the type of swap, and compare with the saved evidence:
   - **Formatter:** count the changed files, and look for changes that are not only layout.
   - **Linter:** compare the active rules. Compare the saved list of linted files with `oxlint --debug=files`, and give each file that is in only one list in the PR. Put one defect for each important rule and each custom rule in the code, and confirm that the new tool detects it. For a custom rule, use the same defect as before. With the preset, also prepare the [linter decisions](#linter-decisions).
   - **Package manager:** compare the resolved versions.
   - **Test runner:** put the same defects in the code, one for each kind of test, and confirm that the tests fail. Compare the test names and the skipped tests, because equal counts do not prove equal coverage. Compare the coverage numbers with the limits in CI, because tools count in different ways. Assertions can be stricter, for example `toThrow` with a promise: find the cause before you change a test.
   - **Bundler of a published package:** do the [package check](#package-check) on the new build.
   - **Unused package:** the checks pass without it. A shared config can need a package that looks unused.
3. Record each lost rule, plugin, or option with its effect in this repo.
4. **Only when speed is a reason for the swap:** measure the time of the new tool in the same way and under the same cache conditions.

Remove the test defects before you commit. If you changed anything after the checks in step 1, run the affected checks again on the final state.

Stop early when you find a problem that has no cheap fix. Do not finish the other checks: [block the PR](build.md#blocked-prs) and continue with the next one.

## Linter decisions

With [`@callstack/oxlint-preset`](swaps.md#callstackoxlint-preset), two decisions need counts that only a run can give. Build the PR with the recommended choice, and ask in the PR and in the report:

- **Baseline or migrated rules:** only if many new reports remain after the automatic fixes. Build the PR with the baseline. Then evaluate the migrated config in a temporary clone outside the repo, on the same base, because some delivery modes permit no extra branch. Give the number of reports, and the failures and losses of the migrated config.
- **Comment rule:** build the PR with the rule on, and give its number of reports.

If the user already gave an answer, build that choice and do not ask. An open linter decision does not block the PRs above. If the user picks the other choice, make it a [new commit](build.md#new-commit-on-a-lower-pr). For the migrated rules, also revert the automatic fixes of the preset, and remove the baseline file, its docs, and the preset package. Then do the steps after the migration again on this PR, because the earlier evidence is for a different state.

## Package check

Build, type check, and tests can all pass with a broken package, because tests often import from `src/`. Do this check on the old build before the migration, and on the new build after it. Use a temporary folder outside the repo for the packed files:

1. Pack the package. Check that each path in `main`, `module`, `types`, `exports`, and `bin` is in the packed file.
2. Install the packed file in an empty folder. Load each entry point in each format that the package gives (ESM, CJS), run each `bin`, and compare the exported names.
3. Run the public API tests against the built package. If they import from `src/`, change the import, and restore the files immediately after the test run.
4. Compare the type declarations. Look for unexpected differences in the JS, such as a new syntax level or bundled dependencies.
5. Run `publint`.

If no CI step uses the built package, say so in the PR. Do not add a step to the PR unless the user asks.
