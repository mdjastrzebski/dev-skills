# Build

## PRs

A PR is the unit that the maintainer reviews and reverts:

- one PR for each tool swap
- one cleanup PR for all removals of unused packages and all replacements of dev-only packages
- one PR for each replacement in the runtime dependencies of a published package, because package users can see it

Stack the PRs: cleanup, then the swaps that the maintainer will most likely accept, then the package manager. The package manager goes last because it rewrites the lockfile and is the hardest to agree on. Change the order when a swap needs another one.

## For each PR

1. Create a branch from the planned base. Follow the repo conventions for names, commits, and changesets.
2. Migrate as in the trial, and install with the package manager of the repo.
3. Remove everything that only the old tool needed: packages, configs, ignore files, scripts, CI steps, editor settings, disable comments, and docs that name the tool.
4. For a formatter swap, keep the current style settings, so that the diff is small. Commit the config and the reformatted files separately.
5. Run the CI checks of the repo locally. A failure that the base branch also has is "already there". Do not delete tests, update snapshots blindly, or add ignores to get a pass.
   - Bundler swap of a published package: compare the packed files (`npm pack --dry-run`) and the types, before and after.
   - Test runner swap: the same tests run by name, with no new skipped tests.
6. Commit, push, and open a draft PR. In the body, give the problem that the swap solves, the trial evidence, the accepted losses, the check results, and what is not proven.
7. Run the `verify-in-practice` skill on the PR, or on the local change. Tell it to run its recommended checks without a question. Add the evidence to the body.
8. Wait for CI and read it. Fix failures that the change causes in new commits.

## Delivery

Use the mode that the user or the repo asks for. The default is draft PRs.

- **Local commits**, when publication is not permitted: one branch for each PR, with the same bases. Do not push.
- **Working tree**, when the repo forbids agent commits: leave the changes uncommitted, one swap at a time. Give the commands to save them, and wait for a clean base before the next swap.

## Blocked PRs

A PR is blocked when a check still fails because of the change. Keep the work as a draft PR, mark it blocked in the title, and say in the body what fails and what you tried. Nothing builds on it: continue from the last passing branch.

## Restack commands

A squash or rebase merge rewrites the commits of the lower PR. For each PR that builds on another PR, record the commit of `git merge-base <lower-branch> <upper-branch>`. Give these commands with the real values in the PR body and the report. The maintainer runs them after the PR below merges.

```sh
git fetch origin
git switch <upper-branch>
git rebase --onto origin/<original-base> <recorded-commit>
git push --force-with-lease
gh pr edit <upper-pr> --base <original-base>
```
