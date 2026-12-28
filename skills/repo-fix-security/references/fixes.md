# Fix rules

## Disclosure

A code scanning alert is private, but a branch, commit, or PR in a public repo is not. A fix can show attackers a flaw that users still have. Dependabot advisories are already public, so dependency updates do not need this choice.

For each row that fixes a likely exploitable code flaw in a public repo, ask the user to choose:

- **Private (recommended):** use [private delivery](#delivery). The user continues in a draft security advisory with a temporary private fork. Offer to create the advisory.
- **Public PR:** suitable when the flaw has low impact or the code is not released. Describe the change in the PR in neutral words, without an exploit.

## Code and dependency fixes

Use the [delivery mode](#delivery) that the user approved for each row.

1. If there is no checkout, clone the repo into a temporary folder. If the checkout has changes, do not touch them: use a separate worktree.
2. Create one branch for each row, except in working tree mode. Put approved rows that change the same lockfile on one branch, because separate branches would conflict, but only if they have the same delivery mode. Reason: a push publishes all commits of the branch. If the modes differ, use separate branches, and name the possible lockfile conflict in the report. Start each branch from the remote default branch, never from a branch with commits that must stay local.
3. Make the smallest change that fixes the alerts:
   - **Dependency:** take the lowest version that fixes all alerts of the row. Obey the minimum release age of the repo. If only a younger version has the fix, ask. If the fix needs a major version, read its release notes, and block the row if the migration is large: that work is a separate dependency update.
   - **Code:** fix the cause at the flagged line. Do not hide the alert with a disable comment or a changed scan config. Add a test that fails without the fix, if the repo has tests for that code.
4. Check that no vulnerable version stays in the lockfile, for example with `pnpm why <package>`.
5. Run the checks of the repo locally. Report a failure that the base branch also has as "already there".
6. Deliver the row with its [delivery mode](#delivery).

### Delivery

The private choice for a row wins over all other modes. For the other rows, plan the mode that the user or the repo asks for. The default is draft PRs.

- **Private:** commit locally, or use working tree mode if the repo forbids agent commits. Do not push the branch or open a PR, also not as a draft. Report the branch, the local check results, and that CI did not run.
- **Draft PR:**
  1. Commit, push, and open a draft PR. In the body, give the alert IDs, the change, the check results, and what is not proven.
  2. Wait for CI and read it. Fix failures that the change causes in new commits. If there is no cheap fix, mark the PR as blocked in its title, and say why.
- **Local commits:** commit and do not push. Report the branch, the local check results, and that CI did not run.
- **Working tree**, when the repo forbids agent commits: do one row at a time, without a branch or a commit. Wait for a clean base before the next row.

## Secrets

1. Tell the user where to revoke and rotate the secret, and what uses it. Do not do this step for the user: a wrong order can stop production.
2. Wait until the user confirms the rotation before you push a change for the secret. Reason: the commit shows where to find a secret that still works.
3. Find all places with `gh api --paginate "repos/<owner>/<repo>/secret-scanning/alerts/<number>/locations?per_page=100"`. If the request fails, report that the list of places is not complete. For a place outside the code, such as an issue or a comment, give the user the link to clean up. In the current code, replace the secret with a reference to a secret store or an environment variable. Follow [code fixes](#code-and-dependency-fixes).
4. Do not rewrite git history. The rotation makes the old value useless, so the removal from history is an optional step that the user does. For a public repo, name this option in the report. If the user wants it, explain the effects: a force push for all branches, new clones for all contributors, and copies that stay in forks and caches.

## Settings

Before each change, read the setting again. If the value is not the one in the plan, skip the change and tell the user. After the change, read the setting again to confirm the new value. If GitHub applies the change later (HTTP 202), the row is pending until the work ends. On an error, stop the settings changes and report which are done.

Use `gh api` with the paths below, under `repos/<owner>/<repo>`. Show the side effect in the plan.

| Setting                          | Request                                                  | Side effect or condition                                                                                                 |
| -------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Dependabot alerts                | `PUT /vulnerability-alerts`                              | Also turns on the dependency graph                                                                                       |
| Dependabot security updates      | `PUT /automated-security-fixes`                          | Needs Dependabot alerts. Opens bot PRs                                                                                   |
| Secret scanning, push protection | `PATCH` the repo, `security_and_analysis`                | Can need a paid plan in a private repo. Push protection stops pushes that contain secrets                                |
| Code scanning                    | `PATCH /code-scanning/default-setup`, `state=configured` | Uses Actions minutes. Can need a paid plan in a private repo. Do not use it if a workflow already runs CodeQL. See below |
| Private vulnerability reporting  | `PUT /private-vulnerability-reporting`                   | The maintainers get the reports                                                                                          |
| Workflow permissions             | `PUT /actions/permissions/workflow`                      | See below                                                                                                                |
| Branch rules                     | `POST /rulesets`                                         | See below                                                                                                                |

- **Workflow permissions:** a workflow that relies on the `write` default fails after the change. Before you show the plan, find the effective permissions of each job: the `permissions` of the job, else those of the workflow, else the default. A job that calls a reusable workflow passes its permissions on. If a job uses the default and writes, or you are not sure that it only reads, add `permissions` to that job in a separate row. List all scopes that the job needs, because a scope that is not in the list gets no access. Change the setting only after that fix is on the default branch.
- **Branch rules:** add a new ruleset for the default branch. Do not `PUT` classic branch protection, because the request replaces all its values. Require only status checks that run on every PR, with their exact names. In a repo with one maintainer, do not require a review, because nobody can approve the PRs of the maintainer.
- **Code scanning:** if the response has a `run_id`, wait for the run with `gh run watch <run_id> -R <owner>/<repo> --exit-status`. Report success only if the run passes and `GET /code-scanning/default-setup` gives `configured`. If the run fails, report the row as blocked with the run link. If there is no `run_id`, the ID is not a workflow run, or you cannot wait for the end, report "pending" with the `run_url`, not success or failure.
- If an organization controls the setting, report the row as blocked and name the organization setting.

## Dismissed alerts

Dismiss an alert only if the user approved that alert and its reason. A `low` rating is not a reason. Use the API value for the reason, and put the evidence in the comment, without secret values.

Send each dismissal with `gh api --silent`, because the response for a secret scanning alert can contain the secret. To confirm the new state, read only the state: `gh api "<alert-path>?hide_secret=true" --jq .state` for a secret, and `gh api <alert-path> --jq .state` for the other types.

- Dependabot: `state=dismissed` with `inaccurate`, `not_used`, or `tolerable_risk`.
- Code scanning: `state=dismissed` with `false positive`, `used in tests`, or `won't fix`.
- Secret scanning: `state=resolved` with `revoked`, `false_positive`, `used_in_tests`, or `wont_fix`. Use `revoked` only after the user confirms the rotation.
