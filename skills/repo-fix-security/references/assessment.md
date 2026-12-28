# Assessment rules

Start from the GitHub severity. Change it only for a reason in this file, and record the reason. Change it by at most two levels, except for secrets.

## Dependabot alerts

- Raise one level when `epss` is 0.1 (10%) or more, or the advisory says that the flaw is exploited now.
- Lower one level when `scope` is `development` and the package does not run in production (build, test, lint tools).
- Lower one level when the checkout shows that the code does not use the vulnerable function or feature. Name the search you did. If you are not sure, do not lower.
- Lower one level when `relationship` is `transitive` and no direct dependency makes the vulnerable path reachable.
- Keep the severity when `firstPatched` is null, and put the alert in "No fix available" with a mitigation (remove, replace, or pin a fork).
- Fix: bump the direct dependency that pulls in the patched version. For a transitive package, prefer a bump of the parent over an override. Use an override (`overrides`, `resolutions`, `pnpm.overrides`) only when no parent version has the fix.

## Code scanning alerts

- Use `severity` (the security severity) when it is set. For an alert with only `ruleSeverity` (`error`, `warning`, `note`), map it to `medium`, `low`, `low`.
- Lower one level when `path` is in tests, examples, fixtures, or docs, or `classifications` holds `test` or `generated`.
- Raise one level when the checkout shows that untrusted input (HTTP request, CLI argument, file upload, PR text in a workflow) reaches the flagged line.
- Mark a likely false positive as `low` with the reason. Do not drop it.

## Secret scanning alerts

- `validity` `active`: `critical`. `unknown`: `high`. `inactive`: `medium`.
- Raise to `critical` when `publiclyLeaked` is true or the repo is public, unless `validity` is `inactive`.
- Fix: revoke and rotate the secret first. Then remove it from the current code. The removal from git history is an optional step for the user, see the [secret rules](fixes.md#secrets).

## Settings findings (`G` IDs)

Use the ratings below as defaults. Adjust the rating when the repository's use, exposure, or team size changes the impact. Give the reason in the finding. If context is unknown, use the default and state the assumption.

Report a feature as off only when GitHub gives an explicit off state and the repository is eligible. For plan-dependent checks, use the feature settings returned by the API or confirmed plan and license details. If eligibility is unknown or the feature is unavailable on the plan, record that in Coverage. A missing result or an empty alert list leaves the feature state unknown unless another source confirms it. See [GitHub feature availability](https://docs.github.com/en/code-security/getting-started/github-security-features).

- Evaluate `branchProtection` and `branchRules` together. `protected: false` means there is no classic protection. It says nothing about rulesets. Use active rules and their parameters to check approvals, status checks, and force pushes. See the [GitHub rules API](https://docs.github.com/en/rest/repos/rules#get-rules-for-a-branch).
- For approvals, use the highest minimum from `requiredReviews` and `pull_request` rules with `required_approving_review_count`. Account for rules that require approval for specific paths or the last push. A `non_fast_forward` rule blocks force pushes for actors subject to the rule.
- Report a branch control as missing only when both sources cover it and show it is absent. If a source failed, was truncated, or lacks needed parameters, report the gap in Coverage. A confirmed control still counts when the other source is incomplete.
- Secret scanning or push protection off on a public repo: `high`. On a private repo: `medium`.
- Dependabot alerts off: `high`. Dependabot security updates off: `medium`.
- Code scanning off: `medium` when the repo has application code, else `low`.
- Default branch without protection, or force pushes allowed: `medium`. No required review: `medium` by default, or `low` for a solo repo.
- `defaultWorkflowPermissions` is `write`: `medium`. `canApprovePullRequestReviews` is true: `medium`.
- Private vulnerability reporting off on a public repo: `low`.
- Archived repo: lower all settings findings to `low`, and say so in the header.
