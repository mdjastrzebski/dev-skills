# Fix rules

## Disclosure

A fix in a public repo can show attackers a flaw that users still have. For each likely exploitable code scanning alert in a public repo, ask the user to choose:

- **Local (recommended):** the user continues in a draft security advisory with a temporary private fork. Offer to create the advisory.
- **Draft PR:** suitable when the flaw has low impact or the code is not released. Describe the change in neutral words, without an exploit.

## Delivery

**Draft PR** is the default:

1. Check that `git remote get-url --push --all <remote>` gives only the target repo. If not, or if you have no push access, block the row. Do not push to another remote or a fork.
2. Push to that remote by name. Open a draft PR with `gh pr create --draft -R <owner>/<repo> --base <default-branch> --head <branch>`. In the body, give the alert IDs, the change, the check results, and what is not proven.
3. Wait for CI. Fix failures that the change causes in new commits.
4. If there is no cheap fix, mark the PR as blocked in its title, and say why.

**Local** is for a private fix, or when the user or the repo does not permit a push:

- Commit on a local branch, and never push it.
- If the repo forbids agent commits, leave the change in the working tree, one row at a time.
- Report that CI did not run.

## Code and dependency fixes

1. If there is no checkout, clone the repo into a temporary folder. If the checkout has changes, use a separate worktree.
2. Create one branch for each row from the current default branch of the target repo. Rows that change the same lockfile can share a branch only if they have the same delivery, because a push publishes all commits of the branch.
3. Make the smallest change that fixes the alerts:
   - **Dependency:** take the lowest version that fixes all alerts of the row. If the version is younger than the minimum release age of the repo, ask. If it is a major version with a large migration, block the row.
   - **Code:** do not hide the alert with a disable comment or a changed scan config. If the repo has tests for that code, add one that fails without the fix.
4. Check that no vulnerable version stays in the lockfile.
5. Run the checks of the repo. Report a failure that the base branch also has as "already there".

## Secrets

1. The user rotates the secret and revokes the old one. Tell the user where to do it, and what uses the secret. A new secret alone is not sufficient, because the old one can stay active.
2. Do not push a change for the secret before the user confirms that the old secret is inactive, because the commit shows where to find it.
3. Find all places with `gh api --paginate "repos/<owner>/<repo>/secret-scanning/alerts/<number>/locations?per_page=100"`. If the request fails, report that the list is not complete.
   - In the current code, replace the secret.
   - For other places, such as an issue, give the user the link.
4. Do not rewrite git history. For a public repo, tell the user that removal from history is an optional step after the rotation.
5. The user closes the alert on GitHub.

## Settings

Change only the settings in this table, with `gh api` under `repos/<owner>/<repo>`:

| Setting                          | Request                                   | Side effect or condition                                                                  |
| -------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| Dependabot alerts                | `PUT /vulnerability-alerts`               | Also turns on the dependency graph                                                        |
| Dependabot security updates      | `PUT /automated-security-fixes`           | Needs Dependabot alerts. Opens bot PRs                                                    |
| Secret scanning, push protection | `PATCH` the repo, `security_and_analysis` | Can need a paid plan in a private repo. Push protection stops pushes that contain secrets |
| Private vulnerability reporting  | `PUT /private-vulnerability-reporting`    |                                                                                           |

- If the current value is not the one in the plan, skip the change and tell the user.
- After the change, read the setting again to confirm it.
- If an organization controls the setting, block the row.

The user changes the other settings, because a mistake can break workflows or block merges. Give the steps in the plan, with these warnings:

- **Workflow permissions:** name each job that writes and has no `permissions`, also not from its workflow. These jobs need `permissions` before the default changes to `read`.
- **Branch rules:** with one maintainer, do not require a review, because nobody else can approve. Require only status checks that run on every PR.
- **Code scanning:** do not turn on the default setup if a workflow already runs CodeQL. The setup uses Actions minutes, and can need a paid plan in a private repo.

## Dismissed alerts

Dismiss a Dependabot or code scanning alert only if the user approved that alert and its reason. A `low` rating is not a reason. Set `state=dismissed`, and put the evidence in the comment.

- Dependabot: `inaccurate`, `not_used`, or `tolerable_risk`.
- Code scanning: `false positive`, `used in tests`, or `won't fix`.
