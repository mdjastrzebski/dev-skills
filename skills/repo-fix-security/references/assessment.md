# Assessment rules

Start from the GitHub severity. Change it only for a reason in this file, and record the reason. Change it by at most two levels, except for secrets.

## Dependabot alerts

- Raise one level when `epss` is 0.1 (10%) or more, or the advisory says that the flaw is exploited now.
- Lower one level when `scope` is `development` and the package does not run in production (build, test, lint tools).
- Lower one level when the checkout shows that the code does not use the vulnerable function or feature. Name the search. If you are not sure, do not lower.
- Lower one level when `relationship` is `transitive` and no direct dependency makes the vulnerable path reachable.
- When `firstPatched` is null, keep the severity, and put the alert in "No fix available" with a mitigation (remove, replace, or pin a fork).
- Fix: bump the direct dependency, or the parent of a transitive package. Use an override (`overrides`, `resolutions`, `pnpm.overrides`) only when no parent version has the fix.

## Code scanning alerts

- Use `severity` (the security severity) when it is set. For an alert with only `ruleSeverity` (`error`, `warning`, `note`), map it to `medium`, `low`, `low`.
- Lower one level when `path` is in tests, examples, fixtures, or docs, or `classifications` holds `test` or `generated`.
- Raise one level when the checkout shows that untrusted input (HTTP request, CLI argument, file upload, PR text in a workflow) reaches the flagged line.
- Mark a likely false positive as `low` with the reason. Do not drop it.

## Secret scanning alerts

- `validity` `active`: `critical`. `unknown`: `high`. `inactive`: `medium`.
- Raise to `critical` when `publiclyLeaked` is true or the repo is public, unless `validity` is `inactive`.
- Fix: the user rotates the secret and revokes the old one first. Then remove it from the current code.

## Settings findings (`G` IDs)

What to report:

- Report a feature as off only when GitHub gives an explicit off state and the plan of the repo includes the feature ([feature availability](https://docs.github.com/en/code-security/getting-started/github-security-features)). Else record a gap in Coverage. An empty alert list does not show that a feature is on or off.
- A branch control in `branchProtection` (classic) or `branchRules` (rulesets) is sufficient. Report it as missing only when both sources are complete and do not have it. Else record a gap.
- For approvals, use the highest minimum from `requiredReviews` and the `pull_request` rules. Account for rules that apply only to specific paths or the last push. A `non_fast_forward` rule blocks force pushes.

Default ratings. Adjust them when the use, exposure, or team size of the repo changes the impact, and give the reason. If you do not know the context, state the assumption.

- Secret scanning or push protection off on a public repo: `high`. On a private repo: `medium`.
- Dependabot alerts off: `high`. Dependabot security updates off: `medium`.
- Code scanning off: `medium` when the repo has application code, else `low`.
- Default branch without protection, or force pushes allowed: `medium`. No required review: `medium` by default, or `low` for a solo repo.
- `defaultWorkflowPermissions` is `write`: `medium`. `canApprovePullRequestReviews` is true: `medium`.
- Private vulnerability reporting off on a public repo: `low`.
- Archived repo: lower all settings findings to `low`, and say so in the header.
