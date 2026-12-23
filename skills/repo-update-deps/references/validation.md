# Validation

| Affected area              | CI-like checks, run locally                                      | In practice                                                                                      |
| -------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Library or tooling         | All CI jobs that can run locally                                 | Smoke test: build the package and use it from an example or a small consumer                     |
| Docs site                  | Site build, link checks                                          | Open the main pages in a browser                                                                 |
| Structural                 | All CI jobs that can run locally                                 | `verify-in-practice` on the affected behavior                                                    |
| Example apps               | Install, `expo install --check` for Expo, lint, typecheck, tests | `verify-in-practice`: start the app and use its main screens on web, a simulator, or an emulator |
| Migration or held-back fix | All CI jobs that can run locally                                 | `verify-in-practice` on the affected behavior                                                    |

## Checks

Include group checks from repo policy. Apply every matching row, including structural checks in a maintenance PR. Run shared checks once on the combined change.

- Check each coupled group against the version pairs that the repo says it supports, for example React and React Native. Use the repo's CI matrix first, and do not run a pair again that CI covers. For minimum versions, follow the [published package rules](update-rules.md#published-packages). Confirm installed versions and investigate new peer warnings. Record each combination tested and any gaps.
- Take the checks from the CI workflow files, not only from the package scripts.
- **Release tool:** after an update, do a dry run on the PR branch. Turn off git commit, tag, and push, the publish, the GitHub release, and custom hooks explicitly, because a dry run does not always skip all of them. Read the flags in the docs of the tool. If one of them cannot be turned off, do not run the tool, and report the release as not proven.
- When a check fails, find the cause, fix it within the [update rules](update-rules.md), and run the check again.
- When a check also fails on the base branch, report the failure as already there.
- Never skip or weaken a check to get a pass: no deleted tests, blind snapshot updates, or new ignores. If a check cannot pass without that, treat the update as broken.

## verify-in-practice

- Run it after the draft PR exists, and give it that PR. The base of the PR is the branch below, so it sees only the change of the PR. For [local delivery](stack.md#delivery), give it the current uncommitted diff and the last passing base instead.
- `verify-in-practice` normally asks which checks to run. Tell it that the user is away, and that its recommended checks on the cheapest local target are the picks.
- Put the checks that need the user, a physical device, or a missing SDK in **Not proven**. They do not stop the run.
