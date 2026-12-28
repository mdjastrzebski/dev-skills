# Fix rules

## Disclosure

A code scanning alert is private, but a fix in a public repo can show attackers a flaw that users still have. For each likely exploitable code flaw in a public repo, ask the user to choose:

- **Local (recommended):** the user continues in a draft security advisory with a temporary private fork. Offer to create the advisory.
- **Draft PR:** suitable when the flaw has low impact or the code is not released. Describe the change in neutral words, without an exploit.

Dependency updates do not need this choice, because their advisories are already public.

## Delivery

- **Draft PR** is the default. Push and open a draft PR with the alert IDs, the change, the check results, and what is not proven. Wait for CI, and fix failures that the change causes in new commits. If there is no cheap fix, mark the PR as blocked in its title, and say why.
- **Local** is for a private fix, or when the user or the repo does not permit a push. Commit on a local branch, and never push it. If the repo forbids agent commits, leave the change in the working tree, one row at a time. Report that CI did not run.

## Code and dependency fixes

1. If there is no checkout, clone the repo into a temporary folder. If the checkout has changes, use a separate worktree.
2. Create one branch for each row from the remote default branch. Rows that change the same lockfile can share a branch only if they have the same delivery, because a push publishes all commits of the branch.
3. Make the smallest change that fixes the alerts:
   - **Dependency:** take the lowest version that fixes all alerts of the row. If the version is younger than the minimum release age of the repo, ask. If it is a major version with a large migration, block the row: that work is a separate dependency update.
   - **Code:** fix the cause. Do not hide the alert with a disable comment or a changed scan config. If the repo has tests for that code, add one that fails without the fix.
4. Check that no vulnerable version stays in the lockfile, for example with `pnpm why <package>`.
5. Run the checks of the repo. Report a failure that the base branch also has as "already there".

## Secrets

1. Tell the user where to rotate the secret, and what uses it. The user does the rotation, because a wrong order can stop production.
2. Do not push a change for the secret before the user confirms the rotation. Reason: the commit shows where to find a secret that still works.
3. Find all places with `gh api --paginate "repos/<owner>/<repo>/secret-scanning/alerts/<number>/locations?per_page=100"`. If the request fails, report that the list is not complete. In the current code, read the secret from a secret store or an environment variable instead. For other places, such as an issue, give the user the link.
4. Do not rewrite git history. For a public repo, tell the user that removal from history is an optional step after the rotation.
5. The user closes the alert on GitHub.

## Settings

Change only these settings, with `gh api` under `repos/<owner>/<repo>`. If the current value is not the one in the plan, skip the change and tell the user. After the change, read the setting again to confirm it. If an organization controls the setting, block the row.

| Setting                          | Request                                   | Side effect or condition                                                                  |
| -------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| Dependabot alerts                | `PUT /vulnerability-alerts`               | Also turns on the dependency graph                                                        |
| Dependabot security updates      | `PUT /automated-security-fixes`           | Needs Dependabot alerts. Opens bot PRs                                                    |
| Secret scanning, push protection | `PATCH` the repo, `security_and_analysis` | Can need a paid plan in a private repo. Push protection stops pushes that contain secrets |
| Private vulnerability reporting  | `PUT /private-vulnerability-reporting`    | The maintainers get the reports                                                           |

The user changes the other settings, because a mistake can break workflows or block merges. Give the steps in the plan, with these warnings:

- **Workflow permissions:** each job that writes and has no `permissions`, also not from its workflow, needs them before the default changes to `read`. Name these jobs.
- **Branch rules:** with one maintainer, do not require a review, because nobody else can approve. Require only status checks that run on every PR.
- **Code scanning:** do not turn on the default setup if a workflow already runs CodeQL. The setup uses Actions minutes, and can need a paid plan in a private repo.

## Dismissed alerts

Dismiss a Dependabot or code scanning alert only if the user approved that alert and its reason. A `low` rating is not a reason. Set `state=dismissed`, and put the evidence in the comment.

- Dependabot: `inaccurate`, `not_used`, or `tolerable_risk`.
- Code scanning: `false positive`, `used in tests`, or `won't fix`.
