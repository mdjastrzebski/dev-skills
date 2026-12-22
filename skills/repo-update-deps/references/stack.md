# Stack rules

## Existing work

1. Compare local and remote update branches and open PRs, including bot PRs, with the intended base. Match the actual diff by manifest, lockfile, group and target version. Report any sources you could not check.
2. Skip covered updates. For partial overlap, show the remaining changes and any shared lockfile conflicts. Propose resuming a compatible branch or waiting for the overlapping work. List obsolete PRs and leave them open.
3. Before resuming, confirm the approved branch, base and head still match the plan. Preserve unrelated edits. Revalidate the combined change and update the existing PR only with approval. If ownership or overlap is unclear, hold that group and continue independent work.

## The PR body

- the updates (from → to)
- the migrations
- the checks with their results
- the practice evidence
- what is not proven
- the place of the PR in the stack

Write the body when you open the PR. Add the practice evidence and the CI result when you have them.

## CI

- Before approval, check workflow events, base branch and path filters, and draft conditions for every planned PR. Identify required checks that will not run.
- For default-branch-only CI, keep independent stacks on the default branch when approved. For upper PRs, run local equivalents and list checks to repeat after the maintainer retargets the PR. If repo rules require green remote checks before stacking, wait for the prerequisite to merge and the maintainer to confirm the new base.
- Wait until the CI checks of the draft PR finish, then read each result.
- A failure that the change causes: fix it in a new commit on the same branch, run the checks that can see the failure, push, and read CI again.
- A failure that the base branch also has: report it as already there.
- No CI run on the PR (for example, workflows that run only for PRs to the default branch): record CI as not proven. Investigate unexpected missing runs. Pause dependent work if a required gate is unmet.

## Blocked PRs

A PR of any type is blocked when a check or the practice check still fails because of the change, and the [update rules](update-rules.md) give no fix.

1. Commit and push the work. Open it as a draft PR, or keep the open one. Mark it blocked in the title and the body, and say what fails and what you tried. If a hook refuses the commit or the push, do not skip the hook: keep the work on the branch and report it.
2. Take the PR out of the stack. Nothing builds on it, and it is not in the merge order.
3. Record the last passing branch for each stack, or its original base if none passed. Pause later PRs in the blocked stack and work that requires the failed change.
4. Continue independent stacks from their planned bases. If uncommitted changes prevent switching, use a separate clean worktree when permitted. Otherwise preserve the work and ask for help.

## Caps for dropped deps

Record approved caps together in the policy file before new fixes. Use the last passing change that owns the file or a separate policy change from the original base. Follow the selected delivery mode. Validate the edit and update the PR body if applicable.

## Delivery

Use the requested mode or the repo preference. Default to draft PRs when allowed. If commits are forbidden, use working tree mode. If only publication is forbidden, propose local commits.

- **Draft PRs** follow step 3. If the user wants to publish manually, give the commands and PR body at each handoff. Wait for the PR and check CI before building on it.
- **Local commits** use one approved branch per stack. Make one commit per passing maintenance change or migration, unless repo rules split groups further.
- **Working tree** leaves changes unstaged. Respect branch restrictions. Give the user the commands to save each change. Wait for a clean committed base before starting another change in that tree.

For both local modes, apply the same update rules and stack order. Run local and practice checks on each change before handoff or commit. Keep blocked work separate and follow steps 2–4 of [blocked PRs](#blocked-prs). Apply the same mode to caps and fixes. Never push or open PRs in local modes. Report remote checks as unverified.
