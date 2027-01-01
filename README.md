# Dev Skills

Dev Skills I use every day to build software. When used together they form an SDLC toolkit, similar to steps in a software factory: writing a spec, implementing it, various verification techniques, and some specific utility skills.

These skills codify the best practices I've developed when working with agentic engineering. I update them on a regular basis based on my experience working with them.

## Get started

Clone the repo and link the skills:

```bash
git clone https://github.com/mdjastrzebski/dev-skills.git
cd dev-skills
node scripts/link-skills.mjs
```

- Read [Install](docs/install.md) for the requirements, a first skill call, and fixes for common problems.
- Pick a skill for your task from the [skill tables](#skills).
- Follow the [typical flow](#typical-flow) from idea to shipped change.
- Read the steps of a skill in its `skills/<name>/SKILL.md` file.

## Skills

- ✅ Ready: well tested in daily use.
- 🧪 Beta: work in progress, can change.
- \*: runs only when you call it by name (for example, `/handoff-task` in Claude Code or `$handoff-task` in Codex).

### Define

| Skill                                   | Status   | What it does                                                                |
| --------------------------------------- | -------- | --------------------------------------------------------------------------- |
| [prepare-spec](skills/prepare-spec)     | ✅ Ready | Turns a rough idea into an approved `SPEC.md` that an agent can build.      |
| [prototype-idea](skills/prototype-idea) | 🧪 Beta  | Builds a quick spike to see an idea work or explore solutions.              |
| [critique](skills/critique)             | 🧪 Beta  | Judges if a change, API, or spec solves the right problem in the right way. |

### Build

| Skill                                               | Status   | What it does                                                                    |
| --------------------------------------------------- | -------- | ------------------------------------------------------------------------------- |
| [implement-spec](skills/implement-spec)             | ✅ Ready | Builds and verifies a spec from a file, a paste, or a GitHub issue.             |
| [factory](skills/factory)                           | 🧪 Beta  | Builds a spec, then verifies, reviews, and fixes the result while you are away. |
| [fix-issues](skills/fix-issues)                     | ✅ Ready | Verifies and fixes bugs, TODOs, or review findings, one commit per fix.         |
| [write-docs](skills/write-docs)                     | 🧪 Beta  | Writes or improves user-facing docs with focused review passes.                 |
| [repo-modernize-stack](skills/repo-modernize-stack) | 🧪 Beta  | Replaces outdated tools and packages after you approve a ranked plan.           |

### Verify

| Skill                                                   | Status   | What it does                                                                                      |
| ------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------- |
| [agent-drift](skills/agent-drift)                       | 🧪 Beta  | Checks a session, instructions, or a change for overcaution that gets in the user's way.          |
| [builtin-review](skills/builtin-review)                 | 🧪 Beta  | Runs Claude Code’s built-in review or reviews the change in the current Codex session.            |
| [review-own](skills/review-own)                         | 🧪 Beta  | Critiques your own work, checks it for agent drift, and reviews the code.                         |
| [review-pr](skills/review-pr)                           | 🧪 Beta  | Summarizes, critiques, verifies, and reviews another person's PR. Stops if the approach is wrong. |
| [summarize-changes](skills/summarize-changes)           | ✅ Ready | Explains a change and the decisions behind it, for a quick review.                                |
| [verify-in-practice](skills/verify-in-practice)         | ✅ Ready | Proves that a change does what it claims, by running it.                                          |
| [verify-review-findings](skills/verify-review-findings) | ✅ Ready | Checks which review findings are real, with no code changes, for example on someone else's PR.    |

### Maintain

| Skill                                         | Status  | What it does                                                                |
| --------------------------------------------- | ------- | --------------------------------------------------------------------------- |
| [repo-update-deps](skills/repo-update-deps)   | 🧪 Beta | Updates and validates npm dependencies locally or in draft PRs.             |
| [repo-triage](skills/repo-triage)             | 🧪 Beta | Finds which issues and PRs to close, and which few deserve your time.       |
| [repo-fix-security](skills/repo-fix-security) | 🧪 Beta | Rates GitHub security alerts and settings, then fixes the ones you approve. |

### Tooling

| Skill                                       | Status  | What it does                                                 |
| ------------------------------------------- | ------- | ------------------------------------------------------------ |
| [prepare-worktree](skills/prepare-worktree) | 🧪 Beta | Prepares a git worktree for parallel work on a branch.       |
| [handoff-task](skills/handoff-task) \*      | 🧪 Beta | Writes copy-ready prompts to hand tasks off to other agents. |
| [post-to-gh](skills/post-to-gh) \*          | 🧪 Beta | Shares session findings as a GitHub comment or issue.        |

### Insights

| Skill                                        | Status  | What it does                                                                                                                                      |
| -------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [session-summary](skills/session-summary) \* | 🧪 Beta | Shows the subagents, models, costs, and durations of a session.                                                                                   |
| [session-retro](skills/session-retro) \*     | 🧪 Beta | Gives evidence-based ideas to improve how a session went.                                                                                         |
| [retro-skill](skills/retro-skill)            | 🧪 Beta | Reviews a skill run: its status and the top change to improve the skill.                                                                          |
| [friction](skills/friction)                  | 🧪 Beta | Lets agents log skill and repo friction (`log`, `show`, `retro`, `triage`, `setup`). See [setup](docs/install.md#optional-add-the-friction-line). |

## Typical Flow

1. Turn the idea into `SPEC.md` with `prepare-spec`.
2. Build the change with `implement-spec`.
3. Understand the change with `summarize-changes`, and prove it with `verify-in-practice`.
4. Review the code with `builtin-review`, or any other review skill, for example one from [Matt Pocock's skills](https://github.com/mattpocock/skills).
5. Verify and fix the review findings with `fix-issues`.

Three skills run the usual combinations for you:

| When                                     | Call             | What runs                                                                                                |
| ---------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------- |
| You want a spec built while you are away | `/factory`       | build, `verify-in-practice`, `builtin-review`, fixes                                                     |
| You review another person's PR           | `/review-pr 123` | `summarize-changes`, `critique`, then `verify-in-practice` and `builtin-review` if the approach is right |
| A second agent reviews your own work     | `/review-own`    | `critique`, `agent-drift`, `builtin-review`                                                              |

For a PR or branch, `review-pr` and `review-own` reuse a clean matching checkout or prepare a temporary detached worktree. If checkout fails, they review the remote diff and report skipped checks. Factory skips critique and agent drift after the build.

In Codex, use `$` in place of `/`. For a different mix, say it in plain words, for example `/review-own skip drift`, or call the single skills. `review-pr` and `review-own` only report. To fix the problems in your own work, continue with `fix-issues`.

In Codex, `$review-own <PR>` runs all three checks in the current session with your selected model and reasoning effort. To run the CLI separately, explicitly ask for `codex review`.

To only verify findings, for example on someone else's PR, use `verify-review-findings`.

## Contributing

- Use pnpm. Run `pnpm format`, `pnpm lint`, and `pnpm test` before you finish a change.
- Read the authoring guides for [skills](docs/agent/skill-authoring.md), [scripts](docs/agent/script-authoring.md), [tests](docs/agent/testing.md).
