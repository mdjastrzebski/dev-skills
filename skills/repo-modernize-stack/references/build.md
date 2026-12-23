# Build

## PRs

- One PR for each tool swap.
- One cleanup PR for all removals of unused packages and all replacements of dev-only packages.
- One PR for each replacement in the runtime dependencies of a published package, because a user of the package sees it.

A PR is the unit that the maintainer reviews and reverts, so do not put two swaps in one.

Stack the PRs in this order: cleanup, then the swaps that the maintainer will most likely accept, then the package manager. The package manager goes last because it rewrites the lockfile and is the hardest to agree on. Change the order when a swap needs another one, for example `eslint-plugin-prettier` ties the formatter to the linter.

## For each PR

1. Create a branch from the planned base. Follow the repo conventions for names, commits, and changesets.
2. Migrate as in the trial, and install with the package manager of the repo.
3. Remove everything that only the old tool needed: packages, configs, ignore files, scripts, CI steps, editor settings, and docs that name the tool. Remove or rename its disable comments.
4. For a formatter swap, keep the current style settings, so that the diff is small. Commit the config and the reformatted files separately.
5. Run the [checks](#checks), commit, push, and open a draft PR.
6. Run `verify-in-practice` on the PR. Tell it that the user is away and to run its recommended checks. For local delivery, give it the local change.
7. Wait for CI and read it. Fix failures that the change causes in new commits.

## Checks

- Take the CI checks from the workflow files, and run them locally. Report a failure that the base branch also has as already there.
- Never skip or weaken a check to get a pass: no deleted tests, blind snapshot updates, or new ignores.
- Bundler swap of a published package: compare the packed files (`npm pack --dry-run`) and the types, before and after.
- Test runner swap: the same tests run by name, with no new skipped tests.
- A loss that the plan does not name: hold that swap, and ask in step 7 of the skill.

## Delivery

Use the mode that the user or the repo asks for. The default is draft PRs.

- **Local commits**, when publication is not permitted: one branch for each PR, with the same bases. Do not push.
- **Working tree**, when the repo forbids agent commits: leave the changes uncommitted, one swap at a time. Give the commands to save them, and wait for a clean base before the next swap.

## The PR body

- the packages and tools out and in, and the problem that the swap solves
- the trial evidence and the accepted losses
- the checks with their results, and the practice evidence
- what is not proven
- for a PR that builds on another PR: that PR, and the restack commands

## Restack commands

A squash or rebase merge rewrites the commits of the lower PR. For each PR that builds on another PR, record the commit of `git merge-base <lower-branch> <upper-branch>`, and give these commands with the real values:

```sh
git fetch origin
git switch <upper-branch>
git rebase --onto origin/<original-base> <recorded-commit>
git push --force-with-lease
gh pr edit <upper-pr> --base <original-base>
```

The maintainer runs them after the PR below merges. Do not run them in this run.

## Blocked PRs

A PR is blocked when a check or the practice check still fails because of the change.

1. Keep the work: push it as a draft PR, mark it blocked in the title and body, and say what fails and what you tried.
2. Take it out of the stack, so that nothing builds on it.
3. Continue with the PRs that do not need it, from the last passing branch.

## Report

Give the items that apply:

- the PRs or local changes in merge order, with base, checks, and practice verdict
- measured gains and accepted losses
- blocked and rejected swaps
- restack commands
- what is not proven
- temporary files left behind
