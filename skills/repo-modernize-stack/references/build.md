# Build

## PRs

A PR is the unit that the maintainer reviews and reverts:

- one PR for each tool swap, except [`node --run`](swaps.md#npm-run--node---run) when speed is not its reason
- one PR for each [package replacement](swaps.md#package-replacements) in the runtime dependencies of a published package, because package users can see it
- one cleanup PR for all removals of unused packages and all other package replacements, and for the records of [keep decisions](swaps.md#decisions). If there is no cleanup, the records get their own docs PR

Stack the PRs: the approved [priority swaps](swaps.md#priority-swaps) in their order, then cleanup, then the other swaps, with those that the maintainer will most likely accept first. After the package manager PR, use the new package manager in each PR above it. Change the order when a swap needs another one. If the plan has one PR at a time, build only the next PR, and report the rest as open. The first PR starts from the base in the plan.

## Delivery

Use the mode that the user or the repo asks for. The default is draft PRs.

- **Draft PRs:** do all steps below.
- **Local commits**, when publication is not permitted: do steps 1–8, with one branch for each planned PR. Never push.
- **Working tree**, when the repo forbids agent commits: do steps 2–6 and 8, one swap at a time. Create no branch and no commit. Give the commands to save the changes, and wait for a clean base before the next swap.

In both local modes, put the content of the PR body in the report.

## For each PR

1. Fetch, and create a branch from the planned base. Follow the repo conventions for names, commits, and changesets.
2. Install from the lockfile, and collect the [evidence from the old tool](evaluate.md#before-the-migration). After the removal, it is not available on the branch.
3. Migrate with the official tool, if one exists, and install with the package manager of the branch.
4. Remove everything that only the old tool needed: packages, configs, ignore files, scripts, CI steps, editor settings, disable comments, and docs that name the tool.
5. For a formatter swap, keep the current style settings, so that the diff is small. Commit the config and the reformatted files separately. For a linter swap, commit the config, the automatic fixes, and the baseline separately.
6. [Evaluate](evaluate.md#after-the-migration) the swap. Its checks are the CI checks of the repo, run locally. A failure that the base branch also has is "already there". Do not delete tests, update snapshots blindly, or add ignores to get a pass. A lint baseline that the user approved in the plan is permitted.
7. Commit.
8. **Practice check:** decide by the effect of the change, not by the type of tool. Run the `verify-in-practice` skill if the diff changes shipped code in more than layout, the build output, or the resolved versions of runtime dependencies. Examples: a bundler swap, automatic lint fixes in shipped code, or a package manager swap that moves a runtime dependency to another version. If nothing of this changes, the evaluation is sufficient: say so in the PR. Tell the skill that old behavior must stay the same, and to run its recommended checks and its old-path checks without a question. If the verdict is negative, fix the cause or [block the PR](#blocked-prs).
9. Push, and open a draft PR. In the body, give the reason for the swap, the evaluation results, the answers to the open questions of the plan, the accepted and the new losses, the [linter decisions](evaluate.md#linter-decisions) with their counts, your recommendation to merge or close, the check results, what is not proven, and the PR below it, if there is one.
10. Wait for CI and read it before you start the next PR. Fix failures that the change causes in new commits. If there is no cheap fix, [block the PR](#blocked-prs). Some workflows do not run for a PR that builds on another PR: then say that CI is not proven.

After the last PR, switch back to the branch that the user had.

## Ready PRs

PRs stay drafts by default, because most of them must wait for the PR below, and a ready PR can notify reviewers. If the user asks for ready PRs, mark the lowest open PR of the stack ready after CI passes, and also the practice check if step 8 requires it for that PR. Do not mark a blocked PR, or a PR with CI that is not proven.

## New commit on a lower PR

Add the change as a new commit, and do not rewrite the lower branch. The PRs above still have the old state, so move them at once:

```sh
git switch <top-branch>
git rebase --update-refs <changed-branch>
git push --force-with-lease origin <each-branch-above>
```

These commands do not move a blocked branch, because nothing builds on it. Leave it, and move it only if the user [approves it later](#blocked-prs). Then run the checks again for each moved PR. The plan approval covers this force push only for branches that this run made. If a branch has commits of another person, ask first.

## Blocked PRs

A PR is blocked when a check still fails because of the change, when the swap has a loss that the user did not approve, or when you recommend to close the PR. Nothing builds on it: continue from the last passing branch.

- **Draft PRs:** keep the work as a draft PR, mark it blocked in the title, and say in the body what fails and what you tried.
- **Local commits:** keep the work on its branch, and report it.
- **Working tree:** stop, and ask the user to keep or discard the changes.

If the user approves a blocked PR later, move only its own commits to the top of the stack: `git rebase --onto <top-branch> <old-base> <branch>`. `<old-base>` is the last commit of the branch that the PR was built on. Regenerate the lockfile, evaluate the PR again, and change its base.

## Restack commands

A squash or rebase merge rewrites the commits of the merged PR, so the PRs above it must move. Give these commands once in the report, with the real branch names. The maintainer runs them after each merge.

```sh
git fetch origin
git switch <top-branch>
git rebase --update-refs --onto origin/<base-branch> <old-tip>
git push --force-with-lease origin <each-remaining-branch>
gh pr edit <next-pr> --base <base-branch>
```

- `<old-tip>` is the last commit of the merged PR: `gh pr view <merged-pr> --json headRefOid --jq .headRefOid`.
- If the user closes a PR that other PRs build on, use the same commands to take its commits out of them. `<old-tip>` is the last commit of the closed PR. If the closed PR was not the lowest one, use the branch of the PR below it in place of `origin/<base-branch>` and `<base-branch>`.
- `--update-refs` moves all branches of the stack at once. It needs Git 2.38 or later, and a local branch for each PR.
- If the lockfile has a conflict, regenerate it with the package manager of that branch. Run the checks again before the push.
